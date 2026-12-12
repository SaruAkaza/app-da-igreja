import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { Pool } from 'pg';
import { createBackup, decryptBackup, readDatabase, restoreDatabase } from '../server/backup.mjs';
import { createHandler, ensureSchema } from '../server/node-server.mjs';
import { LESSON_IDS } from '../server/worker.mjs';

test('PostgreSQL aceita as avaliações e mantém os vínculos ao renovar o convite', async (t) => {
  const connectionString = process.env.MANA_TEST_DATABASE_URL;
  assert.ok(connectionString, 'Defina MANA_TEST_DATABASE_URL com um banco de testes.');
  const schema = 'mana_test_' + randomBytes(10).toString('hex');
  const pool = new Pool({ connectionString, options: '-c search_path=' + schema });
  await pool.query('CREATE SCHEMA ' + schema);
  t.after(async () => {
    try {
      await pool.query('DROP SCHEMA ' + schema + ' CASCADE');
    } finally {
      await pool.end();
    }
  });
  await ensureSchema(pool);
  await ensureSchema(pool);
  const adminToken = randomBytes(32).toString('hex');
  const server = createServer(createHandler({ pool, adminToken }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  let cookie = '';
  async function request(path, body, expected = 200) {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, expected, path + ' ' + (result.error || response.status));
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return result;
  }

  const admin = { email: 'admin@exemplo.test', password: 'senha ficticia 42' };
  await request('/api/admin/session', admin, 401);
  await request('/api/admin/setup', { token: adminToken, ...admin });
  const firstCookie = cookie;
  await request('/api/admin/setup', { token: adminToken, ...admin, password: 'outra senha 2026' });
  cookie = firstCookie;
  await request('/api/admin/summary', undefined, 401);
  await request('/api/admin/session', admin, 401);
  await request('/api/admin/session', { ...admin, password: 'outra senha 2026', remember: true });
  const accounts = await pool.query('SELECT email,password_hash,session_version FROM admin_accounts');
  assert.equal(accounts.rowCount, 1);
  assert.equal(accounts.rows[0].session_version, 2);
  assert.match(accounts.rows[0].password_hash, /^scrypt:[0-9a-f]{32}:[0-9a-f]{64}$/);
  const lessons = [...LESSON_IDS].filter(id => id !== 'revisao');
  for (const lessonId of lessons) {
    const feedback = {
      sessionId: randomUUID(), lessonId, mode: 'lesson', difficulty: 'balanced',
      helpful: null, comment: '', website: '', score: 4, total: 4, durationSeconds: 60,
    };
    await request('/api/feedback', feedback, 201);
    await request('/api/feedback', feedback);
  }
  const summary = await request('/api/admin/summary');
  assert.equal(summary.totals.total, lessons.length);
  assert.equal(summary.lessons.length, lessons.length);

  const { leader } = await request('/api/admin/leaders', { name: 'Líder de teste' }, 201);
  const student = {
    studentId: randomUUID(), studentSecret: randomBytes(32).toString('hex'),
    studentName: 'Aluno de teste', inviteCode: leader.invite_code,
    xp: 15, streak: 1, completedLessons: 0, devotionalsDone: 1,
  };
  const sync = '/api/discipleship/sync';
  await request(sync, student);
  await request('/api/admin/leaders/rotate', { id: leader.id });
  await request(sync, { ...student, xp: 65, completedLessons: 1 });
  await request(sync, { ...student, studentId: randomUUID() }, 400);
  await request(sync, { ...student, studentSecret: randomBytes(32).toString('hex') }, 400);
  const { rows } = await request('/api/admin/discipleship?leader=' + leader.id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].xp, 65);
  await request('/api/admin/leaders/status', { id: leader.id, active: false });
  await request(sync, student, 400);

  // A cópia precisa voltar idêntica em um banco vazio e recusar um banco em uso.
  const backup = await decryptBackup(await createBackup(pool, adminToken, 'teste'), adminToken);
  assert.equal('request_limits' in backup.tables, false);
  const restoredSchema = schema + '_copia';
  await pool.query('CREATE SCHEMA ' + restoredSchema);
  const restored = new Pool({ connectionString, options: '-c search_path=' + restoredSchema });
  try {
    await ensureSchema(restored);
    const counts = await restoreDatabase(restored, backup);
    assert.deepEqual(counts, { admin_accounts: 1, discipleship_progress: 1, leaders: 1, quiz_feedback: lessons.length });
    assert.deepEqual((await readDatabase(restored, 'teste')).tables, backup.tables);
    await assert.rejects(restoreDatabase(restored, backup), /database_not_empty/);
  } finally {
    await restored.end();
    await pool.query('DROP SCHEMA ' + restoredSchema + ' CASCADE');
  }
});
