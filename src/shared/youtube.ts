export type AnalysisMode = "editing_review" | "timeline" | "summary" | "custom";

export type CraftAssessment = "قوی" | "متعادل" | "نیازمند بهبود";
export type ConfidenceLevel = "بالا" | "متوسط" | "پایین";
export type EvidenceBasis = "مشاهده‌شده" | "تخمین تحلیلی" | "پیشنهاد اجرایی";

export interface VideoMetadata {
  videoId: string;
  canonicalUrl: string;
  title: string;
  authorName: string;
  authorUrl: string;
  thumbnailUrl: string;
  fallbackUsed?: boolean;
  sourceType?: "youtube" | "upload";
}

export interface TimestampedExample {
  timestamp: string;
  seconds: number;
  observation: string;
  confidence?: ConfidenceLevel;
  basis?: EvidenceBasis;
}

export interface CraftCategory {
  key: string;
  title: string;
  assessment: CraftAssessment;
  analysis: string;
  examples: TimestampedExample[];
}

export interface StrengthItem {
  title: string;
  detail: string;
  timestamp: string;
  seconds: number;
}

export interface WeaknessItem {
  title: string;
  detail: string;
  suggestion: string;
  timestamp: string;
  seconds: number;
  priority?: "فوری" | "مهم" | "پیشنهادی";
}

export interface TimelineBeat {
  timestamp: string;
  seconds: number;
  phase: string;
  title: string;
  note: string;
}

export interface ActionItem {
  priority: "فوری" | "مهم" | "پیشنهادی";
  title: string;
  detail: string;
}

// --- New Deep Analysis Structures ---

export interface SceneItem {
  index: number;
  startTime: string;
  endTime: string;
  startSeconds: number;
  endSeconds: number;
  title: string;
  visualEvents: string;
  onScreenText: string;
  audioCues: string;
  pacingNote: string;
  evidence: string;
  confidence: ConfidenceLevel;
  basis: EvidenceBasis;
}

export interface RetentionIssue {
  timestamp: string;
  seconds: number;
  type: "خطر خروج" | "کندی/تکرار" | "کم‌اثر";
  reason: string;
  fix: string;
  priority: "فوری" | "مهم" | "پیشنهادی";
}

export interface HookRetentionAudit {
  firstThreeSecondsAssessment: CraftAssessment;
  firstThreeSecondsDetail: string;
  mainHookTimestamp: string;
  mainHookSeconds: number;
  mainHookDescription: string;
  retentionTriggers: string[];
  dropOffRisks: RetentionIssue[];
  introRecommendation: string;
  midRecommendation: string;
  outroRecommendation: string;
  confidence: ConfidenceLevel;
}

export interface AudioSegment {
  startTime: string;
  endTime: string;
  startSeconds: number;
  endSeconds: number;
  elementType: "گفتار" | "موسیقی" | "افکت صوتی" | "سکوت";
  description: string;
  syncNote: string;
  confidence: ConfidenceLevel;
}

export interface AudioAudit {
  speechClarity: string;
  loudnessAndClipping: string;
  noiseAndIssues: string;
  musicBeatSync: string;
  segments: AudioSegment[];
  suggestedSfxOrPauses: Array<{
    timestamp: string;
    seconds: number;
    suggestion: string;
  }>;
  mixRecommendation: string;
  confidence: ConfidenceLevel;
}

// --- Editing Blueprint ---

export interface BlueprintScene {
  order: number;
  timeRange: string;
  purpose: string;
  cutsAndFraming: string;
  zoomsAndTransitions: string;
  textAndGraphics: string;
  brollAndMemes: string;
  sfxAndAudio: string;
  musicAndPacing: string;
  instruction: string;
  expectedResult: string;
  priority: "فوری" | "مهم" | "پیشنهادی";
  dependsOn: string;
}

export interface EditingBlueprint {
  generatedAt: string;
  title: string;
  overallDirection: string;
  musicProfile: string;
  scenes: BlueprintScene[];
  executionOrder: string[];
  assumptionsAndLimits: string;
}

// --- AI Video Prompt Assistant ---

export interface PromptPack {
  generatedAt: string;
  styleMasterPrompt: string;
  sceneByScenePrompt: string;
  brollImagePrompts: string;
  editingAudioBrief: string;
  avoidMistakesList: string;
  structuredSpecJson: string;
  basedOnEvidenceNote: string;
}

// --- Deep Multi-Video Comparison ---

export interface ComparisonCriterion {
  key: string;
  title: string;
  winnerLabel: string;
  summary: string;
  evidence: Array<{
    videoTitle: string;
    observation: string;
  }>;
}

export interface DeepComparisonReport {
  generatedAt: string;
  videoIds: string[];
  videoTitles: string[];
  executiveSummary: string;
  criteria: ComparisonCriterion[];
  styleDifferences: string;
  recommendations: string[];
  limitationsNote: string;
}

export interface StructuredAnalysisReport {
  kind: "structured";
  mode: Exclude<AnalysisMode, "custom">;
  videoGenre: string;
  estimatedDurationLabel: string;
  segmentLabel?: string;
  summary: string;
  overallImpression: string;
  hookAnalysis: {
    timestamp: string;
    seconds: number;
    assessment: CraftAssessment;
    detail: string;
  };
  categories: CraftCategory[];
  strengths: StrengthItem[];
  weaknesses: WeaknessItem[];
  timeline: TimelineBeat[];
  actionPlan: ActionItem[];
  limitationsNote: string;
  // Optional deep sections (present on new analyses)
  scenes?: SceneItem[];
  hookAudit?: HookRetentionAudit;
  audioAudit?: AudioAudit;
}

export interface CustomAnalysisReport {
  kind: "custom";
  mode: "custom";
  question: string;
  answer: string;
  keyTimestamps: TimestampedExample[];
}

export type AnalysisReport = StructuredAnalysisReport | CustomAnalysisReport;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAnalysis {
  id: string;
  createdAt: string;
  projectId?: string;
  notes?: string;
  versionLabel?: string;
  metadata: VideoMetadata;
  mode: AnalysisMode;
  focusPrompt: string;
  report: AnalysisReport;
  chat: ChatMessage[];
  completedChecks?: string[];
  blueprint?: EditingBlueprint;
  prompts?: PromptPack;
}

export const DEFAULT_SAMPLE_URL = "https://youtu.be/L-P6xuvJuoE?is=6Ib2825KLNIItnBY";

export const ANALYSIS_MODE_META: Record<
  AnalysisMode,
  { label: string; shortLabel: string; description: string }
> = {
  editing_review: {
    label: "تحلیل جامع ۱۲ محور + صحنه و صدا",
    shortLabel: "تحلیل جامع",
    description:
      "بازرسی کامل ۱۲ محور تخصصی به همراه تقسیم صحنه‌ها، تحلیل قلاب و نگه‌داشت مخاطب (۳ ثانیه اول و خطر خروج) و تحلیل تخصصی صدا با شواهد و میزان اطمینان.",
  },
  timeline: {
    label: "تحلیل تایم‌لاین و صحنه‌بندی",
    shortLabel: "تایم‌لاین",
    description:
      "فصل‌بندی دقیق، تقسیم نماها و صحنه‌ها، نقاط اوج و افت ریتم، بررسی قلاب و پیشنهاد حفظ مخاطب در کل طول ویدیو.",
  },
  summary: {
    label: "خلاصه سریع و نکات کلیدی",
    shortLabel: "خلاصه",
    description:
      "جمع‌بندی فشرده محتوای ویدیو، مهم‌ترین لحظات، ارزیابی قلاب و نقاط قوت و ضعف اصلی همراه با تایم‌کدهای قابل کلیک.",
  },
  custom: {
    label: "پرسش دلخواه",
    shortLabel: "پرسش دلخواه",
    description:
      "یک سؤال یا معیار دقیق بنویسید تا مستقیم روی خود ویدیو بررسی و با تایم‌کد پاسخ داده شود.",
  },
};

export const CRAFT_DIMENSIONS = [
  "تدوین و کات‌ها",
  "افکت‌ها و جلوه‌های بصری",
  "ترنزیشن‌ها",
  "زوم‌ها و کادربندی",
  "میکس و بالانس صدا",
  "افکت صوتی و موزیک",
  "ریتم و پیسینگ",
  "جذابیت بصری و نور/رنگ",
  "متن، زیرنویس و گرافیک",
  "قلاب شروع و ریتنشن",
  "داستان‌پردازی و ساختار",
  "پایان و دعوت به اقدام",
] as const;

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts a validated 11-character YouTube video ID from common YouTube URL formats
 * (youtu.be, watch?v=, shorts/, live/, embed/, or raw ID).
 */
export function extractYouTubeVideoId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;

  if (YOUTUBE_ID_REGEX.test(input)) {
    return input;
  }

  let parsed: URL;
  try {
    parsed = new URL(input.startsWith("http") ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, "").replace(/^m\./, "").toLowerCase();

  if (host === "youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_ID_REGEX.test(id) ? id : null;
  }

  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    const vParam = parsed.searchParams.get("v");
    if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
      return vParam;
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length >= 2 && ["shorts", "live", "embed", "v"].includes(segments[0])) {
      const candidate = segments[1];
      return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
    }
  }

  return null;
}

export function canonicalYouTubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function parseTimestampToSeconds(raw: string): number {
  const cleaned = raw.trim().replace(/[^\d:]/g, "");
  if (!cleaned) return 0;
  const parts = cleaned.split(":").map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  }
  if (parts.length === 2) {
    return Math.max(0, parts[0] * 60 + parts[1]);
  }
  return Math.max(0, parts[0] ?? 0);
}

export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function extractTimestampsFromText(text: string): TimestampedExample[] {
  const regex = /\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b/g;
  const seen = new Set<number>();
  const results: TimestampedExample[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const sec = parseTimestampToSeconds(raw);
    if (!seen.has(sec)) {
      seen.add(sec);
      const start = Math.max(0, match.index - 24);
      const end = Math.min(text.length, match.index + raw.length + 48);
      const snippet = text.slice(start, end).replace(/\s+/g, " ").trim();
      results.push({
        timestamp: formatSeconds(sec),
        seconds: sec,
        observation: snippet,
      });
    }
    if (results.length >= 20) break;
  }
  return results;
}

export function buildMarkdownExport(entry: SavedAnalysis): string {
  const lines: string[] = [];
  lines.push(`# ${entry.metadata.title}`);
  lines.push("");
  if (entry.metadata.canonicalUrl) {
    lines.push(`- لینک ویدیو: ${entry.metadata.canonicalUrl}`);
  }
  lines.push(`- کانال / منبع: ${entry.metadata.authorName}`);
  lines.push(`- نوع بررسی: ${ANALYSIS_MODE_META[entry.mode].label}`);
  if (entry.versionLabel) lines.push(`- نسخه: ${entry.versionLabel}`);
  if (entry.notes?.trim()) {
    lines.push("");
    lines.push(`## یادداشت کاربر`);
    lines.push(entry.notes.trim());
  }
  lines.push("");

  if (entry.report.kind === "custom") {
    lines.push(`## پرسش`);
    lines.push(entry.report.question);
    lines.push("");
    lines.push(`## پاسخ`);
    lines.push(entry.report.answer);
    return lines.join("\n");
  }

  const r = entry.report;
  if (r.segmentLabel) {
    lines.push(`- بازه بررسی‌شده: ${r.segmentLabel}`);
    lines.push("");
  }
  lines.push(`## خلاصه`);
  lines.push(r.summary);
  lines.push("");
  lines.push(`## جمع‌بندی کلی`);
  lines.push(r.overallImpression);
  lines.push("");
  lines.push(`## بررسی اینترو و قلاب (${r.hookAnalysis.timestamp} — ${r.hookAnalysis.assessment})`);
  lines.push(r.hookAnalysis.detail);
  lines.push("");

  if (r.hookAudit) {
    lines.push(`## تحلیل تخصصی قلاب و نگه‌داشت (اطمینان: ${r.hookAudit.confidence})`);
    lines.push(`- سه ثانیه اول: ${r.hookAudit.firstThreeSecondsAssessment} — ${r.hookAudit.firstThreeSecondsDetail}`);
    lines.push(`- قلاب اصلی (${r.hookAudit.mainHookTimestamp}): ${r.hookAudit.mainHookDescription}`);
    if (r.hookAudit.retentionTriggers.length > 0) {
      lines.push(`- عوامل حفظ مخاطب: ${r.hookAudit.retentionTriggers.join("، ")}`);
    }
    if (r.hookAudit.dropOffRisks.length > 0) {
      lines.push(`### نقاط خطر خروج مخاطب`);
      for (const risk of r.hookAudit.dropOffRisks) {
        lines.push(`- [${risk.timestamp}] (${risk.type} / ${risk.priority}) ${risk.reason} — راهکار: ${risk.fix}`);
      }
    }
    lines.push(`- پیشنهاد شروع: ${r.hookAudit.introRecommendation}`);
    lines.push(`- پیشنهاد میانه: ${r.hookAudit.midRecommendation}`);
    lines.push(`- پیشنهاد پایان: ${r.hookAudit.outroRecommendation}`);
    lines.push("");
  }

  if (r.scenes && r.scenes.length > 0) {
    lines.push(`## تقسیم صحنه‌ها و نماها`);
    for (const sc of r.scenes) {
      lines.push(`### صحنه ${sc.index}: ${sc.title} (${sc.startTime} تا ${sc.endTime}) — ${sc.basis} / اطمینان ${sc.confidence}`);
      lines.push(`- اتفاقات تصویری: ${sc.visualEvents}`);
      if (sc.onScreenText) lines.push(`- متن روی تصویر: ${sc.onScreenText}`);
      if (sc.audioCues) lines.push(`- صدا و افکت: ${sc.audioCues}`);
      lines.push(`- ریتم: ${sc.pacingNote}`);
      lines.push(`- شواهد: ${sc.evidence}`);
      lines.push("");
    }
  }

  if (r.audioAudit) {
    lines.push(`## تحلیل تخصصی صدا (اطمینان: ${r.audioAudit.confidence})`);
    lines.push(`- وضوح گفتار: ${r.audioAudit.speechClarity}`);
    lines.push(`- بلندی صدا و کلیپینگ: ${r.audioAudit.loudnessAndClipping}`);
    lines.push(`- نویز و ایرادها: ${r.audioAudit.noiseAndIssues}`);
    lines.push(`- هماهنگی ضرب موسیقی با کات‌ها: ${r.audioAudit.musicBeatSync}`);
    lines.push(`- پیشنهاد میکس: ${r.audioAudit.mixRecommendation}`);
    if (r.audioAudit.segments.length > 0) {
      lines.push(`### بخش‌های صوتی`);
      for (const seg of r.audioAudit.segments) {
        lines.push(`- [${seg.startTime}–${seg.endTime}] (${seg.elementType}) ${seg.description} — ${seg.syncNote}`);
      }
    }
    lines.push("");
  }

  lines.push(`## تحلیل محورهای تخصصی`);
  for (const cat of r.categories) {
    lines.push(`### ${cat.title} (${cat.assessment})`);
    lines.push(cat.analysis);
    for (const ex of cat.examples) {
      const meta = ex.basis || ex.confidence ? ` (${[ex.basis, ex.confidence ? `اطمینان ${ex.confidence}` : ""].filter(Boolean).join(" / ")})` : "";
      lines.push(`- [${ex.timestamp}]${meta} ${ex.observation}`);
    }
    lines.push("");
  }

  lines.push(`## نقاط قوت`);
  for (const s of r.strengths) {
    lines.push(`- **[${s.timestamp}] ${s.title}:** ${s.detail}`);
  }
  lines.push("");

  lines.push(`## نقاط ضعف و پیشنهاد اصلاح`);
  for (const w of r.weaknesses) {
    lines.push(`- **[${w.timestamp}]${w.priority ? ` (${w.priority})` : ""} ${w.title}:** ${w.detail} — *پیشنهاد:* ${w.suggestion}`);
  }
  lines.push("");

  if (r.timeline.length > 0) {
    lines.push(`## تایم‌لاین`);
    for (const t of r.timeline) {
      lines.push(`- **[${t.timestamp}] ${t.phase} — ${t.title}:** ${t.note}`);
    }
    lines.push("");
  }

  if (r.actionPlan.length > 0) {
    lines.push(`## برنامه بهبود برای ویدیوی بعدی`);
    for (const a of r.actionPlan) {
      lines.push(`- (${a.priority}) **${a.title}:** ${a.detail}`);
    }
  }

  if (entry.blueprint) {
    lines.push("");
    lines.push(`## نقشه اجرایی تدوین: ${entry.blueprint.title}`);
    lines.push(entry.blueprint.overallDirection);
    for (const sc of entry.blueprint.scenes) {
      lines.push(`- صحنه ${sc.order} (${sc.timeRange} | ${sc.priority}): ${sc.instruction} — نتیجه: ${sc.expectedResult}`);
    }
  }

  if (r.limitationsNote) {
    lines.push("");
    lines.push(`> محدودیت‌های تحلیل: ${r.limitationsNote}`);
  }

  return lines.join("\n");
}

export function buildPlainTextExport(entry: SavedAnalysis): string {
  return buildMarkdownExport(entry)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^>\s+/gm, "نکته: ");
}

export function buildIssuesListExport(entry: SavedAnalysis): string {
  if (entry.report.kind !== "structured") return "";
  const lines: string[] = [
    `فهرست زمان‌بندی‌شده اصلاحات — ${entry.metadata.title}`,
    "=".repeat(42),
  ];
  const r = entry.report;
  const orderWeight = (p?: string) => (p === "فوری" ? 0 : p === "مهم" ? 1 : 2);
  const items: Array<{ priority: string; timestamp: string; text: string }> = [];

  for (const w of r.weaknesses) {
    items.push({
      priority: w.priority || "مهم",
      timestamp: w.timestamp,
      text: `${w.title} | ${w.detail} | راهکار: ${w.suggestion}`,
    });
  }
  if (r.hookAudit) {
    for (const risk of r.hookAudit.dropOffRisks) {
      items.push({
        priority: risk.priority,
        timestamp: risk.timestamp,
        text: `[قلاب/ریتنشن: ${risk.type}] ${risk.reason} | راهکار: ${risk.fix}`,
      });
    }
  }
  items.sort((a, b) => orderWeight(a.priority) - orderWeight(b.priority));
  items.forEach((it, idx) => {
    lines.push(`${idx + 1}. (${it.priority}) [${it.timestamp}] ${it.text}`);
  });
  return lines.join("\n");
}

export function buildComparisonMarkdown(report: DeepComparisonReport): string {
  const lines: string[] = [
    `# گزارش مقایسه حرفه‌ای ویدیوها`,
    `ویدیوها: ${report.videoTitles.join(" | ")}`,
    "",
    `## جمع‌بندی`,
    report.executiveSummary,
    "",
    `## مقایسه معیارها`,
  ];
  for (const c of report.criteria) {
    lines.push(`### ${c.title} — برنده: ${c.winnerLabel}`);
    lines.push(c.summary);
    for (const ev of c.evidence) {
      lines.push(`- **${ev.videoTitle}:** ${ev.observation}`);
    }
    lines.push("");
  }
  lines.push(`## تفاوت‌های سبکی`);
  lines.push(report.styleDifferences);
  lines.push("");
  if (report.recommendations.length > 0) {
    lines.push(`## پیشنهادها`);
    for (const rec of report.recommendations) {
      lines.push(`- ${rec}`);
    }
  }
  if (report.limitationsNote) {
    lines.push("");
    lines.push(`> محدودیت‌ها: ${report.limitationsNote}`);
  }
  return lines.join("\n");
}

export function assessmentPoints(value: CraftAssessment): number {
  if (value === "قوی") return 100;
  if (value === "متعادل") return 68;
  return 34;
}

export function computeCraftScore(report: StructuredAnalysisReport): {
  score: number;
  strong: number;
  balanced: number;
  weak: number;
  total: number;
} {
  let strong = 0;
  let balanced = 0;
  let weak = 0;
  let sum = 0;

  for (const cat of report.categories) {
    sum += assessmentPoints(cat.assessment);
    if (cat.assessment === "قوی") strong += 1;
    else if (cat.assessment === "متعادل") balanced += 1;
    else weak += 1;
  }

  const total = report.categories.length;
  if (total === 0) {
    return {
      score: assessmentPoints(report.hookAnalysis.assessment),
      strong: report.hookAnalysis.assessment === "قوی" ? 1 : 0,
      balanced: report.hookAnalysis.assessment === "متعادل" ? 1 : 0,
      weak: report.hookAnalysis.assessment === "نیازمند بهبود" ? 1 : 0,
      total: 1,
    };
  }

  const weighted = (sum + assessmentPoints(report.hookAnalysis.assessment)) / (total + 1);
  return {
    score: Math.round(weighted),
    strong,
    balanced,
    weak,
    total,
  };
}

export function buildYouTubeChapters(report: StructuredAnalysisReport): string {
  const source =
    report.scenes && report.scenes.length > 0
      ? report.scenes.map((s) => ({ seconds: s.startSeconds, timestamp: s.startTime, title: s.title }))
      : [...report.timeline]
          .sort((a, b) => a.seconds - b.seconds)
          .map((t) => ({ seconds: t.seconds, timestamp: t.timestamp, title: t.title || t.phase || "بخش" }));

  if (source.length === 0) return "";
  source.sort((a, b) => a.seconds - b.seconds);

  const lines: string[] = [];
  if (source[0].seconds > 0) {
    lines.push("00:00 شروع و مقدمه");
  }
  const seen = new Set<number>(source[0].seconds > 0 ? [0] : []);
  for (const item of source) {
    if (seen.has(item.seconds)) continue;
    seen.add(item.seconds);
    lines.push(`${item.timestamp} ${item.title.trim() || "بخش"}`);
  }
  return lines.join("\n");
}

function toSrtTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
}

export function buildSrtMarkersExport(entry: SavedAnalysis): string {
  if (entry.report.kind !== "structured") return "";
  const cues: Array<{ seconds: number; text: string }> = [];

  if (entry.report.scenes && entry.report.scenes.length > 0) {
    for (const sc of entry.report.scenes) {
      cues.push({
        seconds: sc.startSeconds,
        text: `[صحنه ${sc.index}] ${sc.title} — ${sc.pacingNote}`,
      });
    }
  } else {
    for (const beat of entry.report.timeline) {
      cues.push({
        seconds: beat.seconds,
        text: `[تایم‌لاین] ${beat.title}${beat.note ? ` — ${beat.note}` : ""}`,
      });
    }
  }

  for (const wk of entry.report.weaknesses) {
    cues.push({
      seconds: wk.seconds,
      text: `[نیاز به اصلاح] ${wk.title}: ${wk.suggestion || wk.detail}`,
    });
  }

  cues.sort((a, b) => a.seconds - b.seconds);

  return cues
    .map((cue, idx) => {
      const start = toSrtTime(cue.seconds);
      const nextSec = cues[idx + 1]?.seconds;
      const endSec =
        nextSec && nextSec > cue.seconds + 1
          ? Math.min(cue.seconds + 5, nextSec - 0.5)
          : cue.seconds + 4;
      return `${idx + 1}\n${start} --> ${toSrtTime(Math.ceil(endSec))}\n${cue.text}\n`;
    })
    .join("\n");
}
