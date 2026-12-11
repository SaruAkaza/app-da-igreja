import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Pool } from 'pg';
import { validateFeedback, DIFFICULTIES, LESSON_IDS } from './worker.mjs';
import manifest from '../package.json' with { type: 'json' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SECRET = /^[0-9a-f]{64}$/;
// Sem I, O, 0 e 1 para evitar confusão ao digitar. 32 símbolos dividem 256 por igual.
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE = /^[A-HJ-NP-Z2-9]{8}$/;
const PROGRESS_LIMITS = { xp: 1_000_000, streak: 36_500, completedLessons: 500, devotionalsDone: 1_189 };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS quiz_feedback (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  lesson_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('lesson','repeat','review')),
  difficulty TEXT NOT NULL CHECK(difficulty IN ('very_easy','easy','balanced','hard','very_hard')),
  helpful TEXT CHECK(helpful IN ('yes','partly','no')),
  comment TEXT NOT NULL DEFAULT '' CHECK(length(comment) <= 1000),
  score INTEGER NOT NULL CHECK(score >= 0),
  total INTEGER NOT NULL CHECK(total BETWEEN 1 AND 5 AND score <= total),
  duration_seconds INTEGER NOT NULL CHECK(duration_seconds BETWEEN 0 AND 7200),
  app_version TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_lesson_date ON quiz_feedback(lesson_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS feedback_date ON quiz_feedback(created_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS request_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS limits_expiry ON request_limits(expires_at);
CREATE OR REPLACE VIEW feedback_por_licao AS
SELECT lesson_id, count(*)::int AS respostas,
  count(*) FILTER (WHERE difficulty='very_easy')::int AS muito_facil,
  count(*) FILTER (WHERE difficulty='easy')::int AS facil,
  count(*) FILTER (WHERE difficulty='balanced')::int AS na_medida,
  count(*) FILTER (WHERE difficulty='hard')::int AS dificil,
  count(*) FILTER (WHERE difficulty='very_hard')::int AS muito_dificil,
  count(*) FILTER (WHERE helpful='yes')::int AS util,
  count(*) FILTER (WHERE helpful='partly')::int AS parcialmente_util,
  count(*) FILTER (WHERE helpful='no')::int AS nao_util,
  round(avg(100.0*score/total)::numeric, 1)::float AS acerto_medio_percentual,
  round(avg(duration_seconds)::numeric)::int AS duracao_media_segundos
FROM quiz_feedback GROUP BY lesson_id;
CREATE TABLE IF NOT EXISTS discipleship_progress (
  student_id TEXT PRIMARY KEY,
  student_name TEXT NOT NULL,
  leader_name TEXT NOT NULL DEFAULT '',
  xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  completed_lessons INTEGER NOT NULL DEFAULT 0,
  devotionals_done INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS leaders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 60),
  invite_code TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL
);
ALTER TABLE discipleship_progress ADD COLUMN IF NOT EXISTS leader_id TEXT;
ALTER TABLE discipleship_progress ADD COLUMN IF NOT EXISTS secret_hash TEXT;
ALTER TABLE discipleship_progress ADD COLUMN IF NOT EXISTS invite_hash TEXT;
CREATE INDEX IF NOT EXISTS discipleship_leader ON discipleship_progress(leader_id, updated_at DESC);
`;

export async function ensureSchema(pool) {
  await pool.query(SCHEMA_SQL);
}

function sendJson(res, value, status = 200, extraHeaders = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    ...extraHeaders,
  });
  res.end(body);
}

const sendFail = (res, code, status = 400) => sendJson(res, { error: code }, status);

function hmacHex(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

async function readJsonBody(req) {
  const ct = req.headers['content-type'] || '';
  if (!/^application\/json(?:;|$)/i.test(ct)) throw new Error('invalid_content_type');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 6000) throw new Error('body_too_large');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('invalid_json');
  }
}

function validOrigin(req, url) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return origin === url.origin;
}

function isAdmin(req, secret) {
  const raw = req.headers.cookie || '';
  const cookie = raw.split(';').map((s) => s.trim()).find((s) => s.startsWith('mana_admin='))?.slice(11);
  if (!cookie) return false;
  const [expires, sig] = cookie.split('.');
  if (!/^\d+$/.test(expires) || Number(expires) < Date.now() || Number(expires) > Date.now() + 9 * 3600000) {
    return false;
  }
  return timingSafeEqualStr(sig, hmacHex(`admin:${expires}`, secret));
}

function limitKey(req, secret, kind, seconds) {
  const window = Math.floor(Date.now() / 1000 / seconds);
  const ip = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'local';
  return { digest: hmacHex(`${kind}:${window}:${ip}`, secret), expires: (window + 1) * seconds };
}

async function rateLimit(pool, req, secret, kind, limit, seconds) {
  const { digest, expires } = limitKey(req, secret, kind, seconds);
  const { rows } = await pool.query(
    'INSERT INTO request_limits(key,count,expires_at) VALUES ($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=request_limits.count+1 RETURNING count',
    [digest, expires]
  );
  return rows[0].count <= limit;
}

// Consulta o contador sem incrementar: usado para bloquear quem já errou demais.
async function limitReached(pool, req, secret, kind, limit, seconds) {
  const { digest } = limitKey(req, secret, kind, seconds);
  const { rows } = await pool.query('SELECT count FROM request_limits WHERE key=$1', [digest]);
  return (rows[0]?.count || 0) >= limit;
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

export function normalizeInvite(value) {
  return typeof value === 'string' ? value.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
}

export function newInviteCode() {
  return Array.from(crypto.randomBytes(8), (b) => INVITE_ALPHABET[b % 32]).join('');
}

export function validateSync(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return 'invalid_body';
  if (typeof b.studentId !== 'string' || !UUID.test(b.studentId)) return 'invalid_student';
  if (typeof b.studentSecret !== 'string' || !SECRET.test(b.studentSecret)) return 'invalid_secret';
  if (typeof b.studentName !== 'string' || !b.studentName.trim() || b.studentName.length > 40) return 'invalid_name';
  if (!INVITE.test(normalizeInvite(b.inviteCode))) return 'invalid_invite';
  for (const [key, max] of Object.entries(PROGRESS_LIMITS)) {
    if (!Number.isInteger(b[key]) || b[key] < 0 || b[key] > max) return 'invalid_progress';
  }
  return null;
}

export function createHandler({ pool, adminToken, appVersion = manifest.version, distDir = path.resolve('dist') }) {
  return async (req, res) => {
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || 'localhost';
    const url = new URL(req.url, `${proto}://${host}`);
    const pathname = url.pathname;

    try {
      if (pathname === '/api/health') {
        if (!pool || !adminToken) return sendJson(res, { ok: false, version: appVersion }, 503);
        try {
          await pool.query('SELECT 1');
        } catch {
          return sendJson(res, { ok: false, version: appVersion }, 503);
        }
        return sendJson(res, { ok: true, version: appVersion });
      }

      if (pathname.startsWith('/api/')) {
        if (!pool || !adminToken) return sendFail(res, 'service_unavailable', 503);

        if (pathname === '/api/feedback' && req.method === 'POST') {
          if (!validOrigin(req, url)) return sendFail(res, 'invalid_origin', 403);
          const b = await readJsonBody(req);
          const err = validateFeedback(b);
          if (err) return sendFail(res, err);

          const prior = await pool.query('SELECT id FROM quiz_feedback WHERE session_id=$1', [b.sessionId]);
          if (prior.rows.length) return sendJson(res, { saved: true }, 200);

          if (!(await rateLimit(pool, req, adminToken, 'feedback', 60, 86400))) {
            return sendJson(res, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
          }

          const ins = await pool.query(
            `INSERT INTO quiz_feedback(id,session_id,lesson_id,mode,difficulty,helpful,comment,score,total,duration_seconds,app_version,created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(session_id) DO NOTHING`,
            [
              crypto.randomUUID(), b.sessionId, b.lessonId, b.mode, b.difficulty,
              b.helpful, b.comment.trim(), b.score, b.total, b.durationSeconds,
              appVersion, new Date().toISOString()
            ]
          );
          pool.query('DELETE FROM request_limits WHERE expires_at < $1', [Math.floor(Date.now() / 1000)]).catch(() => {});
          return sendJson(res, { saved: true }, ins.rowCount ? 201 : 200);
        }

        if (pathname === '/api/discipleship/sync' && req.method === 'POST') {
          if (!validOrigin(req, url)) return sendFail(res, 'invalid_origin', 403);
          if (await limitReached(pool, req, adminToken, 'invite_fail', 20, 3600)) {
            return sendJson(res, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
          }
          if (!(await rateLimit(pool, req, adminToken, 'sync', 300, 3600))) {
            return sendJson(res, { error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
          }
          const b = await readJsonBody(req);
          const err = validateSync(b);
          if (err) return sendFail(res, err);

          const code = normalizeInvite(b.inviteCode);
          const secretHash = sha256(b.studentSecret);
          const inviteHash = hmacHex(code, b.studentSecret);
          // O convite original continua válido somente para esse vínculo e esse navegador.
          const linked = await pool.query(
            `SELECT l.id,l.name,l.active FROM discipleship_progress d
             JOIN leaders l ON l.id=d.leader_id
             WHERE d.student_id=$1 AND d.secret_hash=$2 AND d.invite_hash=$3`,
            [b.studentId, secretHash, inviteHash]
          );
          let leader = linked.rows[0];
          if (leader && !leader.active) return sendFail(res, 'invalid_invite');
          if (!leader) {
            const result = await pool.query('SELECT id,name FROM leaders WHERE invite_code=$1 AND active', [code]);
            leader = result.rows[0];
          }
          if (!leader) {
            await rateLimit(pool, req, adminToken, 'invite_fail', 20, 3600);
            return sendFail(res, 'invalid_invite');
          }

          // Só atualiza a linha de quem conhece o segredo. Linhas antigas, sem segredo, são assumidas no primeiro envio.
          const saved = await pool.query(
            `INSERT INTO discipleship_progress(student_id,student_name,leader_name,leader_id,secret_hash,xp,streak,completed_lessons,devotionals_done,updated_at,invite_hash)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
             ON CONFLICT(student_id) DO UPDATE SET
               student_name=EXCLUDED.student_name,
               leader_name=EXCLUDED.leader_name,
               leader_id=EXCLUDED.leader_id,
               secret_hash=EXCLUDED.secret_hash,
               invite_hash=EXCLUDED.invite_hash,
               xp=EXCLUDED.xp,
               streak=EXCLUDED.streak,
               completed_lessons=EXCLUDED.completed_lessons,
               devotionals_done=EXCLUDED.devotionals_done,
               updated_at=EXCLUDED.updated_at
             WHERE discipleship_progress.secret_hash IS NULL OR discipleship_progress.secret_hash=EXCLUDED.secret_hash`,
            [
              b.studentId, b.studentName.trim(), leader.name, leader.id, secretHash,
              b.xp, b.streak, b.completedLessons, b.devotionalsDone, new Date().toISOString(), inviteHash,
            ]
          );
          if (!saved.rowCount) return sendFail(res, 'forbidden', 403);
          return sendJson(res, { synced: true, leaderName: leader.name }, 200);
        }

        if (pathname === '/api/admin/session' && req.method === 'POST') {
          if (!validOrigin(req, url)) return sendFail(res, 'invalid_origin', 403);
          if (!(await rateLimit(pool, req, adminToken, 'login', 12, 3600))) return sendFail(res, 'rate_limited', 429);
          const b = await readJsonBody(req);
          if (!b || typeof b.token !== 'string' || b.token.length > 200 || !timingSafeEqualStr(b.token, adminToken)) {
            return sendFail(res, 'invalid_credentials', 401);
          }
          const expires = String(Date.now() + 8 * 3600000);
          const sig = hmacHex(`admin:${expires}`, adminToken);
          const secure = proto === 'https' ? '; Secure' : '';
          return sendJson(res, { authenticated: true }, 200, {
            'Set-Cookie': `mana_admin=${expires}.${sig}; HttpOnly${secure}; SameSite=Strict; Path=/api/admin; Max-Age=28800`,
          });
        }

        if (pathname.startsWith('/api/admin/')) {
          if (!isAdmin(req, adminToken)) return sendFail(res, 'unauthorized', 401);
          if (pathname === '/api/admin/session' && req.method === 'DELETE') {
            if (!validOrigin(req, url)) return sendFail(res, 'invalid_origin', 403);
            return sendJson(res, { signedOut: true }, 200, {
              'Set-Cookie': 'mana_admin=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0',
            });
          }
          if (pathname.startsWith('/api/admin/leaders') && req.method === 'POST') {
            if (!validOrigin(req, url)) return sendFail(res, 'invalid_origin', 403);
            const b = await readJsonBody(req);
            if (!b || typeof b !== 'object') return sendFail(res, 'invalid_body');

            if (pathname === '/api/admin/leaders') {
              const name = typeof b.name === 'string' ? b.name.trim() : '';
              if (name.length < 2 || name.length > 60) return sendFail(res, 'invalid_name');
              for (let attempt = 0; attempt < 5; attempt++) {
                const ins = await pool.query(
                  `INSERT INTO leaders(id,name,invite_code,active,created_at) VALUES ($1,$2,$3,TRUE,$4)
                   ON CONFLICT(invite_code) DO NOTHING RETURNING id,name,invite_code,active,created_at`,
                  [crypto.randomUUID(), name, newInviteCode(), new Date().toISOString()]
                );
                if (ins.rowCount) return sendJson(res, { leader: { ...ins.rows[0], students: 0 } }, 201);
              }
              return sendFail(res, 'internal_error', 500);
            }

            if (typeof b.id !== 'string' || !UUID.test(b.id)) return sendFail(res, 'invalid_leader');
            let result;
            if (pathname === '/api/admin/leaders/status') {
              if (typeof b.active !== 'boolean') return sendFail(res, 'invalid_body');
              result = await pool.query('UPDATE leaders SET active=$2 WHERE id=$1 RETURNING id,name,invite_code,active,created_at', [b.id, b.active]);
            } else if (pathname === '/api/admin/leaders/rotate') {
              // Um novo código não desfaz vínculos existentes: só impede novos alunos de usar o antigo.
              for (let attempt = 0; attempt < 5 && !result?.rowCount; attempt++) {
                try {
                  result = await pool.query('UPDATE leaders SET invite_code=$2 WHERE id=$1 RETURNING id,name,invite_code,active,created_at', [b.id, newInviteCode()]);
                } catch (error) {
                  if (error.code !== '23505') throw error;
                }
              }
            } else {
              return sendFail(res, 'not_found', 404);
            }
            if (!result?.rowCount) return sendFail(res, 'not_found', 404);
            return sendJson(res, { leader: result.rows[0] });
          }

          if (req.method !== 'GET') return sendFail(res, 'method_not_allowed', 405);

          if (pathname === '/api/admin/leaders') {
            const result = await pool.query(
              `SELECT l.id,l.name,l.invite_code,l.active,l.created_at,count(d.student_id)::int AS students
               FROM leaders l LEFT JOIN discipleship_progress d ON d.leader_id=l.id
               GROUP BY l.id ORDER BY l.created_at DESC`
            );
            return sendJson(res, { rows: result.rows });
          }

          if (pathname === '/api/admin/feedback') {
            const clauses = [];
            const values = [];
            const lesson = url.searchParams.get('lesson');
            const difficulty = url.searchParams.get('difficulty');
            const cursor = url.searchParams.get('cursor');
            if (lesson) {
              if (!LESSON_IDS.has(lesson)) throw new Error('invalid_filter');
              values.push(lesson);
              clauses.push(`lesson_id=$${values.length}`);
            }
            if (difficulty) {
              if (!DIFFICULTIES.includes(difficulty)) throw new Error('invalid_filter');
              values.push(difficulty);
              clauses.push(`difficulty=$${values.length}`);
            }
            if (cursor) {
              let parsed;
              try { parsed = JSON.parse(Buffer.from(cursor, 'base64').toString('utf8')); } catch { throw new Error('invalid_cursor'); }
              if (!Array.isArray(parsed) || parsed.length !== 2 || typeof parsed[0] !== 'string' || !Number.isFinite(Date.parse(parsed[0])) || !UUID.test(parsed[1])) {
                throw new Error('invalid_cursor');
              }
              values.push(parsed[0], parsed[1]);
              const pDate = `$${values.length - 1}`;
              const pId = `$${values.length}`;
              clauses.push(`(created_at < ${pDate} OR (created_at = ${pDate} AND id < ${pId}))`);
            }
            const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
            const result = await pool.query(
              `SELECT id,lesson_id,mode,difficulty,helpful,comment,score,total,duration_seconds,app_version,created_at
               FROM quiz_feedback${where} ORDER BY created_at DESC,id DESC LIMIT 101`,
              values
            );
            const hasMore = result.rows.length > 100;
            const rows = result.rows.slice(0, 100);
            const last = rows.at(-1);
            return sendJson(res, {
              rows,
              cursor: hasMore ? Buffer.from(JSON.stringify([last.created_at, last.id])).toString('base64') : null,
            });
          }

          if (pathname === '/api/admin/summary') {
            const since = new Date(Date.now() - 7 * 86400000).toISOString();
            const [lessonsRes, totalsRes] = await Promise.all([
              pool.query('SELECT * FROM feedback_por_licao ORDER BY respostas DESC'),
              pool.query(
                "SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at >= $1)::int AS last_week, count(*) FILTER (WHERE comment <> '')::int AS comments FROM quiz_feedback",
                [since]
              ),
            ]);
            return sendJson(res, { lessons: lessonsRes.rows, totals: totalsRes.rows[0] });
          }

          if (pathname === '/api/admin/discipleship') {
            const leader = url.searchParams.get('leader');
            if (leader && !UUID.test(leader)) throw new Error('invalid_filter');
            // Nunca devolve secret_hash.
            const result = await pool.query(
              `SELECT d.student_id,d.student_name,d.leader_id,COALESCE(l.name,d.leader_name) AS leader_name,
                      (d.leader_id IS NULL) AS legacy,d.xp,d.streak,d.completed_lessons,d.devotionals_done,d.updated_at
               FROM discipleship_progress d LEFT JOIN leaders l ON l.id=d.leader_id
               ${leader ? 'WHERE d.leader_id=$1' : ''}
               ORDER BY d.updated_at DESC LIMIT 200`,
              leader ? [leader] : []
            );
            return sendJson(res, { rows: result.rows });
          }

          return sendFail(res, 'not_found', 404);
        }

        return sendFail(res, 'not_found', 404);
      }

      if (pathname === '/admin') {
        res.writeHead(302, { Location: '/admin/' });
        return res.end();
      }

      const safeRel = path.normalize(pathname === '/' ? 'index.html' : pathname.endsWith('/') ? `${pathname}index.html` : pathname).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(distDir, safeRel);
      let stat;
      try {
        stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
          stat = await fs.stat(filePath);
        }
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }

      const ext = path.extname(filePath);
      const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      };
      if (ext === '.html') headers['Cache-Control'] = 'no-cache';
      if (pathname.startsWith('/admin/')) {
        headers['Cache-Control'] = 'no-store';
        headers['Referrer-Policy'] = 'no-referrer';
        headers['X-Frame-Options'] = 'DENY';
        headers['X-Robots-Tag'] = 'noindex, nofollow';
      }
      const data = await fs.readFile(filePath);
      res.writeHead(200, headers);
      return res.end(data);
    } catch (error) {
      const validation = ['invalid_content_type', 'invalid_body', 'body_too_large', 'invalid_json', 'invalid_filter', 'invalid_cursor'];
      if (validation.includes(error.message)) {
        return sendFail(res, error.message, error.message === 'body_too_large' ? 413 : 400);
      }
      console.error(error);
      return sendFail(res, 'internal_error', 500);
    }
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('node-server.mjs')) {
  const port = Number(process.env.PORT || 80);
  const databaseUrl = process.env.DATABASE_URL;
  const adminToken = process.env.ADMIN_TOKEN || '';
  const pool = databaseUrl || process.env.PGHOST
    ? new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 })
    : null;
  pool?.on('error', (error) => console.error('PostgreSQL idle connection failed', error.code));

  const start = async () => {
    if (pool) {
      for (let i = 0; i < 15; i++) {
        try {
          await ensureSchema(pool);
          break;
        } catch (err) {
          if (i === 14) throw err;
          console.log('Waiting for PostgreSQL...', err.code);
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }
    const server = http.createServer(createHandler({ pool, adminToken }));
    server.listen(port, process.env.HOST || '0.0.0.0', () => {
      console.log(`Maná server listening on port ${port}`);
    });
  };
  start().catch(async (error) => {
    console.error('Falha ao preparar o PostgreSQL', error.code);
    await pool?.end();
    process.exitCode = 1;
  });
}
