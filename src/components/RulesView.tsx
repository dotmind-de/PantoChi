import {AlertTriangle, Award, BookOpen, ExternalLink, Hand, Play, ShieldCheck, Timer} from 'lucide-react';
import {motion} from 'motion/react';
import {toPersianDigits} from '../game/engine';

interface RulesViewProps {
  onStartNewGame: () => void;
  onOpenPrivacy: (tab?: 'controls' | 'policy' | 'about') => void;
}

const STANDARD_GESTURES = [
  {
    title: 'تعداد کلمات عبارت',
    signal: 'نشان دادن تعداد انگشتان دست در ابتدای اجرا',
    detail: 'مثلاً با بالا بردن ۳ انگشت مشخص می‌کنید عبارت سه کلمه‌ای است.',
  },
  {
    title: 'انتخاب کلمه اول، دوم یا سوم',
    signal: 'اشاره به یک انگشت مشخص از انگشتان دست دیگر',
    detail: 'به هم‌تیمی‌ها می‌گوید الان در حال اجرای کدام بخش از عبارت هستید.',
  },
  {
    title: 'بخش‌بندی (سیلاب) یک کلمه',
    signal: 'گذاشتن انگشتان روی ساعد دست مخالف',
    detail: 'برای کلمات ترکیبی مثل «گل‌ابریشم»؛ هر بخش را جداگانه اجرا کنید.',
  },
  {
    title: 'کلمه متضاد (برعکس)',
    signal: 'چرخاندن دو انگشت اشاره روبه‌روی هم به جهت مخالف',
    detail: 'وقتی اجرای متضاد یک کلمه بسیار ساده‌تر از خود آن است.',
  },
  {
    title: 'هم‌قافیه / شبیه به صدای این کلمه',
    signal: 'کشیدن نرم لاله گوش به سمت بیرون',
    detail: 'یعنی کلمه مورد نظر هم‌آوا یا هم‌وزن کلمه‌ای است که الان اجرا می‌کنم.',
  },
  {
    title: 'فیلم یا سریال',
    signal: 'چرخاندن دست مثل دوربین فیلم‌برداری قدیمی کنار چشم',
    detail: 'هم‌تیمی‌ها فوراً متوجه می‌شوند باید دنبال نام اثر سینمایی بگردند.',
  },
  {
    title: 'ضرب‌المثل یا کتاب',
    signal: 'باز کردن دو کف دست به شکل صفحات یک کتاب باز',
    detail: 'نشان‌دهنده کتاب، داستان، شعر یا ضرب‌المثل معروف فارسی است.',
  },
  {
    title: 'نزدیک شدید! ادامه بده',
    signal: 'چرخش سریع مچ دست به سمت خود و تکان دادن سر',
    detail: 'برای تشویق هم‌تیمی‌ها وقتی تقریباً به کلمه اصلی رسیده‌اند.',
  },
];

const FOUL_RULES = [
  {
    title: 'تولید هرگونه صدا یا زمزمه',
    desc: 'اجراکننده حق صحبت کردن، سوت زدن یا تولید افکت صوتی با دهان را ندارد.',
  },
  {
    title: 'لب‌خوانی کردن کلمه',
    desc: 'تلفظ بی‌صدای حروف با حرکت لب‌ها خطا محسوب می‌شود و ۱ امتیاز کسر می‌کند.',
  },
  {
    title: 'اشاره مستقیم به اشیای واقعی اتاق',
    desc: 'نمی‌توانید به صندلی، ساعت یا عینک حاضرین اشاره کنید؛ باید آن را اجرا کنید.',
  },
  {
    title: 'نوشتن حروف الفبا در هوا',
    desc: 'ترسیم حروف فارسی یا انگلیسی در هوا یا روی زمین با انگشت مجاز نیست.',
  },
];

export function RulesView({onStartNewGame, onOpenPrivacy}: RulesViewProps) {
  return (
    <motion.div
      initial={{opacity: 0, y: 10}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2}}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 pb-28 md:pb-12"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            قوانین رسمی پانتوچی و راهنمای اشارات
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            همه آنچه برای اجرای یک مسابقه هیجان‌انگیز، منصفانه و حرفه‌ای پانتومیم نیاز دارید
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNewGame}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>شروع مسابقه جدید</span>
        </button>
      </div>

      {/* 3-Level Scoring & Time Record System */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-emerald-400">سطح ۱ · آسان</span>
            <span className="text-xl font-extrabold text-white tabular-nums">{toPersianDigits(2)} امتیاز</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            کلمات ملموس و سرراست مانند اشیای روزمره، غذاهای معروف و حیوانات آشنا. مناسب برای امتیاز مطمئن و گرم شدن بازی.
          </p>
        </div>

        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-amber-400">سطح ۲ · متوسط</span>
            <span className="text-xl font-extrabold text-white tabular-nums">{toPersianDigits(4)} امتیاز</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            عبارات چندکلمه‌ای، موقعیت‌های کمدی، فیلم‌ها و مشاغل تخصصی. تعادل عالی میان ریسک و امتیاز بالا.
          </p>
        </div>

        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-rose-400">سطح ۳ · سخت</span>
            <span className="text-xl font-extrabold text-white tabular-nums">{toPersianDigits(6)} امتیاز</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            ضرب‌المثل‌های چالشی، مفاهیم علمی و ادبی و سناریوهای خنده‌دار پیچیده. کلید جبران عقب‌ماندگی در دورهای پایانی!
          </p>
        </div>
      </section>

      {/* Special Mechanics: Speed Record + Tie-Breaker + Swaps */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Timer className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">قانون امتیاز سرعت و دور طلایی</h2>
          </div>
          <ul className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <Award className="w-4 h-4 text-teal-400 shrink-0 mt-1" />
              <span>
                <strong className="text-white">جایزه سرعت:</strong> اگر تیمتان کلمه را زیر ۲۰ ثانیه و بدون هیچ خطایی حدس بزند، ۱ امتیاز تشویقی اضافه دریافت کرده و رکورد دقیق شما در جدول رکوردهای زمانی ثبت می‌شود.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 text-teal-400 shrink-0 mt-1" />
              <span>
                <strong className="text-white">تعویض کلمه:</strong> پیش از شروع تایمر می‌توانید حداکثر تا سقف تعیین‌شده کلمه را عوض کنید (هر تعویض ۱ امتیاز از امتیاز آن نوبت کم می‌کند).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Award className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
              <span>
                <strong className="text-white">دور طلایی (وقت اضافه):</strong> در صورت تساوی تیم‌های صدرنشین در پایان دور آخر، بازی به‌طور خودکار وارد دور طلایی می‌شود تا قهرمان قطعی مشخص شود.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">خطاها و جریمه‌ها</h2>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {FOUL_RULES.map((foul) => (
              <div key={foul.title} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <h3 className="text-sm font-bold text-white">{foul.title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{foul.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Official Pantomime Hand Gestures Guide */}
      <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Hand className="w-5 h-5 text-teal-400" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-white">راهنمای اشارات استاندارد پانتومیم</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              قراردادهای مشترک میان اجراکننده و هم‌تیمی‌ها برای سرعت بخشیدن به حدس
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {STANDARD_GESTURES.map((g, idx) => (
            <div
              key={g.title}
              className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-2"
            >
              <div className="text-xs font-bold text-teal-400 tabular-nums">
                {toPersianDigits(idx + 1).padStart(2, '۰')}. {g.title}
              </div>
              <p className="text-sm font-semibold text-white leading-snug">{g.signal}</p>
              <p className="text-xs text-slate-400 leading-relaxed">{g.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Game Introduction, Ownership Attribution & EU GDPR Compliance */}
      <section className="rounded-2xl bg-[#151A2C] border border-teal-500/25 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-white">معرفی بازی، مالکیت معنوی و حریم خصوصی (GDPR)</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                شفافیت کامل در نگهداری داده‌ها مطابق با مقررات عمومی حفاظت از داده‌های اتحادیه اروپا
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenPrivacy('controls')}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/15 text-xs sm:text-sm font-semibold text-teal-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>مدیریت داده‌ها و تنظیمات GDPR</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-300 leading-relaxed">
          <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-2">
            <h3 className="font-bold text-white">درباره پانتوچی و مالکیت اپلیکیشن</h3>
            <p>
              اپلیکیشن <strong className="text-teal-300">«پانتوچی»</strong> یک پلتفرم کامل برای اجرای بازی گروهی پانتومیم فارسی با پشتیبانی آنلاین و آفلاین، ثبت رکورد سرعتی و بانک بیش از ۲٬۲۰۰ کلمه است.
            </p>
            <p className="text-white font-medium">
              مالکیت کامل و حقوق معنوی این اپلیکیشن متعلق به{' '}
              <strong className="text-amber-300">رضا عالمی</strong> و وب‌سایت{' '}
              <a
                href="https://www.dotMind.de"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 underline font-bold"
              >
                <span>www.dotMind.de</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>{' '}
              می‌باشد.
            </p>
          </div>

          <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-2">
            <h3 className="font-bold text-white">تضمین‌های حفاظت از داده (EU GDPR / DSGVO)</h3>
            <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-300">
              <li>بارگذاری ۱۰۰٪ محلی فونت‌ها بدون ارسال نشانی IP به سرویس‌های شخص ثالث و بدون هیچ کوکی تبلیغاتی یا ردیابی.</li>
              <li>حریم خصوصی پیش‌فرض (Privacy by Default): انتشار عمومی رکوردها فقط با رضایت صریح و قابل لغو شما فعال می‌شود و ایمیل شما هرگز نمایش داده نمی‌شود.</li>
              <li>دسترسی مستقیم به حقوق GDPR: دانلود فایل JSON تمام داده‌ها، انتخاب نام مستعار، و حذف دائمی تمام داده‌های محلی و ابری با یک کلیک.</li>
            </ul>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
