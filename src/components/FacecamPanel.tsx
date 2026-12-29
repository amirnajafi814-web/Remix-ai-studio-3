import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Mic,
  Scissors,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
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
  onExtractAudio?: (source: "facecam" | "main") => void;
  onAddRecordedDub?: (blob: Blob, durationSec: number) => void;
}

const BORDER_SWATCHES = ["#F59E0B", "#38BDF8", "#10B981", "#FB7185", "#FFFFFF", "#A78BFA"];

export function FacecamPanel({
  config,
  facecamName,
  isDemoFacecam,
  onChange,
  onUploadFacecam,
  onUseDemoFacecam,
  onRemoveFacecam,
  onExtractAudio,
  onAddRecordedDub,
}: FacecamPanelProps) {
  const positions: Array<{ id: FacecamPosition; label: string }> = [
    { id: "top-right", label: "بالا راست" },
    { id: "top-left", label: "بالا چپ" },
    { id: "bottom-right", label: "پایین راست" },
    { id: "bottom-left", label: "پایین چپ" },
  ];

  const shapes: Array<{ id: FacecamShape; label: string }> = [
    { id: "rounded", label: "مستطیل گرد" },
    { id: "circle", label: "دایره‌ای" },
    { id: "vertical", label: "عمودی ۹:۱۶" },
    { id: "square", label: "مربعی" },
    { id: "frameless", label: "بدون قاب" },
  ];

  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const startMsRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startDubRecording = async () => {
    setRecError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecError("مرورگر این دستگاه از ضبط میکروفون پشتیبانی نمی‌کند.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mediaRecRef.current = mr;
      startMsRef.current = Date.now();
      setRecordSec(0);

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const dur = Math.max(0.5, (Date.now() - startMsRef.current) / 1000);
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecording(false);
        if (blob.size > 0 && onAddRecordedDub) {
          onAddRecordedDub(blob, dur);
        }
      };

      mr.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSec(Math.round((Date.now() - startMsRef.current) / 1000));
      }, 500);
    } catch {
      setRecError("دسترسی به میکروفون رد شد یا در دسترس نیست.");
    }
  };

  const stopDubRecording = () => {
    if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
      mediaRecRef.current.stop();
    }
  };

  const sizePct = Math.round(config.size * 100);
  const zoomVal = config.zoom ?? 1;
  const opacityPct = Math.round((config.opacity ?? 1) * 100);
  const marginPct = Math.round((config.marginPct ?? 0.032) * 100);
  const borderWidth = config.borderWidth ?? 4;
  const shadowPct = Math.round((config.shadowStrength ?? 0.68) * 100);
  const nrPct = Math.round((config.noiseReduction ?? 0) * 100);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-amber-400" />
          <h2 className="text-[13px] font-bold text-slate-100">
            استودیوی تصویر همزمان (فیس‌کم)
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

      {/* Upload & source card */}
      <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.07] space-y-2">
        <button
          type="button"
          onClick={onUploadFacecam}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg transition-colors cursor-pointer min-h-[42px]"
        >
          <Upload className="w-4 h-4" />
          آپلود ویدیوی فیس‌کم (دوربین دوم)
        </button>

        {!isDemoFacecam ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs">
            <span className="truncate text-slate-200">{facecamName || "فیس‌کم"}</span>
            <button
              type="button"
              onClick={onRemoveFacecam}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 cursor-pointer shrink-0"
              title="پاک کردن ویدیوی فیس‌کم"
            >
              <Trash2 className="w-3.5 h-3.5" />
              پاک کردن
            </button>
          </div>
        ) : (
          config.enabled && (
            <button
              type="button"
              onClick={onRemoveFacecam}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-[11px] font-semibold bg-red-500/12 hover:bg-red-500/22 text-red-300 border border-red-500/25 rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              پاک کردن / حذف لایه فیس‌کم
            </button>
          )
        )}

        {!isDemoFacecam && (
          <button
            type="button"
            onClick={onUseDemoFacecam}
            className="w-full py-1.5 text-[11px] text-slate-400 hover:text-amber-300 cursor-pointer"
          >
            برگشت به فیس‌کم نمونه
          </button>
        )}
      </div>

      {/* Placement */}
      <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200">محل قرارگیری در قاب</label>
          <button
            type="button"
            onClick={() => onChange({ useCustomPosition: !config.useCustomPosition })}
            className={`text-[11px] px-2 py-1 rounded cursor-pointer border ${
              config.useCustomPosition
                ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
                : "bg-white/[0.04] border-white/[0.08] text-slate-400"
            }`}
          >
            {config.useCustomPosition ? "مختصات آزاد: فعال" : "جایگذاری آزاد"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {positions.map((pos) => (
            <button
              key={pos.id}
              type="button"
              onClick={() => onChange({ position: pos.id, useCustomPosition: false, enabled: true })}
              className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                !config.useCustomPosition && config.position === pos.id
                  ? "bg-amber-500/15 border-amber-500 text-amber-200"
                  : "bg-[#0F1219] border-white/[0.08] text-slate-300 hover:border-white/20"
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>

        {config.useCustomPosition ? (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">افقی (X)</span>
                <span className="font-mono-num text-amber-300">{Math.round((config.customX ?? 0.8) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={config.customX ?? 0.8}
                onChange={(e) => onChange({ customX: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">عمودی (Y)</span>
                <span className="font-mono-num text-amber-300">{Math.round((config.customY ?? 0.2) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={config.customY ?? 0.2}
                onChange={(e) => onChange({ customY: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-400">فاصله از لبه تصویر</label>
              <span className="font-mono-num text-slate-200">{marginPct}%</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={0.1}
              step={0.005}
              value={config.marginPct ?? 0.032}
              onChange={(e) => onChange({ marginPct: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>
        )}
      </div>

      {/* Frame shapes & dimensions */}
      <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.07] space-y-3">
        <label className="block text-xs font-semibold text-slate-200">شکل و کادربندی</label>
        <div className="grid grid-cols-3 gap-1.5">
          {shapes.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange({ shape: s.id })}
              className={`py-2 px-1.5 text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
                config.shape === s.id
                  ? "bg-amber-500/15 border-amber-500 text-amber-200"
                  : "bg-[#0F1219] border-white/[0.08] text-slate-300 hover:border-white/20"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">اندازه قاب</label>
              <span className="font-mono-num text-amber-400">{sizePct}%</span>
            </div>
            <input
              type="range"
              min={0.16}
              max={0.5}
              step={0.01}
              value={config.size}
              onChange={(e) => onChange({ size: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">زوم داخل قاب</label>
              <span className="font-mono-num text-amber-400">{zoomVal.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={zoomVal}
              onChange={(e) => onChange({ zoom: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">شفافیت</label>
              <span className="font-mono-num text-slate-200">{opacityPct}%</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={config.opacity ?? 1}
              onChange={(e) => onChange({ opacity: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">سایه قاب</label>
              <span className="font-mono-num text-slate-200">{shadowPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={config.shadowStrength ?? 0.68}
              onChange={(e) => onChange({ shadowStrength: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>
        </div>

        {/* Border styling */}
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange({ border: !config.border })}
              className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                config.border
                  ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
                  : "bg-[#0F1219] border-white/[0.08] text-slate-400"
              }`}
            >
              کادر دور: {config.border ? "روشن" : "خاموش"}
            </button>
            <button
              type="button"
              onClick={() => onChange({ mirror: !config.mirror })}
              className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                config.mirror
                  ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
                  : "bg-[#0F1219] border-white/[0.08] text-slate-400"
              }`}
            >
              آینه‌ای: {config.mirror ? "بله" : "خیر"}
            </button>
          </div>

          {config.border && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">رنگ کادر</span>
                <div className="flex items-center gap-1.5">
                  {BORDER_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onChange({ borderColor: hex })}
                      aria-label={`رنگ ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-5 h-5 rounded-full cursor-pointer border-2 ${
                        (config.borderColor || "#F59E0B") === hex
                          ? "border-white scale-110"
                          : "border-transparent"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">ضخامت کادر</span>
                  <span className="font-mono-num text-slate-200">{borderWidth}px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={borderWidth}
                  onChange={(e) => onChange({ borderWidth: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sync, Audio Extraction, Dubbing & Noise Reduction */}
      <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.07] space-y-3">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-semibold text-slate-200">
            صدا، دوبله و حذف نویز (DSP)
          </h3>
        </div>

        <div className="space-y-2">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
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

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">صدای صحبت ما (فیس‌کم)</label>
              <span className="font-mono-num text-emerald-400">
                {Math.round((config.volume ?? 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={config.volume ?? 1}
              onChange={(e) => onChange({ volume: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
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

          <div className="space-y-1 pt-2 border-t border-white/[0.06]">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">حذف نویز پس‌زمینه (فیلتر DSP)</label>
              <span className="font-mono-num text-sky-300">{nrPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={config.noiseReduction ?? 0}
              onChange={(e) => onChange({ noiseReduction: Number(e.target.value) })}
              className="w-full studio-slider"
            />
            <button
              type="button"
              onClick={() => onChange({ voiceBoost: !config.voiceBoost })}
              className={`w-full mt-1.5 py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                config.voiceBoost
                  ? "bg-sky-500/15 border-sky-500/50 text-sky-200"
                  : "bg-[#0F1219] border-white/[0.08] text-slate-400"
              }`}
            >
              تقویت شفافیت صدا (Vocal Boost DSP): {config.voiceBoost ? "فعال" : "خاموش"}
            </button>
          </div>

          {/* AI Eye Contact (Gaze-Zone Framing & Clarity Boost) */}
          <div className="pt-2.5 mt-2 border-t border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-cyan-200">
                تماس چشمی هوشمند (Eye Contact)
              </span>
              <button
                type="button"
                data-testid="facecam-eye-contact-toggle"
                onClick={() =>
                  onChange({
                    eyeContact: !config.eyeContact,
                    eyeContactStrength: config.eyeContactStrength ?? 0.65,
                  })
                }
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                  config.eyeContact
                    ? "bg-cyan-500 text-[#050B14]"
                    : "bg-white/[0.08] text-slate-300 hover:bg-white/[0.15]"
                }`}
              >
                {config.eyeContact ? "فعال" : "خاموش"}
              </button>
            </div>
            <p className="text-[10px] leading-4 text-slate-400">
              تنظیم هوشمند محور نگاه و روشنایی ناحیه چشم برای ارتباط قوی‌تر با مخاطب (اجرای سریع و آفلاین).
            </p>
            {config.eyeContact && (
              <div className="space-y-2 pt-1">
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-slate-300">شدت تماس چشمی</span>
                    <span className="font-mono-num text-cyan-300">
                      {Math.round((config.eyeContactStrength ?? 0.65) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={config.eyeContactStrength ?? 0.65}
                    onChange={(e) => onChange({ eyeContactStrength: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-slate-400">نگاه افقی</span>
                      <span className="font-mono-num text-slate-300">
                        {Math.round((config.eyeContactOffsetX ?? 0) * 100)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.2}
                      max={0.2}
                      step={0.01}
                      value={config.eyeContactOffsetX ?? 0}
                      onChange={(e) => onChange({ eyeContactOffsetX: Number(e.target.value) })}
                      className="w-full studio-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-slate-400">نگاه عمودی</span>
                      <span className="font-mono-num text-slate-300">
                        {Math.round((config.eyeContactOffsetY ?? -0.04) * 100)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.2}
                      max={0.2}
                      step={0.01}
                      value={config.eyeContactOffsetY ?? -0.04}
                      onChange={(e) => onChange({ eyeContactOffsetY: Number(e.target.value) })}
                      className="w-full studio-slider"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Extract audio & live dubbing */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => onExtractAudio?.("facecam")}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium text-slate-200 bg-[#0F1219] hover:bg-white/[0.08] border border-white/[0.08] rounded-lg cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-amber-400" />
            استخراج صدای فیس‌کم
          </button>
          <button
            type="button"
            onClick={() => onExtractAudio?.("main")}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium text-slate-200 bg-[#0F1219] hover:bg-white/[0.08] border border-white/[0.08] rounded-lg cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-sky-400" />
            استخراج صدای اصلی
          </button>
        </div>

        <button
          type="button"
          onClick={() => (recording ? stopDubRecording() : void startDubRecording())}
          className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            recording
              ? "bg-red-500 hover:bg-red-400 text-white"
              : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35"
          }`}
        >
          {recording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              توقف ضبط دوبله ({recordSec}s)
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" />
              ضبط صدای دوبله جدید روی تایم‌لاین
            </>
          )}
        </button>

        {recError && <p className="text-[11px] text-red-300 leading-5">{recError}</p>}

        <p className="text-[10px] leading-5 text-slate-500">
          شفافیت فنی: کاهش نویز در مرورگر با فیلترهای DSP واقعی (High-Pass / Low-Pass / Compressor) روی خروجی اعمال می‌شود و مدل جداسازی صوتی عصبی (Neural AI Stem) روی سرور وجود ندارد.
        </p>
      </div>
    </div>
  );
}
