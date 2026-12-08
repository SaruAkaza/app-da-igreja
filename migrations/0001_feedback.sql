CREATE TABLE quiz_feedback (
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
CREATE INDEX feedback_lesson_date ON quiz_feedback(lesson_id, created_at DESC, id DESC);
CREATE INDEX feedback_date ON quiz_feedback(created_at DESC, id DESC);
CREATE TABLE request_limits (
 key TEXT PRIMARY KEY,
 count INTEGER NOT NULL DEFAULT 1,
 expires_at INTEGER NOT NULL
);
CREATE INDEX limits_expiry ON request_limits(expires_at);
CREATE VIEW feedback_por_licao AS
SELECT lesson_id, count(*) AS respostas,
 sum(difficulty='very_easy') AS muito_facil, sum(difficulty='easy') AS facil,
 sum(difficulty='balanced') AS na_medida, sum(difficulty='hard') AS dificil,
 sum(difficulty='very_hard') AS muito_dificil,
 sum(helpful='yes') AS util, sum(helpful='partly') AS parcialmente_util, sum(helpful='no') AS nao_util,
 round(avg(100.0*score/total),1) AS acerto_medio_percentual,
 round(avg(duration_seconds)) AS duracao_media_segundos
FROM quiz_feedback GROUP BY lesson_id;
