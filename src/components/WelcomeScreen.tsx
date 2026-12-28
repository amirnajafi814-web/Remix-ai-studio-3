import {
  Cloud,
  Film,
  Flame,
  Play,
  Scissors,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { User } from "firebase/auth";
import { PWAInstallButton } from "./PWAInstallButton";

interface WelcomeScreenProps {
  user: User | null;
  signingIn: boolean;
  onStartEditing: (dontShowAgain: boolean) => void;
  onSignIn: () => void;
}

export function WelcomeScreen({
  user,
  signingIn,
  onStartEditing,
  onSignIn,
}: WelcomeScreenProps) {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#0B0D11] text-slate-100 overflow-y-auto flex flex-col"
    >
      {/* Subtle architectural ambient gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_75%_18%,rgba(245,158,11,0.12),transparent_42%),radial-gradient(circle_at_20%_80%,rgba(56,189,248,0.08),transparent_40%)]"
      />

      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500 text-[#0B0D11] flex items-center justify-center shrink-0">
            <Film className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="leading-tight">
            <p className="text-base font-extrabold tracking-tight text-white">
              Remix Studio · تدوینگر
            </p>
            <p className="text-[11px] text-slate-400">
              استودیوی تدوین ویدیو و ساخت هوشمند شورتز
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          {user ? (
            <button
              type="button"
              onClick={() => onStartEditing(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg cursor-pointer hover:bg-emerald-500/20 transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="max-w-[120px] truncate">
                {user.displayName || user.email?.split("@")[0] || "حساب فعال"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <Cloud className="w-3.5 h-3.5 text-sky-400" />
              {signingIn ? "در حال ورود..." : "ورود با گوگل"}
            </button>
          )}
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 pt-8 pb-12 sm:pt-14 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Primary Hero Copy */}
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.28]">
              تدوین حرفه‌ای یوتیوب،
              <br />
              <span className="text-amber-400">ساخت شورتز و قلاب مخاطب</span>
              <br />
              یکجا در مرورگر تو.
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-8 max-w-2xl">
              ویدیوی بلند یا فوتبالی و چالش دونفره‌ات را وارد کن؛ با تایم‌لاین چندلایه،
              فیس‌کم پیشرفته، کتابخانه میم و افکت، استخراج هوشمند شورتزهای عمودی و
              استودیوی جذب مخاطب (Hook &amp; Retention) دقیقاً مثل یک تدوینگر حرفه‌ای ادیت بزن.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onStartEditing(true)}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-extrabold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer shadow-lg shadow-amber-500/20 min-h-[48px]"
              >
                <Play className="w-4 h-4 fill-current" />
                شروع تدوین
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-200 bg-[#141821] hover:bg-[#1B202C] border border-white/[0.1] rounded-xl transition-colors cursor-pointer min-h-[48px] disabled:opacity-60"
                >
                  <Cloud className="w-4 h-4 text-sky-400" />
                  ورود اختیاری برای ذخیره ابری
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                ویدیوها محلی روی دستگاه خودت می‌مانند
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                ورود اجباری نیست — مهمان هم کامل کار می‌کند
              </span>
            </div>
          </div>

          {/* Feature Directory Column */}
          <div className="lg:col-span-5 space-y-3">
            <div className="p-4 sm:p-5 rounded-2xl bg-[#11141B]/95 border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2.5 text-amber-400">
                <Scissors className="w-5 h-5" />
                <h2 className="text-sm font-bold text-slate-100">
                  تایم‌لاین چندلایه و فیس‌کم پیشرفته
                </h2>
              </div>
              <p className="text-xs leading-6 text-slate-400">
                کات، رمپ سرعت، زیرنویس، میم فارسی و انگلیسی، ضبط دوبله مستقیم روی
                فیس‌کم، کاهش نویز DSP و خروجی واقعی MP4 با تنظیم ارتفاع داک پایین.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#11141B]/95 border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2.5 text-sky-400">
                <Sparkles className="w-5 h-5" />
                <h2 className="text-sm font-bold text-slate-100">
                  AI Shorts Maker | سازنده هوشمند ویدیو کوتاه
                </h2>
              </div>
              <p className="text-xs leading-6 text-slate-400">
                پیشنهاد جذاب‌ترین لحظات برای YouTube Shorts در کادر عمودی ۹:۱۶،
                پیش‌نمایش و ویرایش جداگانه هر شورت و انتقال مستقیم لایه‌ها به تایم‌لاین اصلی.
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#11141B]/95 border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2.5 text-rose-400">
                <Flame className="w-5 h-5" />
                <h2 className="text-sm font-bold text-slate-100">
                  Hook &amp; Retention Studio | جذب و نگه‌داشت مخاطب
                </h2>
              </div>
              <p className="text-xs leading-6 text-slate-400">
                ساخت قلاب‌های واقعی فارسی بدون وعده توخالی، چیدمان اینترو خودکار،
                تشخیص افت ریتم، پیشنهاد جملات نگه‌دارنده و گزارش تحلیلی متصل به شورتز.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
