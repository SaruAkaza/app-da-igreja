import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { gzip, gunzip } from 'node:zlib';

const scrypt = promisify(crypto.scrypt);
const zip = promisify(gzip);
const unzip = promisify(gunzip);

// Formato do arquivo: cabeçalho, sal (16), vetor inicial (12), verificador (16) e o conteúdo cifrado.
export const HEADER = Buffer.from('MANA-BACKUP-1\n');
const BODY_START = HEADER.length + 44;
// Contadores temporários de tentativas não fazem falta em uma recuperação.
const SKIPPED = ['request_limits'];

const quote = (name) => `"${name.replaceAll('"', '""')}"`;
const deriveKey = (secret, salt) => scrypt(secret, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

// Este código só permite baixar o arquivo cifrado. Com ele não dá para descobrir a chave nem ler os dados.
export function downloadToken(secret) {
  return crypto.createHmac('sha256', secret).update('backup-download:1').digest('hex');
}

export async function encryptBackup(data, secret) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', await deriveKey(secret, salt), iv);
  cipher.setAAD(HEADER);
  const body = Buffer.concat([cipher.update(await zip(JSON.stringify(data))), cipher.final()]);
  return Buffer.concat([HEADER, salt, iv, cipher.getAuthTag(), body]);
}

export async function decryptBackup(file, secret) {
  if (file.length <= BODY_START || !file.subarray(0, HEADER.length).equals(HEADER)) throw new Error('invalid_backup_file');
  const part = (from, size) => file.subarray(HEADER.length + from, HEADER.length + from + size);
  const decipher = crypto.createDecipheriv('aes-256-gcm', await deriveKey(secret, part(0, 16)), part(16, 12));
  decipher.setAAD(HEADER);
  decipher.setAuthTag(part(28, 16));
  let packed;
  try {
    packed = Buffer.concat([decipher.update(file.subarray(BODY_START)), decipher.final()]);
  } catch {
    throw new Error('wrong_key_or_damaged_file');
  }
  return JSON.parse((await unzip(packed)).toString('utf8'));
}

async function listTables(client) {
  const { rows } = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema=current_schema() AND table_type='BASE TABLE' ORDER BY table_name"
  );
  return rows.map((r) => r.table_name).filter((name) => !SKIPPED.includes(name));
}

async function inTransaction(pool, begin, work) {
  const client = await pool.connect();
  let failure;
  try {
    await client.query(begin);
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    failure = error;
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release(failure);
  }
}

// Todas as tabelas são lidas no mesmo instante. Tabelas criadas no futuro entram sozinhas.
export function readDatabase(pool, appVersion) {
  return inTransaction(pool, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', async (client) => {
    const tables = {};
    for (const name of await listTables(client)) {
      const { rows } = await client.query(`SELECT to_jsonb(t) AS row FROM ${quote(name)} t`);
      tables[name] = rows.map((r) => r.row);
    }
    return { appVersion, createdAt: new Date().toISOString(), tables };
  });
}

export async function createBackup(pool, secret, appVersion) {
  return encryptBackup(await readDatabase(pool, appVersion), secret);
}

// Recupera somente em um banco preparado e vazio, para nunca misturar ou apagar dados existentes.
export function restoreDatabase(pool, data) {
  return inTransaction(pool, 'BEGIN', async (client) => {
    const existing = await listTables(client);
    for (const name of existing) {
      const { rows } = await client.query(`SELECT EXISTS (SELECT 1 FROM ${quote(name)}) AS used`);
      if (rows[0].used) throw new Error('database_not_empty');
    }
    const counts = {};
    for (const [name, rows] of Object.entries(data.tables)) {
      if (!existing.includes(name)) throw new Error(`unknown_table: ${name}`);
      counts[name] = rows.length;
      if (!rows.length) continue;
      const columns = Object.keys(rows[0]).map(quote).join(',');
      const result = await client.query(
        `INSERT INTO ${quote(name)} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${quote(name)}, $1::jsonb)`,
        [JSON.stringify(rows)]
      );
      if (result.rowCount !== rows.length) throw new Error(`incomplete_table: ${name}`);
    }
    return counts;
  });
}

// Programa que o administrador cola no Google Apps Script. "instalar" vem primeiro porque o editor seleciona a primeira função.
export function driveScript(origin, secret) {
  return `// Cópia diária do Maná para o seu Google Drive. Não compartilhe este código.
const ENDERECO = ${JSON.stringify(origin)};
const CODIGO = ${JSON.stringify(downloadToken(secret))};
const PASTA = 'Backups do Maná';
const COPIAS_GUARDADAS = 30;

// Execute uma vez: faz a primeira cópia e agenda as próximas para a madrugada.
function instalar() {
  copiarMana();
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'copiarMana')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('copiarMana').timeBased().everyDays(1).atHour(3).create();
  console.log('Pronto! A cópia diária está ligada.');
}

function copiarMana() {
  const resposta = UrlFetchApp.fetch(ENDERECO + '/api/backup', {
    headers: { Authorization: 'Bearer ' + CODIGO },
    muteHttpExceptions: true,
  });
  if (resposta.getResponseCode() !== 200) throw new Error('O Maná não entregou a cópia. Código ' + resposta.getResponseCode());
  const conteudo = resposta.getContent();
  const inicio = Utilities.newBlob(conteudo.slice(0, ${HEADER.length})).getDataAsString();
  if (inicio !== ${JSON.stringify(HEADER.toString())}) throw new Error('O arquivo recebido não é uma cópia do Maná.');

  const pasta = abrirPasta();
  const nome = 'mana-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd-HHmm') + '.backup';
  pasta.createFile(Utilities.newBlob(conteudo, 'application/octet-stream', nome));
  console.log('Cópia salva: ' + nome);

  // Manda para a lixeira somente as cópias antigas criadas por este programa.
  const copias = [];
  const arquivos = pasta.getFiles();
  while (arquivos.hasNext()) {
    const arquivo = arquivos.next();
    if (/^mana-\\d{4}-\\d{2}-\\d{2}-\\d{4}\\.backup$/.test(arquivo.getName())) copias.push(arquivo);
  }
  copias.sort((a, b) => b.getName().localeCompare(a.getName()));
  copias.slice(COPIAS_GUARDADAS).forEach((arquivo) => arquivo.setTrashed(true));
}

function abrirPasta() {
  const memoria = PropertiesService.getScriptProperties();
  const id = memoria.getProperty('PASTA_ID');
  if (id) {
    try {
      const pasta = DriveApp.getFolderById(id);
      if (!pasta.isTrashed()) return pasta;
    } catch (erro) {
      console.log('A pasta anterior não existe mais. Criando outra.');
    }
  }
  const nova = DriveApp.createFolder(PASTA);
  memoria.setProperty('PASTA_ID', nova.getId());
  return nova;
}
`;
}
