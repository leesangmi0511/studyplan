/* ================= 자율학습 관리 앱 (스터디플랜) ================= */
'use strict';

const S = {
  token: localStorage.getItem('token') || null,
  user: null,
  subjects: [],
  view: 'home',
  timer: null,        // {subjectId, startedAt, tick}
};

/* ---------- utils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const root = $('#root');
const modalRoot = $('#modal-root');

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function pad(n) { return String(n).padStart(2, '0'); }
function clock(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return `${pad(h)}:${pad(m)}:${pad(s)}`; }
function fmtDur(sec) {
  sec = Math.floor(sec); const h = Math.floor(sec / 3600), m = Math.round(sec % 3600 / 60);
  if (h && m) return `${h}시간 ${m}분`; if (h) return `${h}시간`; if (m) return `${m}분`; return `${sec}초`;
}
function todayStr() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.className = 'toast', 2200);
}

async function api(method, path, body) {
  const res = await fetch('/api' + path, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, S.token ? { Authorization: 'Bearer ' + S.token } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null; try { data = await res.json(); } catch { }
  if (!res.ok) {
    if (res.status === 401) { logout(); }
    throw new Error((data && data.error) || '요청 처리 중 오류가 발생했습니다.');
  }
  return data;
}

function logout() { S.token = null; S.user = null; localStorage.removeItem('token'); localStorage.removeItem('timer'); render(); }

/* ---------- svg icons ---------- */
const IC = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M8 3v3m8-3v3M8 13l2 2 4-4"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10m5 10V4m5 16v-7m5 7V8"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2A3 3 0 0 1 16 11m4.5 9a4.8 4.8 0 0 0-4-4.7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.5m0 14v2.5M4.5 4.5l1.8 1.8m11.4 11.4 1.8 1.8M2.5 12H5m14 0h2.5M4.5 19.5l1.8-1.8M17.7 6.3l1.8-1.8"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9.5h18"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>',
};

/* ================= AUTH ================= */
function renderAuth(mode = 'login') {
  root.innerHTML = `
  <div class="auth"><div class="auth-card">
    <div class="auth-logo">📚</div>
    <h1>스터디플랜</h1>
    <div class="sub">자율학습 시간·계획 관리</div>
    <div class="card">
      <form id="authForm">
        ${mode === 'signup' ? `
        <div class="field"><label>이름</label><input class="input" name="name" placeholder="홍길동" required></div>
        <div class="field"><label>학년 (선택)</label><input class="input" name="grade" placeholder="예: 고2"></div>` : ''}
        <div class="field"><label>아이디</label><input class="input" name="username" placeholder="아이디" autocapitalize="off" autocomplete="username" required></div>
        <div class="field"><label>비밀번호</label><input class="input" type="password" name="password" placeholder="비밀번호" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" required></div>
        <button class="btn primary block" type="submit">${mode === 'signup' ? '가입하기' : '로그인'}</button>
      </form>
      <div class="switch">
        ${mode === 'signup'
      ? '이미 계정이 있나요? <button id="toLogin">로그인</button>'
      : '학생이신가요? <button id="toSignup">회원가입</button>'}
      </div>
    </div>
    ${mode === 'login' ? '<div class="subtitle" style="text-align:center;margin-top:14px">관리자 최초 계정 · 아이디 <b>admin</b> / 비밀번호 <b>admin1234</b></div>' : ''}
  </div></div>`;

  $('#authForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const path = mode === 'signup' ? '/register' : '/login';
      const payload = Object.fromEntries(f.entries());
      const data = await api('POST', path, payload);
      S.token = data.token; S.user = data.user; localStorage.setItem('token', S.token);
      await boot();
    } catch (err) { toast(err.message, true); btn.disabled = false; }
  };
  const a = $('#toSignup'), b = $('#toLogin');
  if (a) a.onclick = () => renderAuth('signup');
  if (b) b.onclick = () => renderAuth('login');
}

/* ================= SHELL ================= */
function shell(body, nav) {
  const u = S.user;
  const initial = (u.name || '?').slice(0, 1);
  root.innerHTML = `
    <div class="app">
      <div class="topbar">
        <div class="brand"><div class="logo">📚</div><span>스터디플랜</span></div>
        <div class="who">
          <span class="tag ${u.role === 'admin' ? 'admin' : ''}">${u.role === 'admin' ? '관리자' : '학생'}</span>
          <div class="avatar">${esc(initial)}</div>
        </div>
      </div>
      <div id="body">${body}</div>
    </div>
    <div class="nav"><div class="nav-inner">${nav}</div></div>`;
}
function navBtn(key, label, icon) {
  return `<button class="nav-btn ${S.view === key ? 'active' : ''}" data-view="${key}">${icon}<span>${label}</span></button>`;
}
function bindNav() {
  root.querySelectorAll('.nav-btn').forEach(b => b.onclick = () => { S.view = b.dataset.view; render(); });
}

/* ================= STUDENT ================= */
async function renderStudent() {
  const nav = navBtn('home', '홈', IC.home) + navBtn('plan', '계획', IC.plan) + navBtn('stats', '통계', IC.stats) + navBtn('settings', '설정', IC.gear);
  shell('<div class="empty">불러오는 중…</div>', nav);
  bindNav();
  const body = $('#body');
  try {
    if (S.view === 'home') await viewHome(body);
    else if (S.view === 'plan') await viewPlan(body);
    else if (S.view === 'stats') await viewStats(body);
    else if (S.view === 'settings') viewSettings(body);
  } catch (e) { body.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
}

/* ----- HOME: timer + today ----- */
async function viewHome(body) {
  const [summary, sessions, att, cfg] = await Promise.all([
    api('GET', '/stats/summary'),
    api('GET', '/sessions?date=' + todayStr()),
    api('GET', '/attendance/today'),
    api('GET', '/config'),
  ]);
  const chips = S.subjects.map(s =>
    `<button class="chip" data-sid="${s.id}" style="--c:${s.color}">${esc(s.name)}</button>`).join('');
  body.innerHTML = `
    <div id="attCard"></div>
    <div class="tiles">
      <div class="tile"><div class="k">오늘 순공부</div><div class="v" id="tileToday">${fmtDur(summary.todaySec)}</div></div>
      <div class="tile"><div class="k">이번주 누적</div><div class="v">${fmtDur(summary.weekSec)}</div></div>
      <div class="tile"><div class="k">오늘 기록</div><div class="v">${sessions.length}<small> 회</small></div></div>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="timer-wrap">
        <div class="subject-chips" id="chips">${chips}</div>
        <div class="timer-time" id="tt">00:00:00</div>
        <div class="timer-sub" id="ts">과목을 선택하고 시작하세요</div>
        <div class="timer-controls" id="tc"></div>
      </div>
    </div>
    <div class="card">
      <div class="section-title">오늘의 공부 기록
        <button class="btn sm ghost" id="manualBtn">${IC.plus}<span>직접 추가</span></button>
      </div>
      <div class="list" id="todayList"></div>
    </div>`;

  // chips
  const chipEls = body.querySelectorAll('.chip');
  chipEls.forEach(c => {
    c.style.setProperty('--c', c.style.getPropertyValue('--c'));
    c.onclick = () => selectSubject(Number(c.dataset.sid));
  });
  restoreTimer();
  renderTimerControls();
  paintTodayList(sessions);
  $('#manualBtn').onclick = () => openManualModal();
  paintAttendance(att, cfg);
}

/* ----- attendance card (student) ----- */
const ATT_LABEL = { present: '정상 등원', late: '지각', absent: '결석', excused: '사유결석' };
const ATT_COLOR = { present: '#10b981', late: '#f59e0b', absent: '#ef4444', excused: '#8b5cf6' };
function hhmm(ms) { return ms ? new Date(ms).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' }) : '—'; }
function paintAttendance(att, cfg) {
  const el = $('#attCard'); if (!el) return;
  const inDone = att && att.check_in, outDone = att && att.check_out;
  const st = att ? att.status : null;
  el.innerHTML = `
    <div class="card" style="margin-bottom:14px">
      <div class="section-title">오늘 출석 · 운영 ${cfg.attendStart}~${cfg.attendEnd}
        ${st ? `<span class="pill" style="background:${ATT_COLOR[st]}22;color:${ATT_COLOR[st]}">${ATT_LABEL[st]}</span>` : ''}
      </div>
      <div class="att-grid">
        <div class="att-slot ${inDone ? 'on' : ''}">
          <div class="k">등원</div><div class="v">${hhmm(att && att.check_in)}</div>
          <button class="btn sm ${inDone ? 'ghost' : 'green'}" id="ciBtn" ${inDone ? 'disabled' : ''}>${inDone ? '완료' : '등원하기'}</button>
        </div>
        <div class="att-slot ${outDone ? 'on' : ''}">
          <div class="k">하원</div><div class="v">${hhmm(att && att.check_out)}</div>
          <button class="btn sm ${outDone ? 'ghost' : (inDone ? 'primary' : '')}" id="coBtn" ${outDone || !inDone ? 'disabled' : ''}>${outDone ? '완료' : '하원하기'}</button>
        </div>
      </div>
    </div>`;
  const ci = $('#ciBtn'), co = $('#coBtn');
  if (ci && !inDone) ci.onclick = async () => { try { await api('POST', '/attendance/checkin', {}); toast('등원 체크 완료! 오늘도 화이팅 💪'); render(); } catch (e) { toast(e.message, true); } };
  if (co && inDone && !outDone) co.onclick = async () => { try { await api('POST', '/attendance/checkout', {}); toast('하원 체크 완료! 수고했어요 👏'); render(); } catch (e) { toast(e.message, true); } };
}

function selectSubject(sid) {
  if (S.timer) { toast('타이머 진행 중에는 과목을 바꿀 수 없어요.'); return; }
  document.querySelectorAll('.chip').forEach(c => {
    const on = Number(c.dataset.sid) === sid;
    c.classList.toggle('active', on);
    c.style.background = on ? c.style.getPropertyValue('--c') : '';
    c.style.borderColor = on ? 'transparent' : '';
  });
  S._pickSubject = sid;
  const name = S.subjects.find(s => s.id === sid)?.name || '';
  $('#ts').innerHTML = `<b>${esc(name)}</b> 준비됨 · 시작을 누르세요`;
}

function renderTimerControls() {
  const tc = $('#tc'); if (!tc) return;
  if (S.timer) {
    tc.innerHTML = `<button class="btn red" id="stopBtn">■ 종료 · 저장</button>`;
    $('#stopBtn').onclick = stopTimer;
    const name = S.subjects.find(s => s.id === S.timer.subjectId)?.name || '공부';
    $('#ts').innerHTML = `<b>${esc(name)}</b> 집중 중…`;
    // mark active chip
    document.querySelectorAll('.chip').forEach(c => {
      const on = Number(c.dataset.sid) === S.timer.subjectId;
      c.classList.toggle('active', on);
      c.style.background = on ? c.style.getPropertyValue('--c') : '';
      c.style.borderColor = on ? 'transparent' : '';
      c.disabled = true; c.style.opacity = on ? '1' : '.45';
    });
  } else {
    tc.innerHTML = `<button class="btn green" id="startBtn">▶ 시작</button>`;
    $('#startBtn').onclick = startTimer;
  }
}

function startTimer() {
  const sid = S._pickSubject || (S.subjects[0] && S.subjects[0].id);
  if (!sid) { toast('과목을 먼저 선택하세요.', true); return; }
  S.timer = { subjectId: sid, startedAt: Date.now() };
  localStorage.setItem('timer', JSON.stringify({ subjectId: sid, startedAt: S.timer.startedAt }));
  tickTimer(); S.timer.tick = setInterval(tickTimer, 1000);
  renderTimerControls();
}
function tickTimer() {
  if (!S.timer) return;
  const tt = $('#tt'); if (tt) tt.textContent = clock((Date.now() - S.timer.startedAt) / 1000);
}
function restoreTimer() {
  const raw = localStorage.getItem('timer');
  if (raw && !S.timer) {
    try { const t = JSON.parse(raw); S.timer = { subjectId: t.subjectId, startedAt: t.startedAt }; } catch { }
  }
  if (S.timer) { tickTimer(); clearInterval(S.timer.tick); S.timer.tick = setInterval(tickTimer, 1000); }
}
async function stopTimer() {
  if (!S.timer) return;
  const started = S.timer.startedAt, ended = Date.now();
  const dur = Math.round((ended - started) / 1000);
  const sid = S.timer.subjectId;
  clearInterval(S.timer.tick); S.timer = null; localStorage.removeItem('timer');
  if (dur < 5) { toast('5초 미만은 저장하지 않아요.'); render(); return; }
  try {
    await api('POST', '/sessions', { subject_id: sid, started_at: started, ended_at: ended, duration_sec: dur });
    toast(`${fmtDur(dur)} 기록 완료! 👏`);
  } catch (e) { toast(e.message, true); }
  render();
}

function paintTodayList(sessions) {
  const el = $('#todayList');
  if (!sessions.length) { el.innerHTML = '<div class="empty">아직 오늘 기록이 없어요. 타이머를 시작해 보세요!</div>'; return; }
  el.innerHTML = sessions.map(s => `
    <div class="item">
      <span class="dot" style="background:${s.subject_color || '#94a3b8'}"></span>
      <div class="main"><div class="t">${esc(s.subject_name || '미지정')}</div>
        <div class="s">${new Date(s.started_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' })}${s.memo ? ' · ' + esc(s.memo) : ''}</div></div>
      <span class="dur">${fmtDur(s.duration_sec)}</span>
      <button class="iconbtn" data-del="${s.id}">${IC.trash}</button>
    </div>`).join('');
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    try { await api('DELETE', '/sessions/' + b.dataset.del); toast('삭제됨'); render(); } catch (e) { toast(e.message, true); }
  });
}

function openManualModal() {
  const opts = S.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  openModal(`
    <h3>공부 시간 직접 추가</h3>
    <div class="subtitle" style="margin-bottom:14px">타이머 없이 지난 기록을 넣을 때 사용하세요.</div>
    <form id="mf">
      <div class="field"><label>과목</label><select class="input" name="subject_id">${opts}</select></div>
      <div class="row">
        <div class="field"><label>날짜</label><input class="input" type="date" name="study_date" value="${todayStr()}"></div>
        <div class="field"><label>시간(분)</label><input class="input" type="number" name="minutes" min="1" placeholder="예: 50"></div>
      </div>
      <div class="field"><label>메모 (선택)</label><input class="input" name="memo" placeholder="예: 수학 문제집 3단원"></div>
      <div class="row"><button type="button" class="btn ghost" id="mc">취소</button><button class="btn primary" type="submit">추가</button></div>
    </form>`);
  $('#mc').onclick = closeModal;
  $('#mf').onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
    try { await api('POST', '/sessions/manual', d); closeModal(); toast('추가되었습니다'); render(); }
    catch (err) { toast(err.message, true); }
  };
}

/* ----- PLAN ----- */
async function viewPlan(body) {
  const scope = S._planScope || 'daily';
  body.innerHTML = `
    <div class="seg" style="margin-bottom:14px">
      <button class="${scope === 'daily' ? 'on' : ''}" data-scope="daily">오늘 계획</button>
      <button class="${scope === 'weekly' ? 'on' : ''}" data-scope="weekly">주간 목표</button>
    </div>
    <div class="card">
      <form id="planForm" class="row" style="margin-bottom:14px;gap:8px">
        <input class="input" name="content" placeholder="${scope === 'daily' ? '오늘 할 일을 입력하세요' : '이번주 목표를 입력하세요'}" style="flex:3" required>
        <button class="btn primary" type="submit" style="flex:0 0 auto">${IC.plus}추가</button>
      </form>
      <div class="list" id="planList"><div class="empty">불러오는 중…</div></div>
    </div>`;
  body.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => { S._planScope = b.dataset.scope; render(); });
  const plans = await api('GET', `/plans?scope=${scope}&date=${todayStr()}`);
  paintPlans(plans, scope);
  $('#planForm').onsubmit = async (e) => {
    e.preventDefault(); const content = e.target.content.value.trim(); if (!content) return;
    try { await api('POST', '/plans', { scope, plan_date: todayStr(), content }); e.target.reset(); const list = await api('GET', `/plans?scope=${scope}&date=${todayStr()}`); paintPlans(list, scope); }
    catch (err) { toast(err.message, true); }
  };
}
function paintPlans(plans, scope) {
  const el = $('#planList');
  const done = plans.filter(p => p.done).length;
  if (!plans.length) { el.innerHTML = `<div class="empty">${scope === 'daily' ? '오늘' : '이번주'} 계획을 추가해 보세요.</div>`; return; }
  el.innerHTML =
    `<div class="subtitle" style="margin-bottom:8px">달성 ${done}/${plans.length} · ${Math.round(done / plans.length * 100)}%</div>` +
    plans.map(p => `
    <div class="item ${p.done ? 'done' : ''}">
      <button class="check ${p.done ? 'on' : ''}" data-toggle="${p.id}" data-done="${p.done}">${p.done ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M5 12l4 4L19 7"/></svg>' : ''}</button>
      <div class="main"><div class="t">${esc(p.content)}</div>${p.subject_name ? `<div class="s">${esc(p.subject_name)}</div>` : ''}</div>
      <button class="iconbtn" data-delp="${p.id}">${IC.trash}</button>
    </div>`).join('');
  el.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
    try { await api('PATCH', '/plans/' + b.dataset.toggle, { done: b.dataset.done === '1' ? 0 : 1 }); const list = await api('GET', `/plans?scope=${scope}&date=${todayStr()}`); paintPlans(list, scope); }
    catch (e) { toast(e.message, true); }
  });
  el.querySelectorAll('[data-delp]').forEach(b => b.onclick = async () => {
    try { await api('DELETE', '/plans/' + b.dataset.delp); const list = await api('GET', `/plans?scope=${scope}&date=${todayStr()}`); paintPlans(list, scope); }
    catch (e) { toast(e.message, true); }
  });
}

/* ----- STATS ----- */
async function viewStats(body) {
  const mode = S._statsMode || 'weekly';
  body.innerHTML = `
    <div class="seg" style="margin-bottom:14px">
      <button class="${mode === 'weekly' ? 'on' : ''}" data-mode="weekly">주간</button>
      <button class="${mode === 'monthly' ? 'on' : ''}" data-mode="monthly">월간 리포트</button>
    </div>
    <div id="statsBody"><div class="empty">불러오는 중…</div></div>`;
  body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S._statsMode = b.dataset.mode; render(); });
  const sb = $('#statsBody');
  if (mode === 'weekly') {
    const [sm, targets] = await Promise.all([api('GET', '/stats/summary'), api('GET', '/subject-targets')]);
    sb.innerHTML = statsHtml(sm) + subjectTargetsHtml(targets);
    const eb = $('#editTargets'); if (eb) eb.onclick = () => openTargetsModal(targets);
  } else {
    const m = await api('GET', '/stats/monthly');
    sb.innerHTML = monthlyHtml(m);
  }
}

function subjectTargetsHtml(targets) {
  const active = targets.filter(t => t.weekly_min > 0 || t.week_sec > 0);
  const rows = active.length ? active.map(t => {
    const min = Math.round(t.week_sec / 60);
    const pct = t.weekly_min ? Math.min(100, Math.round(t.week_sec / 60 / t.weekly_min * 100)) : 0;
    const reached = t.weekly_min && min >= t.weekly_min;
    return `<div class="subj-row">
      <div class="top"><span>${esc(t.name)} ${reached ? '<span class="pill on" style="margin-left:4px">달성 ✓</span>' : ''}</span>
        <span class="muted">${min}분${t.weekly_min ? ` / ${t.weekly_min}분 (${pct}%)` : ' (목표 없음)'}</span></div>
      <div class="track"><div class="fill" style="width:${t.weekly_min ? pct : 0}%;background:${t.color}"></div></div>
    </div>`;
  }).join('') : '<div class="empty">과목별 목표를 설정해 보세요.</div>';
  return `<div class="card"><div class="section-title">과목별 주간 목표
      <button class="btn sm ghost" id="editTargets">${IC.gear}<span>목표 설정</span></button></div>
    <div class="subj-list">${rows}</div></div>`;
}

function openTargetsModal(targets) {
  openModal(`
    <h3>과목별 주간 목표 설정</h3>
    <div class="subtitle" style="margin-bottom:14px">과목별로 이번주 목표 공부시간(분)을 입력하세요. 0이면 목표 없음.</div>
    <form id="tf"><div class="list">${targets.map(t => `
      <div class="item"><span class="dot" style="background:${t.color}"></span>
        <div class="main"><div class="t">${esc(t.name)}</div></div>
        <input class="input" type="number" min="0" step="10" name="s_${t.subject_id}" value="${t.weekly_min || ''}" placeholder="0" style="width:110px;text-align:right"> <span class="muted" style="margin-left:6px">분</span>
      </div>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button type="button" class="btn ghost" id="tc2">취소</button><button class="btn primary" type="submit">저장</button></div>
    </form>`);
  $('#tc2').onclick = closeModal;
  $('#tf').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const arr = targets.map(t => ({ subject_id: t.subject_id, weekly_min: Number(fd.get('s_' + t.subject_id)) || 0 }));
    try { await api('PUT', '/subject-targets', { targets: arr }); closeModal(); toast('목표가 저장되었습니다'); render(); }
    catch (err) { toast(err.message, true); }
  };
}

function monthlyHtml(m) {
  const [y, mo] = m.month.split('-').map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const startDow = (first.getUTCDay() + 6) % 7; // Mon=0
  const daysIn = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const map = Object.fromEntries(m.byDay.map(d => [d.study_date, d.sec]));
  const maxSec = Math.max(1, ...m.byDay.map(d => d.sec));
  let cells = '';
  for (let i = 0; i < startDow; i++) cells += '<div class="cal-cell empty-cell"></div>';
  for (let d = 1; d <= daysIn; d++) {
    const ds = `${m.month}-${String(d).padStart(2, '0')}`;
    const sec = map[ds] || 0;
    const intensity = sec ? 0.2 + 0.8 * (sec / maxSec) : 0;
    cells += `<div class="cal-cell" title="${ds}: ${fmtDur(sec)}">
      <span class="cal-d">${d}</span>
      <span class="cal-dot" style="${sec ? `background:rgba(99,102,241,${intensity.toFixed(2)})` : 'background:transparent'}"></span></div>`;
  }
  const subjTotal = Math.max(1, m.bySubject.reduce((a, b) => a + b.sec, 0));
  const subj = m.bySubject.length ? m.bySubject.map(s => `
    <div class="subj-row"><div class="top"><span>${esc(s.name)}</span><span class="muted">${fmtDur(s.sec)}</span></div>
    <div class="track"><div class="fill" style="width:${s.sec / subjTotal * 100}%;background:${s.color}"></div></div></div>`).join('') : '<div class="empty">기록 없음</div>';
  const a = m.attendance;
  return `
    <div class="tiles" style="margin-bottom:14px">
      <div class="tile"><div class="k">이번달 총 공부</div><div class="v" style="font-size:22px">${fmtDur(m.totalSec)}</div></div>
      <div class="tile"><div class="k">학습일 / 출석일</div><div class="v" style="font-size:22px">${m.activeDays}<small> / ${m.attendDays}일</small></div></div>
      <div class="tile"><div class="k">학습일 평균</div><div class="v" style="font-size:22px">${fmtDur(m.avgPerActiveDay)}</div></div>
    </div>
    <div class="card"><div class="section-title">${mo}월 학습 달력</div>
      <div class="cal-head">${['월', '화', '수', '목', '금', '토', '일'].map(d => `<div>${d}</div>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
    </div>
    <div class="card"><div class="section-title">출결 요약</div>
      <div class="att-summary">
        <div class="asum"><div class="v" style="color:#10b981">${a.present}</div><div class="k">정상</div></div>
        <div class="asum"><div class="v" style="color:#f59e0b">${a.late}</div><div class="k">지각</div></div>
        <div class="asum"><div class="v" style="color:#ef4444">${a.absent}</div><div class="k">결석</div></div>
        <div class="asum"><div class="v" style="color:#8b5cf6">${a.excused}</div><div class="k">사유결석</div></div>
      </div>
    </div>
    <div class="card"><div class="section-title">과목별 공부시간</div><div class="subj-list">${subj}</div></div>
    <div class="card"><div class="section-title">계획 달성률</div>
      <div class="subj-row"><div class="top"><span>완료 ${m.plans.done} / ${m.plans.total}건</span><span class="muted">${m.plans.rate}%</span></div>
      <div class="track"><div class="fill" style="width:${m.plans.rate}%;background:#22d3ee"></div></div></div>
    </div>`;
}
function statsHtml(sm, title) {
  // build last 7 day map
  const days = [];
  const t = new Date(sm.today + 'T00:00:00');
  const map = Object.fromEntries(sm.byDay.map(d => [d.study_date, d.sec]));
  for (let i = 6; i >= 0; i--) {
    const d = new Date(t); d.setDate(d.getDate() - i);
    const ds = d.toISOString().slice(0, 10);
    days.push({ ds, sec: map[ds] || 0, lbl: ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] });
  }
  const max = Math.max(1, ...days.map(d => d.sec));
  const bars = days.map(d => `
    <div class="bar-col">
      <div class="val">${d.sec ? Math.round(d.sec / 60) + '분' : ''}</div>
      <div class="bar" style="height:${Math.max(3, d.sec / max * 100)}%;${d.ds === sm.today ? 'background:linear-gradient(180deg,#22d3ee,#0ea5e9)' : ''}"></div>
      <div class="lbl">${d.lbl}</div>
    </div>`).join('');
  const subjTotal = Math.max(1, sm.bySubject.reduce((a, b) => a + b.sec, 0));
  const subj = sm.bySubject.length ? sm.bySubject.map(s => `
    <div class="subj-row">
      <div class="top"><span>${esc(s.name)}</span><span class="muted">${fmtDur(s.sec)}</span></div>
      <div class="track"><div class="fill" style="width:${s.sec / subjTotal * 100}%;background:${s.color}"></div></div>
    </div>`).join('') : '<div class="empty">이번주 기록이 없어요.</div>';
  return `
    <div class="tiles" style="margin-bottom:14px">
      <div class="tile"><div class="k">오늘</div><div class="v">${fmtDur(sm.todaySec)}</div></div>
      <div class="tile"><div class="k">이번주</div><div class="v">${fmtDur(sm.weekSec)}</div></div>
      <div class="tile"><div class="k">일 평균(주)</div><div class="v">${fmtDur(sm.weekSec / 7)}</div></div>
    </div>
    <div class="card"><div class="section-title">최근 7일 공부시간</div><div class="bars">${bars}</div></div>
    <div class="card"><div class="section-title">이번주 과목별 분포</div><div class="subj-list">${subj}</div></div>`;
}

/* ----- SETTINGS ----- */
function viewSettings(body) {
  const u = S.user;
  body.innerHTML = `
    <div class="card">
      <div class="section-title">내 정보</div>
      <div class="item"><div class="main"><div class="t">${esc(u.name)} ${u.grade ? '· ' + esc(u.grade) : ''}</div><div class="s">아이디 ${esc(u.username || '')}</div></div></div>
    </div>
    <div class="card">
      <div class="section-title">비밀번호 변경</div>
      <form id="pwForm">
        <div class="field"><label>현재 비밀번호</label><input class="input" type="password" name="current" required></div>
        <div class="field"><label>새 비밀번호</label><input class="input" type="password" name="next" required></div>
        <button class="btn primary" type="submit">변경하기</button>
      </form>
    </div>
    <div class="card"><button class="btn block red" id="logoutBtn">로그아웃</button></div>`;
  $('#logoutBtn').onclick = logout;
  $('#pwForm').onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
    try { await api('POST', '/me/password', d); toast('비밀번호가 변경되었습니다'); e.target.reset(); }
    catch (err) { toast(err.message, true); }
  };
}

/* ================= ADMIN ================= */
async function renderAdmin() {
  const nav = navBtn('adm_students', '학생현황', IC.people) + navBtn('adm_accounts', '계정관리', IC.card) + navBtn('settings', '설정', IC.gear);
  shell('<div class="empty">불러오는 중…</div>', nav);
  bindNav();
  const body = $('#body');
  try {
    if (S.view === 'settings') viewSettings(body);
    else if (S.view === 'adm_accounts') await admAccounts(body);
    else await admStudents(body);
  } catch (e) { body.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
}

async function admStudents(body) {
  const { date, students } = await api('GET', '/admin/students');
  const active = studentsFilterActive(students);
  const studying = active.filter(s => s.today_sessions > 0).length;
  const attended = active.filter(s => s.att_checkin).length;
  const totalSec = active.reduce((a, b) => a + b.today_sec, 0);
  body.innerHTML = `
    <div class="tiles" style="margin-bottom:14px">
      <div class="tile"><div class="k">등록 학생</div><div class="v">${active.length}<small> 명</small></div></div>
      <div class="tile"><div class="k">오늘 등원</div><div class="v">${attended}<small> / ${active.length}명</small></div></div>
      <div class="tile"><div class="k">전체 순공부</div><div class="v">${fmtDur(totalSec)}</div></div>
    </div>
    <div class="card">
      <div class="section-title">학생 현황 · ${date}</div>
      <div class="list" id="stList"></div>
    </div>`;
  const el = $('#stList');
  if (!students.length) { el.innerHTML = '<div class="empty">등록된 학생이 없습니다. 계정관리에서 추가하세요.</div>'; return; }
  el.innerHTML = students.map(s => {
    const rate = s.plan_total ? Math.round(s.plan_done / s.plan_total * 100) : null;
    const st = s.att_status;
    const attPill = st ? `<span class="pill" style="background:${ATT_COLOR[st]}22;color:${ATT_COLOR[st]}">${ATT_LABEL[st]}${s.att_checkin ? ' ' + hhmm(s.att_checkin) : ''}</span>` : '<span class="pill off">미등원</span>';
    return `
    <div class="item tablink" data-sid="${s.id}" style="cursor:pointer;${s.active ? '' : 'opacity:.5'}">
      <span class="dot" style="background:${s.att_checkin ? (st === 'late' ? '#f59e0b' : '#10b981') : '#4b5170'}"></span>
      <div class="main"><div class="t">${esc(s.name)} ${s.grade ? `<span class="muted" style="font-weight:400">${esc(s.grade)}</span>` : ''} ${attPill}</div>
        <div class="s">계획 ${s.plan_done}/${s.plan_total}${rate !== null ? ` (${rate}%)` : ''} · 기록 ${s.today_sessions}회</div></div>
      <span class="dur">${fmtDur(s.today_sec)}</span>
    </div>`;
  }).join('');
  el.querySelectorAll('[data-sid]').forEach(b => b.onclick = () => openStudentDetail(Number(b.dataset.sid)));
}
function studentsFilterActive(students) { return students.filter(s => s.active); }

async function openStudentDetail(id) {
  try {
    const [detail, sm] = await Promise.all([
      api('GET', '/admin/students/' + id),
      api('GET', '/stats/summary?user_id=' + id),
    ]);
    const { student, sessions, plans, attendance } = detail;
    const totalToday = sessions.reduce((a, b) => a + b.duration_sec, 0);
    const doneP = plans.filter(p => p.done).length;
    const st = attendance ? attendance.status : null;
    openModal(`
      <button class="iconbtn close" id="mx" style="font-size:16px">✕</button>
      <h3>${esc(student.name)} ${student.grade ? '· ' + esc(student.grade) : ''}</h3>
      <div class="subtitle" style="margin-bottom:14px">아이디 ${esc(student.username)}</div>
      <div class="tiles" style="margin-bottom:14px">
        <div class="tile"><div class="k">오늘</div><div class="v" style="font-size:20px">${fmtDur(totalToday)}</div></div>
        <div class="tile"><div class="k">이번주</div><div class="v" style="font-size:20px">${fmtDur(sm.weekSec)}</div></div>
        <div class="tile"><div class="k">오늘 계획</div><div class="v" style="font-size:20px">${doneP}/${plans.length}</div></div>
      </div>

      <div class="section-title">오늘 출결
        ${st ? `<span class="pill" style="background:${ATT_COLOR[st]}22;color:${ATT_COLOR[st]}">${ATT_LABEL[st]}</span>` : '<span class="pill off">미등원</span>'}
      </div>
      <div class="item" style="margin-bottom:14px">
        <div class="main"><div class="t">등원 ${hhmm(attendance && attendance.check_in)} · 하원 ${hhmm(attendance && attendance.check_out)}</div>
        ${attendance && attendance.note ? `<div class="s">메모: ${esc(attendance.note)}</div>` : ''}</div>
        <button class="btn sm ghost" id="editAtt">출결 수정</button>
      </div>

      <div class="section-title">오늘 공부 기록</div>
      <div class="list" style="margin-bottom:14px">${sessions.length ? sessions.map(s => `
        <div class="item"><span class="dot" style="background:${s.subject_color || '#94a3b8'}"></span>
        <div class="main"><div class="t">${esc(s.subject_name || '미지정')}</div>
        <div class="s">${hhmm(s.started_at)}</div></div>
        <span class="dur">${fmtDur(s.duration_sec)}</span></div>`).join('') : '<div class="empty">기록 없음</div>'}</div>

      <div class="section-title">오늘 계획</div>
      <div class="list" style="margin-bottom:16px">${plans.length ? plans.map(p => `
        <div class="item ${p.done ? 'done' : ''}"><span class="pill ${p.done ? 'on' : 'off'}">${p.done ? '완료' : '진행'}</span>
        <div class="main"><div class="t">${esc(p.content)}</div></div></div>`).join('') : '<div class="empty">계획 없음</div>'}</div>

      <div class="section-title">리포트 · 학부모</div>
      <div class="row" style="margin-bottom:8px">
        <button class="btn sm" id="monthlyBtn">📊 월간 리포트</button>
        <button class="btn sm" id="targetBtn">🎯 과목목표</button>
      </div>
      <div class="row" style="margin-bottom:16px">
        <button class="btn sm" id="parentBtn">🔗 학부모 링크</button>
        <button class="btn sm primary" id="notifBtn">💬 알림 문구 복사</button>
      </div>

      <div class="section-title">계정 관리</div>
      <div class="row">
        <button class="btn ghost" id="resetPw">비밀번호 초기화</button>
        <button class="btn ${student.active ? 'red' : 'green'}" id="toggleActive">${student.active ? '계정 비활성화' : '계정 활성화'}</button>
      </div>`);
    $('#mx').onclick = closeModal;
    $('#editAtt').onclick = () => openAttendanceModal(student, attendance);
    $('#monthlyBtn').onclick = () => openMonthlyModal(student);
    $('#targetBtn').onclick = async () => {
      const targets = await api('GET', '/subject-targets?user_id=' + id);
      openTargetsModalFor(student, targets);
    };
    $('#parentBtn').onclick = async () => {
      try {
        const pl = await api('GET', '/admin/students/' + id + '/parent-link');
        const url = location.origin + pl.path;
        openModal(`<button class="iconbtn close" id="mx2" style="font-size:16px">✕</button>
          <h3>학부모 열람 링크</h3>
          <div class="subtitle" style="margin-bottom:12px">${esc(student.name)} 학생의 리포트를 학부모가 로그인 없이 볼 수 있는 링크입니다.</div>
          <div class="field"><textarea class="input" id="plink" rows="2" readonly>${esc(url)}</textarea></div>
          <div class="row"><button class="btn ghost" id="mx3">닫기</button><button class="btn primary" id="copyLink">링크 복사</button></div>`);
        $('#mx2').onclick = () => openStudentDetail(id); $('#mx3').onclick = () => openStudentDetail(id);
        $('#copyLink').onclick = () => copyText(url, '링크가 복사되었습니다');
      } catch (e) { toast(e.message, true); }
    };
    $('#notifBtn').onclick = () => {
      const dateK = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' }).format(new Date());
      const stTxt = st ? ATT_LABEL[st] : '미등원';
      const txt =
`[스터디플랜] ${student.name} 학생 · ${dateK}
· 출결: ${stTxt}${attendance && attendance.check_in ? ` (등원 ${hhmm(attendance.check_in)}${attendance.check_out ? `, 하원 ${hhmm(attendance.check_out)}` : ''})` : ''}
· 오늘 공부: ${fmtDur(totalToday)}
· 오늘 계획: ${doneP}/${plans.length} 완료
· 이번주 누적: ${fmtDur(sm.weekSec)}`;
      copyText(txt, '알림 문구가 복사되었습니다');
    };
    $('#resetPw').onclick = async () => {
      const pw = prompt('새 비밀번호를 입력하세요 (4자 이상)');
      if (!pw) return;
      try { await api('POST', `/admin/students/${id}/reset-password`, { password: pw }); toast('비밀번호가 초기화되었습니다'); }
      catch (e) { toast(e.message, true); }
    };
    $('#toggleActive').onclick = async () => {
      try { await api('PATCH', '/admin/students/' + id, { active: student.active ? 0 : 1 }); closeModal(); toast('변경되었습니다'); render(); }
      catch (e) { toast(e.message, true); }
    };
  } catch (e) { toast(e.message, true); }
}

function openAttendanceModal(student, att) {
  const timeVal = (ms) => ms ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)) : '';
  const st = att ? att.status : 'present';
  const opt = (v, l) => `<option value="${v}" ${st === v ? 'selected' : ''}>${l}</option>`;
  openModal(`
    <button class="iconbtn close" id="ax" style="font-size:16px">✕</button>
    <h3>${esc(student.name)} · 출결 수정</h3>
    <div class="subtitle" style="margin-bottom:14px">${todayStr()}</div>
    <form id="af">
      <div class="field"><label>상태</label><select class="input" name="status">
        ${opt('present', '정상 등원')}${opt('late', '지각')}${opt('absent', '결석')}${opt('excused', '사유결석')}
      </select></div>
      <div class="row">
        <div class="field"><label>등원 시각</label><input class="input" type="time" name="check_in_time" value="${timeVal(att && att.check_in)}"></div>
        <div class="field"><label>하원 시각</label><input class="input" type="time" name="check_out_time" value="${timeVal(att && att.check_out)}"></div>
      </div>
      <div class="field"><label>메모 (선택)</label><input class="input" name="note" value="${att && att.note ? esc(att.note) : ''}" placeholder="예: 병원 방문"></div>
      <div class="row"><button type="button" class="btn ghost" id="ax2">취소</button><button class="btn primary" type="submit">저장</button></div>
    </form>`);
  $('#ax').onclick = () => openStudentDetail(student.id);
  $('#ax2').onclick = () => openStudentDetail(student.id);
  $('#af').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    try { await api('POST', '/admin/attendance', Object.assign({ user_id: student.id, date: todayStr() }, d)); toast('출결이 저장되었습니다'); openStudentDetail(student.id); render(); }
    catch (err) { toast(err.message, true); }
  };
}

function openTargetsModalFor(student, targets) {
  openModal(`
    <button class="iconbtn close" id="tx" style="font-size:16px">✕</button>
    <h3>${esc(student.name)} · 과목별 주간 목표</h3>
    <div class="subtitle" style="margin-bottom:14px">과목별 이번주 목표 공부시간(분). 0이면 목표 없음.</div>
    <form id="tf3"><div class="list">${targets.map(t => `
      <div class="item"><span class="dot" style="background:${t.color}"></span>
        <div class="main"><div class="t">${esc(t.name)}</div><div class="s">현재 ${Math.round(t.week_sec / 60)}분</div></div>
        <input class="input" type="number" min="0" step="10" name="s_${t.subject_id}" value="${t.weekly_min || ''}" placeholder="0" style="width:100px;text-align:right"><span class="muted" style="margin-left:6px">분</span>
      </div>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button type="button" class="btn ghost" id="tx2">취소</button><button class="btn primary" type="submit">저장</button></div>
    </form>`);
  $('#tx').onclick = () => openStudentDetail(student.id); $('#tx2').onclick = () => openStudentDetail(student.id);
  $('#tf3').onsubmit = async (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    const arr = targets.map(t => ({ subject_id: t.subject_id, weekly_min: Number(fd.get('s_' + t.subject_id)) || 0 }));
    try { await api('PUT', '/subject-targets', { user_id: student.id, targets: arr }); toast('목표가 저장되었습니다'); openStudentDetail(student.id); }
    catch (err) { toast(err.message, true); }
  };
}

async function openMonthlyModal(student) {
  try {
    const m = await api('GET', '/stats/monthly?user_id=' + student.id);
    openModal(`<button class="iconbtn close" id="mmx" style="font-size:16px">✕</button>
      <h3>${esc(student.name)} · 월간 리포트</h3>
      <div class="subtitle" style="margin-bottom:14px">${m.month}</div>
      ${monthlyHtml(m)}
      <div class="row" style="margin-top:6px"><button class="btn ghost block" id="mmx2">닫기</button></div>`);
    $('#mmx').onclick = () => openStudentDetail(student.id);
    $('#mmx2').onclick = () => openStudentDetail(student.id);
  } catch (e) { toast(e.message, true); }
}

function copyText(text, okMsg) {
  const done = () => toast(okMsg || '복사되었습니다');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch { toast('복사에 실패했어요. 길게 눌러 복사해 주세요.', true); }
  document.body.removeChild(ta);
}

async function admAccounts(body) {
  const { students } = await api('GET', '/admin/students');
  body.innerHTML = `
    <div class="card">
      <div class="section-title">학생 계정 추가</div>
      <form id="addForm">
        <div class="row"><div class="field"><label>이름</label><input class="input" name="name" required></div>
          <div class="field"><label>학년</label><input class="input" name="grade" placeholder="예: 고1"></div></div>
        <div class="row"><div class="field"><label>아이디</label><input class="input" name="username" autocapitalize="off" required></div>
          <div class="field"><label>초기 비밀번호</label><input class="input" name="password" required></div></div>
        <button class="btn primary block" type="submit">${IC.plus}학생 추가</button>
      </form>
    </div>
    <div class="card">
      <div class="section-title">등록된 학생 (${students.length}명)</div>
      <div class="list">${students.length ? students.map(s => `
        <div class="item tablink" data-sid="${s.id}" style="cursor:pointer;${s.active ? '' : 'opacity:.5'}">
          <div class="main"><div class="t">${esc(s.name)} ${s.grade ? `<span class="muted">${esc(s.grade)}</span>` : ''}</div>
          <div class="s">아이디 ${esc(s.username)}</div></div>
          <span class="pill ${s.active ? 'on' : 'off'}">${s.active ? '활성' : '비활성'}</span>
        </div>`).join('') : '<div class="empty">아직 학생이 없습니다.</div>'}</div>
    </div>`;
  $('#addForm').onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
    try { await api('POST', '/admin/students', d); toast(`${d.name} 학생이 추가되었습니다`); render(); }
    catch (err) { toast(err.message, true); }
  };
  body.querySelectorAll('[data-sid]').forEach(b => b.onclick = () => openStudentDetail(Number(b.dataset.sid)));
}

/* ================= MODAL ================= */
function openModal(html) {
  modalRoot.innerHTML = `<div class="modal-bg"><div class="modal" style="position:relative">${html}</div></div>`;
  modalRoot.querySelector('.modal-bg').onclick = (e) => { if (e.target.classList.contains('modal-bg')) closeModal(); };
}
function closeModal() { modalRoot.innerHTML = ''; }

/* ================= ROUTER ================= */
function render() {
  if (!S.user) return renderAuth('login');
  if (S.user.role === 'admin') {
    if (!S.view.startsWith('adm_') && S.view !== 'settings') S.view = 'adm_students';
    return renderAdmin();
  }
  if (S.view.startsWith('adm_')) S.view = 'home';
  return renderStudent();
}

async function boot() {
  try {
    if (S.token && !S.user) { const me = await api('GET', '/me'); S.user = me.user; }
    if (S.user) S.subjects = await api('GET', '/subjects');
    if (!S.view || (S.user && S.user.role === 'admin' && !S.view.startsWith('adm_') && S.view !== 'settings')) S.view = S.user.role === 'admin' ? 'adm_students' : 'home';
  } catch { logout(); return; }
  render();
}

boot();
