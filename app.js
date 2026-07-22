:root{
  --bg:#0f1222; --bg2:#171a2e; --card:#1c2038; --card2:#242946;
  --line:#2e3358; --text:#eef0fb; --muted:#9aa0c7; --muted2:#6b6f9c;
  --brand:#6366f1; --brand2:#8b5cf6; --accent:#22d3ee;
  --green:#10b981; --amber:#f59e0b; --red:#ef4444;
  --radius:16px; --shadow:0 10px 30px rgba(0,0,0,.35);
  font-synthesis:none;
}
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{
  font-family:"Pretendard","Apple SD Gothic Neo",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Malgun Gothic",sans-serif;
  background:radial-gradient(1200px 600px at 80% -10%,#20244a 0%,transparent 60%),
             radial-gradient(900px 500px at -10% 10%,#1a1d3a 0%,transparent 55%),var(--bg);
  color:var(--text);-webkit-font-smoothing:antialiased;line-height:1.45;
}
button{font-family:inherit;cursor:pointer;border:none;background:none;color:inherit}
input,select,textarea{font-family:inherit;font-size:15px}
a{color:var(--accent);text-decoration:none}
.hidden{display:none !important}

/* ---------- layout ---------- */
.app{max-width:960px;margin:0 auto;padding:0 16px 120px;min-height:100vh}
.topbar{display:flex;align-items:center;justify-content:space-between;padding:18px 4px 8px;position:sticky;top:0;background:linear-gradient(var(--bg),rgba(15,18,34,.85));backdrop-filter:blur(8px);z-index:20}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px;letter-spacing:-.02em}
.brand .logo{width:32px;height:32px;border-radius:10px;background:linear-gradient(135deg,var(--brand),var(--brand2));display:grid;place-items:center;font-size:18px;box-shadow:0 6px 16px rgba(99,102,241,.45)}
.who{display:flex;align-items:center;gap:10px;font-size:14px;color:var(--muted)}
.who .avatar{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#3b3f6d,#2a2e52);display:grid;place-items:center;font-weight:700;color:#fff;font-size:14px}
.tag{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(99,102,241,.2);color:#c7c9ff;border:1px solid rgba(99,102,241,.35)}
.tag.admin{background:rgba(34,211,238,.15);color:#a5f3fc;border-color:rgba(34,211,238,.35)}

/* ---------- cards ---------- */
.card{background:linear-gradient(180deg,var(--card),var(--bg2));border:1px solid var(--line);border-radius:var(--radius);padding:18px;box-shadow:var(--shadow)}
.card+.card{margin-top:14px}
.section-title{font-size:13px;font-weight:700;color:var(--muted);text-transform:none;letter-spacing:.01em;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between}
.grid{display:grid;gap:14px}
.grid.cols2{grid-template-columns:1fr 1fr}
@media(max-width:620px){.grid.cols2{grid-template-columns:1fr}}

/* ---------- stat tiles ---------- */
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
@media(max-width:620px){.tiles{grid-template-columns:1fr 1fr}}
.tile{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:14px;padding:14px}
.tile .k{font-size:12px;color:var(--muted)}
.tile .v{font-size:26px;font-weight:800;letter-spacing:-.02em;margin-top:4px}
.tile .v small{font-size:14px;color:var(--muted);font-weight:600}

/* ---------- timer ---------- */
.timer-wrap{text-align:center;padding:8px 0 4px}
.timer-time{font-variant-numeric:tabular-nums;font-size:56px;font-weight:800;letter-spacing:.01em;margin:6px 0 2px}
.timer-sub{color:var(--muted);font-size:14px;margin-bottom:16px}
.timer-sub b{color:var(--text)}
.subject-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:16px}
.chip{padding:8px 14px;border-radius:999px;border:1.5px solid var(--line);background:var(--card2);font-size:14px;font-weight:600;color:var(--muted);transition:.15s}
.chip.active{color:#fff;border-color:transparent}
.chip:hover{color:var(--text)}
.timer-controls{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}

/* ---------- buttons ---------- */
.btn{padding:11px 18px;border-radius:12px;font-weight:700;font-size:15px;background:var(--card2);border:1px solid var(--line);color:var(--text);transition:.15s;display:inline-flex;align-items:center;gap:8px;justify-content:center;white-space:nowrap}
.btn svg{width:16px;height:16px;flex:none}
.btn:hover{border-color:#414madjust;filter:brightness(1.08)}
.btn.primary{background:linear-gradient(135deg,var(--brand),var(--brand2));border:none;box-shadow:0 8px 20px rgba(99,102,241,.4)}
.btn.green{background:linear-gradient(135deg,#10b981,#059669);border:none}
.btn.red{background:linear-gradient(135deg,#ef4444,#dc2626);border:none}
.btn.ghost{background:transparent}
.btn.sm{padding:7px 12px;font-size:13px;border-radius:10px}
.btn.block{width:100%}
.btn:disabled{opacity:.5;cursor:not-allowed}

/* ---------- forms ---------- */
.field{margin-bottom:12px}
.field label{display:block;font-size:13px;color:var(--muted);margin-bottom:6px;font-weight:600}
.input,select.input,textarea.input{width:100%;padding:12px 14px;border-radius:12px;background:var(--bg2);border:1px solid var(--line);color:var(--text);outline:none;transition:.15s}
.input:focus{border-color:var(--brand);box-shadow:0 0 0 3px rgba(99,102,241,.2)}
.row{display:flex;gap:10px}
.row>*{flex:1}

/* ---------- lists ---------- */
.list{display:flex;flex-direction:column;gap:8px}
.item{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card2)}
.item .dot{width:10px;height:10px;border-radius:50%;flex:none}
.item .main{flex:1;min-width:0}
.item .main .t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.item .main .s{font-size:12px;color:var(--muted)}
.item .dur{font-variant-numeric:tabular-nums;font-weight:700;color:var(--accent)}
.item.done .t{text-decoration:line-through;color:var(--muted)}
.check{width:24px;height:24px;border-radius:7px;border:2px solid var(--line);background:transparent;display:grid;place-items:center;flex:none;transition:.15s}
.check.on{background:var(--green);border-color:var(--green)}
.iconbtn{width:32px;height:32px;border-radius:9px;display:grid;place-items:center;color:var(--muted2);flex:none}
.iconbtn:hover{background:rgba(255,255,255,.06);color:var(--text)}
.empty{text-align:center;color:var(--muted2);padding:26px 10px;font-size:14px}

/* ---------- charts ---------- */
.bars{display:flex;align-items:flex-end;gap:8px;height:150px;padding-top:8px}
.bar-col{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end}
.bar{width:100%;max-width:34px;border-radius:8px 8px 4px 4px;background:linear-gradient(180deg,var(--brand),var(--brand2));min-height:3px;transition:height .4s ease}
.bar-col .lbl{font-size:11px;color:var(--muted)}
.bar-col .val{font-size:11px;color:var(--muted2);font-variant-numeric:tabular-nums}
.subj-list{display:flex;flex-direction:column;gap:10px}
.subj-row .top{display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px}
.subj-row .track{height:9px;border-radius:999px;background:var(--bg2);overflow:hidden}
.subj-row .fill{height:100%;border-radius:999px}

/* ---------- bottom nav ---------- */
.nav{position:fixed;left:0;right:0;bottom:0;z-index:30;display:flex;justify-content:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom))}
.nav-inner{display:flex;gap:4px;background:rgba(28,32,56,.92);backdrop-filter:blur(12px);border:1px solid var(--line);border-radius:18px;padding:6px;box-shadow:var(--shadow);width:100%;max-width:520px}
.nav-btn{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;border-radius:12px;color:var(--muted2);font-size:11px;font-weight:600}
.nav-btn.active{color:#fff;background:linear-gradient(135deg,rgba(99,102,241,.25),rgba(139,92,246,.2))}
.nav-btn svg{width:22px;height:22px}

/* ---------- auth ---------- */
.auth{min-height:100vh;display:grid;place-items:center;padding:24px}
.auth-card{width:100%;max-width:400px}
.auth-logo{width:60px;height:60px;border-radius:18px;background:linear-gradient(135deg,var(--brand),var(--brand2));display:grid;place-items:center;font-size:30px;margin:0 auto 16px;box-shadow:0 10px 30px rgba(99,102,241,.5)}
.auth h1{text-align:center;font-size:22px;font-weight:800;letter-spacing:-.02em}
.auth .sub{text-align:center;color:var(--muted);font-size:14px;margin:6px 0 22px}
.switch{text-align:center;margin-top:16px;font-size:14px;color:var(--muted)}
.switch button{color:var(--accent);font-weight:700}

/* ---------- modal ---------- */
.modal-bg{position:fixed;inset:0;background:rgba(6,8,18,.7);backdrop-filter:blur(4px);z-index:50;display:grid;place-items:center;padding:16px}
.modal{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px;box-shadow:var(--shadow)}
.modal h3{font-size:18px;font-weight:800;margin-bottom:4px}
.modal .close{position:absolute;top:14px;right:14px}

/* ---------- toast ---------- */
.toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:#111427;border:1px solid var(--line);color:var(--text);padding:11px 18px;border-radius:12px;font-size:14px;font-weight:600;box-shadow:var(--shadow);z-index:80;opacity:0;transition:.25s;pointer-events:none}
.toast.show{opacity:1;bottom:110px}
.toast.err{border-color:rgba(239,68,68,.5);background:#2a1420}

/* ---------- misc ---------- */
.seg{display:flex;background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:4px;gap:4px}
.seg button{flex:1;padding:8px;border-radius:9px;font-weight:700;font-size:14px;color:var(--muted)}
.seg button.on{background:var(--brand);color:#fff}
.subtitle{font-size:12px;color:var(--muted2);margin-top:2px}
.pill{font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px}
.pill.on{background:rgba(16,185,129,.18);color:#6ee7b7}
.pill.off{background:rgba(107,114,140,.2);color:var(--muted)}
.tablink{cursor:pointer}
.muted{color:var(--muted)}
.right{text-align:right}

/* attendance card */
.att-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.att-slot{border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;background:var(--card2)}
.att-slot.on{border-color:rgba(16,185,129,.4);background:linear-gradient(180deg,rgba(16,185,129,.08),var(--card2))}
.att-slot .k{font-size:12px;color:var(--muted)}
.att-slot .v{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;margin:2px 0 10px}
.att-slot .btn{width:100%}

/* monthly calendar */
.cal-head{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:6px}
.cal-head div{text-align:center;font-size:11px;color:var(--muted2)}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.cal-cell{aspect-ratio:1;border-radius:8px;background:var(--bg2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;position:relative}
.cal-cell.empty-cell{background:transparent}
.cal-cell .cal-d{font-size:11px;color:var(--muted)}
.cal-cell .cal-dot{width:16px;height:6px;border-radius:3px}

/* attendance summary */
.att-summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.asum{text-align:center;border:1px solid var(--line);border-radius:12px;padding:12px 6px;background:var(--card2)}
.asum .v{font-size:24px;font-weight:800}
.asum .k{font-size:12px;color:var(--muted);margin-top:2px}
