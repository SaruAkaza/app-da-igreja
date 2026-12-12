// Confere ou recupera uma cópia do Maná.
// Conferir:  node server/restore-backup.mjs copia.backup
// Recuperar: node server/restore-backup.mjs copia.backup --restaurar
// A chave vem de MANA_BACKUP_KEY ou ADMIN_TOKEN. A recuperação exige um banco vazio.
import fs from 'node:fs/promises';
import { Pool } from 'pg';
import { decryptBackup, restoreDatabase } from './backup.mjs';
import { ensureSchema } from './node-server.mjs';

const MESSAGES = {
  invalid_backup_file: 'Este arquivo não é uma cópia do Maná.',
  wrong_key_or_damaged_file: 'A chave não é a que protegeu esta cópia, ou o arquivo está danificado.',
  database_not_empty: 'O banco já tem dados. Use um banco vazio para não misturar nem perder informações.',
};

const [file, action] = process.argv.slice(2);
const key = process.env.MANA_BACKUP_KEY || process.env.ADMIN_TOKEN;
let pool;
try {
  if (!file || !key || (action && action !== '--restaurar')) throw new Error('Informe o arquivo e defina MANA_BACKUP_KEY. Para recuperar, acrescente --restaurar.');
  const data = await decryptBackup(await fs.readFile(file), key);
  console.log(`Cópia de ${data.createdAt}, versão ${data.appVersion}`);
  for (const [name, rows] of Object.entries(data.tables)) console.log(`  ${name}: ${rows.length}`);
  if (action) {
    if (!process.env.DATABASE_URL && !process.env.PGHOST) throw new Error('Defina a conexão do banco vazio em DATABASE_URL ou PGHOST.');
    pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
    await ensureSchema(pool);
    await restoreDatabase(pool, data);
    console.log('Recuperação concluída.');
  }
} catch (error) {
  console.error(MESSAGES[error.message] || error.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
