import React, { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Copy,
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import type {
  AevfxCategory,
  AevfxClip,
  AevfxKind,
  AevfxPreset,
  BackgroundRemovalConfig,
  ClipBlendMode,
  VideoSegment,
} from "../types/editor";
import {
  AEVFX_BY_ID,
  AEVFX_CATALOG,
  AEVFX_CATEGORIES,
  createAevfxClip,
  deleteAevfxPreset,
  loadAevfxPresets,
  saveAevfxPreset,
} from "../utils/aevfxEngine";
import { VIRTUAL_BACKGROUNDS } from "../data/presets";
import { DEFAULT_BG_REMOVAL } from "../utils/backgroundRemoval";
import { VirtualBgControls } from "./VirtualBgControls";

interface AevfxPanelProps {
  aevfxClips: AevfxClip[];
  activeSegment: VideoSegment | null;
  sourceTime: number;
  duration: number;
  onAddClip: (kind: AevfxKind) => void;
  onUpdateClip: (id: string, patch: Partial<AevfxClip>) => void;
  onDeleteClip: (id: string) => void;
  onDuplicateClip: (id: string) => void;
  onApplyPreset: (preset: AevfxPreset) => void;
  onPreviewClipChange?: (clip: AevfxClip | null) => void;
  onUpdateSegment?: (id: string, patch: Partial<VideoSegment>) => void;
}

const BLEND_MODES: Array<{ value: ClipBlendMode; label: string }> = [
  { value: "source-over", label: "عادی" },
  { value: "screen", label: "روشن (Screen)" },
  { value: "overlay", label: "ترکیبی (Overlay)" },
  { value: "multiply", label: "تیره (Multiply)" },
  { value: "color-dodge", label: "نور شدید (Dodge)" },
  { value: "hard-light", label: "نور تند" },
  { value: "soft-light", label: "نور نرم" },
  { value: "difference", label: "تضاد رنگی" },
];

const COST_BADGE: Record<"سبک" | "متوسط" | "سنگین", string> = {
  سبک: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  متوسط: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  سنگین: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export const AevfxPanel: React.FC<AevfxPanelProps> = ({
  aevfxClips,
  activeSegment,
  sourceTime,
  duration,
  onAddClip,
  onUpdateClip,
  onDeleteClip,
  onDuplicateClip,
  onApplyPreset,
  onPreviewClipChange,
  onUpdateSegment,
}) => {
  const [category, setCategory] = useState<AevfxCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewEnabled, setPreviewEnabled] = useState(true);
  const [previewKind, setPreviewKind] = useState<AevfxKind | null>(null);
  const [presets, setPresets] = useState<AevfxPreset[]>(() => loadAevfxPresets());
  const [presetName, setPresetName] = useState("");

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AEVFX_CATALOG.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.englishName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const selectedClip = useMemo(
    () => aevfxClips.find((c) => c.id === selectedId) ?? aevfxClips[aevfxClips.length - 1] ?? null,
    [aevfxClips, selectedId]
  );

  const selectedMeta = selectedClip ? AEVFX_BY_ID[selectedClip.kind] : null;
  const bgCfg: BackgroundRemovalConfig = activeSegment?.bgRemoval ?? DEFAULT_BG_REMOVAL;

  const updateBg = (patch: Partial<BackgroundRemovalConfig>) => {
    if (!activeSegment || !onUpdateSegment) return;
    onUpdateSegment(activeSegment.id, {
      bgRemoval: { ...bgCfg, ...patch },
    });
  };

  const handleTogglePreviewKind = (kind: AevfxKind) => {
    if (!previewEnabled) return;
    if (previewKind === kind) {
      setPreviewKind(null);
      onPreviewClipChange?.(null);
      return;
    }
    setPreviewKind(kind);
    const start = Math.max(0, sourceTime - 0.8);
    const end = Math.min(Math.max(start + 3, duration), start + 4);
    onPreviewClipChange?.(createAevfxClip(kind, start, end, { id: "__preview_aevfx__" }));
  };

  const handleSavePreset = () => {
    if (!selectedClip) return;
    const name = presetName.trim() || `${selectedClip.label} سفارشی`;
    const next = saveAevfxPreset(name, selectedClip);
    setPresets(next);
    setPresetName("");
  };

  const handleDeletePreset = (id: string) => {
    setPresets(deleteAevfxPreset(id));
  };

  const handleAddKeyframeAtPlayhead = () => {
    if (!selectedClip) return;
    const span = Math.max(0.2, selectedClip.end - selectedClip.start);
    const offset = Math.max(0, Math.min(1, (sourceTime - selectedClip.start) / span));
    const rounded = Number(offset.toFixed(2));
    const existing = (selectedClip.keyframes || []).filter((k) => Math.abs(k.offset - rounded) > 0.03);
    existing.push({
      offset: rounded,
      intensity: selectedClip.intensity,
      x: selectedClip.x,
      y: selectedClip.y,
      scale: selectedClip.scale,
      angle: selectedClip.angle,
    });
    existing.sort((a, b) => a.offset - b.offset);
    onUpdateClip(selectedClip.id, { keyframes: existing });
  };

  return (
    <div className="space-y-3 text-right" dir="rtl">
      {/* Header + Live Preview Toggle */}
      <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/25 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-300" />
            <span className="text-xs font-bold text-indigo-100">جلوه‌های سینمایی (۲۸ افکت AE)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !previewEnabled;
              setPreviewEnabled(next);
              if (!next) {
                setPreviewKind(null);
                onPreviewClipChange?.(null);
              }
            }}
            className={`whitespace-nowrap shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
              previewEnabled
                ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                : "bg-slate-800 border-slate-700 text-slate-400"
            }`}
          >
            {previewEnabled ? "پیش‌نمایش زنده: روشن" : "پیش‌نمایش زنده: خاموش"}
          </button>
        </div>
        <p className="mt-1 text-[10px] text-slate-400 leading-relaxed">
          افکت‌ها واقعی، قابل ترکیب، کلیدفریم‌دار و هماهنگ با خروجی هستند. برای تست قبل از اعمال، روی دکمه «پیش‌نمایش» بزنید.
        </p>
      </div>

      {/* Background Removal Quick Card */}
      <div className="rounded-xl border border-cyan-500/30 bg-slate-900/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Eraser className="w-3.5 h-3.5 text-cyan-300" />
            <span className="text-xs font-bold text-cyan-100">حذف بکگراند هوشمند</span>
          </div>
          <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(bgCfg.enabled)}
              disabled={!activeSegment || !onUpdateSegment}
              onChange={(e) => updateBg({ enabled: e.target.checked })}
              className="accent-cyan-400"
            />
            {bgCfg.enabled ? "فعال" : "خاموش"}
          </label>
        </div>
        {bgCfg.enabled && activeSegment && (
          <div className="space-y-2 text-[10px]">
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={bgCfg.mode}
                onChange={(e) => updateBg({ mode: e.target.value as BackgroundRemovalConfig["mode"] })}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-200"
              >
                <option value="edge_matte">حذف حاشیه هوشمند</option>
                <option value="chroma_plus">رنگ ثابت (Chroma+)</option>
              </select>
              <select
                value={bgCfg.replaceMode}
                onChange={(e) => {
                  const nextMode = e.target.value as BackgroundRemovalConfig["replaceMode"];
                  updateBg({
                    replaceMode: nextMode,
                    bgImageUrl:
                      nextMode === "image" && !bgCfg.bgImageUrl
                        ? VIRTUAL_BACKGROUNDS[0]?.imageUrl
                        : bgCfg.bgImageUrl,
                  });
                }}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-200"
              >
                <option value="transparent">شفاف (شطرنجی)</option>
                <option value="image">تصویر پس‌زمینه (استودیو)</option>
                <option value="blur">پس‌زمینه محو</option>
                <option value="color">رنگ ساده</option>
                <option value="gradient">گرادیانت</option>
              </select>
            </div>
            <VirtualBgControls config={bgCfg} onChange={updateBg} />
            <label className="block">
              <span className="text-slate-400">حساسیت حذف ({Math.round(bgCfg.tolerance)})</span>
              <input
                type="range"
                min={12}
                max={120}
                value={bgCfg.tolerance}
                onChange={(e) => updateBg({ tolerance: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
            <label className="block">
              <span className="text-slate-400">نرمی لبه ({Math.round(bgCfg.feather)})</span>
              <input
                type="range"
                min={0}
                max={40}
                value={bgCfg.feather}
                onChange={(e) => updateBg({ feather: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </label>
            {bgCfg.mode === "chroma_plus" && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">رنگ هدف:</span>
                <input
                  type="color"
                  value={bgCfg.targetColorHex || "#00ff00"}
                  onChange={(e) => updateBg({ targetColorHex: e.target.value })}
                  className="w-10 h-6 rounded border border-slate-700 bg-transparent"
                />
              </div>
            )}
            {(bgCfg.replaceMode === "color" || bgCfg.replaceMode === "gradient") && (
              <div className="flex items-center gap-2">
                <span className="text-slate-400">رنگ جایگزین:</span>
                <input
                  type="color"
                  value={bgCfg.bgColor || "#0f172a"}
                  onChange={(e) => updateBg({ bgColor: e.target.value })}
                  className="w-9 h-6 rounded border border-slate-700 bg-transparent"
                />
                {bgCfg.replaceMode === "gradient" && (
                  <input
                    type="color"
                    value={bgCfg.bgColorEnd || "#312e81"}
                    onChange={(e) => updateBg({ bgColorEnd: e.target.value })}
                    className="w-9 h-6 rounded border border-slate-700 bg-transparent"
                  />
                )}
              </div>
            )}
            <p className="text-[9px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1 leading-relaxed">
              توضیح صادقانه: این موتور بر پایه جداسازی پیکسلی/حاشیه‌ای درون مرورگر کار می‌کند و برای پس‌زمینه‌های یکدست و با کنتراست خوب بهترین نتیجه را می‌دهد؛ برای صحنه‌های شلوغ بیرونی به مدل هوش مصنوعی سرور/ML نیاز است.
            </p>
          </div>
        )}
      </div>

      {/* Search & Category Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو بین ۲۸ جلوه AE (مثل Portal، Hologram، شیشه...)"
            className="w-full rounded-lg bg-slate-950/80 border border-slate-700/80 pr-8 pl-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {AEVFX_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-medium border transition ${
                category === cat.id
                  ? "bg-indigo-600/30 border-indigo-400 text-indigo-100"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Presets */}
      {presets.length > 0 && (
        <div className="rounded-xl border border-emerald-500/25 bg-slate-900/60 p-2 space-y-1.5">
          <div className="text-[10px] font-bold text-emerald-300">پریست‌های ذخیره‌شده ({presets.length})</div>
          <div className="flex flex-wrap gap-1">
            {presets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-md px-1.5 py-0.5 text-[10px]"
              >
                <button
                  type="button"
                  onClick={() => onApplyPreset(p)}
                  className="text-emerald-200 hover:text-white font-medium"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePreset(p.id)}
                  className="text-slate-500 hover:text-rose-400"
                  aria-label="حذف پریست"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 28 Effect Cards */}
      <div className="grid grid-cols-1 gap-1.5 max-h-64 overflow-y-auto pl-1">
        {filteredCatalog.map((item) => {
          const isPreviewing = previewKind === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-lg border p-2 transition ${
                isPreviewing
                  ? "border-indigo-400 bg-indigo-950/40"
                  : "border-slate-800 bg-slate-900/75 hover:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-100">{item.name}</span>
                    <span className="text-[9px] text-slate-500 font-mono" dir="ltr">
                      {item.englishName}
                    </span>
                    <span className={`px-1.5 py-0.2 rounded border text-[9px] ${COST_BADGE[item.cost]}`}>
                      {item.cost}
                    </span>
                    {item.supportsTracking && (
                      <span className="px-1 py-0.2 rounded border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 text-[9px]">
                        ردیابی
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{item.description}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {previewEnabled && (
                    <button
                      type="button"
                      onClick={() => handleTogglePreviewKind(item.id)}
                      className={`px-1.5 py-1 rounded text-[9px] border ${
                        isPreviewing
                          ? "bg-amber-500/25 border-amber-400 text-amber-200"
                          : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
                      }`}
                      title="پیش‌نمایش روی کادر"
                    >
                      <Eye className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewKind(null);
                      onPreviewClipChange?.(null);
                      onAddClip(item.id);
                    }}
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold"
                  >
                    <Plus className="w-3 h-3" />
                    افزودن
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Stacked Effects */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
            <Layers className="w-3.5 h-3.5 text-indigo-300" />
            <span>لایه افکت‌های فعال ({aevfxClips.length})</span>
          </div>
        </div>
        {aevfxClips.length === 0 ? (
          <p className="text-[10px] text-slate-500">
            هنوز جلوه‌ای اضافه نشده است. چند افکت را همزمان اضافه و ترکیب کنید.
          </p>
        ) : (
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {aevfxClips.map((c) => {
              const active = selectedClip?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border cursor-pointer text-[10px] ${
                    active
                      ? "bg-indigo-600/20 border-indigo-400 text-indigo-100"
                      : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="min-w-0 flex-1 truncate">
                    <span className="font-bold">{c.label}</span>
                    <span className="text-slate-400 mr-1.5 font-mono" dir="ltr">
                      {c.start.toFixed(1)}s–{c.end.toFixed(1)}s
                    </span>
                    {c.attachToTrack && <span className="mr-1 text-cyan-300">● قفل</span>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onUpdateClip(c.id, { enabled: !c.enabled })}
                      className="p-1 rounded hover:bg-slate-800 text-slate-300"
                      title={c.enabled ? "مخفی کردن" : "نمایش"}
                    >
                      {c.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-500" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateClip(c.id)}
                      className="p-1 rounded hover:bg-slate-800 text-slate-300"
                      title="کپی"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteClip(c.id)}
                      className="p-1 rounded hover:bg-rose-900/60 text-rose-300"
                      title="حذف"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inspector for Selected Effect */}
      {selectedClip && (
        <div className="rounded-xl border border-indigo-500/35 bg-slate-900/85 p-2.5 space-y-2.5 text-[10px]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-indigo-300" />
              <span className="text-[11px] font-bold text-indigo-100">تنظیمات: {selectedClip.label}</span>
            </div>
            {selectedMeta?.supportsTracking && (
              <label className="inline-flex items-center gap-1 text-cyan-200 cursor-pointer">
                <Crosshair className="w-3 h-3" />
                <input
                  type="checkbox"
                  checked={Boolean(selectedClip.attachToTrack)}
                  onChange={(e) => onUpdateClip(selectedClip.id, { attachToTrack: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>اتصال به ردیابی</span>
              </label>
            )}
          </div>

          {selectedMeta?.approximationNote && (
            <p className="text-[9px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded px-2 py-1">
              توجه فنی: {selectedMeta.approximationNote}
            </p>
          )}

          {selectedMeta?.supportsText && (
            <label className="block">
              <span className="text-slate-400">متن نمایشی افکت:</span>
              <input
                type="text"
                value={selectedClip.text ?? ""}
                onChange={(e) => onUpdateClip(selectedClip.id, { text: e.target.value })}
                className="mt-0.5 w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="text-slate-400">شروع (ثانیه)</span>
              <input
                type="number"
                step={0.1}
                min={0}
                max={Math.max(0.5, duration - 0.3)}
                value={selectedClip.start}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, {
                    start: Math.max(0, Math.min(selectedClip.end - 0.2, Number(e.target.value) || 0)),
                  })
                }
                className="mt-0.5 w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
            <label>
              <span className="text-slate-400">پایان (ثانیه)</span>
              <input
                type="number"
                step={0.1}
                min={selectedClip.start + 0.2}
                max={Math.max(1, duration)}
                value={selectedClip.end}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, {
                    end: Math.max(selectedClip.start + 0.2, Math.min(duration, Number(e.target.value) || selectedClip.start + 1)),
                  })
                }
                className="mt-0.5 w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="text-slate-400">شدت ({selectedClip.intensity.toFixed(2)})</span>
              <input
                type="range"
                min={0.15}
                max={2}
                step={0.05}
                value={selectedClip.intensity}
                onChange={(e) => onUpdateClip(selectedClip.id, { intensity: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
            <label>
              <span className="text-slate-400">سرعت ({selectedClip.speed.toFixed(2)}×)</span>
              <input
                type="range"
                min={0.2}
                max={3}
                step={0.05}
                value={selectedClip.speed}
                onChange={(e) => onUpdateClip(selectedClip.id, { speed: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="text-slate-400">زاویه ({Math.round(selectedClip.angle)}°)</span>
              <input
                type="range"
                min={-180}
                max={180}
                value={selectedClip.angle}
                onChange={(e) => onUpdateClip(selectedClip.id, { angle: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
            <label>
              <span className="text-slate-400">اندازه ({selectedClip.scale.toFixed(2)}×)</span>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={selectedClip.scale}
                onChange={(e) => onUpdateClip(selectedClip.id, { scale: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="text-slate-400">موقعیت افقی ({Math.round(selectedClip.x * 100)}%)</span>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={selectedClip.x}
                onChange={(e) => onUpdateClip(selectedClip.id, { x: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
            <label>
              <span className="text-slate-400">موقعیت عمودی ({Math.round(selectedClip.y * 100)}%)</span>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={selectedClip.y}
                onChange={(e) => onUpdateClip(selectedClip.id, { y: Number(e.target.value) })}
                className="w-full accent-indigo-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 items-center">
            <label className="flex flex-col gap-0.5">
              <span className="text-slate-400">رنگ اصلی</span>
              <input
                type="color"
                value={selectedClip.color}
                onChange={(e) => onUpdateClip(selectedClip.id, { color: e.target.value })}
                className="w-full h-6 rounded border border-slate-700 bg-transparent"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-slate-400">رنگ دوم</span>
              <input
                type="color"
                value={selectedClip.secondaryColor || "#a855f7"}
                onChange={(e) => onUpdateClip(selectedClip.id, { secondaryColor: e.target.value })}
                className="w-full h-6 rounded border border-slate-700 bg-transparent"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-slate-400">ترکیب لایه</span>
              <select
                value={selectedClip.blendMode || "source-over"}
                onChange={(e) => onUpdateClip(selectedClip.id, { blendMode: e.target.value as ClipBlendMode })}
                className="bg-slate-950 border border-slate-700 rounded px-1 py-1 text-[9px] text-slate-200"
              >
                {BLEND_MODES.map((bm) => (
                  <option key={bm.value} value={bm.value}>
                    {bm.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Keyframe Controls */}
          <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
            <div className="flex items-center gap-1 text-amber-200">
              <KeyRound className="w-3 h-3" />
              <span>کی‌فریم‌ها: {selectedClip.keyframes?.length || 0}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleAddKeyframeAtPlayhead}
                className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-100 hover:bg-amber-500/30"
              >
                ثبت در زمان فعلی
              </button>
              {(selectedClip.keyframes?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateClip(selectedClip.id, { keyframes: [] })}
                  className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-rose-300"
                >
                  پاک‌سازی
                </button>
              )}
            </div>
          </div>

          {/* Save Preset */}
          <div className="flex items-center gap-1.5 border-t border-slate-800 pt-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="نام پریست برای ذخیره..."
              className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
            >
              <BookmarkPlus className="w-3 h-3" />
              ذخیره پریست
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
