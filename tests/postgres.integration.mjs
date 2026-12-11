import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { Pool } from 'pg';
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

  await request('/api/admin/session', { token: adminToken });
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
});
