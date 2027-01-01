import { useMemo, useState } from "react";
import { Check, CheckSquare, Scissors, ShieldCheck, Square, X } from "lucide-react";
import type { ProposedAiCut } from "../utils/aiCutProposal";
import { getTotalCutDuration } from "../utils/aiCutProposal";
import { formatTimecode } from "../utils/time";

interface AiCutApprovalModalProps {
  open: boolean;
  promptLabel: string;
  summary: string;
  cuts: ProposedAiCut[];
  onApprove: (approvedCutIds: Set<string>) => void;
  onKeepAll: () => void;
  onCancel: () => void;
}

export function AiCutApprovalModal({
  open,
  promptLabel,
  summary,
  cuts,
  onApprove,
  onKeepAll,
  onCancel,
}: AiCutApprovalModalProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(cuts.map((c) => c.id))
  );

  const totalSavedSec = useMemo(
    () => getTotalCutDuration(cuts, selectedIds),
    [cuts, selectedIds]
  );

  if (!open || cuts.length === 0) return null;

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(cuts.map((c) => c.id)));
  const selectNone = () => setSelectedIds(new Set());

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      data-testid="ai-cut-approval-modal"
      aria-label="تأیید برش‌های پیشنهادی هوش مصنوعی"
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/78 backdrop-blur-sm"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: "var(--studio-surface)",
          borderColor: "var(--studio-border)",
          color: "var(--studio-text)",
        }}
      >
        <div
          className="px-4 sm:px-5 py-3.5 border-b flex items-start justify-between gap-3"
          style={{
            backgroundColor: "var(--studio-surface-elevated)",
            borderColor: "var(--studio-border)",
          }}
        >
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>حذف هوشمند فقط با اجازه شما</span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold">
              هوش مصنوعی {cuts.length} بخش اضافه برای حذف پیشنهاد داد
            </h2>
            <p className="text-[11px] leading-5 truncate" style={{ color: "var(--studio-text-muted)" }}>
              {summary || `دستور: ${promptLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="بستن بدون تغییر"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: "var(--studio-border)" }}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 cursor-pointer"
            >
              تأیید همه ({cuts.length})
            </button>
            <button
              type="button"
              onClick={selectNone}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white/[0.07] hover:bg-white/[0.14] cursor-pointer"
            >
              لغو همه
            </button>
          </div>
          <div className="font-mono-num text-[11px] font-bold text-emerald-400">
            صرفه‌جویی زمان: {totalSavedSec.toFixed(1)} ثانیه ({selectedIds.size} برش)
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-2">
          {cuts.map((cut) => {
            const checked = selectedIds.has(cut.id);
            return (
              <button
                key={cut.id}
                type="button"
                data-testid={`ai-cut-item-${cut.id}`}
                onClick={() => toggle(cut.id)}
                className={`w-full text-right p-3 rounded-xl border flex items-start gap-3 transition-colors cursor-pointer ${
                  checked
                    ? "bg-rose-500/10 border-rose-400/45"
                    : "bg-white/[0.03] border-white/[0.09] opacity-75"
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{cut.label}</span>
                    <span className="font-mono-num text-[10.5px] px-2 py-0.5 rounded bg-black/25 text-amber-300 shrink-0">
                      {formatTimecode(cut.start)} ← {formatTimecode(cut.end)} ({cut.durationSec.toFixed(1)}s)
                    </span>
                  </div>
                  <p className="text-[11px] leading-4" style={{ color: "var(--studio-text-muted)" }}>
                    {cut.reason}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="px-4 sm:px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: "var(--studio-surface-elevated)",
            borderColor: "var(--studio-border)",
          }}
        >
          <button
            type="button"
            data-testid="ai-cut-keep-all-btn"
            onClick={onKeepAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/[0.08] hover:bg-white/[0.15] cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>حفظ کل ویدیو (فقط افکت و متن)</span>
          </button>

          <button
            type="button"
            data-testid="ai-cut-approve-btn"
            onClick={() => onApprove(selectedIds)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-[#140D08] bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 cursor-pointer shadow-lg"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>
              اعمال {selectedIds.size} حذف تأییدشده
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
