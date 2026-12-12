import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import manifest from '../package.json' with { type: 'json' };
import { createHandler, validateSync, normalizeInvite, newInviteCode, normalizeEmail, passwordProblem, hashPassword, verifyPassword } from '../server/node-server.mjs';

function createMockPool() {
  const feedback = [];
  const discipleship = new Map();
  const leaders = [];
  const limits = new Map();
  const accounts = [];
  return {
    accounts,
    feedback,
    discipleship,
    limits,
    async query(sql, params = []) {
      if (sql === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };
      if (sql.startsWith('INSERT INTO admin_accounts')) {
        const [id, email, password_hash] = params;
        let row = accounts.find((a) => a.email === email);
        if (row) Object.assign(row, { password_hash, session_version: row.session_version + 1 });
        else accounts.push(row = { id, email, password_hash, session_version: 1 });
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (sql.includes('FROM admin_accounts WHERE')) {
        const rows = accounts.filter((a) => (sql.includes('email=$1') ? a.email === params[0] : a.id === params[0] && a.session_version === params[1]));
        return { rows: rows.map((a) => ({ ...a })), rowCount: rows.length };
      }
      if (sql.startsWith('SELECT count FROM request_limits')) {
        return { rows: limits.has(params[0]) ? [{ count: limits.get(params[0]) }] : [], rowCount: 1 };
      }
      if (sql.startsWith('INSERT INTO leaders')) {
        if (leaders.some((l) => l.invite_code === params[2])) return { rows: [], rowCount: 0 };
        const row = { id: params[0], name: params[1], invite_code: params[2], active: true, created_at: params[3] };
        leaders.push(row);
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (sql.startsWith('UPDATE leaders SET')) {
        const row = leaders.find((l) => l.id === params[0]);
        if (!row) return { rows: [], rowCount: 0 };
        if (sql.includes('active=$2')) row.active = params[1];
        else row.invite_code = params[1];
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (sql.startsWith('SELECT l.id,l.name,l.active FROM discipleship_progress')) {
        const student = discipleship.get(params[0]);
        const matches = student && student.secret_hash === params[1] && student.invite_hash === params[2];
        const leader = matches && leaders.find(l => l.id === student.leader_id);
        return { rows: leader ? [leader] : [], rowCount: leader ? 1 : 0 };
      }
      if (sql.startsWith('SELECT id,name FROM leaders WHERE invite_code=$1 AND active')) {
        const row = leaders.find((l) => l.invite_code === params[0] && l.active);
        return { rows: row ? [{ id: row.id, name: row.name }] : [], rowCount: row ? 1 : 0 };
      }
      if (sql.includes('FROM leaders l LEFT JOIN discipleship_progress')) {
        const rows = leaders.map((l) => ({ ...l, students: [...discipleship.values()].filter((d) => d.leader_id === l.id).length }));
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith('INSERT INTO discipleship_progress')) {
        const [student_id, student_name, leader_name, leader_id, secret_hash, xp, streak, completed_lessons, devotionals_done, updated_at, invite_hash] = params;
        const prior = discipleship.get(student_id);
        if (prior && prior.secret_hash !== null && prior.secret_hash !== secret_hash) return { rows: [], rowCount: 0 };
        discipleship.set(student_id, { student_id, student_name, leader_name, leader_id, secret_hash, xp, streak, completed_lessons, devotionals_done, updated_at, invite_hash });
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('FROM discipleship_progress d LEFT JOIN leaders l')) {
        const rows = [...discipleship.values()]
          .filter((d) => !params.length || d.leader_id === params[0])
          .map(({ secret_hash, invite_hash, ...d }) => ({ ...d, legacy: d.leader_id === null }));
        return { rows, rowCount: rows.length };
      }
      if (sql.startsWith('SELECT id FROM quiz_feedback WHERE session_id=')) {
        const hit = feedback.find((f) => f.session_id === params[0]);
        return { rows: hit ? [{ id: hit.id }] : [], rowCount: hit ? 1 : 0 };
      }
      if (sql.startsWith('INSERT INTO request_limits')) {
        const next = (limits.get(params[0]) || 0) + 1;
        limits.set(params[0], next);
        return { rows: [{ count: next }], rowCount: 1 };
      }
      if (sql.startsWith('INSERT INTO quiz_feedback')) {
        feedback.push({
          id: params[0], session_id: params[1], lesson_id: params[2],
          mode: params[3], difficulty: params[4], helpful: params[5],
          comment: params[6], score: params[7], total: params[8],
          duration_seconds: params[9], app_version: params[10], created_at: params[11],
        });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('DELETE FROM request_limits')) return { rows: [], rowCount: 0 };
      if (sql.startsWith('SELECT * FROM feedback_por_licao')) {
        return { rows: [{ lesson_id: 'pentecostes', respostas: feedback.length }], rowCount: 1 };
      }
      if (sql.includes('AS last_week')) {
        return { rows: [{ total: feedback.length, last_week: feedback.length, comments: 0 }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

async function withServer(pool, fn) {
  const server = http.createServer(createHandler({ pool, adminToken: 'test-secret-token' }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('o site e o painel solicitam JS e CSS da mesma versão da API', async () => {
  await withServer(createMockPool(), async (base) => {
    const { version } = await (await fetch(base + '/api/health')).json();
    assert.equal(version, manifest.version);
    for (const route of ['/', '/admin/']) {
      const page = await fetch(base + route);
      const html = await page.text();
      const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)];
      assert.ok(assets.length >= 2);
      for (const [, ref] of assets) {
        const url = new URL(ref, page.url);
        assert.equal(url.searchParams.get('v'), version, ref);
        assert.equal((await fetch(url)).status, 200, ref);
      }
      assert.match(page.headers.get('cache-control') || '', /no-cache|no-store/);
    }
  });
});

test('a verificação de saúde sinaliza banco ausente ou indisponível', async () => {
  const offline = { async query() { throw new Error('offline'); } };
  for (const pool of [null, offline]) {
    await withServer(pool, async (base) => {
      const response = await fetch(`${base}/api/health`);
      assert.equal(response.status, 503);
      assert.equal((await response.json()).ok, false);
    });
  }
});

test('node-server health, feedback and admin auth flow', async () => {
  const pool = createMockPool();
  await withServer(pool, async (base) => {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).ok, true);

    const fb = await fetch(`${base}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({
        sessionId: crypto.randomUUID(),
        lessonId: 'pentecostes',
        mode: 'lesson',
        difficulty: 'balanced',
        helpful: 'yes',
        comment: 'Ótima lição!',
        website: '',
        score: 4,
        total: 4,
        durationSeconds: 95,
      }),
    });
    assert.equal(fb.status, 201);
    assert.equal((await fb.json()).saved, true);

    const unauth = await fetch(`${base}/api/admin/summary`);
    assert.equal(unauth.status, 401);

    const cookie = await adminLogin(base);

    const summary = await fetch(`${base}/api/admin/summary`, {
      headers: { Cookie: cookie },
    });
    assert.equal(summary.status, 200);
    const data = await summary.json();
    assert.equal(data.totals.total, 1);

    const discList = await fetch(`${base}/api/admin/discipleship`, { headers: { Cookie: cookie } });
    assert.equal(discList.status, 200);
    assert.deepEqual((await discList.json()).rows, []);
  });
});

const secret = () => crypto.randomBytes(32).toString('hex');
const progress = (over = {}) => ({
  studentId: crypto.randomUUID(), studentSecret: secret(), studentName: 'Ana', inviteCode: 'ABCD2345',
  xp: 120, streak: 3, completedLessons: 4, devotionalsDone: 2, ...over,
});

const ADMIN = { email: 'admin@exemplo.test', password: 'senha ficticia 42' };
const cookieOf = (response) => response.headers.get('set-cookie').split(';')[0];
const setup = (base, over = {}) => postJson(base, '/api/admin/setup', { token: 'test-secret-token', ...ADMIN, ...over });
const signIn = (base, over = {}, headers = {}) => postJson(base, '/api/admin/session', { ...ADMIN, ...over }, headers);
const summaryStatus = async (base, cookie) => (await fetch(`${base}/api/admin/summary`, { headers: { Cookie: cookie } })).status;

async function adminLogin(base) {
  const created = await setup(base);
  assert.equal(created.status, 200);
  return cookieOf(created);
}

const postJson = (base, path, body, headers = {}) => fetch(`${base}${path}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...headers }, body: JSON.stringify(body),
});

test('validateSync exige convite, segredo e números dentro dos limites', () => {
  assert.equal(validateSync(progress()), null);
  assert.equal(validateSync(progress({ inviteCode: 'abcd-2345' })), null);
  assert.equal(validateSync(progress({ inviteCode: undefined, leaderName: 'Pr. João' })), 'invalid_invite');
  assert.equal(validateSync(progress({ inviteCode: 'ABCD1234' })), 'invalid_invite');
  assert.equal(validateSync(progress({ studentSecret: 'curto' })), 'invalid_secret');
  assert.equal(validateSync(progress({ studentId: 'x' })), 'invalid_student');
  assert.equal(validateSync(progress({ studentName: '  ' })), 'invalid_name');
  assert.equal(validateSync(progress({ xp: 5_000_000 })), 'invalid_progress');
  assert.equal(validateSync(progress({ streak: -1 })), 'invalid_progress');
  assert.equal(validateSync(progress({ devotionalsDone: 1.5 })), 'invalid_progress');
  assert.equal(normalizeInvite(' abcd-2345 '), 'ABCD2345');
  for (let i = 0; i < 50; i++) assert.match(newInviteCode(), /^[A-HJ-NP-Z2-9]{8}$/);
});

test('aluno só sincroniza com convite válido e não sobrescreve o progresso de outro', async () => {
  const pool = createMockPool();
  await withServer(pool, async (base) => {
    const anonymous = await postJson(base, '/api/admin/leaders', { name: 'Pr. João' });
    assert.equal(anonymous.status, 401);

    const cookie = await adminLogin(base);
    const created = await postJson(base, '/api/admin/leaders', { name: 'Pr. João' }, { Cookie: cookie });
    assert.equal(created.status, 201);
    const { leader } = await created.json();
    assert.match(leader.invite_code, /^[A-HJ-NP-Z2-9]{8}$/);

    const legacy = await postJson(base, '/api/discipleship/sync', { ...progress(), inviteCode: undefined, leaderName: 'Pr. João' });
    assert.equal(legacy.status, 400);
    assert.equal((await legacy.json()).error, 'invalid_invite');

    const student = progress({ inviteCode: `${leader.invite_code.slice(0, 4)}-${leader.invite_code.slice(4).toLowerCase()}` });
    const ok = await postJson(base, '/api/discipleship/sync', student);
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { synced: true, leaderName: 'Pr. João' });

    const hijack = await postJson(base, '/api/discipleship/sync', { ...student, studentSecret: secret(), xp: 0, studentName: 'Intruso' });
    assert.equal(hijack.status, 403);
    assert.equal(pool.discipleship.get(student.studentId).xp, 120);

    const again = await postJson(base, '/api/discipleship/sync', { ...student, xp: 200 });
    assert.equal(again.status, 200);
    assert.equal(pool.discipleship.get(student.studentId).xp, 200);

    const list = await fetch(`${base}/api/admin/discipleship?leader=${leader.id}`, { headers: { Cookie: cookie } });
    const { rows } = await list.json();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].leader_name, 'Pr. João');
    assert.equal('secret_hash' in rows[0], false);

    const badFilter = await fetch(`${base}/api/admin/discipleship?leader=Pr.%20Jo%C3%A3o`, { headers: { Cookie: cookie } });
    assert.equal(badFilter.status, 400);

    const leaderList = await (await fetch(`${base}/api/admin/leaders`, { headers: { Cookie: cookie } })).json();
    assert.equal(leaderList.rows[0].students, 1);

    const rotated = await postJson(base, '/api/admin/leaders/rotate', { id: leader.id }, { Cookie: cookie });
    const newCode = (await rotated.json()).leader.invite_code;
    assert.notEqual(newCode, leader.invite_code);
    const oldCode = await postJson(base, '/api/discipleship/sync', progress({ inviteCode: leader.invite_code }));
    assert.equal(oldCode.status, 400);
    const linked = await postJson(base, '/api/discipleship/sync', { ...student, xp: 215 });
    assert.equal(linked.status, 200);
    const invalid = await postJson(base, '/api/discipleship/sync', { ...student, inviteCode: newInviteCode() });
    assert.equal(invalid.status, 400);

    const off = await postJson(base, '/api/admin/leaders/status', { id: leader.id, active: false }, { Cookie: cookie });
    assert.equal((await off.json()).leader.active, false);
    const blocked = await postJson(base, '/api/discipleship/sync', { ...student, inviteCode: newCode });
    assert.equal(blocked.status, 400);
  });
});

test('linha antiga sem segredo é assumida no primeiro envio e depois protegida', async () => {
  const pool = createMockPool();
  await withServer(pool, async (base) => {
    const cookie = await adminLogin(base);
    const { leader } = await (await postJson(base, '/api/admin/leaders', { name: 'Líder Célula' }, { Cookie: cookie })).json();
    const studentId = crypto.randomUUID();
    pool.discipleship.set(studentId, { student_id: studentId, student_name: 'Antigo', leader_name: 'qualquer', leader_id: null, secret_hash: null, xp: 10 });
    const first = progress({ studentId, inviteCode: leader.invite_code });
    assert.equal((await postJson(base, '/api/discipleship/sync', first)).status, 200);
    assert.equal(pool.discipleship.get(studentId).leader_id, leader.id);
    assert.equal((await postJson(base, '/api/discipleship/sync', { ...first, studentSecret: secret() })).status, 403);
  });
});

test('códigos errados em sequência bloqueiam novas tentativas do mesmo IP', async () => {
  const pool = createMockPool();
  await withServer(pool, async (base) => {
    for (let i = 0; i < 20; i++) {
      const r = await postJson(base, '/api/discipleship/sync', progress({ inviteCode: newInviteCode() }));
      assert.equal(r.status, 400);
    }
    const locked = await postJson(base, '/api/discipleship/sync', progress({ inviteCode: newInviteCode() }));
    assert.equal(locked.status, 429);
  });
});

test('e-mail é normalizado e senhas fracas são recusadas', async () => {
  assert.equal(normalizeEmail('  Admin@Exemplo.TEST '), 'admin@exemplo.test');
  for (const bad of ['', 'admin', 'a@b', 'a b@c.com', 'a@b..com', null, 5]) assert.equal(normalizeEmail(bad), '', String(bad));
  assert.equal(passwordProblem(ADMIN.password, ADMIN.email), null);
  for (const bad of ['curta', 'aaaaaaaaaaaa', ADMIN.email, 'x1y2z'.repeat(26), undefined]) assert.equal(passwordProblem(bad, ADMIN.email), 'weak_password');

  const hash = await hashPassword('oração da manhã');
  assert.doesNotMatch(hash, /oração/);
  assert.notEqual(hash, await hashPassword('oração da manhã'));
  assert.equal(await verifyPassword('oração da manhã'.normalize('NFD'), hash), true);
  assert.equal(await verifyPassword('oracao da manha', hash), false);
  assert.equal(await verifyPassword('qualquer coisa', undefined), false);
});

test('a chave cria o acesso e depois o painel abre com e-mail e senha', async () => {
  const pool = createMockPool();
  await withServer(pool, async (base) => {
    assert.equal((await signIn(base)).status, 401);
    assert.equal((await setup(base, { token: 'chave errada' })).status, 401);
    assert.equal((await setup(base, { email: 'invalido' })).status, 400);
    assert.equal((await (await setup(base, { password: 'curta' })).json()).error, 'weak_password');
    assert.equal(pool.accounts.length, 0);

    assert.equal((await setup(base)).status, 200);
    assert.notEqual(pool.accounts[0].password_hash, ADMIN.password);

    const login = await signIn(base, { email: ' ADMIN@exemplo.test ' });
    assert.equal(login.status, 200);
    assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict; Path=\/api\/admin; Max-Age=28800/);
    assert.equal(await summaryStatus(base, cookieOf(login)), 200);
    const remembered = await signIn(base, { remember: true }, { 'X-Forwarded-Proto': 'https', Origin: base.replace('http:', 'https:') });
    assert.match(remembered.headers.get('set-cookie'), /Secure;.*Max-Age=2592000/);

    const wrong = await signIn(base, { password: 'senha errada 42' });
    const unknown = await signIn(base, { email: 'outra@exemplo.test' });
    assert.equal(wrong.status, 401);
    assert.deepEqual(await wrong.json(), await unknown.json());
    // A chave sozinha não abre mais sessão.
    assert.equal((await postJson(base, '/api/admin/session', { token: 'test-secret-token' })).status, 401);
    assert.equal((await signIn(base, {}, { Origin: 'https://outro.example' })).status, 403);
  });
});

test('redefinir a senha encerra sessões antigas e cookies alterados são recusados', async () => {
  await withServer(createMockPool(), async (base) => {
    const old = await adminLogin(base);
    assert.equal(await summaryStatus(base, old), 200);
    const [id, version, expires, sig] = old.replace('mana_admin=', '').split('.');
    const forged = [
      [id, version, Number(expires) + 1000, sig], [id, 2, expires, sig], [crypto.randomUUID(), version, expires, sig],
      [id, version, expires, ''], [expires, sig],
    ];
    for (const parts of forged) assert.equal(await summaryStatus(base, 'mana_admin=' + parts.join('.')), 401);

    const fresh = cookieOf(await setup(base, { password: 'outra senha 2026' }));
    assert.equal(await summaryStatus(base, old), 401);
    assert.equal(await summaryStatus(base, fresh), 200);
    assert.equal((await signIn(base)).status, 401);
    assert.equal((await signIn(base, { password: 'outra senha 2026' })).status, 200);
  });
});

test('sessão vencida é recusada mesmo com assinatura válida', async (t) => {
  await withServer(createMockPool(), async (base) => {
    const cookie = await adminLogin(base);
    const now = Date.now();
    t.mock.method(Date, 'now', () => now + 9 * 3600000);
    assert.equal(await summaryStatus(base, cookie), 401);
  });
});

test('erros repetidos bloqueiam a conta mesmo vindos de endereços diferentes', async () => {
  await withServer(createMockPool(), async (base) => {
    await adminLogin(base);
    const attempt = (i, over) => signIn(base, over, { 'CF-Connecting-IP': `192.0.2.${i}` });
    for (let i = 0; i < 10; i++) assert.equal((await attempt(i, { password: `tentativa ${i} errada` })).status, 401);
    assert.equal((await attempt(50)).status, 429);
    // Quem tem a chave ainda consegue recuperar o acesso.
    assert.equal((await setup(base)).status, 200);
  });
});
