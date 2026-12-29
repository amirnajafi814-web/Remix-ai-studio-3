import { useState } from "react";
import {
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  Mic2,
  Palette,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import type {
  AudioClip,
  AudioSeparationMode,
  BackgroundRemovalConfig,
  ClipBlendMode,
  ColorAdjustments,
  MaskShape,
  VideoSegment,
} from "../types/editor";
import { VIRTUAL_BACKGROUNDS } from "../data/presets";
import { DEFAULT_BG_REMOVAL } from "../utils/backgroundRemoval";
import { DEFAULT_COLOR_ADJUSTMENTS } from "../utils/proEffects";
import { formatTimecode } from "../utils/time";
import { VirtualBgControls } from "./VirtualBgControls";

interface ProToolsPanelProps {
  selectedSegment?: VideoSegment;
  selectedAudioClip?: AudioClip;
  currentTime: number;
  hasRealVideo: boolean;
  onUpdateSegment: (id: string, patch: Partial<VideoSegment>) => void;
  onUpdateAudioClip?: (id: string, patch: Partial<AudioClip>) => void;
  onDuplicateSegment: (id: string) => void;
  onReplaceSegmentMedia: (id: string) => void;
  onFreezeFrameSegment: (id: string, freezeAt?: number) => void;
  onToggleReverseSegment: (id: string) => void;
  onRippleDeleteSegment: (id: string) => void;
  onSplitAtPlayhead: () => void;
  onExtractAudioFromVideo: () => void;
}

const BLEND_MODES: Array<{ id: ClipBlendMode; label: string }> = [
  { id: "source-over", label: "عادی (Normal)" },
  { id: "multiply", label: "ضرب (Multiply)" },
  { id: "screen", label: "اسکرین (Screen)" },
  { id: "overlay", label: "اورلی (Overlay)" },
  { id: "soft-light", label: "نور نرم" },
  { id: "hard-light", label: "نور تند" },
  { id: "darken", label: "تیره‌تر" },
  { id: "lighten", label: "روشن‌تر" },
  { id: "color-dodge", label: "درخشش رنگی" },
  { id: "difference", label: "تضاد (Diff)" },
];

const MASK_SHAPES: Array<{ id: MaskShape; label: string }> = [
  { id: "none", label: "بدون ماسک" },
  { id: "circle", label: "دایره" },
  { id: "ellipse", label: "بیضی" },
  { id: "rect", label: "مستطیل" },
  { id: "rounded_rect", label: "مستطیل گرد" },
  { id: "heart", label: "قلب" },
  { id: "split_h", label: "اسپلیت افقی" },
  { id: "split_v", label: "اسپلیت عمودی" },
];

const COLOR_SLIDERS: Array<{
  key: keyof ColorAdjustments;
  label: string;
  min: number;
  max: number;
}> = [
  { key: "brightness", label: "روشنایی", min: -100, max: 100 },
  { key: "contrast", label: "کنتراست", min: -100, max: 100 },
  { key: "saturation", label: "اشباع رنگ", min: -100, max: 100 },
  { key: "exposure", label: "نوردهی (Exposure)", min: -100, max: 100 },
  { key: "temperature", label: "دمای رنگ (سرد/گرم)", min: -100, max: 100 },
  { key: "tint", label: "ته‌رنگ (سبز/سرخابی)", min: -100, max: 100 },
  { key: "highlights", label: "هایلایت‌ها", min: -100, max: 100 },
  { key: "shadows", label: "سایه‌ها", min: -100, max: 100 },
  { key: "sharpen", label: "وضوح (Sharpen)", min: 0, max: 100 },
  { key: "blur", label: "تاری (Blur)", min: 0, max: 20 },
  { key: "vignette", label: "وینت اطراف", min: 0, max: 100 },
];

export function ProToolsPanel({
  selectedSegment,
  selectedAudioClip,
  currentTime,
  hasRealVideo,
  onUpdateSegment,
  onUpdateAudioClip,
  onDuplicateSegment,
  onReplaceSegmentMedia,
  onFreezeFrameSegment,
  onToggleReverseSegment,
  onRippleDeleteSegment,
  onSplitAtPlayhead,
  onExtractAudioFromVideo,
}: ProToolsPanelProps) {
  const [section, setSection] = useState<"clip" | "color" | "advanced" | "audio">("clip");

  if (!selectedSegment && !selectedAudioClip) {
    return (
      <div className="p-4 text-center space-y-2.5 bg-[#171B24] border border-white/[0.08] rounded-xl">
        <Wand2 className="w-6 h-6 text-amber-400 mx-auto" />
        <p className="text-xs font-semibold text-slate-200">ابتدا یک کلیپ را انتخاب کن</p>
        <p className="text-[11px] leading-5 text-slate-400">
          روی یکی از بخش‌های ویدیو یا صدا در تایم‌لاین کلیک کن تا ابزارهای حرفه‌ای رنگ، برش، کروماکی، ماسک، لرزش‌گیر، فریز فریم و صدا فعال شوند.
        </p>
      </div>
    );
  }

  const seg = selectedSegment;
  const color = { ...DEFAULT_COLOR_ADJUSTMENTS, ...(seg?.color || {}) };
  const crop = seg?.crop || { top: 0, right: 0, bottom: 0, left: 0 };
  const mask = seg?.mask || { shape: "none" as MaskShape, x: 0.5, y: 0.5, scale: 0.78, feather: 0, invert: false };
  const chroma = seg?.chromaKey || {
    enabled: false,
    colorHex: "#00ff00",
    similarity: 0.24,
    smoothness: 0.1,
    spillSuppress: true,
  };
  const stab = seg?.stabilization || { enabled: false, strength: 0.5, cropMargin: 1.08 };
  const audioFx = seg?.audioFx || {
    volume: 1,
    fadeIn: 0,
    fadeOut: 0,
    muted: false,
    noiseReduction: 0,
    ducking: false,
    duckingAmount: 0.55,
    separationMode: "none" as AudioSeparationMode,
  };

  return (
    <div className="space-y-3">
      {/* Sub-navigation */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0D1016] border border-white/[0.08]">
        {[
          { id: "clip", label: "کلیپ", icon: Scissors },
          { id: "color", label: "رنگ", icon: Palette },
          { id: "advanced", label: "حرفه‌ای", icon: Layers },
          { id: "audio", label: "صدا", icon: Volume2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id as typeof section)}
              className={`py-1.5 rounded-lg text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                active
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              <Icon className="w-3 h-3" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* CLIP MANAGEMENT, CROP, RESIZE, ROTATE, FLIP */}
      {section === "clip" && seg && (
        <div className="space-y-3">
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200 truncate">{seg.label}</span>
              <span className="font-mono-num text-amber-400">
                {formatTimecode(seg.start)}–{formatTimecode(seg.end)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onSplitAtPlayhead}
                className="py-1.5 px-2 rounded-lg text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5 text-amber-400" />
                برش (Split)
              </button>
              <button
                type="button"
                onClick={() => onDuplicateSegment(seg.id)}
                className="py-1.5 px-2 rounded-lg text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                تکثیر (Duplicate)
              </button>
              <button
                type="button"
                onClick={() => onFreezeFrameSegment(seg.id, currentTime)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer border ${
                  seg.freezeFrame
                    ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-200"
                    : "bg-white/[0.06] border-transparent hover:bg-white/[0.12] text-slate-100"
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" />
                {seg.freezeFrame ? "لغو فریز" : "فریز فریم"}
              </button>
              <button
                type="button"
                onClick={() => onToggleReverseSegment(seg.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer border ${
                  seg.reversed
                    ? "bg-violet-500/20 border-violet-500/50 text-violet-200"
                    : "bg-white/[0.06] border-transparent hover:bg-white/[0.12] text-slate-100"
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {seg.reversed ? "لغو معکوس" : "معکوس (Reverse)"}
              </button>
              <button
                type="button"
                onClick={() => onReplaceSegmentMedia(seg.id)}
                className="py-1.5 px-2 rounded-lg text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                جایگزینی برچسب
              </button>
              <button
                type="button"
                onClick={() => onRippleDeleteSegment(seg.id)}
                className="py-1.5 px-2 rounded-lg text-[11px] font-medium bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-200 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف ریپل
              </button>
            </div>

            <label className="flex items-center justify-between gap-2 pt-1.5 text-[11px] text-slate-300 cursor-pointer">
              <span>اسلوموشن نرم (ترکیب فریم)</span>
              <input
                type="checkbox"
                checked={Boolean(seg.smoothSlowMo)}
                onChange={(e) => onUpdateSegment(seg.id, { smoothSlowMo: e.target.checked })}
                className="accent-amber-500"
              />
            </label>
          </div>

          {/* Transform: Resize, Rotate, Flip */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-200">اندازه، چرخش و برعکس‌کردن</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSegment(seg.id, {
                    scaleX: 1,
                    scaleY: 1,
                    rotation: 0,
                    flipH: false,
                    flipV: false,
                    crop: { top: 0, right: 0, bottom: 0, left: 0 },
                  })
                }
                className="text-[10px] text-amber-400 hover:underline cursor-pointer"
              >
                بازنشانی
              </button>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateSegment(seg.id, { flipH: !seg.flipH })}
                className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border ${
                  seg.flipH
                    ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                    : "bg-white/[0.05] border-white/[0.08] text-slate-300"
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                آینه افقی
              </button>
              <button
                type="button"
                onClick={() => onUpdateSegment(seg.id, { flipV: !seg.flipV })}
                className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border ${
                  seg.flipV
                    ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                    : "bg-white/[0.05] border-white/[0.08] text-slate-300"
                }`}
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
                آینه عمودی
              </button>
              <button
                type="button"
                onClick={() => onUpdateSegment(seg.id, { rotation: ((seg.rotation ?? 0) + 90) % 360 })}
                className="px-2.5 py-1.5 rounded-lg text-[10px] font-semibold bg-white/[0.05] border border-white/[0.08] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                title="چرخش ۹۰ درجه"
              >
                <RotateCw className="w-3.5 h-3.5" />
                ۹۰°
              </button>
            </div>

            <SliderRow
              label="مقیاس افقی (Resize X)"
              value={seg.scaleX ?? 1}
              min={0.4}
              max={2.2}
              step={0.05}
              display={`${Math.round((seg.scaleX ?? 1) * 100)}%`}
              onChange={(v) => onUpdateSegment(seg.id, { scaleX: v })}
            />
            <SliderRow
              label="مقیاس عمودی (Resize Y)"
              value={seg.scaleY ?? 1}
              min={0.4}
              max={2.2}
              step={0.05}
              display={`${Math.round((seg.scaleY ?? 1) * 100)}%`}
              onChange={(v) => onUpdateSegment(seg.id, { scaleY: v })}
            />
            <SliderRow
              label="زاویه چرخش"
              value={seg.rotation ?? 0}
              min={-180}
              max={180}
              step={1}
              display={`${Math.round(seg.rotation ?? 0)}°`}
              onChange={(v) => onUpdateSegment(seg.id, { rotation: v })}
            />
          </div>

          {/* Crop */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2">
            <span className="text-[11px] font-semibold text-slate-200 block">برش کادر (Crop)</span>
            <div className="grid grid-cols-2 gap-2">
              {(["top", "bottom", "left", "right"] as const).map((side) => {
                const labelMap = { top: "بالا", bottom: "پایین", left: "چپ", right: "راست" };
                return (
                  <SliderRow
                    key={side}
                    label={labelMap[side]}
                    value={crop[side]}
                    min={0}
                    max={0.4}
                    step={0.01}
                    display={`${Math.round(crop[side] * 100)}%`}
                    onChange={(v) => onUpdateSegment(seg.id, { crop: { ...crop, [side]: v } })}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* COLOR ADJUSTMENTS */}
      {section === "color" && seg && (
        <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              تنظیمات رنگ حرفه‌ای
            </span>
            <button
              type="button"
              onClick={() => onUpdateSegment(seg.id, { color: { ...DEFAULT_COLOR_ADJUSTMENTS } })}
              className="text-[10px] text-amber-400 hover:underline cursor-pointer"
            >
              بازنشانی همه
            </button>
          </div>
          <div className="space-y-2">
            {COLOR_SLIDERS.map((s) => (
              <SliderRow
                key={s.key}
                label={s.label}
                value={color[s.key] ?? 0}
                min={s.min}
                max={s.max}
                step={1}
                display={`${Math.round(color[s.key] ?? 0)}`}
                onChange={(v) =>
                  onUpdateSegment(seg.id, {
                    color: { ...color, [s.key]: v },
                  })
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* ADVANCED: OPACITY, BLEND, MASK, CHROMA KEY, STABILIZATION */}
      {section === "advanced" && seg && (
        <div className="space-y-3">
          {/* Opacity & Blend Mode */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2">
            <SliderRow
              label="شفافیت (Opacity)"
              value={seg.opacity ?? 1}
              min={0.05}
              max={1}
              step={0.05}
              display={`${Math.round((seg.opacity ?? 1) * 100)}%`}
              onChange={(v) => onUpdateSegment(seg.id, { opacity: v })}
            />
            <div className="space-y-1">
              <label className="text-[11px] text-slate-300 block">حالت ترکیب (Blend Mode)</label>
              <select
                value={seg.blendMode || "source-over"}
                onChange={(e) =>
                  onUpdateSegment(seg.id, { blendMode: e.target.value as ClipBlendMode })
                }
                className="w-full px-2.5 py-1.5 text-xs bg-[#0D1016] border border-white/[0.08] rounded-lg text-slate-100"
              >
                {BLEND_MODES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mask */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2">
            <span className="text-[11px] font-semibold text-slate-200 block">ماسک (Mask)</span>
            <div className="grid grid-cols-2 gap-1">
              {MASK_SHAPES.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => onUpdateSegment(seg.id, { mask: { ...mask, shape: sh.id } })}
                  className={`py-1 px-1.5 rounded-md text-[10px] font-medium border cursor-pointer ${
                    mask.shape === sh.id
                      ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                      : "bg-[#0D1016] border-white/[0.06] text-slate-300"
                  }`}
                >
                  {sh.label}
                </button>
              ))}
            </div>
            {mask.shape !== "none" && (
              <div className="space-y-2 pt-1">
                <SliderRow
                  label="اندازه ماسک"
                  value={mask.scale}
                  min={0.2}
                  max={1.4}
                  step={0.05}
                  display={`${Math.round(mask.scale * 100)}%`}
                  onChange={(v) => onUpdateSegment(seg.id, { mask: { ...mask, scale: v } })}
                />
                <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                  <span>معکوس‌کردن ماسک</span>
                  <input
                    type="checkbox"
                    checked={Boolean(mask.invert)}
                    onChange={(e) =>
                      onUpdateSegment(seg.id, { mask: { ...mask, invert: e.target.checked } })
                    }
                    className="accent-amber-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Chroma Key */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2">
            <label className="flex items-center justify-between text-[11px] font-semibold text-slate-200 cursor-pointer">
              <span>پرده سبز / کروماکی (Chroma Key)</span>
              <input
                type="checkbox"
                checked={chroma.enabled}
                onChange={(e) =>
                  onUpdateSegment(seg.id, { chromaKey: { ...chroma, enabled: e.target.checked } })
                }
                className="accent-emerald-500"
              />
            </label>
            {chroma.enabled && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-300">رنگ حذف‌شونده</span>
                  <div className="flex items-center gap-1.5">
                    {["#00ff00", "#0000ff", "#10b981"].map((hx) => (
                      <button
                        key={hx}
                        type="button"
                        onClick={() =>
                          onUpdateSegment(seg.id, { chromaKey: { ...chroma, colorHex: hx } })
                        }
                        style={{ backgroundColor: hx }}
                        className={`w-4 h-4 rounded-full cursor-pointer border ${
                          chroma.colorHex.toLowerCase() === hx ? "border-white scale-110" : "border-white/20"
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={chroma.colorHex}
                      onChange={(e) =>
                        onUpdateSegment(seg.id, { chromaKey: { ...chroma, colorHex: e.target.value } })
                      }
                      className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                </div>
                <SliderRow
                  label="تشابه رنگ"
                  value={chroma.similarity}
                  min={0.05}
                  max={0.65}
                  step={0.02}
                  display={`${Math.round(chroma.similarity * 100)}%`}
                  onChange={(v) =>
                    onUpdateSegment(seg.id, { chromaKey: { ...chroma, similarity: v } })
                  }
                />
                <SliderRow
                  label="نرمی لبه"
                  value={chroma.smoothness}
                  min={0.02}
                  max={0.38}
                  step={0.02}
                  display={`${Math.round(chroma.smoothness * 100)}%`}
                  onChange={(v) =>
                    onUpdateSegment(seg.id, { chromaKey: { ...chroma, smoothness: v } })
                  }
                />
                <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                  <span>کاهش هاله رنگی (Spill Suppress)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(chroma.spillSuppress)}
                    onChange={(e) =>
                      onUpdateSegment(seg.id, {
                        chromaKey: { ...chroma, spillSuppress: e.target.checked },
                      })
                    }
                    className="accent-emerald-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Background Removal */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-cyan-500/25 space-y-2">
            <label className="flex items-center justify-between text-[11px] font-semibold text-cyan-200 cursor-pointer">
              <span>حذف بکگراند هوشمند (Background Removal)</span>
              <input
                type="checkbox"
                checked={Boolean(seg.bgRemoval?.enabled)}
                onChange={(e) =>
                  onUpdateSegment(seg.id, {
                    bgRemoval: { ...DEFAULT_BG_REMOVAL, ...(seg.bgRemoval || {}), enabled: e.target.checked },
                  })
                }
                className="accent-cyan-400"
              />
            </label>
            {seg.bgRemoval?.enabled && (
              <div className="space-y-2 text-[10px]">
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={seg.bgRemoval.mode}
                    onChange={(e) =>
                      onUpdateSegment(seg.id, {
                        bgRemoval: { ...DEFAULT_BG_REMOVAL, ...seg.bgRemoval, mode: e.target.value as BackgroundRemovalConfig["mode"] },
                      })
                    }
                    className="bg-[#0D1016] border border-white/10 rounded-lg px-2 py-1 text-slate-100"
                  >
                    <option value="edge_matte">حذف حاشیه هوشمند</option>
                    <option value="chroma_plus">رنگ ثابت (Chroma+)</option>
                  </select>
                  <select
                    value={seg.bgRemoval.replaceMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as BackgroundRemovalConfig["replaceMode"];
                      onUpdateSegment(seg.id, {
                        bgRemoval: {
                          ...DEFAULT_BG_REMOVAL,
                          ...seg.bgRemoval,
                          replaceMode: nextMode,
                          bgImageUrl:
                            nextMode === "image" && !seg.bgRemoval?.bgImageUrl
                              ? VIRTUAL_BACKGROUNDS[0]?.imageUrl
                              : seg.bgRemoval?.bgImageUrl,
                        },
                      });
                    }}
                    className="bg-[#0D1016] border border-white/10 rounded-lg px-2 py-1 text-slate-100"
                  >
                    <option value="transparent">شفاف (شطرنجی)</option>
                    <option value="image">تصویر پس‌زمینه (استودیو)</option>
                    <option value="blur">پس‌زمینه محو</option>
                    <option value="color">رنگ ساده</option>
                    <option value="gradient">گرادیانت</option>
                  </select>
                </div>
                <VirtualBgControls
                  config={{ ...DEFAULT_BG_REMOVAL, ...seg.bgRemoval }}
                  onChange={(patch) =>
                    onUpdateSegment(seg.id, {
                      bgRemoval: { ...DEFAULT_BG_REMOVAL, ...seg.bgRemoval, ...patch },
                    })
                  }
                />
                <SliderRow
                  label="حساسیت حذف"
                  value={seg.bgRemoval.tolerance}
                  min={12}
                  max={120}
                  step={2}
                  display={`${Math.round(seg.bgRemoval.tolerance)}`}
                  onChange={(v) =>
                    onUpdateSegment(seg.id, { bgRemoval: { ...DEFAULT_BG_REMOVAL, ...seg.bgRemoval, tolerance: v } })
                  }
                />
                <SliderRow
                  label="نرمی لبه"
                  value={seg.bgRemoval.feather}
                  min={0}
                  max={40}
                  step={1}
                  display={`${Math.round(seg.bgRemoval.feather)}`}
                  onChange={(v) =>
                    onUpdateSegment(seg.id, { bgRemoval: { ...DEFAULT_BG_REMOVAL, ...seg.bgRemoval, feather: v } })
                  }
                />
                <p className="text-[10px] leading-4 text-amber-300/90 flex gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  برای پس‌زمینه شلوغ بیرونی از دکمه «پاک‌کن و قلم هوشمند» برای تعیین دستی سوژه استفاده کنید؛ حذف عصبی خودکار صحنه‌های پیچیده نیازمند پردازش ML/سرور است.
                </p>
              </div>
            )}
          </div>

          {/* Stabilization */}
          <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2">
            <label className="flex items-center justify-between text-[11px] font-semibold text-slate-200 cursor-pointer">
              <span>لرزش‌گیر نرم‌افزاری (Stabilization)</span>
              <input
                type="checkbox"
                checked={stab.enabled}
                onChange={(e) =>
                  onUpdateSegment(seg.id, { stabilization: { ...stab, enabled: e.target.checked } })
                }
                className="accent-sky-500"
              />
            </label>
            {stab.enabled && (
              <div className="space-y-2">
                <SliderRow
                  label="شدت تثبیت"
                  value={stab.strength}
                  min={0.1}
                  max={1}
                  step={0.05}
                  display={`${Math.round(stab.strength * 100)}%`}
                  onChange={(v) =>
                    onUpdateSegment(seg.id, { stabilization: { ...stab, strength: v } })
                  }
                />
                <p className="text-[10px] leading-4 text-amber-300/90 flex gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  لرزش‌گیر سبک با زوم امن انجام می‌شود؛ تثبیت اپتیکال فریم‌به‌فریم نیازمند پردازش سنگین‌تر است.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AUDIO TOOLS */}
      {section === "audio" && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={!hasRealVideo}
            onClick={onExtractAudioFromVideo}
            className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-45 border border-emerald-500/40 text-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Mic2 className="w-3.5 h-3.5" />
            استخراج صدای ویدیو به لایه مستقل
          </button>

          {seg && (
            <div className="p-2.5 rounded-xl bg-[#171B24] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-200">صدای کلیپ ویدیو</span>
                <label className="inline-flex items-center gap-1 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(audioFx.muted)}
                    onChange={(e) =>
                      onUpdateSegment(seg.id, { audioFx: { ...audioFx, muted: e.target.checked } })
                    }
                    className="accent-red-500"
                  />
                  بی‌صدا
                </label>
              </div>

              <SliderRow
                label="بلندی صدا"
                value={audioFx.volume ?? 1}
                min={0}
                max={2}
                step={0.05}
                display={`${Math.round((audioFx.volume ?? 1) * 100)}%`}
                onChange={(v) => onUpdateSegment(seg.id, { audioFx: { ...audioFx, volume: v } })}
              />
              <SliderRow
                label="Fade In (ورود نرم)"
                value={audioFx.fadeIn ?? 0}
                min={0}
                max={3}
                step={0.1}
                display={`${(audioFx.fadeIn ?? 0).toFixed(1)}s`}
                onChange={(v) => onUpdateSegment(seg.id, { audioFx: { ...audioFx, fadeIn: v } })}
              />
              <SliderRow
                label="Fade Out (خروج نرم)"
                value={audioFx.fadeOut ?? 0}
                min={0}
                max={3}
                step={0.1}
                display={`${(audioFx.fadeOut ?? 0).toFixed(1)}s`}
                onChange={(v) => onUpdateSegment(seg.id, { audioFx: { ...audioFx, fadeOut: v } })}
              />
              <SliderRow
                label="کاهش نویز DSP"
                value={audioFx.noiseReduction ?? 0}
                min={0}
                max={1}
                step={0.05}
                display={`${Math.round((audioFx.noiseReduction ?? 0) * 100)}%`}
                onChange={(v) =>
                  onUpdateSegment(seg.id, { audioFx: { ...audioFx, noiseReduction: v } })
                }
              />

              <div className="space-y-1">
                <label className="text-[11px] text-slate-300 block">تفکیک صوتی (فیلتر استریو)</label>
                <select
                  value={audioFx.separationMode || "none"}
                  onChange={(e) =>
                    onUpdateSegment(seg.id, {
                      audioFx: { ...audioFx, separationMode: e.target.value as AudioSeparationMode },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-[#0D1016] border border-white/[0.08] rounded-lg text-slate-100"
                >
                  <option value="none">عادی (بدون فیلتر)</option>
                  <option value="vocal_boost">تقویت صدا / گفتار (Mid)</option>
                  <option value="instrumental_cut">کاهش گفتار / محیطی (Side)</option>
                </select>
                <p className="text-[10px] text-slate-400">
                  این تفکیک با ماتریس Mid/Side روی استریو انجام می‌شود و جایگزین هوش مصنوعی کامل تفکیک استم نیست.
                </p>
              </div>
            </div>
          )}

          {selectedAudioClip && onUpdateAudioClip && (
            <div className="p-2.5 rounded-xl bg-[#171B24] border border-sky-500/30 space-y-2.5">
              <span className="text-[11px] font-semibold text-sky-300 block truncate">
                کلیپ صوتی: {selectedAudioClip.name}
              </span>
              <SliderRow
                label="بلندی صدا"
                value={selectedAudioClip.volume}
                min={0}
                max={1.5}
                step={0.05}
                display={`${Math.round(selectedAudioClip.volume * 100)}%`}
                onChange={(v) => onUpdateAudioClip(selectedAudioClip.id, { volume: v })}
              />
              <SliderRow
                label="Fade In"
                value={selectedAudioClip.fadeIn ?? 0}
                min={0}
                max={4}
                step={0.1}
                display={`${(selectedAudioClip.fadeIn ?? 0).toFixed(1)}s`}
                onChange={(v) => onUpdateAudioClip(selectedAudioClip.id, { fadeIn: v })}
              />
              <SliderRow
                label="Fade Out"
                value={selectedAudioClip.fadeOut ?? 0}
                min={0}
                max={4}
                step={0.1}
                display={`${(selectedAudioClip.fadeOut ?? 0).toFixed(1)}s`}
                onChange={(v) => onUpdateAudioClip(selectedAudioClip.id, { fadeOut: v })}
              />
              <label className="flex items-center justify-between text-[11px] text-slate-200 cursor-pointer">
                <span>کاهش خودکار صدا روی گفتار (Ducking)</span>
                <input
                  type="checkbox"
                  checked={Boolean(selectedAudioClip.ducking)}
                  onChange={(e) =>
                    onUpdateAudioClip(selectedAudioClip.id, { ducking: e.target.checked })
                  }
                  className="accent-sky-400"
                />
              </label>
              {selectedAudioClip.ducking && (
                <SliderRow
                  label="شدت Ducking"
                  value={selectedAudioClip.duckingAmount ?? 0.55}
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  display={`${Math.round((selectedAudioClip.duckingAmount ?? 0.55) * 100)}%`}
                  onChange={(v) => onUpdateAudioClip(selectedAudioClip.id, { duckingAmount: v })}
                />
              )}
              <SliderRow
                label="کاهش نویز DSP"
                value={selectedAudioClip.noiseReduction ?? 0}
                min={0}
                max={1}
                step={0.05}
                display={`${Math.round((selectedAudioClip.noiseReduction ?? 0) * 100)}%`}
                onChange={(v) => onUpdateAudioClip(selectedAudioClip.id, { noiseReduction: v })}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-300 truncate">{label}</span>
        <span className="font-mono-num text-amber-300 shrink-0">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full studio-slider"
      />
    </div>
  );
}
