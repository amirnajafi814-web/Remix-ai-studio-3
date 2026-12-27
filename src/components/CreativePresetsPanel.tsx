import { useState } from "react";
import { Check, Play, Sparkles, Volume2 } from "lucide-react";
import { EDITING_STYLE_PRESETS } from "../data/editingPresets";
import { EFFECT_PRESETS, FILTER_PRESETS, SFX_PRESETS, TRANSITION_PRESETS } from "../data/presets";
import type { EditingStylePreset, SfxId } from "../types/editor";

export interface PresetApplyFlags {
  applyVisuals: boolean;
  applyTransitions: boolean;
  applySpeedRamp: boolean;
  addOverlay: boolean;
  addSfx: boolean;
  addSampleText: boolean;
}

const SPEED_RAMP_LABELS: Record<string, string> = {
  none: "در این سبک بدون تغییر",
  hero_slow: "اسلوموشن قهرمانانه",
  jump_cut: "کات پرشی سریع",
  montage: "ریتم مونتاژ سریع",
  flash_in: "شتاب ورود سریع",
  bullet_time: "تایم اسلو سینمایی",
  custom: "سفارشی",
};

interface CreativePresetsPanelProps {
  hasActiveSegment: boolean;
  activeSegmentLabel?: string;
  onPreviewSfx: (id: SfxId) => void;
  onApplyPreset: (
    preset: EditingStylePreset,
    scope: "segment" | "all",
    flags: PresetApplyFlags
  ) => void;
}

export function CreativePresetsPanel({
  hasActiveSegment,
  activeSegmentLabel,
  onPreviewSfx,
  onApplyPreset,
}: CreativePresetsPanelProps) {
  const [selectedId, setSelectedId] = useState<string>(EDITING_STYLE_PRESETS[0].id);
  const [flags, setFlags] = useState<PresetApplyFlags>({
    applyVisuals: true,
    applyTransitions: true,
    applySpeedRamp: true,
    addOverlay: true,
    addSfx: true,
    addSampleText: true,
  });

  const selected =
    EDITING_STYLE_PRESETS.find((p) => p.id === selectedId) || EDITING_STYLE_PRESETS[0];

  const filterName = FILTER_PRESETS.find((f) => f.id === selected.filter)?.name || selected.filter;
  const effectName = EFFECT_PRESETS.find((e) => e.id === selected.effect)?.name || selected.effect;
  const transName =
    TRANSITION_PRESETS.find((t) => t.id === selected.transition)?.name || selected.transition;
  const sfx1Name = SFX_PRESETS.find((s) => s.id === selected.sfxPrimary)?.name || selected.sfxPrimary;
  const sfx2Name =
    SFX_PRESETS.find((s) => s.id === selected.sfxSecondary)?.name || selected.sfxSecondary;

  const toggle = (key: keyof PresetApplyFlags) =>
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            سبک‌های آماده یوتیوب
          </h3>
          <span className="text-[10px] text-slate-400">۷ قالب حرفه‌ای</span>
        </div>
        <p className="text-[11px] leading-5 text-slate-400">
          هر سبک ترکیبی از رنگ، افکت، ترنزیشن، صدا، پوشش متحرک و پیشنهاد تدوین است که می‌توانی اجزایش را روشن یا خاموش کنی.
        </p>
      </div>

      {/* 7 Preset Cards */}
      <div className="grid grid-cols-1 gap-1.5">
        {EDITING_STYLE_PRESETS.map((preset) => {
          const active = preset.id === selected.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedId(preset.id)}
              className={`w-full text-right p-2.5 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? "bg-amber-500/12 border-amber-500/70"
                  : "bg-[#171B24] border-white/[0.07] hover:border-white/20"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: preset.accentHex }}
                  />
                  <span className="text-xs font-semibold text-slate-100 truncate">
                    {preset.name}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {preset.mobileCost === "سبک" ? "سبک برای موبایل" : "متوسط"}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-4 text-slate-400 line-clamp-2">
                {preset.tagline}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Preset Configurator */}
      <div className="p-3 rounded-lg bg-[#0D1016] border border-white/[0.09] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-100 truncate">{selected.name}</div>
            <div className="text-[10px] text-slate-400" dir="ltr">
              {selected.englishName}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onPreviewSfx(selected.sfxPrimary)}
              className="p-1.5 rounded-md bg-white/[0.06] hover:bg-amber-500/20 text-slate-200 hover:text-amber-300 cursor-pointer"
              title={`شنیدن ${sfx1Name}`}
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onPreviewSfx(selected.sfxSecondary)}
              className="p-1.5 rounded-md bg-white/[0.06] hover:bg-amber-500/20 text-slate-200 hover:text-amber-300 cursor-pointer"
              title={`شنیدن ${sfx2Name}`}
            >
              <Play className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Layer toggles */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-300">اجزای قابل اعمال:</div>
          <div className="grid grid-cols-1 gap-1">
            {(
              [
                { key: "applyVisuals", label: `رنگ و افکت (${filterName} + ${effectName})` },
                { key: "applyTransitions", label: `ترنزیشن (${transName})` },
                {
                  key: "applySpeedRamp",
                  label:
                    selected.speedRampPreset === "none"
                      ? "رمپ سرعت (در این سبک بدون تغییر)"
                      : `رمپ سرعت (${SPEED_RAMP_LABELS[selected.speedRampPreset] || selected.speedRampPreset})`,
                },
                { key: "addOverlay", label: "افزودن پوشش متحرک در زمان فعلی" },
                { key: "addSfx", label: `افزودن صداها (${sfx1Name} + ${sfx2Name})` },
                { key: "addSampleText", label: `متن نمونه («${selected.sampleText}»)` },
              ] as Array<{ key: keyof PresetApplyFlags; label: string }>
            ).map((item) => {
              const checked = flags[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggle(item.key)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-[11px] text-right cursor-pointer transition-colors ${
                    checked
                      ? "bg-emerald-500/12 border-emerald-500/40 text-emerald-100"
                      : "bg-[#171B24] border-white/[0.07] text-slate-400"
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <Check
                    className={`w-3.5 h-3.5 shrink-0 ${
                      checked ? "text-emerald-400 opacity-100" : "opacity-20"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Editing suggestions */}
        <div className="space-y-1 pt-2 border-t border-white/[0.07]">
          <div className="text-[11px] font-medium text-amber-300">پیشنهاد تدوین این سبک:</div>
          <ul className="space-y-1 text-[11px] leading-5 text-slate-300 list-disc pr-4">
            {selected.suggestions.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>

        {/* Apply buttons */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            disabled={!hasActiveSegment}
            onClick={() => onApplyPreset(selected, "segment", flags)}
            className="py-2 px-2 text-[11px] font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] cursor-pointer"
            title={activeSegmentLabel ? `اعمال روی ${activeSegmentLabel}` : undefined}
          >
            اعمال روی این بخش
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset(selected, "all", flags)}
            className="py-2 px-2 text-[11px] font-semibold rounded-lg bg-white/[0.09] hover:bg-white/[0.16] text-slate-100 cursor-pointer"
          >
            اعمال روی کل ویدیو
          </button>
        </div>
        <p className="text-[10px] text-slate-500 leading-4">
          بخش‌های محافظت‌شده (قفل هوش مصنوعی) در اعمال روی کل ویدیو دست‌نخورده باقی می‌مانند.
        </p>
      </div>
    </div>
  );
}
