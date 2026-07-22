'use strict';
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const TZ = 'Asia/Seoul';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/* ---------------- date helpers (KST) ---------------- */
function dateStrKST(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const o = {};
  for (const p of parts) o[p.type] = p.value;
  return `${o.year}-${o.month}-${o.day}`;
}
function weekStartKST(dateStr) {
  const [y, m, dd] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, dd));
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}
function timeStrKST(epochMs) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(epochMs));
}
const ATTEND_START = process.env.ATTEND_START || '10:00';
const ATTEND_END = process.env.ATTEND_END || '22:00';
function computeStatus(checkInMs) { return timeStrKST(checkInMs) <= ATTEND_START ? 'present' : 'late'; }

// wrap async route handlers so rejections become clean 500s
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------------- auth ---------------- */
function sign(user) { return jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '30d' }); }
const auth = h(async (req, res, next) => {
  const hd = req.headers.authorization || '';
  const token = hd.startsWith('Bearer ') ? hd.slice(7) : null;
  if (!token) return res.status(401).json({ error: '로그인이 필요합니다.' });
  let payload;
  try { payload = jwt.verify(token, JWT_SECRET); }
  catch { return res.status(401).json({ error: '세션이 만료되었습니다. 다시 로그인해 주세요.' }); }
  const user = await db.get('SELECT id, username, name, role, grade, active FROM users WHERE id=?', payload.id);
  if (!user || !user.active) return res.status(401).json({ error: '유효하지 않은 계정입니다.' });
  req.user = user;
  next();
});
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: '관리자 권한이 필요합니다.' });
  next();
}

/* ---------------- auth routes ---------------- */
app.post('/api/register', h(async (req, res) => {
  const { username, name, password, grade } = req.body || {};
  if (!username || !name || !password) return res.status(400).json({ error: '아이디, 이름, 비밀번호를 모두 입력하세요.' });
  if (String(password).length < 4) return res.status(400).json({ error: '비밀번호는 4자 이상이어야 합니다.' });
  if (await db.get('SELECT id FROM users WHERE username=?', username)) return res.status(409).json({ error: '이미 사용 중인 아이디입니다.' });
  const hash = bcrypt.hashSync(String(password), 10);
  const info = await db.run('INSERT INTO users (username, name, password_hash, role, grade) VALUES (?,?,?,?,?)', username, name, hash, 'student', grade || null);
  const user = await db.get('SELECT id, username, name, role, grade FROM users WHERE id=?', info.lastInsertRowid);
  res.json({ token: sign(user), user });
}));

app.post('/api/login', h(async (req, res) => {
  const { username, password } = req.body || {};
  const user = await db.get('SELECT * FROM users WHERE username=?', username);
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash)) return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });
  if (!user.active) return res.status(403).json({ error: '비활성화된 계정입니다. 관리자에게 문의하세요.' });
  res.json({ token: sign(user), user: { id: user.id, username: user.username, name: user.name, role: user.role, grade: user.grade } });
}));

app.get('/api/me', auth, (req, res) => res.json({ user: req.user }));

app.post('/api/me/password', auth, h(async (req, res) => {
  const { current, next: nextPw } = req.body || {};
  const row = await db.get('SELECT password_hash FROM users WHERE id=?', req.user.id);
  if (!bcrypt.compareSync(String(current || ''), row.password_hash)) return res.status(400).json({ error: '현재 비밀번호가 올바르지 않습니다.' });
  if (String(nextPw || '').length < 4) return res.status(400).json({ error: '새 비밀번호는 4자 이상이어야 합니다.' });
  await db.run('UPDATE users SET password_hash=? WHERE id=?', bcrypt.hashSync(String(nextPw), 10), req.user.id);
  res.json({ ok: true });
}));

/* ---------------- subjects ---------------- */
app.get('/api/subjects', auth, h(async (req, res) => {
  res.json(await db.all('SELECT * FROM subjects ORDER BY sort_order, id'));
}));

/* ---------------- study sessions ---------------- */
app.post('/api/sessions', auth, h(async (req, res) => {
  let { subject_id, started_at, ended_at, duration_sec, memo } = req.body || {};
  started_at = Number(started_at); ended_at = Number(ended_at);
  if (!started_at || !ended_at || ended_at < started_at) return res.status(400).json({ error: '시간 정보가 올바르지 않습니다.' });
  const computed = Math.round((ended_at - started_at) / 1000);
  duration_sec = Number.isFinite(duration_sec) && duration_sec > 0 ? Math.round(duration_sec) : computed;
  if (duration_sec <= 0) return res.status(400).json({ error: '기록 시간이 0입니다.' });
  const study_date = dateStrKST(new Date(started_at));
  const info = await db.run('INSERT INTO study_sessions (user_id, subject_id, study_date, started_at, ended_at, duration_sec, memo) VALUES (?,?,?,?,?,?,?)',
    req.user.id, subject_id || null, study_date, started_at, ended_at, duration_sec, memo || null);
  res.json(await db.get('SELECT * FROM study_sessions WHERE id=?', info.lastInsertRowid));
}));

app.post('/api/sessions/manual', auth, h(async (req, res) => {
  let { subject_id, study_date, minutes, memo } = req.body || {};
  minutes = Number(minutes);
  if (!study_date || !minutes || minutes <= 0) return res.status(400).json({ error: '날짜와 시간(분)을 올바르게 입력하세요.' });
  const started = new Date(`${study_date}T00:00:00`).getTime();
  const dur = Math.round(minutes * 60);
  const info = await db.run('INSERT INTO study_sessions (user_id, subject_id, study_date, started_at, ended_at, duration_sec, memo) VALUES (?,?,?,?,?,?,?)',
    req.user.id, subject_id || null, study_date, started, started + dur * 1000, dur, memo || null);
  res.json(await db.get('SELECT * FROM study_sessions WHERE id=?', info.lastInsertRowid));
}));

app.get('/api/sessions', auth, h(async (req, res) => {
  const date = req.query.date || dateStrKST();
  res.json(await db.all(`SELECT s.*, sub.name AS subject_name, sub.color AS subject_color
    FROM study_sessions s LEFT JOIN subjects sub ON sub.id = s.subject_id
    WHERE s.user_id=? AND s.study_date=? ORDER BY s.started_at DESC`, req.user.id, date));
}));

app.delete('/api/sessions/:id', auth, h(async (req, res) => {
  const row = await db.get('SELECT user_id FROM study_sessions WHERE id=?', req.params.id);
  if (!row || row.user_id !== req.user.id) return res.status(404).json({ error: '기록을 찾을 수 없습니다.' });
  await db.run('DELETE FROM study_sessions WHERE id=?', req.params.id);
  res.json({ ok: true });
}));

/* ---------------- stats ---------------- */
app.get('/api/stats/summary', auth, h(async (req, res) => {
  const userId = req.query.user_id && req.user.role === 'admin' ? Number(req.query.user_id) : req.user.id;
  const today = dateStrKST();
  const weekStart = weekStartKST(today);
  const todaySec = (await db.get('SELECT COALESCE(SUM(duration_sec),0) AS s FROM study_sessions WHERE user_id=? AND study_date=?', userId, today)).s;
  const weekSec = (await db.get('SELECT COALESCE(SUM(duration_sec),0) AS s FROM study_sessions WHERE user_id=? AND study_date>=?', userId, weekStart)).s;
  const byDay = await db.all(`SELECT study_date, SUM(duration_sec) AS sec FROM study_sessions
    WHERE user_id=? AND study_date >= date(?, '-6 day') GROUP BY study_date`, userId, today);
  const bySubject = await db.all(`SELECT COALESCE(sub.name,'미지정') AS name, COALESCE(sub.color,'#94a3b8') AS color, SUM(s.duration_sec) AS sec
    FROM study_sessions s LEFT JOIN subjects sub ON sub.id=s.subject_id
    WHERE s.user_id=? AND s.study_date>=? GROUP BY s.subject_id ORDER BY sec DESC`, userId, weekStart);
  res.json({ today, todaySec, weekSec, byDay, bySubject });
}));

/* ---------------- plans ---------------- */
app.get('/api/plans', auth, h(async (req, res) => {
  const scope = req.query.scope === 'weekly' ? 'weekly' : 'daily';
  const userId = req.query.user_id && req.user.role === 'admin' ? Number(req.query.user_id) : req.user.id;
  let date = req.query.date || dateStrKST();
  if (scope === 'weekly') date = weekStartKST(date);
  res.json(await db.all(`SELECT p.*, sub.name AS subject_name, sub.color AS subject_color
    FROM plans p LEFT JOIN subjects sub ON sub.id=p.subject_id
    WHERE p.user_id=? AND p.scope=? AND p.plan_date=? ORDER BY p.done, p.sort_order, p.id`, userId, scope, date));
}));

app.post('/api/plans', auth, h(async (req, res) => {
  let { scope, plan_date, content, subject_id, target_min } = req.body || {};
  scope = scope === 'weekly' ? 'weekly' : 'daily';
  if (!content || !String(content).trim()) return res.status(400).json({ error: '계획 내용을 입력하세요.' });
  plan_date = plan_date || dateStrKST();
  if (scope === 'weekly') plan_date = weekStartKST(plan_date);
  const maxOrder = (await db.get('SELECT COALESCE(MAX(sort_order),0) AS m FROM plans WHERE user_id=? AND scope=? AND plan_date=?', req.user.id, scope, plan_date)).m;
  const info = await db.run('INSERT INTO plans (user_id, scope, plan_date, subject_id, content, target_min, sort_order) VALUES (?,?,?,?,?,?,?)',
    req.user.id, scope, plan_date, subject_id || null, String(content).trim(), target_min ? Number(target_min) : null, maxOrder + 1);
  res.json(await db.get('SELECT * FROM plans WHERE id=?', info.lastInsertRowid));
}));

app.patch('/api/plans/:id', auth, h(async (req, res) => {
  const row = await db.get('SELECT * FROM plans WHERE id=?', req.params.id);
  if (!row || row.user_id !== req.user.id) return res.status(404).json({ error: '계획을 찾을 수 없습니다.' });
  const { content, done, subject_id, target_min } = req.body || {};
  await db.run('UPDATE plans SET content=?, done=?, subject_id=?, target_min=? WHERE id=?',
    content !== undefined ? String(content) : row.content,
    done !== undefined ? (done ? 1 : 0) : row.done,
    subject_id !== undefined ? (subject_id || null) : row.subject_id,
    target_min !== undefined ? (target_min ? Number(target_min) : null) : row.target_min,
    row.id);
  res.json(await db.get('SELECT * FROM plans WHERE id=?', row.id));
}));

app.delete('/api/plans/:id', auth, h(async (req, res) => {
  const row = await db.get('SELECT user_id FROM plans WHERE id=?', req.params.id);
  if (!row || row.user_id !== req.user.id) return res.status(404).json({ error: '계획을 찾을 수 없습니다.' });
  await db.run('DELETE FROM plans WHERE id=?', req.params.id);
  res.json({ ok: true });
}));

/* ---------------- attendance ---------------- */
app.get('/api/config', (req, res) => res.json({ attendStart: ATTEND_START, attendEnd: ATTEND_END }));

async function getAttendance(userId, date) {
  return (await db.get('SELECT * FROM attendance WHERE user_id=? AND att_date=?', userId, date)) || null;
}

app.get('/api/attendance/today', auth, h(async (req, res) => {
  res.json(await getAttendance(req.user.id, dateStrKST()));
}));

app.post('/api/attendance/checkin', auth, h(async (req, res) => {
  const date = dateStrKST(), now = Date.now();
  const cur = await getAttendance(req.user.id, date);
  if (cur && cur.check_in) return res.json(cur);
  const status = computeStatus(now);
  if (cur) {
    await db.run('UPDATE attendance SET check_in=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      now, status === 'present' ? (cur.status === 'excused' ? 'excused' : 'present') : status, cur.id);
  } else {
    await db.run('INSERT INTO attendance (user_id, att_date, check_in, status) VALUES (?,?,?,?)', req.user.id, date, now, status);
  }
  res.json(await getAttendance(req.user.id, date));
}));

app.post('/api/attendance/checkout', auth, h(async (req, res) => {
  const date = dateStrKST(), now = Date.now();
  const cur = await getAttendance(req.user.id, date);
  if (!cur || !cur.check_in) return res.status(400).json({ error: '먼저 등원 체크를 해주세요.' });
  await db.run('UPDATE attendance SET check_out=?, updated_at=CURRENT_TIMESTAMP WHERE id=?', now, cur.id);
  res.json(await getAttendance(req.user.id, date));
}));

app.post('/api/admin/attendance', auth, adminOnly, h(async (req, res) => {
  let { user_id, date, status, note, check_in_time, check_out_time } = req.body || {};
  if (!user_id || !date) return res.status(400).json({ error: '학생과 날짜가 필요합니다.' });
  const valid = ['present', 'late', 'absent', 'excused'];
  const toMs = (t) => (t ? new Date(`${date}T${t}:00+09:00`).getTime() : null);
  const cur = await getAttendance(user_id, date);
  const ci = check_in_time !== undefined ? toMs(check_in_time) : (cur ? cur.check_in : null);
  const co = check_out_time !== undefined ? toMs(check_out_time) : (cur ? cur.check_out : null);
  const st = status && valid.includes(status) ? status : (cur ? cur.status : 'present');
  if (cur) {
    await db.run('UPDATE attendance SET check_in=?, check_out=?, status=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      ci, co, st, note !== undefined ? note : cur.note, cur.id);
  } else {
    await db.run('INSERT INTO attendance (user_id, att_date, check_in, check_out, status, note) VALUES (?,?,?,?,?,?)',
      user_id, date, ci, co, st, note || null);
  }
  res.json(await getAttendance(user_id, date));
}));

/* ---------------- subject targets ---------------- */
app.get('/api/subject-targets', auth, h(async (req, res) => {
  const userId = req.query.user_id && req.user.role === 'admin' ? Number(req.query.user_id) : req.user.id;
  const weekStart = weekStartKST(dateStrKST());
  res.json(await db.all(`SELECT sub.id AS subject_id, sub.name, sub.color, sub.sort_order,
      COALESCE(t.weekly_min, 0) AS weekly_min,
      COALESCE((SELECT SUM(duration_sec) FROM study_sessions s WHERE s.user_id=? AND s.subject_id=sub.id AND s.study_date>=?),0) AS week_sec
    FROM subjects sub LEFT JOIN subject_targets t ON t.subject_id=sub.id AND t.user_id=?
    ORDER BY sub.sort_order, sub.id`, userId, weekStart, userId));
}));

app.put('/api/subject-targets', auth, h(async (req, res) => {
  const userId = req.body.user_id && req.user.role === 'admin' ? Number(req.body.user_id) : req.user.id;
  const targets = Array.isArray(req.body.targets) ? req.body.targets : [];
  for (const t of targets) {
    const mins = Math.max(0, Math.round(Number(t.weekly_min) || 0));
    await db.run(`INSERT INTO subject_targets (user_id, subject_id, weekly_min) VALUES (?,?,?)
      ON CONFLICT(user_id, subject_id) DO UPDATE SET weekly_min=excluded.weekly_min`, userId, Number(t.subject_id), mins);
  }
  res.json({ ok: true });
}));

/* ---------------- monthly report ---------------- */
async function monthlyReport(userId, month) {
  const like = month + '-%';
  const totalSec = (await db.get("SELECT COALESCE(SUM(duration_sec),0) s FROM study_sessions WHERE user_id=? AND study_date LIKE ?", userId, like)).s;
  const byDay = await db.all("SELECT study_date, SUM(duration_sec) sec FROM study_sessions WHERE user_id=? AND study_date LIKE ? GROUP BY study_date", userId, like);
  const bySubject = await db.all(`SELECT COALESCE(sub.name,'미지정') name, COALESCE(sub.color,'#94a3b8') color, SUM(s.duration_sec) sec
    FROM study_sessions s LEFT JOIN subjects sub ON sub.id=s.subject_id
    WHERE s.user_id=? AND s.study_date LIKE ? GROUP BY s.subject_id ORDER BY sec DESC`, userId, like);
  const activeDays = byDay.length;
  const att = await db.all("SELECT status, COUNT(*) c FROM attendance WHERE user_id=? AND att_date LIKE ? GROUP BY status", userId, like);
  const attendance = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const a of att) attendance[a.status] = a.c;
  const attendDays = attendance.present + attendance.late;
  const planRow = await db.get("SELECT COUNT(*) t, COALESCE(SUM(done),0) d FROM plans WHERE user_id=? AND scope='daily' AND plan_date LIKE ?", userId, like);
  return {
    month, totalSec, activeDays,
    avgPerActiveDay: activeDays ? Math.round(totalSec / activeDays) : 0,
    byDay, bySubject, attendance, attendDays,
    plans: { total: planRow.t, done: planRow.d, rate: planRow.t ? Math.round(planRow.d / planRow.t * 100) : 0 },
  };
}
app.get('/api/stats/monthly', auth, h(async (req, res) => {
  const userId = req.query.user_id && req.user.role === 'admin' ? Number(req.query.user_id) : req.user.id;
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : dateStrKST().slice(0, 7);
  res.json(await monthlyReport(userId, month));
}));

/* ---------------- admin ---------------- */
app.get('/api/admin/students', auth, adminOnly, h(async (req, res) => {
  const today = dateStrKST();
  const students = await db.all(`SELECT u.id, u.username, u.name, u.grade, u.active,
      (SELECT COALESCE(SUM(duration_sec),0) FROM study_sessions s WHERE s.user_id=u.id AND s.study_date=?) AS today_sec,
      (SELECT COUNT(*) FROM study_sessions s WHERE s.user_id=u.id AND s.study_date=?) AS today_sessions,
      (SELECT COUNT(*) FROM plans p WHERE p.user_id=u.id AND p.scope='daily' AND p.plan_date=?) AS plan_total,
      (SELECT COUNT(*) FROM plans p WHERE p.user_id=u.id AND p.scope='daily' AND p.plan_date=? AND p.done=1) AS plan_done,
      a.status AS att_status, a.check_in AS att_checkin, a.check_out AS att_checkout
    FROM users u LEFT JOIN attendance a ON a.user_id=u.id AND a.att_date=?
    WHERE u.role='student' ORDER BY u.active DESC, today_sec DESC, u.name`, today, today, today, today, today);
  res.json({ date: today, attendStart: ATTEND_START, students });
}));

app.get('/api/admin/students/:id', auth, adminOnly, h(async (req, res) => {
  const student = await db.get("SELECT id, username, name, grade, active, created_at FROM users WHERE id=? AND role='student'", req.params.id);
  if (!student) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
  const today = dateStrKST();
  const sessions = await db.all(`SELECT s.*, sub.name AS subject_name, sub.color AS subject_color FROM study_sessions s
    LEFT JOIN subjects sub ON sub.id=s.subject_id WHERE s.user_id=? AND s.study_date=? ORDER BY s.started_at DESC`, student.id, today);
  const plans = await db.all(`SELECT p.*, sub.name AS subject_name FROM plans p LEFT JOIN subjects sub ON sub.id=p.subject_id
    WHERE p.user_id=? AND p.scope='daily' AND p.plan_date=? ORDER BY p.done, p.sort_order`, student.id, today);
  const attendance = await getAttendance(student.id, today);
  res.json({ student, sessions, plans, attendance, attendStart: ATTEND_START });
}));

app.post('/api/admin/students', auth, adminOnly, h(async (req, res) => {
  const { username, name, password, grade } = req.body || {};
  if (!username || !name || !password) return res.status(400).json({ error: '아이디, 이름, 비밀번호를 입력하세요.' });
  if (await db.get('SELECT id FROM users WHERE username=?', username)) return res.status(409).json({ error: '이미 사용 중인 아이디입니다.' });
  const info = await db.run('INSERT INTO users (username, name, password_hash, role, grade) VALUES (?,?,?,?,?)',
    username, name, bcrypt.hashSync(String(password), 10), 'student', grade || null);
  res.json(await db.get('SELECT id, username, name, grade, active FROM users WHERE id=?', info.lastInsertRowid));
}));

app.post('/api/admin/students/:id/reset-password', auth, adminOnly, h(async (req, res) => {
  const { password } = req.body || {};
  if (String(password || '').length < 4) return res.status(400).json({ error: '비밀번호는 4자 이상이어야 합니다.' });
  const st = await db.get("SELECT id FROM users WHERE id=? AND role='student'", req.params.id);
  if (!st) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
  await db.run('UPDATE users SET password_hash=? WHERE id=?', bcrypt.hashSync(String(password), 10), req.params.id);
  res.json({ ok: true });
}));

app.patch('/api/admin/students/:id', auth, adminOnly, h(async (req, res) => {
  const st = await db.get("SELECT * FROM users WHERE id=? AND role='student'", req.params.id);
  if (!st) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
  const { name, grade, active } = req.body || {};
  await db.run('UPDATE users SET name=?, grade=?, active=? WHERE id=?',
    name !== undefined ? name : st.name,
    grade !== undefined ? grade : st.grade,
    active !== undefined ? (active ? 1 : 0) : st.active,
    st.id);
  res.json(await db.get('SELECT id, username, name, grade, active FROM users WHERE id=?', st.id));
}));

/* ---------------- parent view (무인증, 토큰 기반) ---------------- */
app.get('/api/admin/students/:id/parent-link', auth, adminOnly, h(async (req, res) => {
  const st = await db.get("SELECT id, parent_token FROM users WHERE id=? AND role='student'", req.params.id);
  if (!st) return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
  let token = st.parent_token;
  if (!token || req.query.regen === '1') {
    token = crypto.randomBytes(9).toString('base64url');
    await db.run('UPDATE users SET parent_token=? WHERE id=?', token, st.id);
  }
  res.json({ token, path: '/parent.html?t=' + token });
}));

app.get('/api/parent/:token', h(async (req, res) => {
  const student = await db.get("SELECT id, name, grade FROM users WHERE parent_token=? AND role='student' AND active=1", req.params.token);
  if (!student) return res.status(404).json({ error: '유효하지 않은 링크입니다.' });
  const today = dateStrKST();
  const attendance = await getAttendance(student.id, today);
  const todaySec = (await db.get('SELECT COALESCE(SUM(duration_sec),0) s FROM study_sessions WHERE user_id=? AND study_date=?', student.id, today)).s;
  const sessions = await db.all(`SELECT s.duration_sec, s.started_at, sub.name subject_name, sub.color subject_color
    FROM study_sessions s LEFT JOIN subjects sub ON sub.id=s.subject_id WHERE s.user_id=? AND s.study_date=? ORDER BY s.started_at DESC`, student.id, today);
  const plans = await db.all("SELECT content, done FROM plans WHERE user_id=? AND scope='daily' AND plan_date=? ORDER BY done, sort_order", student.id, today);
  const monthly = await monthlyReport(student.id, today.slice(0, 7));
  res.json({ student, today, attendStart: ATTEND_START, attendEnd: ATTEND_END, attendance, todaySec, sessions, plans, monthly });
}));

// SPA fallback (parent.html served statically; exclude it and api)
app.get(/^(?!\/api|\/parent\.html).*/, (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// JSON error handler
app.use((err, req, res, next) => {
  console.error('[error]', err && err.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' });
});

db.ready.then(() => {
  app.listen(PORT, () => console.log(`▶ 자율학습 관리 앱 실행 중: http://localhost:${PORT}`));
}).catch((e) => { console.error('DB 초기화 실패:', e); process.exit(1); });
