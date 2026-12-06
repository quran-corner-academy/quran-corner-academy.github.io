/* ===== بوابة المعلمات ===== */
const sb = supabase.createClient(QC.url, QC.key);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const NAMES = ['حسناء', 'أمل', 'أسماء', 'نهلة', 'نبيلة'];
let NAME = sessionStorage.getItem('qc_t_name') || '';
let PIN = sessionStorage.getItem('qc_t_pin') || '';
let S = null;
let modalOpen = false;
let pending = false;
let channel = null;

const nf = n => new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(Number(n) || 0);
const iso = s => '\u2066' + s + '\u2069';
const egp = n => iso(nf(Math.round(Number(n) || 0))) + ' ج.م';

function toast(msg, kind = '') {
  const d = document.createElement('div');
  d.className = 'toast ' + kind; d.textContent = msg;
  $('#toastRoot').appendChild(d);
  setTimeout(() => d.remove(), 2600);
}
async function rpc(fn, args) {
  const {data, error} = await sb.rpc(fn, args);
  if (error) throw error;
  return data;
}
function closeModal() {
  modalOpen = false;
  $('#modalRoot').innerHTML = '';
  if (pending) { pending = false; refresh(); }
}
window.closeModal = closeModal;

/* picker */
$('#pick').innerHTML = NAMES.map(n => `<button data-n="${n}">${n}</button>`).join('');
document.querySelectorAll('#pick button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#pick button').forEach(x => x.classList.remove('sel'));
  b.classList.add('sel'); NAME = b.dataset.n;
});
if (NAME) {
  const b = document.querySelector(`#pick button[data-n="${NAME}"]`);
  if (b) b.classList.add('sel');
}

async function login() {
  if (!NAME) { showErr('اختاري اسمك الأول'); return; }
  const pin = $('#pin').value.trim();
  if (!pin) { showErr('اكتبي الرقم السري'); return; }
  $('#lockErr').classList.add('hidden');
  try {
    const r = await rpc('teacher_state', {p_name: NAME, p_pin: pin});
    if (r && r.ok) {
      PIN = pin;
      sessionStorage.setItem('qc_t_name', NAME);
      sessionStorage.setItem('qc_t_pin', pin);
      S = r; start();
    } else {
      showErr('الاسم أو الرقم السري غلط');
    }
  } catch (e) {
    showErr(String(e.message || e).includes('too_many') ? 'محاولات كتير. استني ربع ساعة.' : 'مش قادر أوصل للسيرفر. اتأكد من النت.');
  }
}
function showErr(m) { $('#lockErr').textContent = m; $('#lockErr').classList.remove('hidden'); }

async function start() {
  $('#lock').classList.add('hidden');
  $('#app').classList.remove('hidden');
  render();
  subscribe();
}
function subscribe() {
  if (channel) return;
  channel = sb.channel('teacher-signals-' + NAME)
    .on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'signals'}, () => refresh())
    .subscribe();
}
async function refresh() {
  if (modalOpen) { pending = true; return; }
  try {
    const r = await rpc('teacher_state', {p_name: NAME, p_pin: PIN});
    if (r && r.ok) { S = r; render(); }
  } catch (e) { /* transient */ }
}

function totals() {
  const hours = S.students.reduce((a, s) => a + Number(s.completed_hours), 0);
  const sessions = S.students.reduce((a, s) => a + Number(s.completed_sessions), 0);
  const target = S.students.reduce((a, s) => a + Number(s.monthly_hours), 0);
  return {hours, sessions, target, pay: hours * Number(S.teacher_rate)};
}

function render() {
  $('#hName').textContent = NAME;
  const t = totals();
  $('#hMonth').textContent = `ساعاتك: ${nf(t.hours)} · مستحقاتك: ${egp(t.pay)}`;
  $('#view').innerHTML = `
    <div class="grid2" style="margin-bottom:6px">
      <div class="stat green"><span class="label">✅ ساعات مكتملة</span><span class="value">${nf(t.hours)}</span><span class="hint">${t.sessions} حلقة الشهر ده</span></div>
      <div class="stat gold"><span class="label">💵 مستحقاتك حتى الآن</span><span class="value">${egp(t.pay)}</span><span class="hint">${nf(S.teacher_rate)} ج.م / ساعة</span></div>
    </div>
    <div class="section-title">طالباتك (${S.students.length})</div>
    ${S.students.map(card).join('') || '<div class="empty">مفيش طالبات مسكنة عليك الشهر ده</div>'}
    <div class="section-title">آخر الحلقات</div>
    ${S.sessions.slice(0, 10).map(row).join('') || '<div class="empty">لسه مسجلتيش حلقات</div>'}
    <p class="note" style="text-align:center;margin-top:18px">أي حلقة بتسجليها بتظهر للإدارة على طول.</p>
  `;
  document.querySelectorAll('[data-log]').forEach(b => b.onclick = () => logModal(b.dataset.log));
  document.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => undo(b.dataset.undo));
}

function card(s) {
  const done = Number(s.completed_hours), target = Number(s.monthly_hours);
  const pct = target ? Math.min(100, Math.round(done / target * 100)) : 0;
  const reached = target > 0 && done >= target;
  return `<div class="student-card">
    <div class="student-top">
      <div>
        <div class="student-name">${esc(s.name)}</div>
        <div class="student-meta"><span class="pill">${iso(s.completed_sessions + ' / ' + nf(target))} حلقات</span>
          ${reached ? '<span class="pill gold">🔔 هدف الشهر</span>' : ''}</div>
      </div>
      <div style="text-align:left"><div class="amount">${nf(done)} ساعة</div>
        <div style="font-size:.7rem;color:var(--muted)">من ${nf(target)}</div></div>
    </div>
    <div class="progress ${reached ? 'done' : ''}"><i style="width:${pct}%"></i></div>
    <button class="log-btn" data-log="${s.id}">تسجيل إتمام حلقة ✅</button>
  </div>`;
}

function row(x) {
  return `<div class="card" style="padding:10px 13px;margin-bottom:8px">
    <div class="session-row" style="border:none;padding:0">
      <div><div class="who">${esc(x.student_name || '—')}</div>
        <div class="when">${x.minutes} دقيقة · ${new Date(x.created_at).toLocaleString('ar-EG', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}</div></div>
      <button class="btn sm grey" data-undo="${x.id}">تراجع</button>
    </div></div>`;
}

function logModal(studentId) {
  const s = S.students.find(x => x.id === studentId);
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>تسجيل حلقة — ${esc(s.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <p class="note" style="margin-bottom:12px">اختاري مدة الحلقة:</p>
    <button class="btn block lg ghost" data-min="30" style="margin-bottom:10px">30 دقيقة = 0.5 ساعة</button>
    <button class="btn block lg ghost" data-min="45" style="margin-bottom:10px">45 دقيقة = 0.75 ساعة</button>
    <button class="btn block lg" data-min="60">60 دقيقة = 1 ساعة</button>
    <p class="note" style="text-align:center;margin-top:14px">هتتسجل بتاريخ النهاردة وبتظهر للإدارة فورًا.</p>
  </div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  document.querySelectorAll('[data-min]').forEach(b => b.onclick = async () => {
    const min = Number(b.dataset.min);
    b.disabled = true;
    try {
      const r = await rpc('teacher_log_session', {p_name: NAME, p_pin: PIN, p_student: studentId, p_minutes: min});
      if (r && r.ok) {
        S = r; closeModal(); render();
        toast('تم تسجيل الحلقة ✅ (' + min + ' دقيقة)', 'gold');
      } else {
        toast('مش قادر أسجل — جرّبي تاني', 'err');
      }
    } catch (e) {
      toast('حصل خطأ في التسجيل', 'err');
    }
  });
}

async function undo(id) {
  try {
    const r = await rpc('teacher_delete_session', {p_name: NAME, p_pin: PIN, p_session: id});
    if (r && r.ok) { S = r; render(); toast('تم التراجع عن الحلقة'); }
  } catch (e) { toast('مش قادر', 'err'); }
}

$('#loginBtn').onclick = login;
$('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
$('#logoutBtn').onclick = () => { sessionStorage.removeItem('qc_t_name'); sessionStorage.removeItem('qc_t_pin'); location.reload(); };

if (NAME && PIN) {
  rpc('teacher_state', {p_name: NAME, p_pin: PIN}).then(r => {
    if (r && r.ok) { S = r; start(); }
  }).catch(() => {});
}
