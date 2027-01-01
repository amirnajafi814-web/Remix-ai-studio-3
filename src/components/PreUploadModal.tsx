import { useState } from "react";
import {
  Camera,
  Clock,
  Film,
  Flame,
  Gamepad2,
  Mic,
  Mountain,
  RectangleHorizontal,
  RectangleVertical,
  Sparkles,
  Square,
  Upload,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import type { AspectRatio, ChannelModeId } from "../types/editor";

export interface PreUploadChoice {
  channelMode: ChannelModeId;
  aspectRatio: AspectRatio;
  targetMinutes: number;
  hasFacecam: boolean;
  label: string;
}

interface PreUploadModalProps {
  open: boolean;
  defaultAspectRatio?: AspectRatio;
  defaultMode?: ChannelModeId;
  defaultHasFacecam?: boolean;
  onClose: () => void;
  onConfirm: (choice: PreUploadChoice) => void;
  onSkipToPicker: () => void;
}

interface VideoKindOption {
  id: string;
  title: string;
  subtitle: string;
  channelMode: ChannelModeId;
  defaultRatio: AspectRatio;
  defaultMinutes: number;
  defaultFacecam: boolean;
  icon: typeof Mountain;
  accentHex: string;
}

const VIDEO_KIND_OPTIONS: VideoKindOption[] = [
  {
    id: "personal",
    title: "ویدیوی عادی و شخصی",
    subtitle: "بدون نیاز به کانال یوتیوب",
    channelMode: "general",
    defaultRatio: "16:9",
    defaultMinutes: 5,
    defaultFacecam: false,
    icon: Sparkles,
    accentHex: "#F59E0B",
  },
  {
    id: "nature_vlog",
    title: "طبیعت، سفر و روزمره",
    subtitle: "فضای آرام و رنگ گرم",
    channelMode: "vlog",
    defaultRatio: "16:9",
    defaultMinutes: 8,
    defaultFacecam: false,
    icon: Mountain,
    accentHex: "#34D399",
  },
  {
    id: "short_reel",
    title: "ویدیوی کوتاه و عمودی",
    subtitle: "ریلز، شورتز و استوری",
    channelMode: "general",
    defaultRatio: "9:16",
    defaultMinutes: 1,
    defaultFacecam: false,
    icon: Flame,
    accentHex: "#FB923C",
  },
  {
    id: "talk_edu",
    title: "گفتگو، پادکست و آموزش",
    subtitle: "صدای واضح و زیرنویس تمیز",
    channelMode: "podcast",
    defaultRatio: "16:9",
    defaultMinutes: 10,
    defaultFacecam: false,
    icon: Mic,
    accentHex: "#818CF8",
  },
  {
    id: "fun_clip",
    title: "طنز، سرگرمی و خاطره",
    subtitle: "میم، افکت صوتی و ریتم شاد",
    channelMode: "jokes",
    defaultRatio: "9:16",
    defaultMinutes: 3,
    defaultFacecam: false,
    icon: Camera,
    accentHex: "#F472B6",
  },
  {
    id: "gaming_sports",
    title: "گیمینگ و فوتبال",
    subtitle: "اکشن سریع + فیس‌کم اختیاری",
    channelMode: "football",
    defaultRatio: "16:9",
    defaultMinutes: 15,
    defaultFacecam: true,
    icon: Gamepad2,
    accentHex: "#FACC15",
  },
  {
    id: "long_youtube",
    title: "ویدیوی طولانی یوتیوب",
    subtitle: "۱۰ تا ۶۰ دقیقه با برش هوشمند",
    channelMode: "vlog",
    defaultRatio: "16:9",
    defaultMinutes: 20,
    defaultFacecam: false,
    icon: Film,
    accentHex: "#38BDF8",
  },
  {
    id: "viral_shorts_hook",
    title: "شورتز با قلاب وایرال",
    subtitle: "شروع کوبنده ۳ ثانیه‌ای + کپشن",
    channelMode: "comedy",
    defaultRatio: "9:16",
    defaultMinutes: 1,
    defaultFacecam: false,
    icon: Sparkles,
    accentHex: "#A78BFA",
  },
  {
    id: "heavy_direct",
    title: "فایل سنگین (چند گیگابایتی)",
    subtitle: "پخش مستقیم بدون لگ و کپی اضافه",
    channelMode: "general",
    defaultRatio: "16:9",
    defaultMinutes: 15,
    defaultFacecam: false,
    icon: Upload,
    accentHex: "#2DD4BF",
  },
];

const DURATION_OPTIONS = [
  { minutes: 1, label: "زیر ۱ دقیقه" },
  { minutes: 5, label: "۱ تا ۵ دقیقه" },
  { minutes: 10, label: "تا ۱۰ دقیقه" },
  { minutes: 20, label: "بالای ۱۰ دقیقه" },
];

export function PreUploadModal({
  open,
  defaultAspectRatio = "16:9",
  defaultMode = "general",
  defaultHasFacecam = false,
  onClose,
  onConfirm,
  onSkipToPicker,
}: PreUploadModalProps) {
  const initialKind =
    VIDEO_KIND_OPTIONS.find((k) => k.channelMode === defaultMode)?.id || "personal";
  const [selectedKindId, setSelectedKindId] = useState<string>(initialKind);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultAspectRatio);
  const [targetMinutes, setTargetMinutes] = useState<number>(5);
  const [hasFacecam, setHasFacecam] = useState<boolean>(defaultHasFacecam);

  if (!open) return null;

  const activeKind =
    VIDEO_KIND_OPTIONS.find((k) => k.id === selectedKindId) || VIDEO_KIND_OPTIONS[0];

  const handleSelectKind = (opt: VideoKindOption) => {
    setSelectedKindId(opt.id);
    setAspectRatio(opt.defaultRatio);
    setTargetMinutes(opt.defaultMinutes);
    setHasFacecam(opt.defaultFacecam);
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="نوع ویدیو قبل از آپلود فایل"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/82 backdrop-blur-sm"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-[#0E0B0A] border border-amber-200/[0.16] rounded-t-3xl sm:rounded-2xl shadow-[0_24px_90px_rgba(0,0,0,0.82)] overflow-hidden text-[#FBF4ED]">
        {/* Atmospheric Header */}
        <div
          className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-amber-200/[0.1] flex items-start justify-between gap-3"
          style={{
            background:
              "radial-gradient(65% 100% at 88% 0%, rgba(245, 158, 11, 0.22), transparent 66%), linear-gradient(180deg, #1E1410 0%, #150F0D 100%)",
          }}
        >
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-amber-300">
              <Film className="w-3.5 h-3.5" />
              <span>آماده‌سازی سریع قبل از انتخاب فایل</span>
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#FBF4ED]">
              چه ویدیویی می‌خواهی آپلود کنی؟
            </h2>
            <p className="text-[11px] text-amber-100/60 leading-5">
              نیازی به داشتن کانال یوتیوب نیست؛ محیط ادیت را بر اساس ویدیوی خودت تنظیم می‌کنیم.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-lg text-amber-100/60 hover:text-[#FBF4ED] hover:bg-white/[0.08] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3.5">
          {/* 1. Video Type */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {VIDEO_KIND_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedKindId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`preupload-kind-${opt.id}`}
                  onClick={() => handleSelectKind(opt)}
                  className={`text-right p-2.5 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer ${
                    active
                      ? "bg-[#241812] border-amber-400 ring-1 ring-amber-400/40 shadow-[0_6px_20px_rgba(245,158,11,0.14)]"
                      : "bg-[#150F0D] border-amber-200/[0.09] hover:border-amber-200/30 hover:bg-[#1B1310]"
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/10"
                    style={{
                      backgroundColor: `${opt.accentHex}20`,
                      color: opt.accentHex,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-[12px] font-extrabold text-[#FBF4ED] leading-tight">
                      {opt.title}
                    </div>
                    <div className="text-[10px] text-amber-100/55 mt-0.5 leading-4">
                      {opt.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 2. Orientation & Facecam */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-[#150F0D] border border-amber-200/[0.09] space-y-2">
              <div className="text-[11px] font-bold text-amber-100/75">
                جهت و قاب ویدیو
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "9:16" as AspectRatio, label: "عمودی", hint: "9:16", Icon: RectangleVertical },
                    { id: "16:9" as AspectRatio, label: "افقی", hint: "16:9", Icon: RectangleHorizontal },
                    { id: "1:1" as AspectRatio, label: "مربع", hint: "1:1", Icon: Square },
                  ]
                ).map(({ id, label, hint, Icon }) => {
                  const active = aspectRatio === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-testid={`preupload-ratio-${id}`}
                      onClick={() => setAspectRatio(id)}
                      className={`py-2 px-1.5 rounded-lg border flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                        active
                          ? "bg-amber-500/20 border-amber-400 text-amber-200"
                          : "bg-[#110C0A] border-white/[0.08] text-amber-100/60 hover:border-amber-200/30"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="text-[10.5px] font-bold">{label}</span>
                      <span dir="ltr" className="font-mono-num text-[9.5px] opacity-75">
                        {hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#150F0D] border border-amber-200/[0.09] space-y-2">
              <div className="text-[11px] font-bold text-amber-100/75">
                تصویر چهره یا فیس‌کم دوم داری؟
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="preupload-facecam-no"
                  onClick={() => setHasFacecam(false)}
                  className={`py-2.5 px-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                    !hasFacecam
                      ? "bg-emerald-500/18 border-emerald-400/70 text-emerald-200"
                      : "bg-[#110C0A] border-white/[0.08] text-amber-100/60 hover:border-amber-200/30"
                  }`}
                >
                  <UserX className="w-4 h-4" />
                  <span className="text-[10.5px] font-bold">خیر (بدون فیس‌کم)</span>
                </button>
                <button
                  type="button"
                  data-testid="preupload-facecam-yes"
                  onClick={() => setHasFacecam(true)}
                  className={`py-2.5 px-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                    hasFacecam
                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                      : "bg-[#110C0A] border-white/[0.08] text-amber-100/60 hover:border-amber-200/30"
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span className="text-[10.5px] font-bold">بله (فیس‌کم دارد)</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Approximate Length */}
          <div className="p-3 rounded-xl bg-[#150F0D] border border-amber-200/[0.09] space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-100/75">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>مدت تقریبی ویدیو</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.minutes}
                  type="button"
                  onClick={() => setTargetMinutes(opt.minutes)}
                  className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                    targetMinutes === opt.minutes
                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                      : "bg-[#110C0A] border-white/[0.08] text-amber-100/60 hover:border-amber-200/30"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-amber-200/[0.1] bg-[#130E0C] flex items-center gap-2.5">
          <button
            type="button"
            data-testid="preupload-confirm-btn"
            onClick={() =>
              onConfirm({
                channelMode: activeKind.channelMode,
                aspectRatio,
                targetMinutes,
                hasFacecam,
                label: activeKind.title,
              })
            }
            className="flex-1 h-11 px-4 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] text-sm font-black inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(245,158,11,0.3)] cursor-pointer"
          >
            <Upload className="w-4 h-4 stroke-[2.5]" />
            <span>ادامه و انتخاب فایل</span>
          </button>
          <button
            type="button"
            onClick={onSkipToPicker}
            className="h-11 px-3.5 rounded-xl bg-[#221914] hover:bg-[#2C201A] border border-amber-200/[0.14] text-amber-100/80 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            انتخاب مستقیم
          </button>
        </div>
      </div>
    </div>
  );
}
