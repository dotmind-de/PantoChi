import type {User} from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Info,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {sanitizeUserText} from '../game/engine';
import type {PrivacyPreferences} from '../services/storage';

interface PrivacyGdprModalProps {
  isOpen: boolean;
  initialTab?: 'controls' | 'policy' | 'about';
  pendingSignInPrompt?: boolean;
  user: User | null;
  privacyPrefs: PrivacyPreferences;
  onClose: () => void;
  onSavePreferences: (next: PrivacyPreferences, triggerSignInAfter?: boolean) => Promise<void>;
  onExportData: () => Promise<void>;
  onDeleteAllData: () => Promise<void>;
}

export function PrivacyGdprModal({
  isOpen,
  initialTab = 'controls',
  pendingSignInPrompt = false,
  user,
  privacyPrefs,
  onClose,
  onSavePreferences,
  onExportData,
  onDeleteAllData,
}: PrivacyGdprModalProps) {
  const [activeTab, setActiveTab] = useState<'controls' | 'policy' | 'about'>(initialTab);
  const [cloudSyncConsent, setCloudSyncConsent] = useState(privacyPrefs.cloudSyncConsent);
  const [publicLeaderboardOptIn, setPublicLeaderboardOptIn] = useState(privacyPrefs.publicLeaderboardOptIn);
  const [customDisplayName, setCustomDisplayName] = useState(privacyPrefs.customDisplayName);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState<'save' | 'export' | 'delete' | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(pendingSignInPrompt ? 'controls' : initialTab);
      setCloudSyncConsent(pendingSignInPrompt ? true : privacyPrefs.cloudSyncConsent);
      setPublicLeaderboardOptIn(privacyPrefs.publicLeaderboardOptIn);
      setCustomDisplayName(privacyPrefs.customDisplayName);
      setConfirmDelete(false);
    }
  }, [isOpen, initialTab, pendingSignInPrompt, privacyPrefs]);

  if (!isOpen) return null;

  const handleSave = async (triggerSignInAfter = false) => {
    setBusyAction('save');
    try {
      await onSavePreferences(
        {
          noticeAcknowledged: true,
          consentTimestamp: Date.now(),
          cloudSyncConsent: triggerSignInAfter ? true : cloudSyncConsent,
          publicLeaderboardOptIn: cloudSyncConsent || triggerSignInAfter ? publicLeaderboardOptIn : false,
          customDisplayName: sanitizeUserText(customDisplayName, 40),
        },
        triggerSignInAfter,
      );
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleExport = async () => {
    setBusyAction('export');
    try {
      await onExportData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    setBusyAction('delete');
    try {
      await onDeleteAllData();
      setConfirmDelete(false);
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gdpr-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl bg-[#151A2C] border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="gdpr-modal-title" className="text-base sm:text-lg font-bold text-white">
                حریم خصوصی، مدیریت داده‌ها (GDPR) و مالکیت
              </h2>
              <p className="text-xs text-slate-400">
                منطبق با مقررات عمومی حفاظت از داده‌های اتحادیه اروپا (EU GDPR)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره حریم خصوصی"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-6 pt-3 border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'controls'
                ? 'border-teal-400 text-teal-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>رضایت‌نامه و حقوق کاربر</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('policy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'policy'
                ? 'border-teal-400 text-teal-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>سیاست حریم خصوصی (GDPR)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'about'
                ? 'border-teal-400 text-teal-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Info className="w-4 h-4" />
            <span>مالکیت و Impressum</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-300 leading-relaxed">
          {activeTab === 'controls' && (
            <>
              {pendingSignInPrompt && (
                <div className="rounded-xl bg-teal-500/10 border border-teal-500/30 p-4 text-xs sm:text-sm text-teal-100">
                  پیش از ورود با حساب گوگل و انتقال نتایج به دیتابیس آنلاین، مطابق ماده ۶ و ۷ قانون GDPR لطفاً تنظیمات همگام‌سازی و نمایش عمومی رکوردهای خود را بررسی و تأیید کنید.
                </div>
              )}

              {/* Consent Toggles */}
              <div className="space-y-3">
                <label className="flex items-start justify-between gap-4 rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 cursor-pointer">
                  <div className="space-y-1">
                    <p className="font-bold text-white text-sm">
                      رضایت برای همگام‌سازی ابری با Firebase (ماده ۶(۱)(a) GDPR)
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      اجازه ذخیره شناسه کاربری، نام نمایشی و رکوردهای بازی شما در دیتابیس ابری پس از ورود با گوگل. بدون فعال‌سازی این گزینه، بازی کاملاً آفلاین و صرفاً روی دستگاه شما کار می‌کند.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={cloudSyncConsent}
                    onChange={(e) => {
                      setCloudSyncConsent(e.target.checked);
                      if (!e.target.checked) setPublicLeaderboardOptIn(false);
                    }}
                    className="w-5 h-5 mt-0.5 accent-teal-500 rounded shrink-0"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 cursor-pointer">
                  <div className="space-y-1">
                    <p className="font-bold text-white text-sm">
                      نمایش عمومی نام و رکوردها در جدول امتیازات آنلاین (حریم خصوصی پیش‌فرض)
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      به‌صورت پیش‌فرض غیرفعال است. با فعال‌سازی آن، نام نمایشی و رکوردهای سرعتی شما برای سایر بازیکنان نمایش داده می‌شود (ایمیل شما هرگز منتشر نمی‌شود). هر زمان می‌توانید این رضایت را لغو کنید.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!cloudSyncConsent}
                    checked={cloudSyncConsent && publicLeaderboardOptIn}
                    onChange={(e) => setPublicLeaderboardOptIn(e.target.checked)}
                    className="w-5 h-5 mt-0.5 accent-teal-500 rounded shrink-0 disabled:opacity-40"
                  />
                </label>

                {/* Art. 16 Rectification & Art. 25 Pseudonymization */}
                <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-2">
                  <label htmlFor="gdpr-display-name" className="block text-xs font-bold text-white">
                    نام نمایشی مستعار در جدول امتیازات (حق اصلاح و مستعارسازی — مواد ۱۶ و ۲۵ GDPR)
                  </label>
                  <input
                    id="gdpr-display-name"
                    type="text"
                    maxLength={40}
                    value={customDisplayName}
                    onChange={(e) => setCustomDisplayName(e.target.value)}
                    placeholder={user?.displayName || 'مثلاً: کاپیتان پانتوچی (اختیاری)'}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#151A2C] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
                  />
                  <p className="text-[11px] text-slate-400">
                    برای حفظ بیشتر حریم خصوصی می‌توانید به‌جای نام واقعی حساب گوگل، یک نام مستعار وارد کنید.
                  </p>
                </div>
              </div>

              {/* Save / Confirm Consent Action */}
              <div className="flex flex-wrap items-center gap-3">
                {pendingSignInPrompt ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleSave(true)}
                    className="flex-1 min-h-[46px] px-5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-[#0D101B] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{busyAction === 'save' ? 'در حال ذخیره...' : 'تأیید رضایت‌نامه و ورود با گوگل'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleSave(false)}
                    className="flex-1 min-h-[46px] px-5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-[#0D101B] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{busyAction === 'save' ? 'در حال بروزرسانی...' : 'ذخیره تنظیمات حریم خصوصی'}</span>
                  </button>
                )}
              </div>

              {/* Data Subject Rights Actions (Art. 15, 17, 20) */}
              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <h3 className="text-sm font-bold text-white">حقوق قانونی داده‌های شما (مواد ۱۵، ۱۷ و ۲۰ GDPR)</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleExport}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0D101B] border border-white/15 hover:border-teal-400/50 text-xs sm:text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-teal-400 shrink-0" />
                    <span>{busyAction === 'export' ? 'در حال آماده‌سازی...' : 'دانلود تمام داده‌های من (JSON)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-rose-500/10 border border-rose-500/35 hover:bg-rose-500/20 text-xs sm:text-sm font-semibold text-rose-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>حذف کامل داده‌ها (حق فراموش شدن)</span>
                  </button>
                </div>

                {confirmDelete && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-4 space-y-3">
                    <p className="text-xs text-rose-100 leading-relaxed">
                      با تأیید این گزینه، تمام اطلاعات محلی (مسابقه فعال، کلمات اختصاصی، آمار و رکوردها) و همچنین تمام رکوردها و پروفایل ابری حساب شما در دیتابیس به‌طور دائمی حذف شده و از حساب خارج می‌شوید. این عمل غیرقابل بازگشت است.
                    </p>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleDelete}
                        className="min-h-[40px] px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs cursor-pointer"
                      >
                        {busyAction === 'delete' ? 'در حال حذف دائمی...' : 'بله، همه داده‌های من حذف شوند'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[40px] px-4 rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 text-xs font-medium cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'policy' && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-1.5">
                <h3 className="font-bold text-white">۱. مسئول پردازش داده‌ها (Data Controller — ماده ۱۳ GDPR)</h3>
                <p>
                  مالک و مسئول پردازش داده‌های اپلیکیشن «پانتوچی»، <strong className="text-white">رضا عالمی</strong> و وب‌سایت{' '}
                  <a
                    href="https://www.dotMind.de"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-400 hover:underline font-semibold"
                  >
                    www.dotMind.de
                  </a>{' '}
                  می‌باشد.
                </p>
              </div>

              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-1.5">
                <h3 className="font-bold text-white">۲. اصل حداقلی بودن داده و عدم ردیابی (ماده ۵ GDPR)</h3>
                <ul className="list-disc list-inside space-y-1 text-slate-300">
                  <li>این اپلیکیشن فاقد هرگونه کوکی تبلیغاتی، ردیاب رفتاری (Analytics) یا اسکریپت‌های شبکه‌های اجتماعی است.</li>
                  <li>تمامی فونت‌های فارسی به‌صورت کاملاً محلی (Self-Hosted) درون اپلیکیشن بارگذاری می‌شوند و هیچ درخواست خودکاری به سرورهای Google Fonts برای انتقال نشانی IP ارسال نمی‌شود.</li>
                  <li>در حالت مهمان / آفلاین، هیچ داده شخصی به هیچ سرور خارجی ارسال نمی‌گردد و اطلاعات بازی صرفاً در حافظه محلی مرورگر دستگاه شما نگهداری می‌شود.</li>
                </ul>
              </div>

              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-1.5">
                <h3 className="font-bold text-white">۳. داده‌های همگام‌سازی ابری و مبنای قانونی (ماده ۶ GDPR)</h3>
                <p>
                  تنها در صورتی که کاربر به‌صورت اختیاری و با رضایت صریح (ماده ۶(۱)(a) GDPR) وارد حساب گوگل شود، شناسه یکتای کاربری (UID)، نام نمایشی انتخابی و امتیازات/رکوردهای بازی در پایگاه داده ابری Google Firebase Firestore ذخیره می‌شوند. <strong className="text-white">نشانی ایمیل، شماره تلفن و اطلاعات خصوصی حساب گوگل شما هرگز در جدول‌های عمومی ذخیره یا نمایش داده نمی‌شود.</strong>
                </p>
              </div>

              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-1.5">
                <h3 className="font-bold text-white">۴. انتقال داده و نگهداری (مواد ۱۳ و ۴۴–۴۹ GDPR)</h3>
                <p>
                  در صورت فعال‌سازی همگام‌سازی آنلاین، ذخیره‌سازی ابری روی زیرساخت امن Google Firebase (تحت چارچوب حفاظتی EU-US Data Privacy Framework و بندهای قراردادی استاندارد اتحادیه اروپا) انجام می‌گیرد. داده‌ها تنها تا زمانی که خودتان آن‌ها را حذف نکنید یا رضایت خود را پس نگیرید نگهداری می‌شوند.
                </p>
              </div>

              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-1.5">
                <h3 className="font-bold text-white">۵. حقوق کامل کاربران تحت GDPR (مواد ۱۵ تا ۲۱)</h3>
                <p>
                  شما در هر لحظه حق دسترسی و دریافت نسخه JSON از کل داده‌ها (مواد ۱۵ و ۲۰)، حق اصلاح نام نمایشی (ماده ۱۶)، حق لغو رضایت و خصوصی‌سازی رکوردها (ماده ۷(۳)) و حق حذف دائمی تمامی داده‌های محلی و ابری (ماده ۱۷ — حق فراموش شدن) را مستقیماً از تب «رضایت‌نامه و حقوق کاربر» در اختیار دارید.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="rounded-xl bg-[#0D101B] border border-teal-500/30 p-5 space-y-2.5">
                <h3 className="text-base font-bold text-white">معرفی اپلیکیشن پانتوچی و مالکیت معنوی</h3>
                <p className="leading-relaxed">
                  اپلیکیشن <strong className="text-teal-300">«پانتوچی»</strong> یک بازی پانتومیم حرفه‌ای فارسی برای دورهمی‌ها با بیش از ۲٬۲۰۰ کلمه در ۱۴ دسته‌بندی موضوعی، امتیازدهی سه‌سطحی، ثبت رکورد زمانی و پشتیبانی کامل آفلاین و آنلاین است.
                </p>
                <p className="leading-relaxed text-white font-medium">
                  مالکیت کامل، حقوق معنوی و مسئولیت فنی این اپلیکیشن متعلق به{' '}
                  <strong className="text-amber-300">رضا عالمی (Reza Alami)</strong> و وب‌سایت{' '}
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
                <h4 className="font-bold text-white">شناسنامه حقوقی (Impressum / Legal Notice)</h4>
                <div className="space-y-1 text-slate-300">
                  <p>
                    <span className="text-slate-400">نام اپلیکیشن:</span> پانتوچی (Pantochi)
                  </p>
                  <p>
                    <span className="text-slate-400">مالک و توسعه‌دهنده:</span> رضا عالمی (Reza Alami)
                  </p>
                  <p>
                    <span className="text-slate-400">وب‌سایت رسمی و ارتباط:</span>{' '}
                    <a
                      href="https://www.dotMind.de"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-400 hover:underline"
                    >
                      https://www.dotMind.de
                    </a>
                  </p>
                  <p>
                    <span className="text-slate-400">انطباق مقرراتی:</span> مقررات عمومی حفاظت از داده‌های اتحادیه اروپا (EU GDPR / DSGVO)
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
