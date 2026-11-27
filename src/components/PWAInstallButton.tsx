import {Download, Share, Smartphone, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isIOS ? <Smartphone className="w-4 h-4 text-amber-400" /> : <Download className="w-4 h-4 text-teal-400" />}
        <span>{isIOS ? 'نصب روی آیفون / iOS' : 'نصب روی گوشی (اندروید و iOS)'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#151A2C] border border-white/10 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h2 id="pwa-install-title" className="text-lg font-bold text-white">
                نصب اپلیکیشن پانتوچی روی گوشی
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="بستن راهنمای نصب"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              پانتوچی به‌صورت اپلیکیشن وب پیشرو (PWA) طراحی شده و پس از نصب، کاملاً تمام‌صفحه و بدون نیاز به اینترنت اجرا می‌شود.
            </p>

            <div className="space-y-4">
              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-400">
                  <Share className="w-4 h-4 shrink-0" />
                  <span>کاربران آیفون و آیپد (iOS Safari)</span>
                </div>
                <ol className="text-xs text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>در نوار پایین مرورگر Safari دکمه <strong>Share</strong> را لمس کنید.</li>
                  <li>صفحه را کمی به پایین بکشید و گزینه <strong>Add to Home Screen</strong> را انتخاب کنید.</li>
                  <li>دکمه <strong>Add</strong> را بزنید تا آیکون پانتوچی به صفحه اصلی اضافه شود.</li>
                </ol>
              </div>

              <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-teal-400">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>کاربران اندروید (Chrome)</span>
                </div>
                <ol className="text-xs text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>منوی سه‌نقطه گوشه بالا در مرورگر Chrome را لمس کنید.</li>
                  <li>گزینه <strong>Install app</strong> یا <strong>Add to Home screen</strong> را انتخاب کنید.</li>
                  <li>پس از نصب، بانک بیش از ۲٬۲۰۰ کلمه به‌صورت آفلاین در دسترس خواهد بود.</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm transition-colors cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}
