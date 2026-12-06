/* ===== بوابة المعلمات ===== */
const sb = supabase.createClient(QC.url, QC.key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'qc-nosession'}});
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let NAME = localStorage.getItem('qc_t_name') || sessionStorage.getItem('qc_t_name') || '';
let PIN = localStorage.getItem('qc_t_pin') || sessionStorage.getItem('qc_t_pin') || '';
function saveLogin(n, p) {
  try {
    localStorage.setItem('qc_t_name', n); localStorage.setItem('qc_t_pin', p);
    sessionStorage.removeItem('qc_t_name'); sessionStorage.removeItem('qc_t_pin');
  } catch (e) {}
}
function clearLogin() {
  try {
    localStorage.removeItem('qc_t_name'); localStorage.removeItem('qc_t_pin');
    sessionStorage.removeItem('qc_t_name'); sessionStorage.removeItem('qc_t_pin');
  } catch (e) {}
}
let S = null;
let modalOpen = false;
let pending = false;
let channel = null;

const nf = n => new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(Number(n) || 0);
const iso = s => '\u2066' + s + '\u2069';
const egp = n => iso(nf(Math.round(Number(n) || 0))) + ' ج.م';
const DAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dayName = w => DAY[Number(w)] || '—';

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

/* login fields */
if (NAME) $('#nameInput').value = NAME;

async function login() {
  const typed = $('#nameInput').value.trim().replace(/\s+/g, ' ');
  if (!typed) { showErr('اكتبي اسمك الأول'); return; }
  const pin = $('#pin').value.trim();
  if (!pin) { showErr('اكتبي الرقم السري'); return; }
  $('#lockErr').classList.add('hidden');
  try {
    const r = await rpc('teacher_login', {p_name: typed, p_pin: pin});
    if (r && r.ok) {
      PIN = pin;
      NAME = (r.teacher && r.teacher.name) || typed;
      saveLogin(NAME, pin);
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
  { const h = document.getElementById('inAppHint'); if (h) h.remove(); }
  render();
  subscribe();
  loadReminders();
  loadWaLinks();
  setupPush();
  if (!window.__remTimer) window.__remTimer = setInterval(loadReminders, 60000);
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
    if (r && r.ok) { S = r; render(); loadReminders(); }
  } catch (e) { /* transient */ }
}

function totals() {
  // pay always counts the sessions actually logged this month, never the cycle counter
  const hours = S.students.reduce((a, s) => a + Number(s.month_hours || 0), 0);
  const sessions = S.students.reduce((a, s) => a + Number(s.month_sessions || 0), 0);
  const target = S.students.reduce((a, s) => a + Number(s.monthly_hours), 0);
  return {hours, sessions, target, pay: hours * Number(S.teacher_rate)};
}

function render() {
  $('#hName').textContent = NAME;
  const t = totals();
  $('#hMonth').textContent = `ساعات الشهر: ${nf(t.hours)} · مستحقاتك: ${egp(t.pay)}`;
  $('#view').innerHTML = `
    <div id="remBar"></div>
    <div id="todayCard"></div>
    <div class="grid2" style="margin-bottom:6px">
      <div class="stat green"><span class="label">✅ ساعات مكتملة</span><span class="value">${nf(t.hours)}</span><span class="hint">${t.sessions} حلقة الشهر ده</span></div>
      <div class="stat gold"><span class="label">💵 مستحقاتك حتى الآن</span><span class="value">${egp(t.pay)}</span><span class="hint">${nf(S.teacher_rate)} ج.م / ساعة</span></div>
    </div>
    <div class="section-title">طالباتك (${S.students.length})</div>
    ${S.students.map(card).join('') || '<div class="empty">مفيش طالبات مسكنة عليك الشهر ده</div>'}
    <div class="section-title">آخر الحلقات</div>
    ${S.sessions.slice(0, 10).map(row).join('') || '<div class="empty">لسه مسجلتيش حلقات</div>'}
    <div id="pushCard">${pushCardInner()}</div>
    <p class="note" style="text-align:center;margin-top:18px">أي حلقة بتسجليها بتظهر للإدارة على طول.</p>
  `;
  document.querySelectorAll('[data-log]').forEach(b => b.onclick = () => logModal(b.dataset.log));
  document.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => undo(b.dataset.undo));
  document.querySelectorAll('[data-addslot]').forEach(b => b.onclick = () => slotModal(b.dataset.addslot));
  document.querySelectorAll('[data-editslot]').forEach(b => b.onclick = () => slotModal(b.dataset.stu, b.dataset.editslot));
  document.querySelectorAll('[data-delslot]').forEach(b => b.onclick = () => delSlotModal(b.dataset.delslot, b.dataset.stu));
  document.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => resetModal(b.dataset.reset));
  document.querySelectorAll('[data-target]').forEach(b => b.onclick = () => targetModal(b.dataset.target));
  document.querySelectorAll('[data-wagroup]').forEach(b => b.onclick = () => waGroupModal(b.dataset.wagroup));
  document.querySelectorAll('[data-openwa]').forEach(b => b.onclick = () => window.open(WA[b.dataset.openwa], '_blank'));
  paintReminders(); paintToday(); bindPush();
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
    <div class="cycle-line">
      <span class="pill ${reached ? 'gold' : ''}">الدورة الحالية ${iso(nf(done) + ' / ' + nf(target))}</span>
      <span class="pill grey">الشهر ${iso(nf(s.month_hours || 0) + ' ساعة')} · ${iso(s.month_sessions || 0)} حلقة</span>
      ${Number(s.resets_count) ? `<span class="pill grey">اتصفّر ${iso(s.resets_count)}×</span>` : ''}
    </div>
    <div class="cycle-line" style="margin-top:2px">
      <span class="pill grey">الهدف ${iso(nf(target))} ساعة/شهر</span>
      <button class="btn sm ghost" data-target="${s.id}">تعديل الهدف ✏️</button>
    </div>
    ${(s.target_changes && s.target_changes[0]) ? `<div class="hint" style="font-size:.7rem;color:var(--muted)">آخر تعديل للهدف: ${iso(nf(s.target_changes[0].old) + ' → ' + nf(s.target_changes[0].new))} — ${esc(s.target_changes[0].by || '—')} · ${new Date(s.target_changes[0].at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}</div>` : ''}
    <div class="slots">
      <div class="slots-head"><span>🗓️ المواعيد الأسبوعية</span>
        <button class="btn sm ghost" data-addslot="${s.id}">＋ ميعاد</button></div>
      ${(s.slots && s.slots.length)
        ? s.slots.map(sl => `<div class="slot-row">
            <span class="slot-when">${dayName(sl.weekday)} · <b>${iso(sl.time)}</b></span>
            <span class="slot-acts">
              <button class="mini" data-editslot="${sl.id}" data-stu="${s.id}" title="تعديل">✏️</button>
              <button class="mini" data-delslot="${sl.id}" data-stu="${s.id}" title="حذف">🗑️</button>
            </span></div>`).join('')
        : '<div class="slot-empty">مفيش مواعيد محددة لسه — اضغطي «＋ ميعاد»</div>'}
    </div>
    <div class="cycle-line" style="margin-top:2px">
      <button class="btn sm ghost" data-wagroup="${s.id}">${WA[s.id] ? '🔗 جروب واتساب ✅' : '🔗 ضيفي لينك جروب واتساب'}</button>
      ${WA[s.id] ? `<button class="btn sm ghost" data-openwa="${s.id}">فتح الجروب</button>` : ''}
    </div>
    <button class="log-btn" data-log="${s.id}">تسجيل إتمام حلقة ✅</button>
    ${Number(s.completed_sessions) ? `<button class="btn block sm grey" data-reset="${s.id}" style="margin-top:8px">تصفير العداد ↺ (دورة جديدة)</button>` : ''}
  </div>`;
}

function row(x) {
  return `<div class="card" style="padding:10px 13px;margin-bottom:8px">
    <div class="session-row" style="border:none;padding:0">
      <div><div class="who">${esc(x.student_name || '—')}</div>
        <div class="when">${x.minutes} دقيقة · ${new Date(x.created_at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})} · ${x.cycle_ended_at ? 'دورة سابقة' : 'الدورة الحالية'}</div></div>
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
  const x = (S.sessions || []).find(s => s.id === id) || {};
  const when = x.created_at ? new Date(x.created_at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '—';
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>تراجع عن حلقة<button class="close" onclick="closeModal()">×</button></h3>
    <p>هتتشال حلقة <b>${esc(x.student_name || '—')}</b> — ${iso(x.minutes || '—')} دقيقة — ${iso(when)}.</p>
    <p class="note">هتتشال من عداد الطالبة ومن مستحقاتك، وبتتسجل في سجل الحذف عند الإدارة (مين شالها وامتى)، والإدارة تقدر ترجّعها.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesUndo">أيوة، شيلها</button></div>
  </div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  $('#yesUndo').onclick = async () => {
    try {
      const r = await rpc('teacher_delete_session', {p_name: NAME, p_pin: PIN, p_session: id});
      if (r && r.ok) { S = r; closeModal(); render(); toast('تم التراجع عن الحلقة'); }
      else { toast('مش قادر', 'err'); }
    } catch (e) { toast('مش قادر', 'err'); }
  };
}

/* ---------- تعديل الهدف ---------- */
function targetModal(studentId) {
  const s = S.students.find(x => x.id === studentId);
  if (!s) return;
  modalOpen = true;
  const hist = (s.target_changes || []).map(c => `<div class="rowline" style="border:none;font-size:.78rem">
      <span>${iso(nf(c.old) + ' → ' + nf(c.new))} ساعة · ${esc(c.by || '—')}</span>
      <span style="color:var(--muted)">${new Date(c.at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}</span></div>`).join('');
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>تعديل الهدف — ${esc(s.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <div class="field"><label>عدد الساعات المستهدفة في الشهر</label>
      <input id="tgHours" type="number" step="0.5" min="0.5" value="${s.monthly_hours}"></div>
    <p class="note">لو الطالبة زوّدت حلقات أو غيّرت مواعيدها، عدّلي الرقم هنا. الإدارة بتشوف التعديل ومين عمله.</p>
    ${hist ? `<div class="card" style="background:var(--beige);border:none;margin-top:12px"><div class="section-title" style="margin:0 0 6px">آخر التعديلات</div>${hist}</div>` : ''}
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn" id="tgSave">حفظ الهدف</button></div>
  </div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  $('#tgSave').onclick = async () => {
    const v = Number($('#tgHours').value);
    if (!v || v <= 0) return toast('اكتبي عدد ساعات صحيح', 'err');
    try {
      const r = await rpc('teacher_set_target', {p_name: NAME, p_pin: PIN, p_student: studentId, p_hours: v});
      if (r && r.ok) { S = r; closeModal(); render(); toast('تم تعديل الهدف ✅', 'gold'); }
      else toast('مش قادر أعدّل — جرّبي تاني', 'err');
    } catch (e) { toast('حصل خطأ', 'err'); }
  };
}

/* ---------- تصفير العداد ---------- */
function resetModal(studentId) {
  const s = S.students.find(x => x.id === studentId);
  if (!s) return;
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>تصفير العداد — ${esc(s.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <p>هيبدأ دورة جديدة من صفر للطالبة دي.</p>
    <div class="card" style="background:var(--green-light);border:none;margin:12px 0">
      <div class="rowline" style="border:none"><span>الدورة الحالية</span><b>${iso(nf(s.completed_hours) + ' / ' + nf(s.monthly_hours))}</b></div>
      <div class="rowline" style="border:none"><span>حلقات الشهر</span><b>${iso(s.month_sessions || 0)}</b></div>
    </div>
    <p class="note">الحلقات القديمة مش هتتحذف: هتفضل في السجل بتاريخها، وهتفضل محسوبة في مستحقاتك وفي حساب الشهر.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn gold" id="yesReset">تصفير وبدء دورة</button></div>
  </div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  $('#yesReset').onclick = async () => {
    try {
      const r = await rpc('teacher_reset_cycle', {p_name: NAME, p_pin: PIN, p_student: studentId});
      if (r && r.ok) { S = r; closeModal(); render(); toast('تم التصفير — بدأت دورة جديدة ✅', 'gold'); }
      else toast('مش قادر أصفّر — جرّبي تاني', 'err');
    } catch (e) { toast('حصل خطأ', 'err'); }
  };
}

/* ---------- المواعيد ---------- */
function slotModal(studentId, slotId) {
  const s = S.students.find(x => x.id === studentId);
  if (!s) return;
  const sl = slotId ? (s.slots || []).find(x => x.id === slotId) : null;
  let wd = sl ? Number(sl.weekday) : 1;
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>${sl ? 'تعديل ميعاد' : 'إضافة ميعاد'} — ${esc(s.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <p class="note" style="margin-bottom:8px">اليوم:</p>
    <div class="wd-pick" id="wdPick">${DAY.map((d, i) => `<button data-wd="${i}" class="${i === wd ? 'sel' : ''}">${d}</button>`).join('')}</div>
    <div class="field" style="margin-top:14px"><label>الساعة</label><input id="slTime" type="time" value="${sl ? sl.time : '16:00'}"></div>
    <button class="btn block lg" id="slSave" style="margin-top:14px">${sl ? 'حفظ التعديل' : 'إضافة الميعاد'}</button>
    <p class="note" style="text-align:center;margin-top:12px">الميعاد بيتكرر كل أسبوع وبيظهر للإدارة على طول.</p>
  </div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  document.querySelectorAll('#wdPick button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#wdPick button').forEach(x => x.classList.remove('sel'));
    b.classList.add('sel'); wd = Number(b.dataset.wd);
  });
  $('#slSave').onclick = async () => {
    const t = $('#slTime').value;
    if (!t) return toast('اختاري الساعة', 'err');
    const btn = $('#slSave'); btn.disabled = true;
    try {
      const r = sl
        ? await rpc('teacher_update_slot', {p_name: NAME, p_pin: PIN, p_slot: sl.id, p_weekday: wd, p_time: t})
        : await rpc('teacher_add_slot', {p_name: NAME, p_pin: PIN, p_student: studentId, p_weekday: wd, p_time: t});
      if (r && r.ok) { S = r; closeModal(); render(); toast(sl ? 'تم تعديل الميعاد ✅' : 'تمت إضافة الميعاد ✅', 'gold'); }
      else toast('مش قادر أحفظ — جرّبي تاني', 'err');
    } catch (e) { btn.disabled = false; toast('حصل خطأ — جرّبي تاني', 'err'); }
  };
}

function delSlotModal(slotId, studentId) {
  const s = S.students.find(x => x.id === studentId);
  const sl = s ? (s.slots || []).find(x => x.id === slotId) : null;
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>حذف ميعاد<button class="close" onclick="closeModal()">×</button></h3>
    <p>تحذفي ميعاد <b>${sl ? dayName(sl.weekday) + ' ' + iso(sl.time) : ''}</b>${s ? ' بتاع ' + esc(s.name) : ''}؟</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesDsl">حذف</button></div></div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  $('#yesDsl').onclick = async () => {
    try {
      const r = await rpc('teacher_delete_slot', {p_name: NAME, p_pin: PIN, p_slot: slotId});
      if (r && r.ok) { S = r; closeModal(); render(); toast('تم حذف الميعاد'); }
      else toast('مش قادر أحذف', 'err');
    } catch (e) { toast('حصل خطأ', 'err'); }
  };
}

$('#loginBtn').onclick = login;
$('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
$('#logoutBtn').onclick = () => { clearLogin(); location.reload(); };

if (NAME && PIN) {
  (async () => {
    for (let i = 0; i < 4; i++) {
      try {
        const r = await rpc('teacher_state', {p_name: NAME, p_pin: PIN});
        if (r && r.ok) { S = r; start(); return; }
        clearLogin(); return;            // الاسم أو الكود اتغيّر
      } catch (e) {
        const msg = String((e && (e.message || e.error_description)) || e);
        if (/unauthorized|invalid|jwt/i.test(msg)) { clearLogin(); return; }
        if (i < 3) await new Promise(x => setTimeout(x, 900 * (i + 1)));
      }
    }
    // مشكلة نت: بنسيب الدخول ونملا البيانات عشان تدوس دخول بس
    const n = $('#nameInput'); if (n) n.value = NAME;
    showErr('مش قادر أوصل للسيرفر — جرّبي تاني بعد شوية');
  })();
}

/* لو فاتح من متصفح واتساب الداخلي: الحفظ بيتمسح كل مرة — ننبهه يفتح في كروم */
(function inAppHint(){
  try {
    var ua = navigator.userAgent || '';
    if (!/WhatsApp|FBAN|FBAV|Instagram|FB_IAB|Line\//i.test(ua)) return;
    var d = document.createElement('div');
    d.id = 'inAppHint';
    d.style.cssText = 'margin:10px 12px;padding:10px 12px;border-radius:10px;background:#fff7e6;border:1px solid #f0c36d;color:#6b4b00;font-size:13px;line-height:1.7;font-family:inherit;direction:rtl;text-align:right';
    d.innerHTML = 'لو الصفحة دي مفتوحة جوّه واتساب، الحفظ بيروح كل مرة. افتح الرابط في <b>كروم</b> من ⋮ ← «فتح في المتصفح»، وبعدها «إضافة إلى الشاشة الرئيسية»، وهتدخل من غير باسورد تاني.'
      + '<div style="margin-top:8px"><button id="copyLinkBtn" style="padding:6px 12px;border-radius:8px;border:1px solid #f0c36d;background:#fff;color:#6b4b00;font:inherit;font-size:13px">انسخ الرابط</button></div>';
    document.body.prepend(d);
    var b = document.getElementById('copyLinkBtn');
    if (b) b.onclick = function(){
      var u = location.href.split('?')[0];
      try { navigator.clipboard.writeText(u); b.textContent = 'اتنسخ ✓'; }
      catch(e) { b.textContent = u; }
    };
  } catch (e) {}
})();


/* ---------- تذكير المواعيد + إشعارات المعلمة ---------- */
let REM = [];
let WA = {};
let pushState = 'unknown';

const b64uToU8 = s => {
  const p = '='.repeat((4 - s.length % 4) % 4);
  const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, c => c.charCodeAt(0));
};
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true ||
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

async function loadReminders() {
  try {
    const r = await rpc('teacher_reminders', {p_name: NAME, p_pin: PIN});
    if (r && r.ok) REM = r.reminders || [];
  } catch (e) { /* مشكلة نت — نسيب اللي عندنا */ }
  paintReminders();
}

function paintReminders() {
  const el = $('#remBar');
  if (!el) return;
  if (!REM.length) { el.innerHTML = ''; return; }
  el.innerHTML = REM.map(r => {
    const mins = Number(r.minutes);
    const when = mins > 1 ? 'بعد ' + nf(mins) + ' دقيقة' : 'دلوقتي';
    return '<div class="card" style="background:#fff7e6;border:1px solid #f0c36d;margin-bottom:10px">' +
      '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
      '<div><b>🔔 حلقة ' + esc(r.student) + ' ' + when + '</b>' +
      '<div style="font-size:.8rem;color:#6b4b00">الميعاد ' + iso(r.label) + '</div></div>' +
      '<button class="btn sm gold" data-wa="' + esc(String(r.slot_id)) + '">إرسال تذكير على واتساب</button>' +
      '</div></div>';
  }).join('');
  el.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => waReminder(b.dataset.wa));
}

function cairoWeekday() {
  try {
    return new Date(new Date().toLocaleString('en-US', {timeZone: 'Africa/Cairo'})).getDay();
  } catch (e) { return new Date().getDay(); }
}

function label12(t) {
  const m = String(t || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return String(t || '');
  let h = Number(m[1]);
  const suf = h >= 12 ? ' م' : ' ص';
  h = h % 12; if (h === 0) h = 12;
  return h + ':' + m[2] + suf;
}

function todaySlots() {
  const wd = cairoWeekday();
  const out = [];
  (S.students || []).forEach(st => (st.slots || []).forEach(sl => {
    if (Number(sl.weekday) === wd) out.push({id: sl.id, sid: st.id, student: st.name, time: sl.time, label: label12(sl.time)});
  }));
  out.sort((a, b) => String(a.time).localeCompare(String(b.time)));
  return out;
}

function paintToday() {
  const el = $('#todayCard');
  if (!el) return;
  const list = todaySlots();
  if (!list.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="card" style="margin-bottom:10px">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
    '<b>🗓️ مواعيد النهاردة</b><span style="font-size:.75rem;color:var(--muted)">' + list.length + '</span></div>' +
    list.map(x => '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line,#eee)">' +
      '<span>' + esc(x.student) + ' · <b>' + iso(x.label) + '</b></span>' +
      '<button class="btn sm ghost" data-wa="' + esc(String(x.id)) + '">تذكير واتساب</button></div>').join('') +
    '</div>';
  el.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => waReminder(b.dataset.wa));
}

function waReminder(slotId) {
  let student = '', label = '', mins = null, sid = null;
  const r = REM.find(x => String(x.slot_id) === String(slotId));
  if (r) { student = r.student; label = r.label; mins = Number(r.minutes); sid = r.student_id; }
  else {
    const t = todaySlots().find(x => String(x.id) === String(slotId));
    if (!t) return;
    student = t.student; label = t.label; sid = t.sid;
  }
  const when = (mins !== null && mins > 0 && mins <= 20) ? 'بعد ربع ساعة' : 'النهاردة';
  const text = 'استعدوا، حلقة ' + student + ' ' + when + ' — الساعة ' + label;
  const link = sid ? WA[sid] : null;
  if (link) {
    const copied = copyText(text);
    window.open(link, '_blank');
    copied.then(ok => toast(ok ? 'الرسالة اتنسخت، الصقها وابعت' : 'انسخ الرسالة يدوي: ' + text, ok ? 'gold' : 'err'));
  } else {
    toast('ضيفي لينك جروب ' + student + ' مرة واحدة من كارت الطالبة', 'err');
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  }
}

function copyText(t) {
  return new Promise(resolve => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(() => resolve(true)).catch(() => resolve(fallbackCopy(t)));
    } else resolve(fallbackCopy(t));
  });
}

function fallbackCopy(t) {
  try {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

async function loadWaLinks() {
  try {
    const r = await rpc('teacher_wa_links', {p_name: NAME, p_pin: PIN});
    if (r && r.ok) { WA = r.links || {}; render(); }
  } catch (e) { /* مشكلة نت */ }
}

function waGroupModal(studentId) {
  const s = S.students.find(x => x.id === studentId);
  if (!s) return;
  const cur = WA[studentId] || '';
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">
    <h3>لينك جروب واتساب — ${esc(s.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <p class="note">افتحي جروب الطالبة في واتساب ← معلومات الجروب ← «دعوة عبر رابط» ← انسخي اللينك والصقيه هنا. مرة واحدة بس، وبعدها زرار التذكير هيفتح جروبها على طول.</p>
    <div class="field"><label>لينك الجروب</label>
      <input id="wagLink" dir="ltr" placeholder="https://chat.whatsapp.com/..." value="${esc(cur)}"></div>
    <p class="note">لازم يبدأ بـ chat.whatsapp.com</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    ${cur ? '<button class="btn red" id="wagClear">مسح اللينك</button>' : ''}
    <button class="btn" id="wagSave">حفظ</button></div>
  </div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
  const save = async (val) => {
    try {
      const r = await rpc('teacher_set_wa_group', {p_name: NAME, p_pin: PIN, p_student: studentId, p_link: val});
      if (r && r.ok) {
        if (r.wa_group) WA[studentId] = r.wa_group; else delete WA[studentId];
        closeModal(); render(); toast(r.wa_group ? 'تم حفظ لينك الجروب ✅' : 'تم مسح اللينك', r.wa_group ? 'gold' : '');
      } else if (r && r.error === 'bad_link') {
        toast('اللينك مش صح — لازم chat.whatsapp.com', 'err');
      } else toast('مش قادر أحفظ — جرّبي تاني', 'err');
    } catch (e) { toast('حصل خطأ', 'err'); }
  };
  $('#wagSave').onclick = () => save($('#wagLink').value.trim());
  const c = $('#wagClear'); if (c) c.onclick = () => save('');
}

function pushCardInner() {
  const map = {
    ok: 'الإشعارات مفعّلة على الجهاز ده ✅',
    default: 'فعّلي الإشعارات مرة واحدة عشان يوصلك تنبيه قبل الحلقة بـ ١٥ دقيقة',
    denied: 'الإشعارات مرفوضة — افتحيها من إعدادات الموقع في المتصفح',
    unsupported: 'المتصفح ده مش بيدعم الإشعارات — افتحي البوابة من كروم',
    'ios-install': 'على الآيفون: ضيفي البوابة للشاشة الرئيسية الأول وبعدين فعّلي',
    error: 'حصل خطأ في تفعيل الإشعارات — جرّبي تاني',
    unknown: 'فعّلي الإشعارات عشان يوصلك تنبيه قبل الحلقة بـ ١٥ دقيقة'
  };
  return '<div class="card" style="margin-top:12px">' +
    '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
    '<div><b>🔔 إشعارات الميعاد</b>' +
    '<div style="font-size:.8rem;color:var(--muted)">' + (map[pushState] || map.unknown) + '</div></div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
    '<button class="btn sm ghost" id="pushEnable">فعّل الإشعارات</button>' +
    '<button class="btn sm gold" id="pushTest">جرّب الإشعار</button>' +
    '</div></div></div>';
}

function bindPush() {
  const a = $('#pushEnable'); if (a) a.onclick = setupPush;
  const b = $('#pushTest'); if (b) b.onclick = testPush;
}

async function setupPush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      pushState = (isIOS() && !isStandalone()) ? 'ios-install' : 'unsupported';
      return repaintPush();
    }
    if (Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) {}
    }
    const reg = await navigator.serviceWorker.register('/sw.js', {scope: '/'});
    await navigator.serviceWorker.ready;
    if (Notification.permission !== 'granted') {
      pushState = Notification.permission === 'denied' ? 'denied' : 'default';
      return repaintPush();
    }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uToU8(QC.vapid)});
    }
    const j = sub.toJSON();
    const r = await rpc('teacher_push_subscribe', {p_name: NAME, p_pin: PIN, p: {endpoint: j.endpoint, keys: j.keys, label: (isIOS() ? 'iPhone' : 'Android/كمبيوتر')}});
    pushState = (r && r.ok) ? 'ok' : 'error';
  } catch (e) {
    pushState = 'error';
  }
  repaintPush();
}

function repaintPush() {
  const el = $('#pushCard');
  if (el) { el.innerHTML = pushCardInner(); bindPush(); }
}

async function testPush() {
  try {
    const r = await rpc('teacher_push_test', {p_name: NAME, p_pin: PIN});
    if (r && r.ok) toast('اتبعث إشعار تجربة — استني ثانية');
    else if (r && r.error === 'no_devices') toast('فعّلي الإشعارات الأول', 'err');
    else toast('مش قادر أبعت', 'err');
  } catch (e) { toast('حصل خطأ', 'err'); }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.type === 'qc-push') { loadReminders(); }
  });
}
