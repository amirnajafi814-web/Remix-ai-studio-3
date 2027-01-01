import { useState } from "react";
import { Camera, ChevronDown, ChevronUp, Sparkles, Wand2 } from "lucide-react";
import { FILMING_STYLE_GUIDES } from "../data/filmingStyles";

interface FilmingStylesAiCardProps {
  onApplyPrompt: (prompt: string) => void;
  onRunPrompt: (prompt: string) => void;
  aiLoading: boolean;
}

export function FilmingStylesAiCard({
  onApplyPrompt,
  onRunPrompt,
  aiLoading,
}: FilmingStylesAiCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [selectedId, setSelectedId] = useState(FILMING_STYLE_GUIDES[0].id);

  const selected =
    FILMING_STYLE_GUIDES.find((s) => s.id === selectedId) ?? FILMING_STYLE_GUIDES[0];

  return (
    <div
      data-testid="filming-styles-ai-card"
      className="rounded-xl border border-amber-400/25 bg-[#1B1310] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-white/[0.04] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-amber-200 truncate">
              سبک‌های فیلمبرداری و کارگردانی
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {FILMING_STYLE_GUIDES.length} سبک با دوربین، نور، صدا، ریتم و دستور AI
            </div>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-amber-200/70 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-amber-200/70 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-white/[0.06]">
          {/* Horizontal-wrap compact style selector */}
          <div className="grid grid-cols-2 gap-1.5">
            {FILMING_STYLE_GUIDES.map((style) => {
              const active = style.id === selected.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  data-testid={`filming-style-${style.id}`}
                  onClick={() => setSelectedId(style.id)}
                  className={`px-2 py-1.5 rounded-lg border text-right text-[11px] font-semibold transition-colors cursor-pointer truncate flex items-center gap-1.5 ${
                    active
                      ? "bg-amber-500/18 border-amber-400/70 text-amber-100"
                      : "bg-[#231A15] border-white/[0.07] text-slate-300 hover:border-white/20"
                  }`}
                  title={style.shortDesc}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: style.accentHex }}
                  />
                  <span className="truncate">{style.name}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Filming Style Detail Recipe */}
          <div className="p-2.5 rounded-lg bg-[#140F0D] border border-white/[0.08] space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-slate-100">{selected.name}</div>
                <p className="text-[10.5px] leading-4.5 text-slate-400 mt-0.5">
                  {selected.shortDesc}
                </p>
              </div>
            </div>

            <div className="space-y-1 text-[10.5px] leading-4.5 text-slate-300">
              <div>
                <span className="font-bold text-amber-300">مناسب برای: </span>
                <span>{selected.bestFor}</span>
              </div>
              <div>
                <span className="font-bold text-sky-300">دوربین و کادر: </span>
                <span>{selected.cameraSetup}</span>
              </div>
              <div>
                <span className="font-bold text-yellow-300">نورپردازی: </span>
                <span>{selected.lighting}</span>
              </div>
              <div>
                <span className="font-bold text-emerald-300">صدا: </span>
                <span>{selected.audio}</span>
              </div>
              <div>
                <span className="font-bold text-rose-300">ریتم و کات: </span>
                <span>{selected.pacing}</span>
              </div>
              <div>
                <span className="font-bold text-purple-300">قلاب ۳ ثانیه: </span>
                <span>{selected.hookRecipe}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                data-testid="filming-style-fill-btn"
                onClick={() => onApplyPrompt(selected.aiPrompt)}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[10.5px] font-semibold text-slate-100 cursor-pointer"
              >
                <Wand2 className="w-3 h-3 text-amber-300 shrink-0" />
                <span>قرار در کادر دستور</span>
              </button>
              <button
                type="button"
                data-testid="filming-style-run-btn"
                disabled={aiLoading}
                onClick={() => onRunPrompt(selected.aiPrompt)}
                className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[10.5px] font-bold text-[#140D08] cursor-pointer"
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>اجرا با AI</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
