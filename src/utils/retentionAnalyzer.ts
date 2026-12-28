import type {
  RealYouTubeAnalyticsInput,
  RetentionDropPoint,
  RetentionReport,
  VideoSegment,
} from "../types/editor";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Estimates retention drop-risk segments purely from timeline structure (segment length,
 * kept ratio, silence/cut density, speed/variety) as a transparent local heuristic.
 * Never claims to be real YouTube Analytics data.
 */
export function buildLocalHeuristicReport(
  segments: VideoSegment[],
  durationSec: number,
  realAnalytics?: RealYouTubeAnalyticsInput
): RetentionReport {
  const kept = segments.filter((s) => s.keep);
  const safeDur = Math.max(5, durationSec);
  const dropPoints: RetentionDropPoint[] = [];

  for (const seg of kept) {
    const segLen = Math.max(0, seg.end - seg.start);
    const hasVariety =
      seg.effect !== "none" ||
      (seg.speed && Math.abs(seg.speed - 1) > 0.08) ||
      Boolean(seg.speedRamp && seg.speedRamp.preset !== "none") ||
      (seg.zoomLevel && seg.zoomLevel > 1.05);

    if (segLen >= 18 && !hasVariety) {
      dropPoints.push({
        id: `drop_local_${seg.id}`,
        time: Number((seg.start + segLen * 0.35).toFixed(1)),
        endTime: Number(seg.end.toFixed(1)),
        severity: segLen >= 35 ? "high" : "medium",
        reason: `بخش «${seg.label}» به مدت ${Math.round(segLen)} ثانیه بدون تغییر ریتم یا حرکت دوربین است.`,
        fixType: "pace",
        suggestion: "مکث‌های اضافه را کوتاه کن یا یک زوم ملایم/کپشن کوتاه در میانه این بخش بگذار.",
        suggestedText: "نکته مهم این لحظه…",
        suggestedSfxId: "pop",
      });
    }
  }

  const avgLen = kept.length > 0 ? kept.reduce((acc, s) => acc + (s.end - s.start), 0) / kept.length : safeDur;
  const pacingScore = clamp(Math.round(92 - Math.max(0, avgLen - 12) * 1.4), 35, 95);
  const varietyCount = kept.filter(
    (s) => s.effect !== "none" || (s.zoomLevel || 1) > 1.05 || (s.speedRamp && s.speedRamp.preset !== "none")
  ).length;
  const varietyScore = kept.length > 0 ? clamp(Math.round(45 + (varietyCount / kept.length) * 50), 35, 95) : 50;
  const firstSeg = kept[0];
  const hookScore = firstSeg && firstSeg.end - firstSeg.start <= 12 ? 78 : 58;
  const overall = Math.round(hookScore * 0.35 + pacingScore * 0.35 + varietyScore * 0.3);

  const curve: Array<{ time: number; retentionPct: number }> = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const t = Number((safeDur * frac).toFixed(1));
    const decay = i === 0 ? 100 : Math.round(100 - Math.pow(frac, 0.72) * (100 - (28 + overall * 0.32)));
    curve.push({ time: t, retentionPct: clamp(decay, 12, 100) });
  }

  return {
    isEstimated: true,
    overallEstimatedScore: overall,
    summary:
      "این تحلیل تخمینی بر اساس ساختار فعلی تایم‌لاین ساخته شده است (داده واقعی YouTube Analytics نیست). برای پیشنهادهای محتوایی دقیق‌تر، تحلیل هوش مصنوعی را اجرا کنید یا داده CSV/دستی یوتیوب را وارد کنید.",
    criteria: [
      { id: "hook", label: "قدرت ثانیه‌های ابتدایی", score: hookScore, note: hookScore >= 75 ? "شروع کوتاه و نسبتاً سریع است." : "بخش ابتدایی طولانی است؛ یک قلاب واضح‌تر در ۵ ثانیه اول بگذار." },
      { id: "pacing", label: "ریتم و ضرب‌آهنگ", score: pacingScore, note: `میانگین طول هر پلان حدود ${Math.round(avgLen)} ثانیه است.` },
      { id: "variety", label: "تنوع بصری و صوتی", score: varietyScore, note: "ترکیب زوم نرم، کات بجا و افکت محدود باعث جلوگیری از یکنواختی می‌شود." },
    ],
    curve,
    hooks: [],
    introPlans: [],
    dropPoints: dropPoints.slice(0, 8),
    bridges: [],
    actionableFixes: [
      dropPoints.length > 0
        ? `روی ${dropPoints.length} بخش طولانی‌تر از ۱۸ ثانیه کات یا تغییر ریتم اضافه کن.`
        : "ریتم کلی پلان‌ها مناسب است؛ روی قلاب ۵ ثانیه اول تمرکز کن.",
      "اگر آمار واقعی YouTube Studio را داری، در بخش پایین وارد کن تا با تخمین مقایسه شود.",
    ],
    realAnalytics,
    createdAt: Date.now(),
  };
}

/**
 * Parses user-supplied CSV or JSON from YouTube Studio Audience Retention exports.
 * Supported CSV headers: `time,retention` or `percent,retention` or plain two-column numbers.
 */
export function parseYouTubeRetentionInput(
  rawText: string,
  manualOverrides?: {
    averageViewDurationSec?: number;
    averagePercentViewed?: number;
    first30sRetentionPct?: number;
  }
): RealYouTubeAnalyticsInput | null {
  const trimmed = rawText.trim();
  const points: Array<{ pctTime: number; retentionPct: number }> = [];
  let source: RealYouTubeAnalyticsInput["source"] = "manual";

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.curvePoints)
        ? parsed.curvePoints
        : [];
      for (const row of arr) {
        const x = Number(row?.pctTime ?? row?.time ?? row?.position);
        const y = Number(row?.retentionPct ?? row?.retention ?? row?.value);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          points.push({ pctTime: clamp(x, 0, 100), retentionPct: clamp(y, 0, 100) });
        }
      }
      source = "json";
    } catch {
      return null;
    }
  } else if (trimmed.length > 0) {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const parts = line.split(/[,\t;]+/).map((p) => p.replace("%", "").trim());
      if (parts.length < 2) continue;
      const x = Number(parts[0]);
      const y = Number(parts[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        points.push({ pctTime: clamp(x, 0, 100), retentionPct: clamp(y, 0, 100) });
      }
    }
    source = "csv";
  }

  const avd = Number(manualOverrides?.averageViewDurationSec);
  const apv = Number(manualOverrides?.averagePercentViewed);
  const r30 = Number(manualOverrides?.first30sRetentionPct);

  const hasAny =
    points.length > 0 ||
    (Number.isFinite(avd) && avd > 0) ||
    (Number.isFinite(apv) && apv > 0) ||
    (Number.isFinite(r30) && r30 > 0);

  if (!hasAny) return null;

  return {
    source,
    ...(Number.isFinite(avd) && avd > 0 ? { averageViewDurationSec: avd } : {}),
    ...(Number.isFinite(apv) && apv > 0 ? { averagePercentViewed: clamp(apv, 0, 100) } : {}),
    ...(Number.isFinite(r30) && r30 > 0 ? { first30sRetentionPct: clamp(r30, 0, 100) } : {}),
    ...(points.length > 0 ? { curvePoints: points.slice(0, 120) } : {}),
  };
}

export function getHookCategoryLabel(category: string): string {
  switch (category) {
    case "comedy":
      return "طنز و خنده";
    case "challenge":
      return "چالش و کل‌کل";
    case "football_gaming":
      return "فوتبال و گیم";
    case "curiosity":
      return "کنجکاوی واقعی";
    case "dramatic":
      return "دراماتیک و تنش";
    case "direct_value":
      return "مستقیم و صریح";
    default:
      return "پیشنهادی";
  }
}

export function getIntroStyleLabel(style: string): string {
  switch (style) {
    case "comedy":
      return "کمدی و ریتمیک";
    case "energetic":
      return "پرانرژی";
    case "cinematic":
      return "سینمایی";
    case "mysterious":
      return "رازآلود";
    case "gaming_football":
      return "فوتبالی و گیمینگ";
    case "fast_viral":
      return "سریع و وایرال";
    default:
      return "استاندارد";
  }
}
