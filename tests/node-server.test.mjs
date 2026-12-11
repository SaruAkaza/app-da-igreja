import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { createHandler } from '../server/node-server.mjs';

function createMockPool() {
  const feedback = [];
  const discipleship = [];
  const limits = new Map();
  return {
    feedback,
    async query(sql, params = []) {
      if (sql === 'SELECT 1') return { rows: [{ '?column?': 1 }], rowCount: 1 };
      if (sql.startsWith('INSERT INTO discipleship_progress')) {
        discipleship.push({ student_id: params[0], student_name: params[1], leader_name: params[2], xp: params[3] });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('SELECT * FROM discipleship_progress')) {
        return { rows: discipleship, rowCount: discipleship.length };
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

    const login = await fetch(`${base}/api/admin/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ token: 'test-secret-token' }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];

    const summary = await fetch(`${base}/api/admin/summary`, {
      headers: { Cookie: cookie },
    });
    assert.equal(summary.status, 200);
    const data = await summary.json();
    assert.equal(data.totals.total, 1);

    const sync = await fetch(`${base}/api/discipleship/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({
        studentId: crypto.randomUUID(),
        studentName: 'Matheus',
        leaderName: 'Pr. João',
        xp: 120,
        streak: 3,
        completedLessons: 4,
        devotionalsDone: 2,
      }),
    });
    assert.equal(sync.status, 200);
    assert.equal((await sync.json()).synced, true);

    const discList = await fetch(`${base}/api/admin/discipleship`, {
      headers: { Cookie: cookie },
    });
    assert.equal(discList.status, 200);
    assert.equal((await discList.json()).rows.length, 1);
  });
});
