/* ===== أكاديمية ركن القرآن — طبقة اللغة (عربي / إنجليزي) =====
   Arabic is the source of truth in the markup. In English mode this file
   translates the rendered text on the fly, flips the page to LTR and
   converts Arabic-Indic digits. Choice is kept on the device. */
(function () {
  var KEY = 'qc_lang';
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  var LANG = stored() === 'en' ? 'en' : 'ar';
  window.QC_LANG = LANG;
  window.QC_LOC = LANG === 'en' ? 'en-GB' : 'ar-EG';

  /* --- toggle buttons exist on both languages --- */
  function paintButtons() {
    var label = LANG === 'en' ? 'العربية' : 'English';
    var btns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].textContent = label;
      btns[i].setAttribute('title', LANG === 'en' ? 'التبديل للعربية' : 'Switch to English');
    }
  }
  function setLang(l) {
    try { localStorage.setItem(KEY, l); } catch (e) {}
    location.reload();
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.lang-btn') : null;
    if (!b) return;
    e.preventDefault();
    setLang(LANG === 'en' ? 'ar' : 'en');
  });

  if (LANG === 'en') {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  }

  /* ================= dictionary (exact text nodes) ================= */
  var EN = {
    /* ---- brand, screens, navigation ---- */
    "أكاديمية ركن القرآن": "Quran Corner Academy",
    "ركن القرآن": "Quran Corner",
    "أكاديمية ركن القرآن — لوحة الإدارة": "Quran Corner Academy — Admin dashboard",
    "بوابة المعلمات — أكاديمية ركن القرآن": "Teacher portal — Quran Corner Academy",
    "أكاديمية ركن القرآن — اكتبي اسمك والرقم السري": "Quran Corner Academy — enter your name and PIN",
    "السلام عليكم ورحمة الله وبركاته": "Peace be upon you",
    "لوحة الإدارة — ادخل الرقم السري": "Admin dashboard — enter your PIN",
    "لوحة المعلمات على رابط منفصل": "Teacher portal has its own link",
    "بوابة المعلمات": "Teacher portal",
    "نظرة عامة": "Overview",
    "الطالبات": "Students",
    "الطالب": "Student",
    "المعلمات": "Teachers",
    "المواعيد": "Schedule",
    "الدفع": "Payments",
    "السجل": "Log",
    "التقارير": "Reports",
    "الإعدادات": "Settings",
    "دخول": "Sign in",
    "خروج": "Sign out",
    "تسجيل الخروج": "Sign out",
    "🚪 الخروج من الجهاز": "🚪 Sign out of this device",
    "تحديث": "Refresh",
    "تحديث الآن": "Refresh now",
    "إعادة المحاولة": "Try again",
    "حفظ": "Save",
    "إلغاء": "Cancel",
    "تعديل": "Edit",
    "حذف": "Delete",
    "إضافة": "Add",
    "نسخ": "Copy",
    "تراجع": "Undo",
    "رجّع": "Restore",
    "رجّعه": "Restore it",
    "رجع": "Restored",
    "هيرجع": "Will be restored",
    "مش قادر": "Couldn't do it",
    "النهاردة": "Today",
    "اليوم": "Day",
    "الشهر": "Month",
    "الساعة": "Time",
    "المدة": "Duration",
    "النوع": "Type",
    "المبلغ": "Amount",
    "التاريخ": "Date",
    "الحالة": "Status",
    "الدولة": "Country",
    "العملة": "Currency",
    "المدفوع": "Paid",
    "المستحق": "Due",
    "الإجمالي": "Total",
    "الأرشيف": "Archive",
    "المعلمة": "Teacher",
    "الطالبة": "Student",
    "معلمة": "Teacher",
    "طالبة": "student",
    "مستمر": "Active",
    "متوقف": "Paused",
    "لم يدفع": "Unpaid",
    "لم تدفع": "Unpaid",
    "قيد التسكين": "Being placed",
    "أمريكا": "USA",
    "بريطانيا": "UK",
    "كروم": "Chrome",
    "سفاري": "Safari",
    "Android/كمبيوتر": "Android / computer",
    "بالجنيه": "in EGP",
    "ج.م": "EGP",
    "ساعات": "hours",
    "دقيقة": "min",
    "حلقات": "lessons",
    "حلقة": "lesson",
    "ص": "AM",
    "م": "PM",
    "فيه": "there is",
    "بعد": "after",
    "ومعاها": "and with it",
    "هتحذف": "You're about to delete",
    "دلوقتي": "now",
    "بيتجهز…": "Preparing…",
    "من ⋮ ← «فتح في المتصفح»، وبعدها «إضافة إلى الشاشة الرئيسية»، وهتدخل من غير باسورد تاني": "From ⋮ → \"Open in browser\", then \"Add to Home screen\". After that you won't be asked for the PIN again.",

    /* ---- weekdays & months ---- */
    "الأحد": "Sunday", "الاثنين": "Monday", "الثلاثاء": "Tuesday", "الأربعاء": "Wednesday",
    "الخميس": "Thursday", "الجمعة": "Friday", "السبت": "Saturday",
    "يناير": "January", "فبراير": "February", "مارس": "March", "أبريل": "April",
    "مايو": "May", "يونيو": "June", "يوليو": "July", "أغسطس": "August",
    "سبتمبر": "September", "أكتوبر": "October", "نوفمبر": "November", "ديسمبر": "December",

    /* ---- dashboard: overview ---- */
    "إشعارات المعلمات": "Teacher activity",
    "تعليم الكل كمقروء": "Mark all as read",
    "مفيش حركة من المعلمات لسه": "No teacher activity yet",
    "💵 الدولار": "💵 Dollar",
    "💷 الإسترليني": "💷 Pound",
    "👩‍🎓 الطالبات": "👩‍🎓 Students",
    "💵 المُحصّل": "💵 Collected",
    "📈 المتوقع": "📈 Expected",
    "⏳ المتأخر": "⏳ Overdue",
    "⏳ المتبقي عند الطالبات": "⏳ Still with students",
    "⏳ المتبقي عند الطلاب": "⏳ Still with students",
    "🏦 إجمالي الفلوس في جيبك الآن": "🏦 Total cash in hand right now",
    "🏦 الصافي": "🏦 Net",
    "🏦 صافي ربح المالك": "🏦 Owner's net profit",
    "👩‍🏫 مستحقات المعلمات": "👩‍🏫 Teacher earnings",
    "👩‍🏫 ميزانية المعلمات": "👩‍🏫 Teacher budget",
    "👩‍🏫 حساب المعلمات": "👩‍🏫 Teacher accounts",
    "🤝 حصة الشريك": "🤝 Partner share",
    "🤝 حصة الشريك (أحمد محمود)": "🤝 Partner share (Ahmed Mahmoud)",
    "💳 مدفوعات أولياء الأمور": "💳 Parent payments",
    "💵 المُحصّل بالدولار": "💵 Collected in USD",
    "💷 المُحصّل بالإسترليني": "💷 Collected in GBP",
    "💵 المُحصّل فعليًا": "💵 Actually collected",
    "💵 مستحقاتك حتى الآن": "💵 Your earnings so far",
    "📈 المتوقع الشهري": "📈 Expected this month",
    "⏱️ الساعات": "⏱️ Hours",
    "✅ ساعات مكتملة": "✅ Hours completed",
    "🗓️ مواعيد النهاردة": "🗓️ Today's slots",
    "🔔 حلقة": "🔔 Lesson",
    "🧾 تقرير الشهر": "🧾 Month report",
    "🧮 الحسابات": "🧮 Accounts",
    "💱 أسعار الصرف": "💱 Exchange rates",
    "💳 بيانات التحويل": "💳 Transfer details",
    "💾 نسخة احتياطية": "💾 Backup",
    "📅 بدء شهر جديد": "📅 Start a new month",
    "🔐 رقمك السري (لوحة الإدارة)": "🔐 Your PIN (admin dashboard)",
    "🔑 أرقام المعلمات السرية": "🔑 Teacher PINs",
    "🔔 إشعارات الموبايل": "🔔 Phone notifications",
    "🔔 إشعارات الميعاد": "🔔 Slot reminders",
    "🗑️ آخر الحذف": "🗑️ Recent deletions",
    "🗓️ المواعيد الأسبوعية": "🗓️ Weekly schedule",
    "🧾 سجل الحركات": "🧾 Activity log",
    "📋 السجل": "📋 Log",

    /* ---- overview numbers ---- */
    "طالبة نشطة": "active student",
    "إجمالي الاشتراكات": "Total subscriptions",
    "إجمالي الدفع بسعر اليوم": "Total payout at today's rate",
    "المتوقع (ج.م)": "Expected (EGP)",
    "المُحصّل (ج.م)": "Collected (EGP)",
    "المتأخر (ج.م)": "Overdue (EGP)",
    "الصافي (ج.م)": "Net (EGP)",
    "المستحق بسعر الساعة": "Due at the hourly rate",
    "مستحقات المعلمات (ج.م)": "Teacher earnings (EGP)",
    "حصة الشريك (ج.م)": "Partner share (EGP)",
    "حصة الشريك %": "Partner share %",
    "احتياطي الميزانية %": "Budget reserve %",
    "بسعر اليوم": "at today's rate",
    "بعد المعلمات والشريك": "after teachers and partner",
    "المبلغ اللي اتدفع فعلًا (ج.م)": "Amount actually paid (EGP)",
    "سعر ساعة المعلمة (ج.م)": "Teacher hourly rate (EGP)",
    "قيمة الاشتراك": "Subscription",
    "عدد الساعات": "Hours",
    "عدد الساعات الشهرية": "Monthly hours",
    "عدد الساعات المستهدفة في الشهر": "Target hours per month",
    "عدد الحلقات": "Lessons",
    "حلقات الشهر": "Lessons this month",
    "ساعات الشهر": "Hours this month",
    "آخر الحلقات": "Recent lessons",
    "أحدث الحلقات": "Latest lessons",
    "ملخص الشهر": "Month summary",
    "حالة الدفع": "Payment status",
    "حالة الطالب": "Student status",
    "اسم الطالب": "Student name",
    "الميعاد": "Slot",
    "جدول الأسبوع": "Week schedule",
    "الدورة الحالية": "Current cycle",
    "شهر مؤرشف": "Archived month",
    "طالباتك": "Your students",

    /* ---- buttons & dialogs ---- */
    "＋ إضافة طالب": "＋ Add student",
    "＋ إضافة ميعاد": "＋ Add slot",
    "＋ ميعاد": "＋ Slot",
    "＋ تسجيل حلقة يدويًا": "＋ Log a lesson manually",
    "إضافة ميعاد": "Add slot",
    "تسجيل حلقة يدويًا": "Log a lesson manually",
    "تسجيل إتمام حلقة ✅": "Log a completed lesson ✅",
    "تسجيل حلقة — ": "Log a lesson — ",
    "تسجيل": "Log",
    "تعديل الهدف ✏️": "Edit target ✏️",
    "حفظ الهدف": "Save target",
    "تصفير وبدء دورة": "Reset and start a cycle",
    "تصفير العداد": "Reset counter",
    "تراجع عن حلقة": "Undo lesson",
    "تراجع عن التصفية": "Undo settlement",
    "ترجيع حذف": "Restore a deletion",
    "تغيير الرقم السري": "Change PIN",
    "رقم سري جديد": "New PIN",
    "رقم سري جديد (4 أرقام)": "New PIN (4 digits)",
    "حفظ الحسابات": "Save accounts",
    "حفظ بيانات التحويل": "Save transfer details",
    "حفظ أسعار الصرف": "Save exchange rates",
    "تصدير Excel": "Export Excel",
    "طباعة / PDF": "Print / PDF",
    "نزّل نسخة احتياطية": "Download a backup",
    "بدء شهر جديد": "Start a new month",
    "أيوة، ابدأ الشهر الجديد": "Yes, start the new month",
    "أيوة، شيلها": "Yes, remove it",
    "احذف الحلقة": "Delete lesson",
    "احذف الطالبة": "Delete student",
    "احذف الميعاد": "Delete slot",
    "حذف حلقة": "Delete lesson",
    "حذف طالبة": "Delete student",
    "حذف ميعاد": "Delete slot",
    "هتحذف حلقة": "You're deleting a lesson",
    "هتحذف ميعاد": "You're deleting a slot",
    "هتحذف طالبة": "You're deleting a student",
    "هتتشال حلقة": "A lesson will be removed",
    "هتتشال من السجل ومن حساب الشهر ومن مستحقات المعلمة. الحذف بيتسجل في «آخر الحذف» في الإعدادات وينفع يترجع": "It will be removed from the log, from the month's accounts and from the teacher's earnings. The deletion is recorded in \"Recent deletions\" in Settings and can be restored.",
    "هتتشال من عداد الطالبة ومن مستحقاتك، وبتتسجل في سجل الحذف عند الإدارة (مين شالها وامتى)، والإدارة تقدر ترجّعها": "It will be removed from the student's counter and from your earnings, and recorded in the admin's deletion log (who removed it and when). The admin can restore it.",
    "الحذف بيتسجل في «آخر الحذف» في الإعدادات وينفع يترجع. لو عايز توقف بس، غيّر حالتها لـ«متوقف» بدل الحذف": "The deletion is recorded in \"Recent deletions\" in Settings and can be restored. If you only want to pause her, set her status to \"Paused\" instead.",
    "الحلقات القديمة مش هتتحذف: هتفضل في السجل بتاريخها، وهتفضل محسوبة في مستحقاتك وفي حساب الشهر": "Older lessons are not deleted: they stay in the log with their dates and still count in your earnings and the month's accounts.",
    "الميعاد بيتشال من جدول الأسبوع ومن بطاقة الطالبة": "The slot is removed from the week schedule and from the student's card.",
    "الميعاد بيتكرر كل أسبوع وبيظهر للإدارة على طول": "The slot repeats every week and shows up for the admin right away.",
    "هيبدأ دورة جديدة من صفر للطالبة دي": "This starts a new cycle from zero for this student.",
    "هتقفل شهر": "You're closing the month",
    "هيتشال تسجيل تصفية حساب": "The settlement record will be removed",
    "هتتسجل بتاريخ النهاردة وبتظهر للإدارة فورًا": "It will be logged with today's date and shows up for the admin immediately.",
    "تحذفي ميعاد": "Delete a slot",
    "اختار الساعة": "Pick the time",
    "اختار الشهر": "Pick the month",
    "اختاري الساعة": "Pick the time",
    "اختاري مدة الحلقة": "Choose the lesson length",
    "اكتب اسم الطالب": "Enter the student's name",
    "اكتب مبلغ صحيح": "Enter a valid amount",
    "اكتبي اسمك الأول": "Enter your first name",
    "اكتبي الرقم السري": "Enter the PIN",
    "اكتبي عدد ساعات صحيح": "Enter a valid number of hours",
    "4 أرقام على الأقل": "At least 4 digits",
    "الرقم لازم 4 أرقام على الأقل": "The PIN must be at least 4 digits",
    "30 دقيقة (0.5 ساعة)": "30 min (0.5 hr)",
    "45 دقيقة (0.75 ساعة)": "45 min (0.75 hr)",
    "60 دقيقة (1 ساعة)": "60 min (1 hr)",
    "30 دقيقة = 0.5 ساعة": "30 min = 0.5 hr",
    "45 دقيقة = 0.75 ساعة": "45 min = 0.75 hr",
    "60 دقيقة = 1 ساعة": "60 min = 1 hr",
    "من ⟦": "of ⟦",
    "استعدوا، حلقة": "Get ready, lesson",
    "بعد ربع ساعة": "in 15 minutes",

    /* ---- toasts / messages ---- */
    "تم الحفظ": "Saved",
    "تم التعديل": "Updated",
    "تم الحذف": "Deleted",
    "تمت الإضافة": "Added",
    "تم النسخ": "Copied",
    "تم تحديث أسعار الصرف": "Exchange rates updated",
    "تم حفظ أسعار الصرف": "Exchange rates saved",
    "أسعار الصرف محدّثة بالفعل": "Exchange rates are already up to date",
    "تم تغيير الرقم": "PIN changed",
    "تم تغيير الرقم السري": "PIN changed",
    "تم التراجع": "Undone",
    "تم التراجع عن الحلقة": "Lesson undone",
    "تم التراجع عن التصفية": "Settlement undone",
    "تم التصفير — بدأت دورة جديدة ✅": "Counter reset, a new cycle started ✅",
    "تم بدء شهر جديد — اتأرشف": "New month started and the old one archived",
    "تم تسجيل الحلقة": "Lesson logged",
    "تم تسجيل الدفع ✅": "Payment recorded ✅",
    "تم تسجيل تصفية حساب": "Account settled",
    "تم تعديل الميعاد ✅": "Slot updated ✅",
    "تم تعديل الهدف ✅": "Target updated ✅",
    "تمت إضافة الميعاد ✅": "Slot added ✅",
    "تم حذف الحلقة": "Lesson deleted",
    "تم حذف الميعاد": "Slot deleted",
    "تم حفظ لينك الجروب ✅": "Group link saved ✅",
    "تم مسح اللينك": "Link cleared",
    "تم نسخ الرسالة": "Message copied",
    "الرسالة اتنسخت، الصقها وابعت": "Message copied, paste and send it",
    "اتنسخ ✓": "Copied ✓",
    "تم الدفع — صفّي الحساب": "Payment done, settle the account",
    "نزلت النسخة ✅": "Backup downloaded ✅",
    "اتبعث إشعار تجربة — استني ثانية": "Test notification sent, give it a second",
    "اتبعت إشعار تجربة — استنى ثانية": "Test notification sent, give it a second",
    "حصل خطأ": "Something went wrong",
    "حصل خطأ في التسجيل": "Sign-in failed",
    "حصل خطأ — جرّبي تاني": "Something went wrong, try again",
    "حصل خطأ في تفعيل الإشعارات — جرّبي تاني": "Couldn't turn on notifications, try again",
    "حصلت مشكلة في تفعيل الإشعارات — اقفل التطبيق وافتحه تاني": "There was a problem turning on notifications. Close the app and open it again.",
    "مش قادر أحفظ": "Couldn't save",
    "مش قادر أحفظ — جرّبي تاني": "Couldn't save, try again",
    "مش قادر أحذف": "Couldn't delete",
    "مش قادر أعدّل — جرّبي تاني": "Couldn't update, try again",
    "مش قادر أسجل — جرّبي تاني": "Couldn't log it, try again",
    "مش قادر أصفّر — جرّبي تاني": "Couldn't reset, try again",
    "مش قادر أرجّعها": "Couldn't restore it",
    "مش قادر أعمل النسخة — جرّب تاني": "Couldn't create the backup, try again",
    "مش قادر أجيب التقرير — جرّب تاني": "Couldn't load the report, try again",
    "مش قادر أبعت": "Couldn't send",
    "مش قادر أبعت الإشعار": "Couldn't send the notification",
    "مش قادر أجيب السعر دلوقتي — استخدم الإدخال اليدوي": "Couldn't fetch the rate right now. Enter it manually.",
    "مش قادر أوصل للسيرفر. اتأكد من النت": "Can't reach the server. Check your connection.",
    "مش قادر أوصل للسيرفر — النت فصل؟": "Can't reach the server. Is the connection down?",
    "مش قادر أوصل للسيرفر — جرّبي تاني بعد شوية": "Can't reach the server, try again in a moment",
    "الرقم السري غلط. جرّب تاني": "Wrong PIN. Try again.",
    "الاسم أو الرقم السري غلط": "Name or PIN is wrong",
    "محاولات كتير غلط. استنى ربع ساعة": "Too many wrong tries. Wait 15 minutes.",
    "محاولات كتير. استني ربع ساعة": "Too many tries. Wait 15 minutes.",
    "مفيش جهاز مفعّل عليه الإشعارات لسه — فعّلها الأول": "No device has notifications on yet. Turn them on first.",
    "مفيش حذف متسجل": "No deletions recorded",
    "مفيش شهور مؤرشفة": "No archived months",
    "مفيش مواعيد": "No slots",
    "مفيش مواعيد النهاردة": "No slots today",
    "مفيش مواعيد محددة": "No slots set",
    "مفيش مواعيد محددة لسه — اضغطي «＋ ميعاد»": "No slots set yet. Tap \"＋ Slot\".",
    "مكتملة / مجدولة": "Completed / scheduled",
    "لسه ما اتصفّاش": "Not settled yet",
    "اللينك مش صح — لازم chat.whatsapp.com": "That link isn't right, it must be chat.whatsapp.com",
    "لازم يبدأ بـ chat.whatsapp.com": "It must start with chat.whatsapp.com",
    "ضيفي لينك جروب": "Add a group link",
    "لينك الجروب": "Group link",
    "فتح واتساب": "Open WhatsApp",
    "فتح الجروب": "Open the group",
    "انسخ الرابط": "Copy the link",
    "انسخ الرسالة يدوي": "Copy the message manually",
    "نسخ الرسالة": "Copy message",
    "إرسال واتساب": "Send on WhatsApp",
    "واتساب هيفتح وانت تختار رقم الأم من جهات الاتصال": "WhatsApp opens and you pick the mother's number from your contacts",
    "بيتحمّل التقرير…": "Loading the report…",
    "الملف بينزل في مجلد التنزيلات": "The file goes to your Downloads folder",
    "الملف «": "The file \"",
    "بيتحفظ ملخص الشهر الحالي في الأرشيف، وكل الطالبات بيرجعوا «لم يدفع»، والعدادات بتبدأ من جديد": "This month's summary is saved to the archive, every student goes back to \"Unpaid\" and the counters start over.",
    "السجل والحلقات مش هيتحذفوا — بيتحفظوا في أرشيف الشهر، وتصفيات حسابات المعلمات بتتحفظ معاهم. بعد كده المعلمات والطالبات كلهم بيبدأوا من صفر": "The log and lessons are not deleted. They're kept in the month's archive together with the teacher settlements. After that, teachers and students all start from zero.",
    "هيتحفظ ملخصه (المُحصّل، الساعات، الرواتب، الأرباح) في الأرشيف، وكل الطالبات يرجعوا «لم يدفع»، والعدادات تبدأ من جديد": "Its summary (collected, hours, salaries, profit) is saved to the archive, every student goes back to \"Unpaid\" and the counters start over.",
    "ده بيسجل إن حسابها اتصفّى الشهر ده، وبيفضل محفوظ في الأرشيف مع الشهر. الأرقام بعد كده تبدأ من جديد لشهر جديد": "This records that her account was settled this month and keeps it in the month's archive. The numbers start fresh for the new month.",
    "لو الطالبة زوّدت حلقات أو غيّرت مواعيدها، عدّلي الرقم هنا. الإدارة بتشوف التعديل ومين عمله": "If the student added lessons or changed her schedule, adjust the number here. The admin sees the change and who made it.",
    "مرة واحدة من كارت الطالبة": "once, from the student's card",
    "كل حذف بيتسجل هنا ببياناته ومين عمله، وينفع يترجع لو اتحذف بالغلط": "Every deletion is recorded here with its data and who made it, and can be restored if it was a mistake.",
    "بينزّل ملف واحد فيه كل حاجة: الطالبات، المعلمات، الحلقات، الدورات، المواعيد، التصفيات، الإعدادات، وأرشيف الشهور. اعملها كل فترة واحتفظ بالملف بره الموبايل": "Downloads one file with everything: students, teachers, lessons, cycles, slots, settlements, settings and the month archives. Do it now and then and keep the file off the phone.",
    "افتحه من تطبيق «الملفات» ← Downloads، وابعته لنفسك على واتساب أو ارفعه على جوجل درايف عشان يبقى محفوظ بره الموبايل": "Open it from the Files app → Downloads, then send it to yourself on WhatsApp or upload it to Google Drive so it's kept off the phone.",
    "افتحي جروب الطالبة في واتساب ← معلومات الجروب ← «دعوة عبر رابط» ← انسخي اللينك والصقيه هنا. مرة واحدة بس، وبعدها زرار التذكير هيفتح جروبها على طول": "Open the student's group in WhatsApp → Group info → \"Invite via link\" → copy the link and paste it here. Only once, then the reminder button opens her group directly.",
    "أي حركة من أي معلمة (دخول، تسجيل حلقة، تعديل، تراجع) بتوصلك إشعار على الموبايل، وجوه اللوحة كمان في الجرس فوق": "Any teacher activity (sign in, lesson logged, edit, undo) reaches you as a phone notification, and in the bell at the top of the dashboard.",
    "أي حلقة بتسجليها بتظهر للإدارة على طول": "Every lesson you log shows up for the admin right away.",
    "الدخول محفوظ على الجهاز ده، فمش هيطلب منك الرقم السري تاني — إلا لو سجلت خروج أو مسحت بيانات المتصفح": "Sign-in is kept on this device, so you won't be asked for the PIN again, unless you sign out or clear the browser data.",
    "لو الصفحة دي مفتوحة جوّه واتساب، الحفظ بيروح كل مرة. افتح الرابط في": "If this page is open inside WhatsApp the sign-in is lost every time. Open the link in",
    "إضافة إلى الشاشة الرئيسية": "Add to Home screen",
    "الرقم السري من إدارة الأكاديمية. لو مش عارفاه كلّمي الإدارة": "The PIN comes from the academy admin. If you don't have it, ask the admin.",
    "الملف بينزل في مجلد التنزيلات": "The file goes to your Downloads folder",
    "لسه مفيش حلقات متسجلة الشهر ده": "No lessons logged this month yet",
    "لوحة المعلمات على رابط منفصل": "The teacher portal is on a separate link",
    "طالب": "student",
    "دولار $": "USD $",
    "إسترليني £": "GBP £",
    "جنيه مصري EGP": "Egyptian pound (EGP)",
    "جنيه مصري": "Egyptian pound",
    "دفع": "Pay",
    "إجمالي": "Total",
    "بدون معلمة": "No teacher",
    "بدون": "no",
    "لسه محدش دفع": "Nobody has paid yet",
    "🔗 جروب واتساب ✅": "🔗 WhatsApp group ✅",
    "لسه مسجلتيش حلقة": "You haven't logged a lesson yet",
    "متأخرين": "Overdue",
    "الدولار → جنيه": "USD → EGP",
    "الإسترليني → جنيه": "GBP → EGP",
    "الدولار": "Dollar",
    "الإسترليني": "Pound",
    "🔗 الجروب": "🔗 Group",
    "الجروب": "Group",
    "الإدارة": "Admin",
    "الشهر الحالي": "current month",
    "مفتوحة": "Open",
    "دورة مقفولة": "Closed cycle",
    "مفيش حلقات لسه": "No lessons yet",
    "تسجيل دفع ✅": "Record payment ✅",
    "تذكير واتساب 📲": "WhatsApp reminder 📲",
    "تغيير الرقم": "Change PIN",
    "من": "from",
    "تصفية حساب المعلمة": "Settle the teacher's account",
    "كشف الراتب": "Payslip",
    "الهدف": "Target",
    "أيام": "days",
    "حلقات متسجلة": "lessons logged",
    "مفيش حلقات": "No lessons",

    /* ---- notifications cards ---- */
    "فعّل": "Turn on",
    "فعّل الإشعارات": "Turn on notifications",
    "فعّلي الإشعارات الأول": "Turn on notifications first",
    "جرّب الإشعار": "Test the notification",
    "فعّل إشعارات الموبايل عشان توصلك حركة المعلمات": "Turn on phone notifications so teacher activity reaches you",
    "فعّلي الإشعارات عشان يوصلك تنبيه قبل الحلقة بـ ١٥ دقيقة": "Turn on notifications to get a reminder 15 minutes before a lesson",
    "فعّلي الإشعارات مرة واحدة عشان يوصلك تنبيه قبل الحلقة بـ ١٥ دقيقة": "Turn on notifications once to get a reminder 15 minutes before a lesson",
    "الإشعارات مفعّلة على الجهاز ده ✅": "Notifications are on for this device ✅",
    "✅ الإشعارات مفعّلة على الجهاز ده — هتوصلك حتى لو التطبيق مقفول": "✅ Notifications are on for this device, they arrive even when the app is closed",
    "لسه محتاج توافق على إذن الإشعارات": "You still need to allow the notification permission",
    "الإشعارات مرفوضة — فعّلها من إعدادات المتصفح": "Notifications are blocked, turn them on in the browser settings",
    "الإشعارات مرفوضة — افتحيها من إعدادات الموقع في المتصفح": "Notifications are blocked, allow them in the browser's site settings",
    "❌ الإشعارات مرفوضة على الجهاز ده. من إعدادات المتصفح ← الموقع ده ← الإشعارات، فعّلها وبعدين افتح التطبيق تاني": "❌ Notifications are blocked on this device. In browser settings → this site → Notifications, turn them on, then reopen the app.",
    "المتصفح ده مش بيدعم الإشعارات — افتح الرابط من سفاري أو كروم": "This browser doesn't support notifications. Open the link in Safari or Chrome.",
    "المتصفح ده مش بيدعم الإشعارات — افتحي البوابة من كروم": "This browser doesn't support notifications. Open the portal in Chrome.",
    "على الآيفون الإشعارات بتشتغل بعد ما تضيف التطبيق على الشاشة الرئيسية": "On iPhone, notifications work after you add the app to the Home Screen",
    "على الآيفون: ضيف التطبيق على الشاشة الرئيسية وفعّل الإشعارات": "On iPhone: add the app to the Home Screen, then turn on notifications",
    "على الآيفون: ضيفي البوابة للشاشة الرئيسية الأول وبعدين فعّلي": "On iPhone: add the portal to the Home Screen first, then turn notifications on",
    "خطوات الآيفون (٣ خطوات)": "iPhone steps (3 steps)",
    "١) افتح الرابط في": "1) Open the link in",
    "٢) اضغط زرار المشاركة ⬆️ ←": "2) Tap Share ⬆️ →",
    "٣) افتح أيقونة «ركن القرآن» من الشاشة الرئيسية ووافق على الإشعارات": "3) Open the \"Quran Corner\" icon from the Home Screen and allow notifications",

    /* ---- teacher portal ---- */
    "ساعات الشهر": "Hours this month",
    "مستحقاتك حتى الآن": "Your earnings so far",
    "كشف الراتب 📲": "Payslip 📲",
    "تسجيل حلقة": "Log a lesson",
    "الطالبات المسجلات": "Registered students",
    "بطاقة الطالبة": "Student card",
    "الهدف": "Target",
    "ساعات": "hours"
  };

  /* ================= pattern rules (text with numbers/values) ================= */
  var RULES = [
    [/^آخر تحديث: (.+?) — الأرقام دي بتتحدث أوتوماتيك من سعر السوق، وأي تعديل يدوي هنا بيلغي الأوتوماتيك$/, 'Last updated: $1 — rates refresh automatically from the market, and any manual edit here turns that off'],
    [/^البيانات المحفوظة وقت الحذف هترجع زي ما كانت \((.+?) · (.+?)\)$/, 'The data saved when it was deleted comes back as it was ($1 · $2)'],
    [/^حلقة متسجلة ليها من أول ما بدأت \((.+?) ساعة\)، وكل دوراتها(.+?)$/, 'Lessons logged since she started ($1 hours), and all her cycles$2'],
    [/^لشهر (.+?)، وترجع تظهر إنها لسه ما اتصفّاش$/, 'for $1, and she shows as unsettled again'],
    [/^من (.+?) طالبة دفعت$/, '$1 students paid'],
    [/^رقم (.+?) السري$/, "$1's PIN"],
    [/^كشف راتب (.+?)$/, 'Payslip $1'],
    [/^ملخص الشهر — (.+?)$/, 'Month summary — $1'],
    [/^تقرير (.+?) — أكاديمية ركن القرآن$/, '$1 report — Quran Corner Academy'],
    [/^لينك جروب واتساب — (.+?)$/, 'WhatsApp group link — $1'],
    [/^رسالة تذكير — (.+?)$/, 'Reminder message — $1'],
    [/^تصفية حساب (.+?)$/, 'Settle account $1'],
    [/^تصفير العداد — (.+?)$/, 'Reset counter — $1'],
    [/^تعديل الهدف — (.+?)$/, 'Edit target — $1'],
    [/^تعديل حلقة — (.+?)$/, 'Edit lesson — $1'],
    [/^تسجيل حلقة — (.+?)$/, 'Log a lesson — $1'],
    [/^تصفيات: (.+?)$/, 'Settlements: $1'],
    [/^الدورة: (.+?)$/, 'Cycle: $1'],
    [/^الدورة الحالية (.+?)$/, 'Current cycle $1'],
    [/^الربح الإجمالي (.+?)$/, 'Gross profit $1'],
    [/^الهدف (.+?) ساعة\/شهر$/, 'Target $1 hours/month'],
    [/^بدأت (.+?)$/, 'Started $1'],
    [/^🗓️ مواعيد النهاردة — (.+?)$/, "🗓️ Today's slots — $1"],
    [/^ساعات الشهر: (.+?) · مستحقاتك: (.+?)$/, 'Hours this month: $1 · Your earnings: $2'],
    [/^الشهر: (.+?) · (.+?) حلقة$/, 'Month: $1 · $2 lessons'],
    [/^الشهر (.+?) · (.+?) حلقة$/, 'Month $1 · $2 lessons'],
    [/^دورات الطالبات \((.+?)\)$/, 'Student cycles ($1)'],
    [/^سجل الحلقات المنفذة \((.+?)\)$/, 'Logged lessons ($1)'],
    [/^طالباتك \((.+?)\)$/, 'Your students ($1)'],
    [/^دفعت \((.+?)\)$/, 'Paid ($1)'],
    [/^لم تدفع \((.+?)\)$/, 'Unpaid ($1)'],
    [/^الهدف (.+?) ساعة$/, 'Target $1 hours'],
    [/^(.+?) \+ (.+?)% احتياطي$/, '$1 + $2% reserve'],
    [/^(.+?)% من الربح الإجمالي$/, '$1% of gross profit'],
    [/^(.+?)% من الربح$/, '$1% of profit'],
    [/^(.+?) ج\.م \/ ساعة$/, '$1 EGP / hour'],
    [/^(.+?) ج\.م$/, '$1 EGP'],
    [/^(.+?) دقيقة \((.+?) ساعة\)$/, '$1 min ($2 hr)'],
    [/^(.+?) دقيقة = (.+?) ساعة$/, '$1 min = $2 hr'],
    [/^(.+?) دقيقة — (.+?)؟$/, '$1 min — $2?'],
    [/^(.+?) دقيقة — (.+?)$/, '$1 min — $2'],
    [/^(.+?) دقيقة · (.+?) · (.+?)$/, '$1 min · $2 · $3'],
    [/^(.+?) حلقة · (.+?) ساعة$/, '$1 lessons · $2 hours'],
    [/^(.+?) ساعة · (.+?) حلقة$/, '$1 hours · $2 lessons'],
    [/^(.+?) ساعة · (.+?)$/, '$1 hours · $2'],
    [/^(.+?) ساعة × (.+?)$/, '$1 hours × $2'],
    [/^(.+?) ساعة الشهر ده$/, '$1 hours this month'],
    [/^(.+?) حلقة الشهر ده$/, '$1 lessons this month'],
    [/^(.+?) حلقات$/, '$1 lessons'],
    [/^(.+?) حلقة$/, '$1 lessons'],
    [/^(.+?) ساعة$/, '$1 hours'],
    [/^(.+?) طالبة دفعت$/, '$1 students paid'],
    [/^(.+?) طالبة لم تدفع$/, '$1 students unpaid'],
    [/^(.+?) طالبة نشطة$/, '$1 active students'],
    [/^(.+?) طالبة$/, '$1 students'],
    [/^(.+?) متوقفة$/, '$1 paused'],
    [/^(.+?) ميعاد متكرر كل أسبوع$/, '$1 weekly recurring slots'],
    [/^(.+?) من (.+?) طالبة$/, '$1 of $2 students'],
    [/^إجمالي الدفع بسعر اليوم: (.+?)$/, "Total due at today's rate: $1"],
    [/^(.*?) — الشهر الحالي$/, '$1 — current month'],
    [/^اتصفّر (.+?)×$/, 'Reset $1×'],
    [/^اتصفّرت (.+?) بواسطة (.+?)$/, 'Reset $1 by $2'],
    [/^آخر تصفير: (.+?) — (.+?)$/, 'Last reset: $1 — $2'],
    [/^تصفية حساب المعلمة$/, "Settle the teacher's account"],
    [/^كيلوبايت\) بينزل في مجلد التنزيلات Downloads على الموبايل$/, 'KB) saved to the Downloads folder on your phone']
  ];

  /* ================= engine ================= */
  var AR = /[\u0600-\u06FF]/;
  var STRIP = /[\u2066-\u2069\u200e\u200f]/g;
  var DIG = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

  function latinDigits(s) {
    return s.replace(/[٠-٩]/g, function (d) { return DIG[d]; }).replace(/\u066b/g, '.').replace(/\u066c/g, ',');
  }

  function own(t) { return Object.prototype.hasOwnProperty.call(EN, t); }

  /* one attempt: exact match, then with a leading emoji/symbol prefix kept, then rules */
  function tr1(t) {
    if (!t) return t;
    if (own(t)) return EN[t];
    var m = t.match(/^([^\u0600-\u06FF]*?)([\u0600-\u06FF][\s\S]*)$/);
    if (m && m[1]) {
      var inner = tr1(m[2]);
      if (inner !== m[2]) return m[1] + inner;
    }
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i][0].test(t)) return t.replace(RULES[i][0], RULES[i][1]);
    }
    return t;
  }

  /* leftover Arabic next to a translated part: translate each piece around separators */
  function segFix(s) {
    return s.split(/(\s*[\u2014\u00b7:+\u061f?!]\s*)/).map(function (p) {
      if (!p || !AR.test(p)) return p;
      var lead = p.match(/^\s*/)[0], trail = p.match(/\s*$/)[0], core = p.trim();
      return lead + tr1(core) + trail;
    }).join('');
  }

  /* single dictionary words inside an otherwise untranslated sentence */
  function tokenFix(s) {
    return s.split(/(\s+)/).map(function (w) {
      var core = w.replace(/[.,:;!?\u060c]+$/, ''), tail = w.slice(core.length);
      if (core && AR.test(core) && own(core)) return EN[core] + tail;
      return w;
    }).join('');
  }

  function translate(text) {
    var flat = text.replace(STRIP, '').replace(/\s+/g, ' ');
    var lead = flat.match(/^\s*/)[0], tailSpace = flat.match(/\s*$/)[0];
    var clean = flat.trim();
    if (!clean) return null;
    var trail = '';
    var mEnd = clean.match(/[.:\u060c]+$/);
    if (mEnd) { trail = mEnd[0]; clean = clean.slice(0, -trail.length).trim(); }
    var out = tr1(clean);
    if (AR.test(out)) out = segFix(out);
    if (AR.test(out)) out = tokenFix(out);
    if (out === clean) return null;
    if (trail && out.slice(-trail.length) === trail) out = out;
    else out = out + trail;
    return lead + out + tailSpace;
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1, PRE: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  function doText(node) {
    var parent = node.parentNode;
    if (!parent || SKIP[parent.nodeName]) return;
    if (parent.closest && parent.closest('[data-no-i18n]')) return;
    var v = node.nodeValue;
    if (!v || !v.trim()) return;
    var out = translate(v);
    if (out === null) {
      if (!AR.test(v)) { var d0 = latinDigits(v); if (d0 !== v) node.nodeValue = d0; }
      return;
    }
    if (out !== v) node.nodeValue = latinDigits(out);
  }

  function doAttrs(el) {
    if (!el.getAttribute) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute(a);
      if (!v || !AR.test(v)) continue;
      var out = translate(v);
      if (out !== null && out !== v) el.setAttribute(a, latinDigits(out));
    }
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      doAttrs(root);
      if (SKIP[root.nodeName]) return;
    }
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n, list = [];
    while ((n = tw.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) doText(list[i]);
    if (root.querySelectorAll) {
      var els = root.querySelectorAll('[placeholder],[title],[aria-label],[alt]');
      for (var j = 0; j < els.length; j++) doAttrs(els[j]);
    }
  }

  if (LANG === 'en') {
    var TITLES = {
      '/': 'Quran Corner Academy — Admin dashboard',
      '/teacher/': 'Teacher portal — Quran Corner Academy'
    };
    var path = location.pathname.indexOf('/teacher') === 0 ? '/teacher/' : '/';
    if (TITLES[path]) document.title = TITLES[path];

    var ready = function () {
      walk(document.body);
      paintButtons();
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === 'childList') {
            for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
          } else if (m.type === 'characterData') {
            doText(m.target);
          } else if (m.type === 'attributes') {
            doAttrs(m.target);
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
  } else {
    document.addEventListener('DOMContentLoaded', paintButtons);
    document.addEventListener('DOMContentLoaded', function () { paintButtons(); });
    var mo2 = new MutationObserver(paintButtons);
    document.addEventListener('DOMContentLoaded', function () { mo2.observe(document.body, { childList: true, subtree: true }); });
  }
  window.QC_I18N = { lang: LANG, tr: translate };
})();
