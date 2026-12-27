import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Film,
  Music,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AevfxClip,
  AiDirectorPlan,
  AiEditVariant,
  MemeEvent,
  SfxEvent,
  TextOverlay,
  VideoSegment,
} from "../types/editor";

interface AiDirectorModalProps {
  plan: AiDirectorPlan;
  currentSegments: VideoSegment[];
  currentAevfxCount: number;
  onApply: (selection: {
    variant: AiEditVariant;
    applySegments: boolean;
    aevfxClips: AevfxClip[];
    sfxEvents: SfxEvent[];
    memeEvents: MemeEvent[];
    textOverlays: TextOverlay[];
  }) => void;
  onClose: () => void;
}

export const AiDirectorModal: React.FC<AiDirectorModalProps> = ({
  plan,
  currentSegments,
  currentAevfxCount,
  onApply,
  onClose,
}) => {
  const [variantIdx, setVariantIdx] = useState(0);
  const [conflictsAck, setConflictsAck] = useState(plan.conflicts.length === 0);
  const [applySegments, setApplySegments] = useState(true);
  const [rejectedVfx, setRejectedVfx] = useState<Record<string, boolean>>({});
  const [rejectedSfx, setRejectedSfx] = useState<Record<string, boolean>>({});
  const [rejectedMemes, setRejectedMemes] = useState<Record<string, boolean>>({});
  const [rejectedTexts, setRejectedTexts] = useState<Record<string, boolean>>({});

  const variant = plan.variants[variantIdx] ?? plan.variants[0];

  const stats = useMemo(() => {
    const oldKept = currentSegments
      .filter((s) => s.keep)
      .reduce((acc, s) => acc + Math.max(0, s.end - s.start) / Math.max(0.25, s.speed || 1), 0);
    const newKept = (variant?.segments || [])
      .filter((s) => s.keep)
      .reduce((acc, s) => acc + Math.max(0, s.end - s.start) / Math.max(0.25, s.speed || 1), 0);
    const acceptedVfx = (variant?.aevfxClips || []).filter((v) => !rejectedVfx[v.id]);
    const acceptedSfx = (variant?.sfxEvents || []).filter((s) => !rejectedSfx[s.id]);
    const acceptedMemes = (variant?.memeEvents || []).filter((m) => !rejectedMemes[m.id]);
    const acceptedTexts = (variant?.textOverlays || []).filter((t) => !rejectedTexts[t.id]);
    return { oldKept, newKept, acceptedVfx, acceptedSfx, acceptedMemes, acceptedTexts };
  }, [currentSegments, variant, rejectedVfx, rejectedSfx, rejectedMemes, rejectedTexts]);

  if (!variant) return null;

  const toggle = (
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    id: string
  ) => setter((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      dir="rtl"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-indigo-500/40 bg-[#0c111d] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-indigo-950/30">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-300" />
            <div>
              <h2 className="text-sm font-bold text-white">کارگردان هوشمند — بررسی و انتخاب قبل از اعمال</h2>
              <p className="text-[11px] text-slate-400">{plan.summary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Conflicts Warning */}
          {plan.conflicts.length > 0 && (
            <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold">
                <AlertTriangle className="w-4 h-4" />
                <span>تعارض با تنظیمات فعلی تشخیص داده شد</span>
              </div>
              {plan.conflicts.map((cf) => (
                <div key={cf.id} className="text-[11px] text-amber-100/90 space-y-0.5 border-r-2 border-amber-400 pr-2">
                  <div><strong>مورد فعلی:</strong> {cf.existingItem}</div>
                  <div><strong>پیشنهاد جدید:</strong> {cf.proposedAction}</div>
                  <div className="text-amber-300">{cf.question}</div>
                </div>
              ))}
              <label className="inline-flex items-center gap-2 text-[11px] text-amber-100 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={conflictsAck}
                  onChange={(e) => setConflictsAck(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>متوجه تعارض‌ها هستم و فقط موارد تیک‌خورده را با امکان Undo اعمال کن</span>
              </label>
            </div>
          )}

          {/* Detected Moments */}
          {plan.detectedMoments && plan.detectedMoments.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-300">لحظات کلیدی شناسایی‌شده:</div>
              <div className="flex flex-wrap gap-1.5">
                {plan.detectedMoments.map((m, i) => (
                  <span
                    key={`${m.time}-${i}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] text-slate-200"
                  >
                    <span className="font-mono text-indigo-300" dir="ltr">{m.time.toFixed(1)}s</span>
                    <span>{m.label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Variant Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {plan.variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVariantIdx(idx)}
                className={`text-right rounded-xl border p-2.5 transition ${
                  idx === variantIdx
                    ? "border-indigo-400 bg-indigo-600/20 text-white"
                    : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600"
                }`}
              >
                <div className="text-xs font-bold">{v.title}</div>
                <div className="text-[10px] text-indigo-300 mt-0.5">{v.styleTag}</div>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{v.description}</p>
              </button>
            ))}
          </div>

          {/* Before / After Diff Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-slate-500 text-[10px]">مدت نهایی (قبل ← بعد)</div>
              <div className="font-bold text-slate-100 mt-0.5" dir="ltr">
                {stats.oldKept.toFixed(1)}s → {stats.newKept.toFixed(1)}s
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-slate-500 text-[10px]">جلوه‌های AE</div>
              <div className="font-bold text-indigo-300 mt-0.5">
                {currentAevfxCount} → +{stats.acceptedVfx.length}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-slate-500 text-[10px]">SFX / میم</div>
              <div className="font-bold text-emerald-300 mt-0.5">
                {stats.acceptedSfx.length} صدا / {stats.acceptedMemes.length} میم
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
              <div className="text-slate-500 text-[10px]">متن و عنوان</div>
              <div className="font-bold text-amber-300 mt-0.5">{stats.acceptedTexts.length} لایه</div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 text-[11px] text-slate-300">
            <strong className="text-indigo-200">منطق تدوینگر:</strong> {variant.reasoning}
            {variant.musicMood && (
              <span className="inline-flex items-center gap-1 mr-3 text-emerald-300">
                <Music className="w-3 h-3" /> مود موسیقی: {variant.musicMood}
              </span>
            )}
          </div>

          {/* Selective Checkboxes */}
          <div className="space-y-3 text-[11px]">
            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2 cursor-pointer">
              <input
                type="checkbox"
                checked={applySegments}
                onChange={(e) => setApplySegments(e.target.checked)}
                className="accent-indigo-400"
              />
              <Film className="w-4 h-4 text-indigo-300" />
              <span>اعمال کات‌ها، سرعت، فیلتر و ترنزیشن سگمنت‌ها (صحنه‌های قفل‌شده دست‌نخورده می‌مانند)</span>
            </label>

            {(variant.aevfxClips?.length || 0) > 0 && (
              <div className="space-y-1">
                <div className="font-bold text-indigo-200">جلوه‌های AE پیشنهادی:</div>
                {variant.aevfxClips?.map((v) => (
                  <label key={v.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-900/70 border border-slate-800 cursor-pointer">
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!rejectedVfx[v.id]}
                        onChange={() => toggle(setRejectedVfx, v.id)}
                        className="accent-indigo-400"
                      />
                      <span>{v.label} ({v.kind})</span>
                    </span>
                    <span className="font-mono text-slate-400" dir="ltr">
                      {v.start.toFixed(1)}s–{v.end.toFixed(1)}s
                    </span>
                  </label>
                ))}
              </div>
            )}

            {(variant.sfxEvents?.length || 0) > 0 && (
              <div className="space-y-1">
                <div className="font-bold text-emerald-200">افکت‌های صوتی پیشنهادی:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {variant.sfxEvents.map((s) => (
                    <label key={s.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-900/70 border border-slate-800 cursor-pointer">
                      <span className="inline-flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={!rejectedSfx[s.id]}
                          onChange={() => toggle(setRejectedSfx, s.id)}
                          className="accent-emerald-400"
                        />
                        <span className="truncate">{s.label}</span>
                      </span>
                      <span className="font-mono text-slate-400 shrink-0" dir="ltr">{s.time.toFixed(1)}s</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {(variant.textOverlays?.length || 0) > 0 && (
              <div className="space-y-1">
                <div className="font-bold text-amber-200">متن‌ها و عنوان‌های پیشنهادی:</div>
                {variant.textOverlays.map((t) => (
                  <label key={t.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-900/70 border border-slate-800 cursor-pointer">
                    <span className="inline-flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={!rejectedTexts[t.id]}
                        onChange={() => toggle(setRejectedTexts, t.id)}
                        className="accent-amber-400"
                      />
                      <span className="truncate">{t.text}</span>
                    </span>
                    <span className="font-mono text-slate-400 shrink-0" dir="ltr">{t.start.toFixed(1)}s</span>
                  </label>
                ))}
              </div>
            )}

            {(variant.memeEvents?.length || 0) > 0 && (
              <div className="space-y-1">
                <div className="font-bold text-pink-200">میم‌ها و استیکرهای پیشنهادی:</div>
                {variant.memeEvents.map((m) => (
                  <label key={m.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-900/70 border border-slate-800 cursor-pointer">
                    <span className="inline-flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={!rejectedMemes[m.id]}
                        onChange={() => toggle(setRejectedMemes, m.id)}
                        className="accent-pink-400"
                      />
                      <span className="truncate">{m.caption || m.memeId}</span>
                    </span>
                    <span className="font-mono text-slate-400 shrink-0" dir="ltr">{m.start.toFixed(1)}s</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-slate-800 bg-slate-950/90">
          <div className="inline-flex items-center gap-1.5 text-[10px] text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>قبل از اعمال، اسنپ‌شات بازگشت (Undo) به‌طور خودکار ذخیره می‌شود.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
            >
              لغو بدون تغییر
            </button>
            <button
              type="button"
              disabled={!conflictsAck}
              onClick={() =>
                onApply({
                  variant,
                  applySegments,
                  aevfxClips: stats.acceptedVfx,
                  sfxEvents: stats.acceptedSfx,
                  memeEvents: stats.acceptedMemes,
                  textOverlays: stats.acceptedTexts,
                })
              }
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold"
            >
              <Check className="w-3.5 h-3.5" />
              اعمال موارد انتخاب‌شده
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
