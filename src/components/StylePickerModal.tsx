import { useMemo, useState } from "react";
import {
  Check,
  Clapperboard,
  Flame,
  Gamepad2,
  Ghost,
  Laugh,
  Mic,
  Search,
  ShoppingBag,
  Smile,
  Sparkles,
  Tv,
  Utensils,
  Video,
  Wand2,
  X,
  Dices,
  Laptop,
  FlameKindling,
} from "lucide-react";
import { CHANNEL_MODES, type ChannelModeConfig } from "../data/channelModes";
import type { ChannelModeId } from "../types/editor";
import { getStyleWorkspaceBlueprint } from "../utils/stylePresets";

interface StylePickerModalProps {
  open: boolean;
  currentMode: ChannelModeId;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onConfirmStyle: (opts: {
    mode: ChannelModeId;
    customGoal: string;
    openAiAfter: boolean;
  }) => void;
}

const MODE_ICONS: Record<ChannelModeId, typeof Sparkles> = {
  general: Sparkles,
  football: Gamepad2,
  boardgame: Dices,
  eating: Flame,
  jokes: Smile,
  comedy: Laugh,
  shopping: ShoppingBag,
  dubbing: Clapperboard,
  vlog: Video,
  reaction: Tv,
  podcast: Mic,
  tech: Laptop,
  horror: Ghost,
  cooking: Utensils,
};

export function StylePickerModal({
  open,
  currentMode,
  title = "قبل از شروع، چه سبکی می‌خواهی تدوین بزنی؟",
  subtitle = "فضای کاری، نسبت تصویر، فیلتر رنگ، تنظیمات خروجی و مغز هوش مصنوعی بر اساس انتخاب تو تنظیم می‌شود.",
  onClose,
  onConfirmStyle,
}: StylePickerModalProps) {
  const [selected, setSelected] = useState<ChannelModeId>(currentMode);
  const [customGoal, setCustomGoal] = useState("");
  const [search, setSearch] = useState("");

  const filteredModes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CHANNEL_MODES;
    return CHANNEL_MODES.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.tagline.toLowerCase().includes(q) ||
        m.shortName.toLowerCase().includes(q)
    );
  }, [search]);

  if (!open) return null;

  const activeCfg: ChannelModeConfig =
    CHANNEL_MODES.find((m) => m.id === selected) || CHANNEL_MODES[0];
  const activeBp = getStyleWorkspaceBlueprint(selected);

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="انتخاب سبک تدوین قبل از شروع"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/82 backdrop-blur-sm"
    >
      <div className="w-full sm:max-w-5xl max-h-[94vh] sm:max-h-[90vh] flex flex-col bg-[#0E0B0A] border border-amber-200/[0.16] rounded-t-3xl sm:rounded-2xl shadow-[0_24px_90px_rgba(0,0,0,0.8)] overflow-hidden text-[#FBF4ED]">
        {/* Atmospheric Header */}
        <div
          data-style-modal-header="true"
          className="shrink-0 px-4 sm:px-5 pt-3.5 pb-3 border-b border-amber-200/[0.1] flex items-start justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-amber-300">
              <FlameKindling className="w-3.5 h-3.5" />
              <span>تنظیم هوشمند فضای تدوین + هوش مصنوعی</span>
            </div>
            <h2 className="text-base sm:text-xl font-black tracking-tight text-[#FBF4ED]">
              {title}
            </h2>
            <p className="text-[11.5px] text-amber-100/60 leading-5">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن انتخاب سبک"
            className="w-8 h-8 rounded-lg text-amber-100/60 hover:text-[#FBF4ED] hover:bg-white/[0.08] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-3">
          {/* Search filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-amber-200/45 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی سبک (مثلاً: شورتز، فوتبال، پادکست، ولاگ، آشپزی...)"
              className="w-full h-9 pr-10 pl-3 rounded-xl bg-[#16100E] border border-amber-200/[0.12] text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Style Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {filteredModes.map((mode) => {
              const Icon = MODE_ICONS[mode.id] || Sparkles;
              const bp = getStyleWorkspaceBlueprint(mode.id);
              const isSelected = selected === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  data-testid={`style-card-${mode.id}`}
                  onClick={() => setSelected(mode.id)}
                  className={`group text-right p-2.5 rounded-xl border transition-all flex flex-col gap-1.5 cursor-pointer ${
                    isSelected
                      ? "bg-[#221812] border-amber-400 ring-1 ring-amber-400/40 shadow-[0_8px_24px_rgba(245,158,11,0.16)]"
                      : "bg-[#150F0D] border-amber-200/[0.09] hover:border-amber-200/30 hover:bg-[#1B1310]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/10 shrink-0"
                      style={{
                        backgroundColor: `${mode.accentHex}20`,
                        color: mode.accentHex,
                      }}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/35 text-amber-100/75 border border-white/[0.08]"
                      >
                        {bp.recommendedAspectRatio}
                      </span>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-amber-400 text-[#140D08] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[13px] font-extrabold text-[#FBF4ED] truncate">
                      {mode.name}
                    </div>
                    <p className="text-[10.5px] text-amber-100/55 line-clamp-2 leading-4.5">
                      {mode.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Style Auto-Workspace & AI Preview Card */}
          <div
            data-style-modal-summary="true"
            className="p-3 rounded-2xl bg-gradient-to-l from-[#241812] via-[#1A1310] to-[#150F0D] border border-amber-300/25 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-extrabold text-amber-200">
                  تنظیمات خودکار برای «{activeCfg.shortName}»
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="px-2 py-0.5 rounded-md bg-black/35 text-amber-100/85 border border-amber-200/15">
                  قاب{" "}
                  <span dir="ltr" className="font-mono-num inline-block">
                    {activeBp.recommendedAspectRatio}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-black/35 text-amber-100/85 border border-amber-200/15">
                  هدف{" "}
                  <span dir="ltr" className="font-mono-num inline-block">
                    {activeBp.recommendedTargetMinutes}m
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-black/35 text-amber-100/85 border border-amber-200/15">
                  خروجی{" "}
                  <span dir="ltr" className="font-mono-num inline-block">
                    {(activeBp.recommendedExport.resolution || "1080p").toUpperCase()} ·{" "}
                    {activeBp.recommendedExport.fps || 30}fps
                  </span>
                </span>
              </div>
            </div>

            <p className="text-[11px] text-amber-100/65 leading-5">
              <span className="text-amber-300 font-bold">هوش مصنوعی متصل: </span>
              {activeBp.aiFocusSummary} ({activeBp.pacingLabel})
            </p>

            <label className="block space-y-1">
              <span className="text-[10.5px] font-semibold text-amber-100/60">
                توضیح دلخواه برای هوش مصنوعی (اختیاری)
              </span>
              <input
                type="text"
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
                placeholder="مثلاً: خیلی شلوغ نشه، زیرنویس زرد درشت بگذار، تمرکز روی خنده‌ها..."
                className="w-full h-9.5 px-3 rounded-xl bg-[#110C0A] border border-amber-200/[0.14] text-xs text-[#FBF4ED] placeholder:text-amber-100/30 focus:outline-none focus:border-amber-400"
              />
            </label>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3 bg-[#150F0D] border-t border-amber-200/[0.1] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            data-testid="style-confirm-btn"
            onClick={() =>
              onConfirmStyle({
                mode: selected,
                customGoal,
                openAiAfter: false,
              })
            }
            className="flex-1 h-11 px-4 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_22px_rgba(245,158,11,0.28)]"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>اعمال سبک و شروع تدوین</span>
          </button>
          <button
            type="button"
            data-testid="style-confirm-ai-btn"
            onClick={() =>
              onConfirmStyle({
                mode: selected,
                customGoal,
                openAiAfter: true,
              })
            }
            className="h-11 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>شروع همراه با هوش مصنوعی</span>
          </button>
          <button
            type="button"
            data-testid="style-skip-btn"
            onClick={onClose}
            className="h-11 px-3.5 rounded-xl bg-[#221914] hover:bg-[#2C201A] border border-amber-200/[0.14] text-amber-100/75 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            رد کردن
          </button>
        </div>
      </div>
    </div>
  );
}
