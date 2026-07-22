'use strict';
const { createClient } = require('@libsql/client');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// Production: Turso (libsql://... + auth token) — durable cloud DB.
// Local/dev: a local SQLite file (default data/study.db).
const TURSO_URL = process.env.TURSO_DATABASE_URL;
let client, mode;
if (TURSO_URL) {
  client = createClient({ url: TURSO_URL, authToken: process.env.TURSO_AUTH_TOKEN });
  mode = 'turso';
} else {
  const file = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(DATA_DIR, 'study.db');
  client = createClient({ url: 'file:' + file });
  mode = 'local(' + file + ')';
}

const clean = (args) => args.map((a) => (a === undefined ? null : a));
async function get(sql, ...args) { const r = await client.execute({ sql, args: clean(args) }); return r.rows[0]; }
async function all(sql, ...args) { const r = await client.execute({ sql, args: clean(args) }); return r.rows; }
async function run(sql, ...args) {
  const r = await client.execute({ sql, args: clean(args) });
  return { lastInsertRowid: r.lastInsertRowid != null ? Number(r.lastInsertRowid) : undefined, changes: Number(r.rowsAffected || 0) };
}
async function exec(sql) { await client.executeMultiple(sql); }

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'student',
  grade         TEXT,
  active        INTEGER NOT NULL DEFAULT 1,
  parent_token  TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subjects (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT UNIQUE NOT NULL,
  color      TEXT NOT NULL DEFAULT '#6366f1',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS study_sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id   INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  study_date   TEXT NOT NULL,
  started_at   INTEGER NOT NULL,
  ended_at     INTEGER NOT NULL,
  duration_sec INTEGER NOT NULL,
  memo         TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON study_sessions(user_id, study_date);

CREATE TABLE IF NOT EXISTS plans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope       TEXT NOT NULL DEFAULT 'daily',
  plan_date   TEXT NOT NULL,
  subject_id  INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  content     TEXT NOT NULL,
  target_min  INTEGER,
  done        INTEGER NOT NULL DEFAULT 0,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_plans_user_date ON plans(user_id, scope, plan_date);

CREATE TABLE IF NOT EXISTS attendance (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  att_date    TEXT NOT NULL,
  check_in    INTEGER,
  check_out   INTEGER,
  status      TEXT NOT NULL DEFAULT 'present',
  note        TEXT,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, att_date)
);
CREATE INDEX IF NOT EXISTS idx_att_user_date ON attendance(user_id, att_date);

CREATE TABLE IF NOT EXISTS subject_targets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id  INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  weekly_min  INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, subject_id)
);
`;

const ready = (async () => {
  await exec(SCHEMA);

  // migration for older local DBs that predate parent_token
  try {
    const cols = await all('PRAGMA table_info(users)');
    if (!cols.some((c) => c.name === 'parent_token')) {
      await run('ALTER TABLE users ADD COLUMN parent_token TEXT');
    }
  } catch { /* column already exists */ }

  // seed default subjects
  const subj = await get('SELECT COUNT(*) AS c FROM subjects');
  if (subj.c === 0) {
    const defaults = [
      ['국어', '#ef4444', 1], ['영어', '#3b82f6', 2], ['수학', '#8b5cf6', 3], ['과학', '#10b981', 4],
      ['사회', '#f59e0b', 5], ['한국사', '#14b8a6', 6], ['탐구', '#ec4899', 7], ['기타', '#64748b', 8],
    ];
    for (const s of defaults) await run('INSERT INTO subjects (name, color, sort_order) VALUES (?,?,?)', ...s);
  }

  // seed default admin
  const adm = await get("SELECT COUNT(*) AS c FROM users WHERE role='admin'");
  if (adm.c === 0) {
    const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin1234', 10);
    await run('INSERT INTO users (username, name, password_hash, role) VALUES (?,?,?,?)', 'admin', '관리자', hash, 'admin');
    console.log('[seed] 기본 관리자 계정 생성됨 → 아이디: admin / 비밀번호: ' + (process.env.ADMIN_PASSWORD || 'admin1234') + ' (반드시 변경하세요)');
  }
  console.log('[db] 저장소: ' + mode);
})();

module.exports = { client, get, all, run, exec, ready };
