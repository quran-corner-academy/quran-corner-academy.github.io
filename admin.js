/* ===== أكاديمية ركن القرآن — لوحة الإدارة ===== */
const sb = supabase.createClient(QC.url, QC.key);
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let PIN = localStorage.getItem('qc_admin_pin') || sessionStorage.getItem('qc_admin_pin') || '';

/* الدخول محفوظ على الجهاز — مش بيطلب الرقم السري كل مرة */
function savePin(p) {
  try { localStorage.setItem('qc_admin_pin', p); sessionStorage.removeItem('qc_admin_pin'); } catch (e) {}
}
function clearPin() {
  try { localStorage.removeItem('qc_admin_pin'); sessionStorage.removeItem('qc_admin_pin'); } catch (e) {}
}
let S = null;
let TAB = 'home';
let modalOpen = false;
let WAG = {};
let pending = false;
let channel = null;
let N = {unread: 0, items: []};
let nLastAt = null;          // أحدث إشعار وقت ما الصفحة فتحت — أي أحدث منه يبقى جديد
let bellOpen = false;

/* ---------- helpers ---------- */
const nf = n => new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(Number(n) || 0);
const iso = s => '\u2066' + s + '\u2069';
const money = (n, cur) => cur === 'USD' ? iso(nf(n)) + ' $' : cur === 'GBP' ? iso(nf(n)) + ' £' : iso(nf(n)) + ' ج.م';
const egp = n => iso(nf(Math.round(Number(n) || 0))) + ' ج.م';
const round2 = n => Math.round(Number(n) * 100) / 100;
const DAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dayName = w => DAY[Number(w)] || '—';
const curSign = c => c === 'USD' ? '$' : c === 'GBP' ? '£' : 'ج.م';
/* كل تواريخ "النهاردة" والحدود الشهرية بتتحسب بتوقيت القاهرة، مش بتوقيت السيرفر ولا توقيت الجهاز */
const cairoDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(d);
const cairoWeekday = (d = new Date()) => new Date(cairoDate(d) + 'T12:00:00').getDay();
const fmtDT = d => d ? new Date(d).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '—';

function toEGP(fee, cur) {
  const usd = Number(S.settings.usd_egp), gbp = Number(S.settings.gbp_egp);
  return cur === 'USD' ? fee * usd : cur === 'GBP' ? fee * gbp : fee;
}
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
function openModal(html) {
  modalOpen = true;
  $('#modalRoot').innerHTML = `<div class="modal-bg" id="mbg"><div class="modal">${html}</div></div>`;
  $('#mbg').addEventListener('click', e => { if (e.target.id === 'mbg') closeModal(); });
}
function closeModal() {
  modalOpen = false;
  $('#modalRoot').innerHTML = '';
  if (pending) { pending = false; refresh(); }
}

/* ---------- auth ---------- */
async function login() {
  const pin = $('#pin').value.trim();
  if (!pin) return;
  $('#lockErr').classList.add('hidden');
  try {
    const r = await rpc('admin_verify', {p_pin: pin});
    if (r && r.ok) {
      PIN = pin; savePin(pin);
      await start();
    } else {
      $('#lockErr').textContent = 'الرقم السري غلط. جرّب تاني.';
      $('#lockErr').classList.remove('hidden');
    }
  } catch (e) {
    $('#lockErr').textContent = (String(e.message || e).includes('too_many')
      ? 'محاولات كتير غلط. استنى ربع ساعة.'
      : 'مش قادر أوصل للسيرفر. اتأكد من النت.');
    $('#lockErr').classList.remove('hidden');
  }
}
function logout() {
  clearPin();
  location.reload();
}

/* ---------- boot ---------- */
async function start() {
  $('#lock').classList.add('hidden');
  $('#app').classList.remove('hidden');
  { const h = document.getElementById('inAppHint'); if (h) h.remove(); }
  if (!(await loadState())) return;
  registerDevice();
  render();
  subscribe();
  autoRate();
  loadNotifications(false);
  setupPush();
  loadWaGroups();
  startPolling();
}

/* تحميل الحالة مع إعادة محاولة — أي مشكلة في الشبكة ما بتمسحش الجلسة أبداً */

/* تسجيل الجهاز عشان إشعارات التطبيق (بيشتغل بس جوه تطبيق أندرويد) */
function registerDevice() {
  try {
    if (!window.QCAndroid || typeof QCAndroid.token !== 'function') return;
    const tk = QCAndroid.token();
    if (!tk) return;
    if (localStorage.getItem('qc_dev_reg') === tk) return;
    rpc('device_register', {p_token: tk}).then(() => {
      try { localStorage.setItem('qc_dev_reg', tk); } catch (e) {}
    }).catch(() => {});
  } catch (e) {}
}

async function loadState() {
  for (let i = 0; i < 4; i++) {
    try {
      S = await rpc('admin_state', {p_pin: PIN});
      hideOffline();
      return true;
    } catch (e) {
      const msg = String((e && (e.message || e.error_description || e.details)) || e);
      if (/unauthorized|invalid|jwt/i.test(msg)) {   // الرقم اتغيّر فعلاً — نسأله من جديد
        clearPin(); location.reload(); return false;
      }
      if (i < 3) await new Promise(r => setTimeout(r, 900 * (i + 1)));
    }
  }
  showOffline();
  return false;
}

function showOffline() {
  const old = $('#offlineBar');
  if (old) { old.classList.remove('hidden'); return; }
  const d = document.createElement('div');
  d.id = 'offlineBar';
  d.className = 'banner red';
  d.style.cssText = 'position:sticky;top:0;z-index:70;margin:8px 12px;display:flex;gap:8px;align-items:center;justify-content:space-between';
  d.innerHTML = '<span>مش قادر أوصل للسيرفر — النت فصل؟</span><button class="btn sm" id="retryLoad">إعادة المحاولة</button>';
  const app = $('#app'); if (app) app.prepend(d);
  const btn = $('#retryLoad');
  if (btn) btn.onclick = async () => { d.classList.add('hidden'); if (await loadState()) render(); };
}
function hideOffline() { const b = $('#offlineBar'); if (b) b.classList.add('hidden'); }
function subscribe() {
  if (channel) return;
  channel = sb.channel('admin-signals')
    .on('postgres_changes', {event: 'INSERT', schema: 'public', table: 'signals'}, () => refresh())
    .subscribe(status => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        try { sb.removeChannel(channel); } catch (e) {}
        channel = null;
        setTimeout(() => { if (!channel) subscribe(); }, 4000);
      }
    });
}

/* شبكة أمان: لو الريأل تايم فصل أو الموبايل رجع من الخلفية، بنسحب الحالة كل 20 ثانية */
function startPolling() {
  if (window.__qcPoll) return;
  window.__qcPoll = setInterval(() => {
    if (document.hidden || modalOpen) return;
    refresh();
  }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !modalOpen) refresh(); });
  window.addEventListener('online', () => { if (!modalOpen) refresh(); });
}
async function refresh() {
  if (modalOpen) { pending = true; return; }
  try {
    S = await rpc('admin_state', {p_pin: PIN});
    hideOffline();
    render();
    loadNotifications(true);
  } catch (e) {
    const msg = String((e && (e.message || e.error_description)) || e);
    if (/unauthorized|invalid|jwt/i.test(msg)) { clearPin(); location.reload(); }
    else showOffline();   /* مشكلة نت — نسيب الجلسة زي ما هي */
  }
}

/* ---------- إشعارات المعلمات ---------- */
const N_ICON = {login: '🔑', session: '📚', delete: '🗑️', reset: '🔄', target: '🎯', slot: '🗓️'};

async function loadNotifications(announce) {
  try {
    const r = await rpc('admin_notifications', {p_pin: PIN});
    if (!r || !r.ok) return;
    const items = r.items || [];
    const newest = items.length ? items[0].at : null;
    if (announce && nLastAt && newest && newest > nLastAt) {
      const fresh = items.filter(i => i.at > nLastAt);
      if (fresh.length) {
        ding();
        const f = fresh[0];
        toast((f.teacher || 'معلمة') + ' ' + f.action + (f.detail ? ' — ' + f.detail : ''), 'ok');
      }
    }
    if (!nLastAt && newest) nLastAt = newest;
    if (announce && newest && newest > nLastAt) nLastAt = newest;
    N = {unread: r.unread || 0, items};
    renderBell();
    if (bellOpen) $('#bellList').innerHTML = bellListHTML();
  } catch (e) { /* الشبكة فصلت — نحاول تاني مع التحديث اللي بعده */ }
}

function renderBell() {
  const b = $('#nBadge');
  if (!b) return;
  const n = N.unread || 0;
  b.textContent = n > 99 ? '99+' : String(n);
  b.classList.toggle('hidden', n === 0);
  const btn = $('#bellBtn');
  if (btn) btn.classList.toggle('ringing', n > 0);
}

function bellListHTML() {
  if (!N.items.length) return '<div class="bell-empty">مفيش حركة من المعلمات لسه</div>';
  return N.items.map(i => `
    <div class="n-item ${i.read ? '' : 'unread'}">
      <div class="n-ico">${N_ICON[i.kind] || '🔔'}</div>
      <div class="n-body">
        <div class="n-top"><span class="n-who">${esc(i.teacher || 'معلمة')}</span><span class="n-what">${esc(i.action || '')}</span></div>
        ${i.detail ? `<div class="n-det">${esc(i.detail)}</div>` : ''}
        <div class="n-time">${fmtDT(i.at)}</div>
      </div>
    </div>`).join('');
}

function toggleBell() {
  bellOpen = !bellOpen;
  const p = $('#bellPanel');
  p.classList.toggle('hidden', !bellOpen);
  if (bellOpen) {
    $('#bellList').innerHTML = bellListHTML();
    markNotificationsRead(null);
  }
}

async function markNotificationsRead(id) {
  try {
    const r = await rpc('admin_read_notifications', {p_pin: PIN, p_id: id});
    if (r && r.ok) {
      N = {unread: r.unread || 0, items: r.items || []};
      renderBell();
      $('#bellList').innerHTML = bellListHTML();
    }
  } catch (e) { /* ignore */ }
}

/* نغمة خفيفة عند وصول إشعار جديد */
let audioCtx = null;
function ding() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    [[880, 0], [1174, 0.14]].forEach(([f, t]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, now + t);
      g.gain.linearRampToValueAtTime(0.09, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + t + 0.38);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now + t); o.stop(now + t + 0.42);
    });
  } catch (e) { /* الصوت مش متاح — الإشعار نفسه بيظهر عادي */ }
}


/* ---------- إشعارات الموبايل (Web Push) ---------- */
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

async function setupPush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      pushState = (isIOS() && !isStandalone()) ? 'ios-install' : 'unsupported';
      return renderPushCard();
    }
    if (Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) {}
    }
    const reg = await navigator.serviceWorker.register('/sw.js', {scope: '/'});
    await navigator.serviceWorker.ready;
    if (Notification.permission !== 'granted') {
      pushState = Notification.permission === 'denied' ? 'denied' : 'default';
      return renderPushCard();
    }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uToU8(QC.vapid)});
    }
    const j = sub.toJSON();
    await rpc('admin_push_subscribe', {p_pin: PIN, p: {endpoint: j.endpoint, keys: j.keys, label: (isIOS() ? 'iPhone' : 'Android/كمبيوتر')}});
    pushState = 'ok';
  } catch (e) {
    pushState = 'error';
  }
  renderPushCard();
}

function renderPushCard() {
  const el = $('#pushCard');
  if (el) el.innerHTML = pushCardInner();
}

function pushCardInner() {
  const map = {
    ok: ['green', '✅ الإشعارات مفعّلة على الجهاز ده — هتوصلك حتى لو التطبيق مقفول'],
    denied: ['red', '❌ الإشعارات مرفوضة على الجهاز ده. من إعدادات المتصفح ← الموقع ده ← الإشعارات، فعّلها وبعدين افتح التطبيق تاني'],
    default: ['gold', 'لسه محتاج توافق على إذن الإشعارات'],
    'ios-install': ['gold', 'على الآيفون الإشعارات بتشتغل بعد ما تضيف التطبيق على الشاشة الرئيسية'],
    unsupported: ['grey', 'المتصفح ده مش بيدعم الإشعارات — افتح الرابط من سفاري أو كروم'],
    error: ['red', 'حصلت مشكلة في تفعيل الإشعارات — اقفل التطبيق وافتحه تاني'],
    unknown: ['grey', 'بيتجهز…']
  };
  const [kind, msg] = map[pushState] || map.unknown;
  const iosSteps = pushState === 'ios-install' ? `
    <div class="hint" style="font-size:.8rem;line-height:2;margin-top:6px">
      <b>خطوات الآيفون (٣ خطوات):</b><br>
      ١) افتح الرابط في <b>سفاري</b><br>
      ٢) اضغط زرار المشاركة ⬆️ ← <b>إضافة إلى الشاشة الرئيسية</b><br>
      ٣) افتح أيقونة «ركن القرآن» من الشاشة الرئيسية ووافق على الإشعارات
    </div>` : '';
  return `
    <div class="section-title" style="margin-top:0">🔔 إشعارات الموبايل</div>
    <div class="pill ${kind}" style="display:block;padding:9px 11px;font-size:.8rem;line-height:1.9">${msg}</div>
    ${iosSteps}
    <div class="hint" style="font-size:.72rem;color:var(--muted);margin-top:6px">أي حركة من أي معلمة (دخول، تسجيل حلقة، تعديل، تراجع) بتوصلك إشعار على الموبايل، وجوه اللوحة كمان في الجرس فوق.</div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="btn sm ghost" id="pushEnable" style="flex:1">فعّل الإشعارات</button>
      <button class="btn sm gold" id="pushTest" style="flex:1">جرّب الإشعار</button>
    </div>`;
}

async function testPush() {
  try {
    const r = await rpc('admin_push_test', {p_pin: PIN});
    if (r && r.ok) toast('اتبعت إشعار تجربة — استنى ثانية');
    else toast('مفيش جهاز مفعّل عليه الإشعارات لسه — فعّلها الأول', 'err');
  } catch (e) {
    toast('مش قادر أبعت الإشعار', 'err');
  }
}

/* ---------- rates ---------- */
async function autoRate(silent = true) {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', {cache: 'no-store'});
    const j = await r.json();
    if (!j || !j.rates || !j.rates.EGP || !j.rates.GBP) throw new Error('bad');
    const usd = round2(j.rates.EGP);
    const gbp = round2(j.rates.EGP / j.rates.GBP);
    if (Math.abs(usd - Number(S.settings.usd_egp)) > 0.005 || Math.abs(gbp - Number(S.settings.gbp_egp)) > 0.005) {
      await rpc('admin_save_settings', {p_pin: PIN, p: {usd_egp: usd, gbp_egp: gbp}});
      S = await rpc('admin_state', {p_pin: PIN});
      render();
      if (!silent) toast('تم تحديث أسعار الصرف');
    } else if (!silent) {
      toast('أسعار الصرف محدّثة بالفعل');
    }
  } catch (e) {
    if (!silent) toast('مش قادر أجيب السعر دلوقتي — استخدم الإدخال اليدوي', 'err');
  }
}

/* ---------- derived ---------- */
function activeStudents() { return S.students.filter(s => s.status === 'مستمر'); }
function renewAlerts() {
  return activeStudents().filter(s => Number(s.completed_hours) >= Number(s.monthly_hours) && Number(s.monthly_hours) > 0);
}
function teacherById(id) { return S.teachers.find(t => t.id === id); }

/* ---------- render ---------- */
function render() {
  $('#hMonth').textContent = 'الشهر: ' + S.settings.month_label + ' · ' + activeStudents().length + ' طالبة نشطة';
  $('#rUsd').textContent = nf(S.settings.usd_egp);
  $('#rGbp').textContent = nf(S.settings.gbp_egp);
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === TAB));
  const v = $('#view');
  v.innerHTML = TAB === 'home' ? viewHome()
    : TAB === 'students' ? viewStudents()
    : TAB === 'teachers' ? viewTeachers()
    : TAB === 'schedule' ? viewSchedule()
    : TAB === 'pay' ? viewPay()
    : TAB === 'log' ? viewLog()
    : TAB === 'reports' ? viewReports()
    : viewSettings();
  bindView();
}

function pushBanner() {
  if (pushState === 'ok') return '';
  const txt = pushState === 'ios-install'
    ? 'على الآيفون: ضيف التطبيق على الشاشة الرئيسية وفعّل الإشعارات'
    : pushState === 'denied'
      ? 'الإشعارات مرفوضة — فعّلها من إعدادات المتصفح'
      : 'فعّل إشعارات الموبايل عشان توصلك حركة المعلمات';
  return `<div class="card" style="padding:11px 13px;margin-bottom:10px;display:flex;align-items:center;gap:10px;background:#fff7e6;border:1px solid #f0d9a8">
    <div style="flex:1;font-size:.82rem;font-weight:700;color:#8a6d1f;line-height:1.8">🔔 ${txt}</div>
    <button class="btn sm gold" id="pushEnable" style="flex:0 0 auto">فعّل</button>
  </div>`;
}

function viewHome() {
  const t = S.totals;
  const active = activeStudents();
  const sched = active.reduce((a, s) => a + Number(s.monthly_hours), 0);
  const alerts = renewAlerts();
  const budget = Number(t.teacher_pay) * (1 + Number(S.settings.buffer_pct) / 100);
  return `
  ${pushBanner()}
  ${alerts.length ? `<div class="banner">🔔 <b>تنبيه تجديد اشتراك</b> — ${alerts.length} طالبة وصلت هدف الشهر: ${alerts.map(a => esc(a.name)).join('، ')}</div>` : ''}
  <div class="grid2">
    <div class="stat green"><span class="label">💵 المُحصّل فعليًا</span><span class="value">${egp(t.collected_egp)}</span><span class="hint">من ${active.filter(s => s.paid).length} طالبة دفعت</span></div>
    <div class="stat"><span class="label">📈 المتوقع الشهري</span><span class="value">${egp(t.expected_egp)}</span><span class="hint">إجمالي الاشتراكات</span></div>
    <div class="stat red"><span class="label">⏳ المتبقي عند الطالبات</span><span class="value">${egp(t.remaining_egp)}</span><span class="hint">${active.filter(s => !s.paid).length} طالبة لم تدفع</span></div>
    <div class="stat"><span class="label">⏱️ الساعات</span><span class="value">${iso(nf(t.completed_hours) + ' / ' + nf(sched))}</span><span class="hint">مكتملة / مجدولة</span></div>
    <div class="stat gold"><span class="label">👩‍🏫 ميزانية المعلمات</span><span class="value">${egp(budget)}</span><span class="hint">${egp(t.teacher_pay)} + ${nf(S.settings.buffer_pct)}% احتياطي</span></div>
    <div class="stat"><span class="label">🤝 حصة الشريك (أحمد محمود)</span><span class="value">${egp(t.hr_share)}</span><span class="hint">${nf(S.settings.hr_pct)}% من الربح الإجمالي</span></div>
    <div class="stat green"><span class="label">🏦 صافي ربح المالك</span><span class="value">${egp(t.net_profit)}</span><span class="hint">الربح الإجمالي ${egp(t.gross_profit)}</span></div>
    <div class="stat"><span class="label">👩‍🎓 الطالبات</span><span class="value">${active.length}</span><span class="hint">${S.students.filter(s => s.status !== 'مستمر').length} متوقفة</span></div>
  </div>
  <div class="section-title">🗓️ مواعيد النهاردة — ${dayName(cairoWeekday())}</div>
  ${todaySlots()}
  <div class="section-title">أحدث الحلقات</div>
  ${S.sessions.slice(0, 5).map(sessRow).join('') || '<div class="empty">لسه مفيش حلقات متسجلة الشهر ده</div>'}
  `;
}

function todaySlots() {
  const wd = cairoWeekday();
  const items = (S.slots || []).filter(s => Number(s.weekday) === wd).sort((a, b) => String(a.time).localeCompare(String(b.time)));
  if (!items.length) return '<div class="empty">مفيش مواعيد النهاردة</div>';
  return items.map(sl => `<div class="card" style="padding:10px 13px;margin-bottom:8px">
    <div class="session-row" style="border:none;padding:0">
      <div><div class="who">${iso(sl.time)} — ${esc(sl.student_name || '—')}</div>
        <div class="when">${esc(sl.teacher_name || 'قيد التسكين')}</div></div>
    </div></div>`).join('');
}

function sessRow(s) {
  return `<div class="card" style="padding:11px 13px;margin-bottom:8px">
    <div class="session-row" style="border:none;padding:0">
      <div><div class="who">${esc(s.student_name || '—')}</div>
        <div class="when">${esc(s.teacher_name || '')} · ${s.minutes} دقيقة · ${esc(s.session_date || '')} · ${s.cycle_ended_at ? 'دورة سابقة' : 'الدورة الحالية'}</div></div>
      <div class="tag-row">
        <button class="btn sm grey" data-edit-session="${s.id}">تعديل</button>
        <button class="btn sm red" data-del-session="${s.id}">حذف</button>
      </div>
    </div></div>`;
}

function viewStudents() {
  const list = S.students;
  return `
  <button class="btn block lg" id="addStudent" style="margin-bottom:14px">＋ إضافة طالب</button>
  <input id="stuSearch" class="field" placeholder="ابحث باسم الطالبة…" style="width:100%;padding:12px;border-radius:12px;border:1px solid var(--line);margin-bottom:12px">
  <div id="stuList">${list.map(studentCard).join('') || '<div class="empty">مفيش طالبات</div>'}</div>`;
}

function studentCard(s) {
  const done = Number(s.completed_hours), target = Number(s.monthly_hours);
  const pct = target ? Math.min(100, Math.round(done / target * 100)) : 0;
  const reached = target > 0 && done >= target;
  return `<div class="student-card" data-name="${esc(s.name)}">
    <div class="student-top">
      <div>
        <div class="student-name">${esc(s.name)}</div>
        <div class="student-meta">
          <span class="pill">${esc(s.teacher_name || 'قيد التسكين')}</span>
          <span class="pill grey">${s.country === 'US' ? '🇺🇸 أمريكا' : '🇬🇧 بريطانيا'}</span>
          ${s.status !== 'مستمر' ? '<span class="pill red">متوقف</span>' : ''}
          ${reached ? '<span class="pill gold">🔔 تجديد</span>' : ''}
        </div>
      </div>
      <div style="text-align:left">
        <div class="amount">${money(s.fee, s.currency)}</div>
        <div class="hint" style="font-size:.7rem;color:var(--muted)">${egp(toEGP(Number(s.fee), s.currency))}</div>
      </div>
    </div>
    <div class="progress ${reached ? 'done' : ''}"><i style="width:${pct}%"></i></div>
    <div class="cycle-line">
      <span class="pill ${reached ? 'gold' : ''}">الدورة: ${iso(nf(done) + ' / ' + nf(target))}</span>
      <span class="pill grey">الشهر: ${iso(nf(s.month_hours || 0) + ' ساعة')} · ${iso(s.month_sessions || 0)} حلقة</span>
      ${Number(s.resets_count) ? `<span class="pill grey">اتصفّر ${iso(s.resets_count)}×</span>` : ''}
      ${(s.slots && s.slots.length) ? `<span class="pill grey">من المواعيد: ${iso(nf(s.slots.length * 4))} ساعة/شهر</span>` : ''}
    </div>
    ${(s.target_changed_by_teacher && s.target_changes && s.target_changes[0]) ? `<div class="hint" style="font-size:.72rem;color:#8a6d1f;font-weight:700;margin-top:4px">✏️ الهدف عدّلته المعلمة: ${iso(nf(s.target_changes[0].old) + ' → ' + nf(s.target_changes[0].new))} ساعة — ${esc(s.target_changes[0].by || '—')} · ${iso(new Date(s.target_changes[0].at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}))}</div>` : ''}
    ${s.last_reset_at ? `<div class="hint" style="font-size:.7rem;color:var(--muted);margin-top:4px">آخر تصفير: ${iso(new Date(s.last_reset_at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}))} — ${esc(s.last_reset_by || '—')}</div>` : ''}
    <div class="slot-line">🗓️ ${(s.slots && s.slots.length)
      ? s.slots.map(sl => `<span class="slot-chip">${dayName(sl.weekday)} ${iso(sl.time)}</span>`).join('')
      : '<span style="color:var(--muted)">مفيش مواعيد محددة</span>'}</div>
    <div class="rowline">
      <span>${iso(nf(done) + ' / ' + nf(target))} ساعة · ${iso(s.completed_sessions)} حلقة</span>
      <span class="tag-row">
        ${WAG[s.id] ? `<button class="btn sm ghost" data-openwa="${s.id}">🔗 الجروب</button>` : ''}
        <button class="btn sm ghost" data-edit="${s.id}">تعديل</button>
        <button class="btn sm grey" data-del="${s.id}">حذف</button>
      </span>
    </div>
  </div>`;
}

function viewTeachers() {
  const rate = Number(S.settings.teacher_rate);
  return S.teachers.map(tc => {
    const hours = Number(tc.completed_hours), expected = Number(tc.expected_hours);
    const earned = hours * rate, expectedPay = expected * rate;
    const pct = expected ? Math.min(100, Math.round(hours / expected * 100)) : 0;
    return `<div class="card">
      <div class="student-top">
        <div><div class="student-name">${esc(tc.name)}</div>
          <div class="student-meta"><span class="pill">${iso(tc.students)} طالبة</span>
          ${tc.settled
            ? `<span class="pill gold">✅ اتصفّى ${new Date(tc.settled_at).toLocaleDateString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit'})}</span>`
            : '<span class="pill grey">لسه ما اتصفّاش</span>'}</div></div>
        <div style="text-align:left"><div class="amount">${egp(earned)}</div>
          <div style="font-size:.7rem;color:var(--muted)">من ${egp(expectedPay)}</div></div>
      </div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="rowline"><span>${iso(nf(hours) + ' / ' + nf(expected))} ساعة الشهر ده</span>
        <span class="tag-row">
          <button class="btn sm ghost" data-slip="${tc.id}">كشف الراتب 📲</button>
          ${tc.settled
            ? `<button class="btn sm grey" data-unsettle="${tc.id}">تراجع عن التصفية</button>`
            : `<button class="btn sm gold" data-settle="${tc.id}">تصفية حساب المعلمة</button>`}
        </span></div>
      ${tc.settled ? `<div class="hint" style="font-size:.72rem;color:var(--muted);margin-top:4px">اتصفّى ${egp(tc.settled_amount)} مقابل ${iso(nf(tc.settled_hours))} ساعة · ${new Date(tc.settled_at).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}</div>` : ''}
    </div>`;
  }).join('');
}

function viewPay() {
  const active = activeStudents();
  const usd = active.filter(s => s.currency === 'USD' && s.paid);
  const gbp = active.filter(s => s.currency === 'GBP' && s.paid);
  const paid = active.filter(s => s.paid);
  const unpaid = active.filter(s => !s.paid);
  const collectedEGP = paid.reduce((a, s) => a + toEGP(Number(s.fee), s.currency), 0);
  const remainingEGP = unpaid.reduce((a, s) => a + toEGP(Number(s.fee), s.currency), 0);
  const row = (s, isPaid) => `<div class="card" style="padding:11px 13px;margin-bottom:8px">
    <div class="student-top">
      <div><div class="student-name">${esc(s.name)}</div>
        <div class="student-meta"><span class="pill grey">${esc(s.teacher_name || 'قيد التسكين')}</span>
        <span class="pill ${isPaid ? '' : 'red'}">${isPaid ? 'دفعت' : 'لم تدفع'}</span></div></div>
      <div style="text-align:left"><div class="amount">${money(s.fee, s.currency)}</div>
        <div style="font-size:.7rem;color:var(--muted)">${egp(toEGP(Number(s.fee), s.currency))}</div></div>
    </div>
    <div class="rowline">
      <span>${s.paid_at ? 'دفعت ' + new Date(s.paid_at).toLocaleDateString((window.QC_LOC||'ar-EG')) : ''}</span>
      <span class="tag-row">
        ${isPaid
          ? `<button class="btn sm grey" data-unpay="${s.id}">تراجع</button>`
          : `<button class="btn sm gold" data-pay="${s.id}">تسجيل دفع ✅</button>
             <button class="btn sm ghost" data-remind="${s.id}">تذكير واتساب 📲</button>`}
      </span>
    </div></div>`;
  return `
  <div class="grid2">
    <div class="stat green"><span class="label">💵 المُحصّل بالدولار</span><span class="value">${iso(nf(usd.reduce((a, s) => a + Number(s.fee), 0)) + ' $')}</span><span class="hint">${usd.length} طالبة دفعت</span></div>
    <div class="stat green"><span class="label">💷 المُحصّل بالإسترليني</span><span class="value">${iso(nf(gbp.reduce((a, s) => a + Number(s.fee), 0)) + ' £')}</span><span class="hint">${gbp.length} طالبة دفعت</span></div>
    <div class="stat gold"><span class="label">🏦 إجمالي الفلوس في جيبك الآن</span><span class="value">${egp(collectedEGP)}</span><span class="hint">بسعر اليوم</span></div>
    <div class="stat red"><span class="label">⏳ المتبقي عند الطلاب</span><span class="value">${egp(remainingEGP)}</span><span class="hint">${unpaid.length} طالبة</span></div>
  </div>
  <div class="section-title">لم تدفع (${unpaid.length})</div>
  ${unpaid.map(s => row(s, false)).join('') || '<div class="empty">كل الطالبات دفعت 🎉</div>'}
  <div class="section-title">دفعت (${paid.length})</div>
  ${paid.map(s => row(s, true)).join('') || '<div class="empty">لسه محدش دفع</div>'}`;
}

function viewLog() {
  return `
  <button class="btn block ghost" id="addSession" style="margin-bottom:12px">＋ تسجيل حلقة يدويًا</button>
  <div class="section-title">سجل الحلقات المنفذة (${S.sessions.length})</div>
  ${S.sessions.map(sessRow).join('') || '<div class="empty">مفيش حلقات لسه</div>'}
  <div class="section-title">دورات الطالبات (${(S.cycles || []).length})</div>
  ${(S.cycles || []).slice(0, 40).map(cycleCard).join('') || '<div class="empty">مفيش دورات لسه</div>'}`;
}

function viewSettings() {
  const st = S.settings;
  return `
  <div class="card">
    <div class="section-title" style="margin-top:0">💱 أسعار الصرف</div>
    <div class="inline">
      <div class="field"><label>الدولار → جنيه</label><input id="setUsd" type="number" step="0.01" value="${st.usd_egp}"></div>
      <div class="field"><label>الإسترليني → جنيه</label><input id="setGbp" type="number" step="0.01" value="${st.gbp_egp}"></div>
    </div>
    <p class="note">آخر تحديث: ${new Date(st.rates_updated_at).toLocaleString((window.QC_LOC||'ar-EG'))} — الأرقام دي بتتحدث أوتوماتيك من سعر السوق، وأي تعديل يدوي هنا بيلغي الأوتوماتيك.</p>
    <button class="btn block sm" id="saveRates" style="margin-top:8px">حفظ أسعار الصرف</button>
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">💳 بيانات التحويل</div>
    <div class="field"><label>Zelle</label><input id="setZelle" value="${esc(st.zelle || '')}" placeholder="الإيميل أو رقم الموبايل المسجل في Zelle"></div>
    <div class="field"><label>Cash App</label><input id="setCash" value="${esc(st.cashapp || '')}" placeholder="$cashtag"></div>
    <button class="btn block sm" id="savePay">حفظ بيانات التحويل</button>
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">🧮 الحسابات</div>
    <div class="inline">
      <div class="field"><label>سعر ساعة المعلمة (ج.م)</label><input id="setRate" type="number" value="${st.teacher_rate}"></div>
      <div class="field"><label>احتياطي الميزانية %</label><input id="setBuf" type="number" value="${st.buffer_pct}"></div>
    </div>
    <div class="field"><label>حصة الشريك %</label><input id="setHr" type="number" value="${st.hr_pct}"></div>
    <button class="btn block sm" id="saveCalc">حفظ الحسابات</button>
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">🔑 أرقام المعلمات السرية</div>
    ${S.teachers.map(t => `<div class="rowline"><span>${esc(t.name)}</span>
      <button class="btn sm ghost" data-tpin="${t.id}">تغيير الرقم</button></div>`).join('')}
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">🔐 رقمك السري (لوحة الإدارة)</div>
    <div class="field"><label>رقم سري جديد</label><input id="newAdminPin" type="password" inputmode="numeric" placeholder="••••"></div>
    <button class="btn block sm" id="saveAdminPin">تغيير الرقم السري</button>
  </div>

  <div class="card" id="pushCard">
    ${pushCardInner()}
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">🚪 الخروج من الجهاز</div>
    <p class="note">الدخول محفوظ على الجهاز ده، فمش هيطلب منك الرقم السري تاني — إلا لو سجلت خروج أو مسحت بيانات المتصفح.</p>
    <button class="btn block red" id="logoutSettings" style="margin-top:8px">تسجيل الخروج</button>
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">📅 بدء شهر جديد</div>
    <p class="note">بيتحفظ ملخص الشهر الحالي في الأرشيف، وكل الطالبات بيرجعوا «لم يدفع»، والعدادات بتبدأ من جديد.</p>
    <button class="btn block red" id="newMonth" style="margin-top:10px">بدء شهر جديد</button>
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">💾 نسخة احتياطية</div>
    <p class="note">بينزّل ملف واحد فيه كل حاجة: الطالبات، المعلمات، الحلقات، الدورات، المواعيد، التصفيات، الإعدادات، وأرشيف الشهور. اعملها كل فترة واحتفظ بالملف بره الموبايل.</p>
    <button class="btn block" id="doBackup" style="margin-top:10px">نزّل نسخة احتياطية</button>
    <p class="note" id="bkNote" style="display:none;margin-top:8px"></p>
  </div>

  <div class="card">
    <div class="section-title" style="margin-top:0">🗑️ آخر الحذف</div>
    <p class="note">كل حذف بيتسجل هنا ببياناته ومين عمله، وينفع يترجع لو اتحذف بالغلط.</p>
    ${(S.deletions && S.deletions.length) ? S.deletions.slice(0, 15).map(d => `<div class="rowline" style="align-items:flex-start;gap:8px">
      <span style="flex:1"><b style="font-size:.82rem">${d.restored_at ? '↩️' : '🗑️'} ${esc(d.label)}</b><br>
      <span style="font-size:.7rem;color:var(--muted)">${esc(d.by)} · ${fmtDT(d.at)}${d.restored_at ? ' · رجع ' + fmtDT(d.restored_at) : ''}</span></span>
      ${d.restored_at ? '' : `<button class="btn sm ghost" data-undo-del="${d.id}">رجّع</button>`}
    </div>`).join('') : '<div class="empty">مفيش حذف متسجل</div>'}
  </div>

  <div class="section-title">الأرشيف</div>
  ${S.archives.map(a => `<div class="arch-card">
      <div class="student-top"><b>${esc(a.month_label)}</b><span class="amount">${egp(a.payload.collected_egp)}</span></div>
      <div class="student-meta">متوقع ${egp(a.payload.expected_egp)} · ${nf(a.payload.completed_hours)} ساعة · ${a.payload.sessions} حلقة</div>
      <div class="student-meta">رواتب ${egp(a.payload.teacher_pay)} · شريك ${egp(a.payload.hr_share)} · صافي ${egp(a.payload.net_profit)}</div>
      ${(a.payload.payouts && a.payload.payouts.length) ? `<div class="student-meta">تصفيات: ${a.payload.payouts.map(p => esc(p.teacher_name) + ' ' + egp(p.amount)).join(' · ')}</div>` : ''}
    </div>`).join('') || '<div class="empty">مفيش شهور مؤرشفة</div>'}`;
}

/* ---------- bind ---------- */
function bindView() {
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { TAB = b.dataset.tab; render(); });

  const lo = $('#logoutSettings'); if (lo) lo.onclick = logout;
  const rptSel = $('#rptMonth');
  if (rptSel) rptSel.onchange = () => { RPT = null; loadReport(rptSel.value); };
  const rptEx = $('#rptExcel'); if (rptEx) rptEx.onclick = exportReport;
  const rptPr = $('#rptPrint'); if (rptPr) rptPr.onclick = printReport;
  const rptRt = $('#rptRetry'); if (rptRt) rptRt.onclick = () => { RPT_ERROR = false; render(); };

  const add = $('#addStudent'); if (add) add.onclick = () => studentModal();
  const search = $('#stuSearch');
  if (search) search.oninput = () => {
    const q = search.value.trim();
    document.querySelectorAll('#stuList .student-card').forEach(c => {
      c.style.display = (!q || c.dataset.name.includes(q)) ? '' : 'none';
    });
  };
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => studentModal(b.dataset.edit));
  document.querySelectorAll('[data-openwa]').forEach(b => b.onclick = () => window.open(WAG[b.dataset.openwa], '_blank'));
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => delStudent(b.dataset.del));
  document.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => setPaid(b.dataset.pay, true));
  document.querySelectorAll('[data-unpay]').forEach(b => b.onclick = () => setPaid(b.dataset.unpay, false));
  document.querySelectorAll('[data-remind]').forEach(b => b.onclick = () => remind(b.dataset.remind));
  document.querySelectorAll('[data-slip]').forEach(b => b.onclick = () => slip(b.dataset.slip));
  document.querySelectorAll('[data-tpin]').forEach(b => b.onclick = () => teacherPinModal(b.dataset.tpin));
  document.querySelectorAll('[data-undo-del]').forEach(b => b.onclick = () => undoDelete(b.dataset.undoDel));
  document.querySelectorAll('[data-settle]').forEach(b => b.onclick = () => settleModal(b.dataset.settle));
  document.querySelectorAll('[data-unsettle]').forEach(b => b.onclick = () => unsettleModal(b.dataset.unsettle));
  document.querySelectorAll('[data-del-session]').forEach(b => b.onclick = () => delSession(b.dataset.delSession));
  document.querySelectorAll('[data-edit-session]').forEach(b => b.onclick = () => editSession(b.dataset.editSession));
  const addS = $('#addSession'); if (addS) addS.onclick = () => addSessionModal();
  const asa = $('#addSlotAdmin'); if (asa) asa.onclick = () => slotModal();
  document.querySelectorAll('[data-delsched]').forEach(b => b.onclick = () => delSlot(b.dataset.delsched));

  const sr = $('#saveRates'); if (sr) sr.onclick = async () => {
    await rpc('admin_save_settings', {p_pin: PIN, p: {usd_egp: Number($('#setUsd').value), gbp_egp: Number($('#setGbp').value)}});
    toast('تم حفظ أسعار الصرف'); refresh();
  };
  const sp = $('#savePay'); if (sp) sp.onclick = async () => {
    await rpc('admin_save_settings', {p_pin: PIN, p: {zelle: $('#setZelle').value.trim(), cashapp: $('#setCash').value.trim()}});
    toast('تم الحفظ'); refresh();
  };
  const sc = $('#saveCalc'); if (sc) sc.onclick = async () => {
    await rpc('admin_save_settings', {p_pin: PIN, p: {teacher_rate: Number($('#setRate').value), buffer_pct: Number($('#setBuf').value), hr_pct: Number($('#setHr').value)}});
    toast('تم الحفظ'); refresh();
  };
  const sap = $('#saveAdminPin'); if (sap) sap.onclick = async () => {
    const v = $('#newAdminPin').value.trim();
    if (v.length < 4) return toast('الرقم لازم 4 أرقام على الأقل', 'err');
    await rpc('admin_save_settings', {p_pin: PIN, p: {new_admin_pin: v}});
    PIN = v; savePin(v);
    toast('تم تغيير الرقم السري');
  };
  const nm = $('#newMonth'); if (nm) nm.onclick = () => newMonth();
  const bk = $('#doBackup'); if (bk) bk.onclick = () => doBackup();
}

/* ---------- actions ---------- */
function studentModal(id) {
  const s = id ? S.students.find(x => x.id === id) : null;
  const teachers = S.teachers.map(t => `<option value="${t.id}" ${s && s.teacher_id === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  openModal(`
    <h3>${s ? 'تعديل بيانات الطالبة' : 'إضافة طالب'}<button class="close" onclick="closeModal()">×</button></h3>
    <div class="field"><label>اسم الطالب</label><input id="mName" value="${s ? esc(s.name) : ''}"></div>
    <div class="field"><label>المعلمة</label><select id="mTeacher"><option value="">قيد التسكين</option>${teachers}</select></div>
    <div class="inline">
      <div class="field"><label>عدد الساعات الشهرية</label><input id="mHours" type="number" step="0.5" value="${s ? s.monthly_hours : 4}">
        ${s && s.target_changes && s.target_changes.length ? `<div class="hint">آخر تعديلات الهدف: ${s.target_changes.map(c => iso(nf(c.old) + '→' + nf(c.new)) + ' ' + esc(c.by || '')).join(' · ')}</div>` : ''}
        ${s && s.slots && s.slots.length ? `<div class="hint">من المواعيد الأسبوعية: ${iso(nf(s.slots.length * 4))} ساعة/شهر (${iso(s.slots.length)} ميعاد أسبوعيًا × ٤ أسابيع × ساعة)</div>` : ''}</div>
      <div class="field"><label>قيمة الاشتراك</label><input id="mFee" type="number" step="0.01" value="${s ? s.fee : 0}"></div>
    </div>
    <div class="field"><label>العملة</label>
      <select id="mCur">
        <option value="USD" ${s && s.currency === 'USD' ? 'selected' : ''}>دولار $</option>
        <option value="GBP" ${s && s.currency === 'GBP' ? 'selected' : ''}>إسترليني £</option>
        <option value="EGP" ${s && s.currency === 'EGP' ? 'selected' : ''}>جنيه مصري ج.م</option>
      </select></div>
    <div class="inline">
      <div class="field"><label>حالة الطالب</label>
        <select id="mStatus"><option value="مستمر" ${s && s.status === 'مستمر' ? 'selected' : ''}>مستمر</option>
        <option value="متوقف" ${s && s.status === 'متوقف' ? 'selected' : ''}>متوقف</option></select></div>
      <div class="field"><label>حالة الدفع</label>
        <select id="mPaid"><option value="0" ${s && !s.paid ? 'selected' : ''}>لم يدفع</option>
        <option value="1" ${s && s.paid ? 'selected' : ''}>دفع</option></select></div>
    </div>
    <div class="field"><label>الدولة</label>
      <select id="mCountry"><option value="UK" ${s && s.country === 'UK' ? 'selected' : ''}>بريطانيا</option>
      <option value="US" ${s && s.country === 'US' ? 'selected' : ''}>أمريكا</option></select></div>
    ${s ? `<div class="field"><label>لينك جروب واتساب (اختياري)</label>
      <input id="mWaGroup" dir="ltr" placeholder="https://chat.whatsapp.com/..." value="${esc(WAG[s.id] || '')}">
      <div class="hint">لو حطيت اللينك، زرار التذكير عند المعلمة بيفتح جروب الطالبة على طول.</div></div>` : ''}
    <div class="egp-preview" id="mPreview">إجمالي الدفع بسعر اليوم: —</div>
    <button class="btn block lg" id="mSave" style="margin-top:14px">حفظ</button>
  `);
  const upd = () => {
    const fee = Number($('#mFee').value) || 0, cur = $('#mCur').value;
    $('#mPreview').textContent = 'إجمالي الدفع بسعر اليوم: ' + egp(toEGP(fee, cur));
  };
  ['#mFee', '#mCur'].forEach(s2 => $(s2).addEventListener('input', upd));
  $('#mCur').addEventListener('change', upd);
  upd();
  $('#mSave').onclick = async () => {
    const p = {
      name: $('#mName').value.trim(),
      teacher_id: $('#mTeacher').value,
      monthly_hours: Number($('#mHours').value),
      fee: Number($('#mFee').value),
      currency: $('#mCur').value,
      status: $('#mStatus').value,
      country: $('#mCountry').value,
      paid: $('#mPaid').value === '1'
    };
    if (!p.name) return toast('اكتب اسم الطالب', 'err');
    if (id) p.id = id;
    await rpc('admin_upsert_student', {p_pin: PIN, p});
    const wag = $('#mWaGroup');
    if (id && wag) {
      const r2 = await rpc('admin_set_wa_group', {p_pin: PIN, p_student: id, p_link: wag.value.trim()});
      if (r2 && r2.ok) { if (r2.wa_group) WAG[id] = r2.wa_group; else delete WAG[id]; }
      else { closeModal(); toast('اللينك مش صح — لازم chat.whatsapp.com', 'err'); refresh(); return; }
    }
    closeModal(); toast(id ? 'تم التعديل' : 'تمت الإضافة'); refresh();
  };
}

async function delStudent(id) {
  const s = S.students.find(x => x.id === id);
  const sess = Number(s.total_sessions || 0), hrs = Number(s.total_hours || 0);
  const slots = (s.slots || []).length;
  openModal(`<h3>حذف طالبة<button class="close" onclick="closeModal()">×</button></h3>
    <p>هتحذف <b>${esc(s.name)}</b> — ومعاها <b>${iso(nf(sess))}</b> حلقة متسجلة ليها من أول ما بدأت (${iso(nf(hrs))} ساعة)، وكل دوراتها${slots ? ' و' + iso(nf(slots)) + ' ميعاد' : ''}.</p>
    <p class="note">الحذف بيتسجل في «آخر الحذف» في الإعدادات وينفع يترجع. لو عايز توقف بس، غيّر حالتها لـ«متوقف» بدل الحذف.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesDel">احذف الطالبة</button></div>`);
  $('#yesDel').onclick = async () => {
    await rpc('admin_delete_student', {p_pin: PIN, p_student: id});
    closeModal(); toast('تم الحذف'); refresh();
  };
}

async function setPaid(id, paid) {
  await rpc('admin_set_paid', {p_pin: PIN, p_student: id, p_paid: paid});
  toast(paid ? 'تم تسجيل الدفع ✅' : 'تم التراجع');
  refresh();
}

function remind(id) {
  const s = S.students.find(x => x.id === id);
  const st = S.settings;
  const val = s.currency === 'USD' ? nf(s.fee) + '$' : s.currency === 'GBP' ? nf(s.fee) + '£' : nf(s.fee) + ' ج.م';
  let msg;
  if (s.currency === 'USD') {
    msg = `السلام عليكم ورحمة الله وبركاته، إزيك يا أم ${s.name}؟ بتواصل مع حضرتك بخصوص دفع الاشتراك الجديد (${val}). التحويل متاح عبر حساب Zelle: ${st.zelle || '—'} أو حساب Cash App: ${st.cashapp || '—'}. جزاكم الله خيراً.`;
  } else {
    msg = `السلام عليكم ورحمة الله وبركاته، إزيك يا أم ${s.name}؟ بتواصل مع حضرتك بخصوص دفع الاشتراك الجديد (${val}). التحويل متاح على نفس التطبيق وعلى نفس الحساب. جزاكم الله خيراً.`;
  }
  openModal(`<h3>رسالة تذكير — ${esc(s.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <div class="card" style="background:var(--green-light);border:none"><p style="margin:0;font-size:.9rem;line-height:1.8">${esc(msg)}</p></div>
    <div class="inline" style="margin-top:12px">
      <button class="btn" id="waOpen">فتح واتساب</button>
      <button class="btn ghost" id="waCopy">نسخ الرسالة</button>
    </div>
    <p class="note" style="margin-top:10px">واتساب هيفتح وانت تختار رقم الأم من جهات الاتصال.</p>`);
  $('#waOpen').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
  $('#waCopy').onclick = async () => { await navigator.clipboard.writeText(msg); toast('تم نسخ الرسالة'); };
}

function slip(id) {
  const t = S.teachers.find(x => x.id === id);
  const rate = Number(S.settings.teacher_rate);
  const earned = Number(t.completed_hours) * rate;
  const expected = Number(t.expected_hours) * rate;
  const txt = `كشف راتب المعلمة ${t.name}\nالشهر: ${S.settings.month_label}\nالطالبات: ${t.students}\nالساعات المنفذة: ${nf(t.completed_hours)} من ${nf(t.expected_hours)}\nسعر الساعة: ${nf(rate)} ج.م\nالمستحق حتى الآن: ${nf(earned)} ج.م\nالمتوقع كامل الشهر: ${nf(expected)} ج.م`;
  openModal(`<h3>كشف راتب ${esc(t.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <div class="card" style="background:#fff"><pre style="white-space:pre-wrap;margin:0;font-family:inherit;font-size:.9rem;line-height:1.9">${esc(txt)}</pre></div>
    <div class="inline" style="margin-top:12px"><button class="btn" id="slWa">إرسال واتساب</button>
    <button class="btn ghost" id="slCopy">نسخ</button></div>`);
  $('#slWa').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
  $('#slCopy').onclick = async () => { await navigator.clipboard.writeText(txt); toast('تم النسخ'); };
}

function settleModal(id) {
  const t = S.teachers.find(x => x.id === id);
  const rate = Number(S.settings.teacher_rate);
  const hours = Number(t.completed_hours);
  const pay = Math.round(hours * rate);
  openModal(`<h3>تصفية حساب ${esc(t.name)}<button class="close" onclick="closeModal()">×</button></h3>
    <div class="card" style="background:var(--green-light);border:none;margin:12px 0">
      <div class="rowline" style="border:none"><span>ساعات الشهر</span><b>${iso(nf(hours))}</b></div>
      <div class="rowline" style="border:none"><span>المستحق بسعر الساعة</span><b>${egp(pay)}</b></div>
      <div class="rowline" style="border:none"><span>الشهر</span><b>${iso(S.settings.month_label)}</b></div>
    </div>
    <div class="field"><label>المبلغ اللي اتدفع فعلًا (ج.م)</label><input id="stAmount" type="number" step="1" value="${pay}"></div>
    <p class="note">ده بيسجل إن حسابها اتصفّى الشهر ده، وبيفضل محفوظ في الأرشيف مع الشهر. الأرقام بعد كده تبدأ من جديد لشهر جديد.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn gold" id="yesSettle">تم الدفع — صفّي الحساب</button></div>`);
  $('#yesSettle').onclick = async () => {
    const amt = Number($('#stAmount').value);
    if (!(amt >= 0)) return toast('اكتب مبلغ صحيح', 'err');
    await rpc('admin_settle_teacher', {p_pin: PIN, p_teacher: id, p_amount: amt});
    closeModal(); toast('تم تسجيل تصفية حساب ' + t.name); refresh();
  };
}

function unsettleModal(id) {
  const t = S.teachers.find(x => x.id === id);
  openModal(`<h3>تراجع عن التصفية<button class="close" onclick="closeModal()">×</button></h3>
    <p>هيتشال تسجيل تصفية حساب <b>${esc(t.name)}</b> لشهر ${iso(S.settings.month_label)}، وترجع تظهر إنها لسه ما اتصفّاش.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesUnsettle">تراجع</button></div>`);
  $('#yesUnsettle').onclick = async () => {
    await rpc('admin_unsettle_teacher', {p_pin: PIN, p_teacher: id});
    closeModal(); toast('تم التراجع عن التصفية'); refresh();
  };
}

function teacherPinModal(id) {
  const t = S.teachers.find(x => x.id === id);
  openModal(`<h3>رقم ${esc(t.name)} السري<button class="close" onclick="closeModal()">×</button></h3>
    <div class="field"><label>رقم سري جديد (4 أرقام)</label><input id="tpVal" type="password" inputmode="numeric" placeholder="••••"></div>
    <button class="btn block" id="tpSave">حفظ</button>`);
  $('#tpSave').onclick = async () => {
    const v = $('#tpVal').value.trim();
    if (v.length < 4) return toast('4 أرقام على الأقل', 'err');
    await rpc('admin_teacher_pin', {p_pin: PIN, p_teacher: id, p_new_pin: v});
    closeModal(); toast('تم تغيير الرقم');
  };
}

function delSession(id) {
  const x = S.sessions.find(s => s.id === id) || {};
  const when = x.session_date ? new Date(x.session_date).toLocaleDateString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit'}) : '—';
  openModal(`<h3>حذف حلقة<button class="close" onclick="closeModal()">×</button></h3>
    <p>هتحذف حلقة <b>${esc(x.student_name || '—')}</b> — ${iso(x.minutes || '—')} دقيقة — ${iso(when)}؟</p>
    <p class="note">هتتشال من السجل ومن حساب الشهر ومن مستحقات المعلمة. الحذف بيتسجل في «آخر الحذف» في الإعدادات وينفع يترجع.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesDelSess">احذف الحلقة</button></div>`);
  $('#yesDelSess').onclick = async () => {
    await rpc('admin_session_delete', {p_pin: PIN, p_session: id});
    closeModal(); toast('تم حذف الحلقة'); refresh();
  };
}

function editSession(id) {
  const s = S.sessions.find(x => x.id === id);
  openModal(`<h3>تعديل حلقة — ${esc(s.student_name)}<button class="close" onclick="closeModal()">×</button></h3>
    <div class="field"><label>المدة</label>
      <select id="esMin"><option value="30" ${s.minutes === 30 ? 'selected' : ''}>30 دقيقة (0.5 ساعة)</option>
      <option value="45" ${s.minutes === 45 ? 'selected' : ''}>45 دقيقة (0.75 ساعة)</option>
      <option value="60" ${s.minutes === 60 ? 'selected' : ''}>60 دقيقة (1 ساعة)</option></select></div>
    <div class="field"><label>التاريخ</label><input id="esDate" type="date" value="${s.session_date}"></div>
    <button class="btn block" id="esSave">حفظ</button>`);
  $('#esSave').onclick = async () => {
    await rpc('admin_session_update', {p_pin: PIN, p_session: id, p_minutes: Number($('#esMin').value), p_date: $('#esDate').value});
    closeModal(); toast('تم التعديل'); refresh();
  };
}

function addSessionModal() {
  const opts = activeStudents().map(s => `<option value="${s.id}">${esc(s.name)} — ${esc(s.teacher_name || 'بدون معلمة')}</option>`).join('');
  openModal(`<h3>تسجيل حلقة يدويًا<button class="close" onclick="closeModal()">×</button></h3>
    <div class="field"><label>الطالبة</label><select id="asStu">${opts}</select></div>
    <div class="field"><label>المدة</label><select id="asMin">
      <option value="30">30 دقيقة (0.5 ساعة)</option><option value="45">45 دقيقة (0.75 ساعة)</option>
      <option value="60">60 دقيقة (1 ساعة)</option></select></div>
    <div class="field"><label>التاريخ</label><input id="asDate" type="date" value="${cairoDate()}"></div>
    <button class="btn block" id="asSave">تسجيل</button>`);
  $('#asSave').onclick = async () => {
    await rpc('admin_session_add', {p_pin: PIN, p_student: $('#asStu').value, p_minutes: Number($('#asMin').value), p_date: $('#asDate').value});
    closeModal(); toast('تم تسجيل الحلقة'); refresh();
  };
}

function viewSchedule() {
  const slots = (S.slots || []).slice().sort((a, b) => Number(a.weekday) - Number(b.weekday) || String(a.time).localeCompare(String(b.time)));
  return `
  <div class="banner">🗓️ <b>جدول الأسبوع</b> — ${iso(slots.length)} ميعاد متكرر كل أسبوع</div>
  <button class="btn block lg" id="addSlotAdmin" style="margin-bottom:6px">＋ إضافة ميعاد</button>
  ${DAY.map((d, i) => {
    const items = slots.filter(s => Number(s.weekday) === i);
    return `<div class="section-title">${d}${items.length ? ' · ' + iso(items.length) : ''}</div>
      ${items.length ? items.map(sl => `<div class="card" style="padding:10px 13px;margin-bottom:8px">
        <div class="student-top">
          <div><div class="slot-main">${iso(sl.time)} — ${esc(sl.student_name || '—')}</div>
            <div class="student-meta"><span class="pill grey">${esc(sl.teacher_name || 'قيد التسكين')}</span></div></div>
          <button class="btn sm red" data-delsched="${sl.id}">حذف</button>
        </div></div>`).join('') : '<div class="slot-empty" style="margin-bottom:10px">مفيش مواعيد</div>'}`;
  }).join('')}`;
}

function slotModal() {
  const opts = S.students.map(s => `<option value="${s.id}">${esc(s.name)} — ${esc(s.teacher_name || 'بدون معلمة')}</option>`).join('');
  let wd = 1;
  openModal(`<h3>إضافة ميعاد<button class="close" onclick="closeModal()">×</button></h3>
    <div class="field"><label>الطالبة</label><select id="msStu">${opts}</select></div>
    <p class="note" style="margin:12px 0 8px">اليوم:</p>
    <div class="wd-pick" id="wdPick">${DAY.map((d, i) => `<button data-wd="${i}" class="${i === wd ? 'sel' : ''}">${d}</button>`).join('')}</div>
    <div class="field" style="margin-top:14px"><label>الساعة</label><input id="msTime" type="time" value="16:00"></div>
    <button class="btn block lg" id="msSave" style="margin-top:14px">إضافة</button>`);
  document.querySelectorAll('#wdPick button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#wdPick button').forEach(x => x.classList.remove('sel'));
    b.classList.add('sel'); wd = Number(b.dataset.wd);
  });
  $('#msSave').onclick = async () => {
    const t = $('#msTime').value;
    if (!t) return toast('اختار الساعة', 'err');
    try {
      await rpc('admin_add_slot', {p_pin: PIN, p_student: $('#msStu').value, p_weekday: wd, p_time: t});
      closeModal(); toast('تمت إضافة الميعاد ✅'); refresh();
    } catch (e) { toast('مش قادر أحفظ', 'err'); }
  };
}

function delSlot(id) {
  const sl = (S.slots || []).find(x => x.id === id) || {};
  openModal(`<h3>حذف ميعاد<button class="close" onclick="closeModal()">×</button></h3>
    <p>هتحذف ميعاد <b>${esc(sl.student_name || '—')}</b> — ${dayName(sl.weekday)} ${iso(sl.time || '')}؟</p>
    <p class="note">الميعاد بيتشال من جدول الأسبوع ومن بطاقة الطالبة.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesDsl">احذف الميعاد</button></div>`);
  $('#yesDsl').onclick = async () => {
    try {
      await rpc('admin_delete_slot', {p_pin: PIN, p_slot: id});
      closeModal(); toast('تم حذف الميعاد'); refresh();
    } catch (e) { toast('مش قادر أحذف', 'err'); }
  };
}

function undoDelete(id) {
  const d = (S.deletions || []).find(x => x.id === id) || {};
  openModal(`<h3>ترجيع حذف<button class="close" onclick="closeModal()">×</button></h3>
    <p>هيرجع: <b>${esc(d.label || '—')}</b></p>
    <p class="note">البيانات المحفوظة وقت الحذف هترجع زي ما كانت (${esc(d.by || '')} · ${fmtDT(d.at)}).</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn green" id="yesUndoDel">رجّعه</button></div>`);
  $('#yesUndoDel').onclick = async () => {
    try {
      await rpc('admin_undo_delete', {p_pin: PIN, p_id: id});
      closeModal(); toast('رجعت تاني ✅'); refresh();
    } catch (e) { toast('مش قادر أرجّعها', 'err'); }
  };
}

function cycleCard(c) {
  const fmt = d => new Date(d).toLocaleString((window.QC_LOC||'ar-EG'), {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
  return `<div class="card" style="padding:10px 13px;margin-bottom:8px">
    <div class="student-top">
      <div><div class="student-name">${esc(c.student_name || '—')}</div>
        <div class="student-meta"><span class="pill ${c.ended_at ? 'grey' : 'gold'}">${c.ended_at ? 'دورة مقفولة' : 'الدورة الحالية'}</span>
          <span class="pill grey">${esc(c.teacher_name || 'قيد التسكين')}</span></div></div>
      <div style="text-align:left"><div class="amount">${iso(nf(c.hours))} ساعة</div>
        <div class="hint" style="font-size:.7rem;color:var(--muted)">${iso(c.sessions)} حلقة</div></div>
    </div>
    <div class="hint" style="font-size:.72rem;color:var(--muted);margin-top:6px">
      بدأت ${fmt(c.started_at)}${c.ended_at ? ' · اتصفّرت ' + fmt(c.ended_at) + ' بواسطة ' + esc(c.ended_by || '—') : ' · مفتوحة'}
    </div>
  </div>`;
}

function newMonth() {
  openModal(`<h3>بدء شهر جديد<button class="close" onclick="closeModal()">×</button></h3>
    <p>هتقفل شهر <b>${esc(S.settings.month_label)}</b>: هيتحفظ ملخصه (المُحصّل، الساعات، الرواتب، الأرباح) في الأرشيف، وكل الطالبات يرجعوا «لم يدفع»، والعدادات تبدأ من جديد.</p>
    <p class="note">السجل والحلقات مش هيتحذفوا — بيتحفظوا في أرشيف الشهر، وتصفيات حسابات المعلمات بتتحفظ معاهم. بعد كده المعلمات والطالبات كلهم بيبدأوا من صفر.</p>
    <div class="inline" style="margin-top:14px"><button class="btn grey" onclick="closeModal()">إلغاء</button>
    <button class="btn red" id="yesNm">أيوة، ابدأ الشهر الجديد</button></div>`);
  $('#yesNm').onclick = async () => {
    const r = await rpc('admin_new_month', {p_pin: PIN});
    closeModal();
    toast('تم بدء شهر جديد — اتأرشف ' + (r.archive.month_label || ''));
    refresh();
  };
}

async function doBackup() {
  const btn = $('#doBackup');
  const old = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'بيتجهز…'; }
  try {
    const data = await rpc('admin_backup', {p_pin: PIN});
    const name = 'quran-corner-backup-' + cairoDate() + '.json';
    const blob = new Blob([JSON.stringify(data, null, 1)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    const c = data.counts || {};
    toast('نزلت النسخة ✅');
    const note = $('#bkNote');
    if (note) {
      note.style.display = '';
      note.textContent = 'الملف «' + name + '» (' + Math.round(blob.size / 1024) + ' كيلوبايت) بينزل في مجلد التنزيلات Downloads على الموبايل — ' +
        'افتحه من تطبيق «الملفات» ← Downloads، وابعته لنفسك على واتساب أو ارفعه على جوجل درايف عشان يبقى محفوظ بره الموبايل. ' +
        'فيه ' + nf(c.students || 0) + ' طالبة و' + nf(c.sessions || 0) + ' حلقة و' + nf(c.archives || 0) + ' شهر مؤرشف.';
    }
  } catch (e) {
    toast('مش قادر أعمل النسخة — جرّب تاني', 'err');
  }
  if (btn) { btn.disabled = false; btn.textContent = old || 'نزّل نسخة احتياطية'; }
}


/* ---------- التقارير ---------- */
let RPT = null, RPT_LOADING = false, RPT_MONTH = null, RPT_ERROR = false;

async function loadReport(month) {
  if (RPT_LOADING) return;
  RPT_LOADING = true; RPT_ERROR = false;
  try {
    RPT = await rpc('admin_report', {p_pin: PIN, p_month: month || null});
    RPT_MONTH = RPT.month;
  } catch (e) {
    RPT_ERROR = true;
  }
  RPT_LOADING = false;
  if (TAB === 'reports') render();
}

const MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function monthLabel(m) {
  const p = String(m || '').split('-');
  return (MONTH_NAMES[Number(p[1]) - 1] || p[1] || m) + ' ' + (p[0] || '');
}

function viewReports() {
  if (RPT_ERROR) {
    return `<div class="card"><div class="empty">مش قادر أجيب التقرير — جرّب تاني</div>
      <button class="btn block sm" id="rptRetry" style="margin-top:10px">إعادة المحاولة</button></div>`;
  }
  if (!RPT) {
    if (!RPT_LOADING) loadReport(RPT_MONTH);
    return '<div class="card"><div class="empty">بيتحمّل التقرير…</div></div>';
  }
  const s = RPT.summary;
  const cur = v => (v === null || v === undefined) ? '—' : egp(v);
  const months = (RPT.months || []).map(m =>
    `<option value="${esc(m)}" ${m === RPT.month ? 'selected' : ''}>${monthLabel(m)}${m === RPT.month && RPT.is_current ? ' — الشهر الحالي' : ''}</option>`).join('');

  const teacherRows = (RPT.teachers || []).map(t => `
    <div class="rowline">
      <span><b>${esc(t.name)}</b><br><span class="pill grey">${iso(nf(t.sessions))} حلقة · ${iso(nf(t.hours))} ساعة</span></span>
      <span style="text-align:left">
        <b>${egp(t.due)}</b><br>
        ${t.settled
          ? `<span class="pill gold">اتصفّى ${egp(t.settled_amount)}</span>`
          : `<span class="pill red">لسه ما اتصفّاش</span>`}
      </span>
    </div>`).join('');
  const totalDue = (RPT.teachers || []).reduce((x, t) => x + Number(t.due || 0), 0);

  const unpaid = (RPT.students || []).filter(x => !x.paid);
  const paidRows = (RPT.students || []).map(x => `
    <div class="rowline">
      <span>${esc(x.name)}<br><span class="pill grey">${esc(x.teacher || '—')}</span></span>
      <span style="text-align:left">${money(x.fee, x.currency)}<br>
        ${x.paid
          ? `<span class="pill">دفعت ${iso(fmtDT(x.paid_at))}</span>`
          : '<span class="pill red">لم تدفع</span>'}</span>
    </div>`).join('');

  const payRows = (RPT.payments || []).map(p => `
    <div class="rowline" style="font-size:.8rem">
      <span>${esc(p.student)}</span>
      <span style="text-align:left">${p.paid ? '✅' : '↩️'} ${money(p.amount, p.currency)}<br><span style="color:var(--muted);font-size:.7rem">${iso(fmtDT(p.at))}</span></span>
    </div>`).join('');

  return `
  <div class="card">
    <div class="section-title" style="margin-top:0">🧾 تقرير الشهر</div>
    <div class="field"><label>اختار الشهر</label><select id="rptMonth">${months}</select></div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="btn sm ghost" id="rptExcel" style="flex:1">تصدير Excel</button>
      <button class="btn sm ghost" id="rptPrint" style="flex:1">طباعة / PDF</button>
    </div>
  </div>

  ${RPT.partial ? `<div class="banner">⚠️ الشهر ده قديم ومفيش له أرشيف محفوظ — الحلقات والساعات والمستحقات دقيقة، لكن المدفوعات مش متسجلة ليه.</div>` : ''}

  <div class="section-title">ملخص الشهر — ${monthLabel(RPT.month)}</div>
  <div class="grid2">
    <div class="stat green"><span class="label">💵 المُحصّل</span><span class="value">${cur(s.income_egp)}</span><span class="hint">${iso(nf(s.paid_count))} طالبة دفعت</span></div>
    <div class="stat"><span class="label">📈 المتوقع</span><span class="value">${cur(s.expected_egp)}</span><span class="hint">${iso(nf(s.students_total))} طالبة نشطة</span></div>
    <div class="stat red"><span class="label">⏳ المتأخر</span><span class="value">${cur(s.unpaid_egp)}</span><span class="hint">${iso(nf(s.unpaid_count))} طالبة</span></div>
    <div class="stat gold"><span class="label">👩‍🏫 مستحقات المعلمات</span><span class="value">${cur(s.teacher_pay)}</span><span class="hint">${iso(nf(s.hours))} ساعة × ${iso(nf(s.rate))}</span></div>
    <div class="stat"><span class="label">🤝 حصة الشريك</span><span class="value">${cur(s.hr_share)}</span><span class="hint">${nf(S.settings.hr_pct)}% من الربح</span></div>
    <div class="stat ${Number(s.net) >= 0 ? 'green' : 'red'}"><span class="label">🏦 الصافي</span><span class="value">${cur(s.net)}</span><span class="hint">بعد المعلمات والشريك</span></div>
  </div>

  <div class="section-title">👩‍🏫 حساب المعلمات</div>
  <div class="card">
    ${teacherRows || '<div class="empty">مفيش معلمات</div>'}
    <div class="rowline" style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px">
      <b>الإجمالي</b><b>${egp(totalDue)}</b>
    </div>
  </div>

  <div class="section-title">💳 مدفوعات أولياء الأمور</div>
  <div class="card">
    ${RPT.is_current
      ? (paidRows || '<div class="empty">مفيش طالبات نشطة</div>')
      : `<div class="empty">تفصيل الطالبات متسجل من الشهر ده وطالع. الشهور القديمة فيها الإجماليات بس.</div>`}
    ${unpaid.length && RPT.is_current ? `<div class="hint" style="margin-top:8px;color:#b3261e;font-weight:700">متأخرين: ${unpaid.map(x => esc(x.name)).join('، ')}</div>` : ''}
  </div>

  <div class="section-title">🧾 سجل الحركات</div>
  <div class="card">
    ${payRows || '<div class="empty">مفيش حركات دفع متسجلة الشهر ده</div>'}
  </div>
  `;
}

function reportHTML() {
  if (!RPT) return '';
  const s = RPT.summary;
  const t = (RPT.teachers || []).map(x => `<tr><td>${esc(x.name)}</td><td>${nf(x.sessions)}</td><td>${nf(x.hours)}</td><td>${nf(x.due)}</td><td>${x.settled ? 'اتصفّى' : 'لسه'}</td><td>${x.settled_amount != null ? nf(x.settled_amount) : ''}</td></tr>`).join('');
  const st = (RPT.students || []).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.teacher || '')}</td><td>${nf(x.fee)} ${curSign(x.currency)}</td><td>${nf(x.fee_egp)}</td><td>${x.paid ? 'دفعت' : 'لم تدفع'}</td><td>${x.paid ? fmtDT(x.paid_at) : ''}</td></tr>`).join('');
  const pay = (RPT.payments || []).map(p => `<tr><td>${esc(p.student)}</td><td>${nf(p.amount)} ${curSign(p.currency)}</td><td>${nf(p.amount_egp)}</td><td>${p.paid ? 'دفع' : 'تراجع'}</td><td>${fmtDT(p.at)}</td></tr>`).join('');
  return `
  <h2>تقرير ${monthLabel(RPT.month)} — أكاديمية ركن القرآن</h2>
  <table border="1" cellspacing="0" cellpadding="6">
    <tr><th colspan="2">ملخص الشهر</th></tr>
    <tr><td>المُحصّل (ج.م)</td><td>${nf(s.income_egp)}</td></tr>
    <tr><td>المتوقع (ج.م)</td><td>${nf(s.expected_egp)}</td></tr>
    <tr><td>المتأخر (ج.م)</td><td>${nf(s.unpaid_egp)}</td></tr>
    <tr><td>مستحقات المعلمات (ج.م)</td><td>${nf(s.teacher_pay)}</td></tr>
    <tr><td>حصة الشريك (ج.م)</td><td>${nf(s.hr_share)}</td></tr>
    <tr><td>الصافي (ج.م)</td><td>${nf(s.net)}</td></tr>
    <tr><td>عدد الحلقات</td><td>${nf(s.sessions)}</td></tr>
    <tr><td>عدد الساعات</td><td>${nf(s.hours)}</td></tr>
  </table>
  <br>
  <table border="1" cellspacing="0" cellpadding="6">
    <tr><th colspan="6">حساب المعلمات</th></tr>
    <tr><th>المعلمة</th><th>حلقات</th><th>ساعات</th><th>المستحق</th><th>الحالة</th><th>المدفوع</th></tr>
    ${t}
  </table>
  <br>
  ${RPT.is_current ? `<table border="1" cellspacing="0" cellpadding="6">
    <tr><th colspan="6">مدفوعات أولياء الأمور</th></tr>
    <tr><th>الطالبة</th><th>المعلمة</th><th>الاشتراك</th><th>بالجنيه</th><th>الحالة</th><th>التاريخ</th></tr>
    ${st}
  </table><br>` : ''}
  <table border="1" cellspacing="0" cellpadding="6">
    <tr><th colspan="5">سجل الحركات</th></tr>
    <tr><th>الطالبة</th><th>المبلغ</th><th>بالجنيه</th><th>النوع</th><th>التاريخ</th></tr>
    ${pay || '<tr><td colspan="5">مفيش حركات</td></tr>'}
  </table>`;
}

function exportReport() {
  if (!RPT) return;
  const html = `<html dir="rtl"><head><meta charset="utf-8"></head><body>${reportHTML()}</body></html>`;
  const blob = new Blob(['\ufeff', html], {type: 'application/vnd.ms-excel;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'تقرير-' + RPT.month + '.xls';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('الملف بينزل في مجلد التنزيلات');
}

function printReport() {
  if (!RPT) return;
  let box = document.getElementById('printBox');
  if (!box) { box = document.createElement('div'); box.id = 'printBox'; document.body.appendChild(box); }
  box.innerHTML = reportHTML();
  window.print();
}

/* ---------- init ---------- */
$('#loginBtn').onclick = () => { primePushPermission(); login(); };
function primePushPermission() {
  try {
    if ('Notification' in window && 'serviceWorker' in navigator && Notification.permission === 'default') {
      Notification.requestPermission().then(() => setTimeout(() => setupPush(), 400)).catch(() => {});
    }
  } catch (e) {}
}
$('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
$('#logoutBtn').onclick = logout;
$('#refreshBtn').onclick = () => { refresh(); toast('تم التحديث'); };
$('#rateBtn').onclick = () => autoRate(false);
$('#bellBtn').onclick = toggleBell;
document.addEventListener('click', e => {
  if (e.target.closest('#pushEnable')) { setupPush(); }
  if (e.target.closest('#pushTest')) { testPush(); }
});
$('#bellRead').onclick = () => markNotificationsRead(null);
document.addEventListener('click', e => {
  if (!bellOpen) return;
  if (e.target.closest('#bellPanel') || e.target.closest('#bellBtn')) return;
  toggleBell();
});
window.closeModal = closeModal;

if (PIN) start();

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


/* ---------- لينكات جروبات الواتساب ---------- */
async function loadWaGroups() {
  try {
    const r = await rpc('admin_wa_links', {p_pin: PIN});
    if (r && r.ok) { WAG = r.links || {}; render(); }
  } catch (e) { /* مشكلة نت */ }
}
