import type { VideoSegment } from "../types/editor";

export interface ProposedAiCut {
  id: string;
  start: number;
  end: number;
  durationSec: number;
  label: string;
  reason: string;
}

/**
 * Computes which segments an AI edit result wants to mark as removed (`keep: false`)
 * compared to the editor's current timeline segments. Protected segments are ignored
 * because they are never auto-deleted.
 */
export function extractProposedAiCuts(
  currentSegments: VideoSegment[],
  proposedSegments: VideoSegment[]
): ProposedAiCut[] {
  const cuts: ProposedAiCut[] = [];
  for (const seg of proposedSegments) {
    if (seg.keep || seg.protected) continue;
    const dur = Math.max(0, seg.end - seg.start);
    if (dur < 0.08) continue;

    // Skip segments that were already marked removed over nearly the exact same range
    const alreadyRemoved = currentSegments.some(
      (cur) =>
        !cur.keep &&
        Math.abs(cur.start - seg.start) < 0.18 &&
        Math.abs(cur.end - seg.end) < 0.18
    );
    if (alreadyRemoved) continue;

    cuts.push({
      id: seg.id,
      start: seg.start,
      end: seg.end,
      durationSec: dur,
      label: seg.label || "بخش پیشنهادی برای حذف",
      reason:
        inferCutReason(seg.label || "") ||
        "هوش مصنوعی تشخیص داد این بخش اضافه یا کم‌ریتم است.",
    });
  }
  return cuts;
}

function inferCutReason(label: string): string {
  const l = label.toLowerCase();
  if (/سکوت|مکث|خالی|silence|pause/.test(l)) return "سکوت یا مکث طولانی در صحبت";
  if (/تکرار|تپق|اشتباه|repeat|retake/.test(l)) return "تکرار یا اشتباه در ضبط";
  if (/انتظار|طولانی|کند|مقدمه|لود|loading/.test(l)) return "زمان انتظار یا افت ریتم ویدیو";
  if (/اضاف|حذف|پاک|کوتاه/.test(l)) return "بخش اضافه پیشنهادی برای کوتاه‌تر شدن خروجی";
  return "";
}

/**
 * Applies the editor's explicit per-cut approval decision.
 * Unchecked cut IDs remain `keep: true` in the returned segments array.
 */
export function applyApprovedAiCuts(
  proposedSegments: VideoSegment[],
  approvedCutIds: Set<string>,
  proposedCutIdSet: Set<string>
): VideoSegment[] {
  return proposedSegments.map((seg) => {
    if (proposedCutIdSet.has(seg.id)) {
      return {
        ...seg,
        keep: seg.protected ? true : !approvedCutIds.has(seg.id),
      };
    }
    return seg;
  });
}

export function getTotalCutDuration(cuts: ProposedAiCut[], approvedIds?: Set<string>): number {
  return cuts.reduce((sum, cut) => {
    if (approvedIds && !approvedIds.has(cut.id)) return sum;
    return sum + cut.durationSec;
  }, 0);
}
