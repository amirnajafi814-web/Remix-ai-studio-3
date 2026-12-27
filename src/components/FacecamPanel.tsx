import { Camera, Upload, X } from "lucide-react";
import type {
  FacecamConfig,
  FacecamPosition,
  FacecamShape,
} from "../types/editor";

interface FacecamPanelProps {
  config: FacecamConfig;
  facecamName: string | null;
  isDemoFacecam: boolean;
  onChange: (patch: Partial<FacecamConfig>) => void;
  onUploadFacecam: () => void;
  onUseDemoFacecam: () => void;
  onRemoveFacecam: () => void;
}

export function FacecamPanel({
  config,
  facecamName,
  isDemoFacecam,
  onChange,
  onUploadFacecam,
  onUseDemoFacecam,
  onRemoveFacecam,
}: FacecamPanelProps) {
  const positions: Array<{ id: FacecamPosition; label: string }> = [
    { id: "top-right", label: "بالا راست" },
    { id: "top-left", label: "بالا چپ" },
    { id: "bottom-right", label: "پایین راست" },
    { id: "bottom-left", label: "پایین چپ" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-amber-400" />
          <h2 className="text-[13px] font-semibold text-slate-100">
            تصویر همزمان (فیس‌کم)
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onChange({ enabled: !config.enabled })}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            config.enabled
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
              : "bg-white/[0.07] text-slate-300 hover:bg-white/[0.12]"
          }`}
        >
          {config.enabled ? "روشن" : "خاموش"}
        </button>
      </div>

      <p className="text-xs leading-6 text-slate-400">
        ویدیوی خودت و دوستت را آپلود کن تا در گوشه تصویر همزمان با ویدیوی اصلی (گیم‌پلی یا چالش) در وسط صفحه پخش و رندر شود.
      </p>

      <div className="space-y-2">
        <button
          type="button"
          onClick={onUploadFacecam}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg transition-colors cursor-pointer min-h-[42px]"
        >
          <Upload className="w-4 h-4" />
          آپلود ویدیوی فیس‌کم (تصویر دوم)
        </button>

        {!isDemoFacecam && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#171B24] border border-white/[0.08] text-xs">
            <span className="truncate text-slate-200">{facecamName || "فیس‌کم"}</span>
            <button
              type="button"
              onClick={onRemoveFacecam}
              className="p-1 text-slate-400 hover:text-red-300 cursor-pointer shrink-0"
              title="حذف فیس‌کم"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!isDemoFacecam && (
          <button
            type="button"
            onClick={onUseDemoFacecam}
            className="w-full py-2 text-[11px] text-slate-400 hover:text-amber-300 cursor-pointer"
          >
            استفاده از فیس‌کم نمونه
          </button>
        )}
      </div>

      <div className="space-y-2 pt-3 border-t border-white/[0.07]">
        <label className="block text-xs font-medium text-slate-300">
          محل قرارگیری در گوشه ویدیو
        </label>
        <div className="grid grid-cols-2 gap-2">
          {positions.map((pos) => (
            <button
              key={pos.id}
              type="button"
              onClick={() => onChange({ position: pos.id, enabled: true })}
              className={`py-2.5 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                config.position === pos.id
                  ? "bg-amber-500/15 border-amber-500 text-amber-200"
                  : "bg-[#171B24] border-white/[0.08] text-slate-300 hover:border-white/20"
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-300">شکل قاب</label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "rounded", label: "مستطیل گرد" },
              { id: "circle", label: "دایره‌ای" },
            ] as Array<{ id: FacecamShape; label: string }>
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange({ shape: s.id })}
              className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                config.shape === s.id
                  ? "bg-amber-500/15 border-amber-500 text-amber-200"
                  : "bg-[#171B24] border-white/[0.08] text-slate-300"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <label className="text-slate-300">اندازه فیس‌کم</label>
          <span className="font-mono-num text-amber-400">
            {Math.round(config.size * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0.18}
          max={0.38}
          step={0.01}
          value={config.size}
          onChange={(e) => onChange({ size: Number(e.target.value) })}
          className="w-full studio-slider"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <label className="text-slate-300">هماهنگی زمان (آفست)</label>
          <span className="font-mono-num text-slate-200">
            {config.offsetSeconds > 0 ? `+${config.offsetSeconds}` : config.offsetSeconds}s
          </span>
        </div>
        <input
          type="range"
          min={-15}
          max={15}
          step={0.5}
          value={config.offsetSeconds}
          onChange={(e) => onChange({ offsetSeconds: Number(e.target.value) })}
          className="w-full studio-slider"
        />
      </div>

      <div className="space-y-2 pt-3 border-t border-white/[0.07]">
        <div className="flex justify-between text-xs">
          <label className="text-slate-300">صدای صحبت ما (فیس‌کم)</label>
          <span className="font-mono-num text-emerald-400">
            {Math.round((config.volume ?? 1) * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={Math.min(1, config.volume ?? 1)}
          onChange={(e) => onChange({ volume: Number(e.target.value) })}
          className="w-full studio-slider"
        />
        <div className="flex justify-between text-xs pt-1">
          <label className="text-slate-300">صدای ویدیوی اصلی</label>
          <span className="font-mono-num text-slate-300">
            {Math.round((config.gameplayVolume ?? 0.55) * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={config.gameplayVolume ?? 0.55}
          onChange={(e) => onChange({ gameplayVolume: Number(e.target.value) })}
          className="w-full studio-slider"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => onChange({ border: !config.border })}
          className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
            config.border
              ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
              : "bg-[#171B24] border-white/[0.08] text-slate-400"
          }`}
        >
          کادر طلایی: {config.border ? "بله" : "خیر"}
        </button>
        <button
          type="button"
          onClick={() => onChange({ mirror: !config.mirror })}
          className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
            config.mirror
              ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
              : "bg-[#171B24] border-white/[0.08] text-slate-400"
          }`}
        >
          آینه‌ای: {config.mirror ? "بله" : "خیر"}
        </button>
      </div>
    </div>
  );
}
