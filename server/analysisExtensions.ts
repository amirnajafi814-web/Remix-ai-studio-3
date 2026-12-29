import { formatSeconds, parseTimestampToSeconds } from "../src/shared/youtube.ts";
import type {
  AudioAudit,
  ConfidenceLevel,
  DeepComparisonReport,
  EditingBlueprint,
  EvidenceBasis,
  HookRetentionAudit,
  PromptPack,
  SceneItem,
  StructuredAnalysisReport,
} from "../src/shared/youtube.ts";

export function normalizeConfidence(value: unknown): ConfidenceLevel {
  if (value === "بالا" || value === "متوسط" || value === "پایین") return value;
  return "متوسط";
}

export function normalizeBasis(value: unknown): EvidenceBasis {
  if (
    value === "مشاهده‌شده" ||
    value === "تخمین تحلیلی" ||
    value === "پیشنهاد اجرایی"
  ) {
    return value;
  }
  return "تخمین تحلیلی";
}

function normalizePriority(value: unknown): "فوری" | "مهم" | "پیشنهادی" {
  if (value === "فوری" || value === "مهم" || value === "پیشنهادی") return value;
  return "مهم";
}

function normalizeAssessment(value: unknown): "قوی" | "متعادل" | "نیازمند بهبود" {
  if (value === "قوی" || value === "متعادل" || value === "نیازمند بهبود") {
    return value;
  }
  return "متعادل";
}

function normTs(raw: unknown): { timestamp: string; seconds: number } {
  const sec = parseTimestampToSeconds(typeof raw === "string" ? raw : "00:00");
  return { timestamp: formatSeconds(sec), seconds: sec };
}

export const DEEP_FIELDS_SCHEMA = {
  scenes: {
    type: "array",
    description:
      "تقسیم ویدیو به صحنه‌ها و بخش‌های زمانی واقعی از ابتدا تا انتها (حداقل ۶ تا ۱۰ صحنه).",
    items: {
      type: "object",
      properties: {
        startTime: { type: "string" },
        endTime: { type: "string" },
        title: { type: "string" },
        visualEvents: { type: "string" },
        onScreenText: { type: "string" },
        audioCues: { type: "string" },
        pacingNote: { type: "string" },
        evidence: { type: "string" },
        confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
        basis: {
          type: "string",
          enum: ["مشاهده‌شده", "تخمین تحلیلی", "پیشنهاد اجرایی"],
        },
      },
      required: [
        "startTime",
        "endTime",
        "title",
        "visualEvents",
        "onScreenText",
        "audioCues",
        "pacingNote",
        "evidence",
        "confidence",
        "basis",
      ],
    },
  },
  hookAudit: {
    type: "object",
    description: "تحلیل تخصصی قلاب، سه ثانیه اول و نگه‌داشت مخاطب.",
    properties: {
      firstThreeSecondsAssessment: {
        type: "string",
        enum: ["قوی", "متعادل", "نیازمند بهبود"],
      },
      firstThreeSecondsDetail: { type: "string" },
      mainHookTimestamp: { type: "string" },
      mainHookDescription: { type: "string" },
      retentionTriggers: { type: "array", items: { type: "string" } },
      dropOffRisks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            timestamp: { type: "string" },
            type: { type: "string", enum: ["خطر خروج", "کندی/تکرار", "کم‌اثر"] },
            reason: { type: "string" },
            fix: { type: "string" },
            priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
          },
          required: ["timestamp", "type", "reason", "fix", "priority"],
        },
      },
      introRecommendation: { type: "string" },
      midRecommendation: { type: "string" },
      outroRecommendation: { type: "string" },
      confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
    },
    required: [
      "firstThreeSecondsAssessment",
      "firstThreeSecondsDetail",
      "mainHookTimestamp",
      "mainHookDescription",
      "retentionTriggers",
      "dropOffRisks",
      "introRecommendation",
      "midRecommendation",
      "outroRecommendation",
      "confidence",
    ],
  },
  audioAudit: {
    type: "object",
    description: "تحلیل تخصصی صدا، موسیقی، افکت صوتی، سکوت و هماهنگی با تصویر.",
    properties: {
      speechClarity: { type: "string" },
      loudnessAndClipping: { type: "string" },
      noiseAndIssues: { type: "string" },
      musicBeatSync: { type: "string" },
      segments: {
        type: "array",
        items: {
          type: "object",
          properties: {
            startTime: { type: "string" },
            endTime: { type: "string" },
            elementType: {
              type: "string",
              enum: ["گفتار", "موسیقی", "افکت صوتی", "سکوت"],
            },
            description: { type: "string" },
            syncNote: { type: "string" },
            confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
          },
          required: [
            "startTime",
            "endTime",
            "elementType",
            "description",
            "syncNote",
            "confidence",
          ],
        },
      },
      suggestedSfxOrPauses: {
        type: "array",
        items: {
          type: "object",
          properties: {
            timestamp: { type: "string" },
            suggestion: { type: "string" },
          },
          required: ["timestamp", "suggestion"],
        },
      },
      mixRecommendation: { type: "string" },
      confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
    },
    required: [
      "speechClarity",
      "loudnessAndClipping",
      "noiseAndIssues",
      "musicBeatSync",
      "segments",
      "suggestedSfxOrPauses",
      "mixRecommendation",
      "confidence",
    ],
  },
};

export function parseScenes(raw: unknown): SceneItem[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw.map((sc: Record<string, unknown>, idx: number) => {
    const start = normTs(sc.startTime);
    const end = normTs(sc.endTime);
    return {
      index: idx + 1,
      startTime: start.timestamp,
      endTime: end.seconds >= start.seconds ? end.timestamp : formatSeconds(start.seconds + 10),
      startSeconds: start.seconds,
      endSeconds: Math.max(start.seconds, end.seconds),
      title: String(sc.title ?? `صحنه ${idx + 1}`),
      visualEvents: String(sc.visualEvents ?? ""),
      onScreenText: String(sc.onScreenText ?? ""),
      audioCues: String(sc.audioCues ?? ""),
      pacingNote: String(sc.pacingNote ?? ""),
      evidence: String(sc.evidence ?? ""),
      confidence: normalizeConfidence(sc.confidence),
      basis: normalizeBasis(sc.basis),
    };
  });
}

export function parseHookAudit(raw: unknown): HookRetentionAudit | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const h = raw as Record<string, unknown>;
  const hookTs = normTs(h.mainHookTimestamp);
  return {
    firstThreeSecondsAssessment: normalizeAssessment(h.firstThreeSecondsAssessment),
    firstThreeSecondsDetail: String(h.firstThreeSecondsDetail ?? ""),
    mainHookTimestamp: hookTs.timestamp,
    mainHookSeconds: hookTs.seconds,
    mainHookDescription: String(h.mainHookDescription ?? ""),
    retentionTriggers: Array.isArray(h.retentionTriggers)
      ? h.retentionTriggers.map((t) => String(t)).filter(Boolean)
      : [],
    dropOffRisks: Array.isArray(h.dropOffRisks)
      ? h.dropOffRisks.map((r: Record<string, unknown>) => {
          const ts = normTs(r.timestamp);
          const typeVal = r.type;
          const type =
            typeVal === "خطر خروج" || typeVal === "کندی/تکرار" || typeVal === "کم‌اثر"
              ? typeVal
              : "کندی/تکرار";
          return {
            timestamp: ts.timestamp,
            seconds: ts.seconds,
            type,
            reason: String(r.reason ?? ""),
            fix: String(r.fix ?? ""),
            priority: normalizePriority(r.priority),
          };
        })
      : [],
    introRecommendation: String(h.introRecommendation ?? ""),
    midRecommendation: String(h.midRecommendation ?? ""),
    outroRecommendation: String(h.outroRecommendation ?? ""),
    confidence: normalizeConfidence(h.confidence),
  };
}

export function parseAudioAudit(raw: unknown): AudioAudit | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const a = raw as Record<string, unknown>;
  return {
    speechClarity: String(a.speechClarity ?? ""),
    loudnessAndClipping: String(a.loudnessAndClipping ?? ""),
    noiseAndIssues: String(a.noiseAndIssues ?? ""),
    musicBeatSync: String(a.musicBeatSync ?? ""),
    segments: Array.isArray(a.segments)
      ? a.segments.map((seg: Record<string, unknown>) => {
          const s = normTs(seg.startTime);
          const e = normTs(seg.endTime);
          const el = seg.elementType;
          const elementType =
            el === "گفتار" || el === "موسیقی" || el === "افکت صوتی" || el === "سکوت"
              ? el
              : "گفتار";
          return {
            startTime: s.timestamp,
            endTime: e.seconds >= s.seconds ? e.timestamp : formatSeconds(s.seconds + 5),
            startSeconds: s.seconds,
            endSeconds: Math.max(s.seconds, e.seconds),
            elementType,
            description: String(seg.description ?? ""),
            syncNote: String(seg.syncNote ?? ""),
            confidence: normalizeConfidence(seg.confidence),
          };
        })
      : [],
    suggestedSfxOrPauses: Array.isArray(a.suggestedSfxOrPauses)
      ? a.suggestedSfxOrPauses.map((x: Record<string, unknown>) => {
          const ts = normTs(x.timestamp);
          return {
            timestamp: ts.timestamp,
            seconds: ts.seconds,
            suggestion: String(x.suggestion ?? ""),
          };
        })
      : [],
    mixRecommendation: String(a.mixRecommendation ?? ""),
    confidence: normalizeConfidence(a.confidence),
  };
}

export const BLUEPRINT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    overallDirection: { type: "string" },
    musicProfile: { type: "string" },
    scenes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          order: { type: "integer" },
          timeRange: { type: "string" },
          purpose: { type: "string" },
          cutsAndFraming: { type: "string" },
          zoomsAndTransitions: { type: "string" },
          textAndGraphics: { type: "string" },
          brollAndMemes: { type: "string" },
          sfxAndAudio: { type: "string" },
          musicAndPacing: { type: "string" },
          instruction: { type: "string" },
          expectedResult: { type: "string" },
          priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
          dependsOn: { type: "string" },
        },
        required: [
          "order",
          "timeRange",
          "purpose",
          "cutsAndFraming",
          "zoomsAndTransitions",
          "textAndGraphics",
          "brollAndMemes",
          "sfxAndAudio",
          "musicAndPacing",
          "instruction",
          "expectedResult",
          "priority",
          "dependsOn",
        ],
      },
    },
    executionOrder: { type: "array", items: { type: "string" } },
    assumptionsAndLimits: { type: "string" },
  },
  required: [
    "title",
    "overallDirection",
    "musicProfile",
    "scenes",
    "executionOrder",
    "assumptionsAndLimits",
  ],
};

export function parseBlueprint(rawJson: string): EditingBlueprint {
  const parsed = safeParseJsonObject(rawJson);
  return {
    generatedAt: new Date().toISOString(),
    title: String(parsed.title ?? "نقشه اجرایی تدوین"),
    overallDirection: String(parsed.overallDirection ?? ""),
    musicProfile: String(parsed.musicProfile ?? ""),
    scenes: Array.isArray(parsed.scenes)
      ? parsed.scenes.map((sc: Record<string, unknown>, idx: number) => ({
          order: Number(sc.order) || idx + 1,
          timeRange: String(sc.timeRange ?? "00:00 تا 00:15"),
          purpose: String(sc.purpose ?? ""),
          cutsAndFraming: String(sc.cutsAndFraming ?? ""),
          zoomsAndTransitions: String(sc.zoomsAndTransitions ?? ""),
          textAndGraphics: String(sc.textAndGraphics ?? ""),
          brollAndMemes: String(sc.brollAndMemes ?? ""),
          sfxAndAudio: String(sc.sfxAndAudio ?? ""),
          musicAndPacing: String(sc.musicAndPacing ?? ""),
          instruction: String(sc.instruction ?? ""),
          expectedResult: String(sc.expectedResult ?? ""),
          priority: normalizePriority(sc.priority),
          dependsOn: String(sc.dependsOn ?? "بدون وابستگی"),
        }))
      : [],
    executionOrder: Array.isArray(parsed.executionOrder)
      ? parsed.executionOrder.map((x) => String(x)).filter(Boolean)
      : [],
    assumptionsAndLimits: String(parsed.assumptionsAndLimits ?? ""),
  };
}

export const PROMPT_PACK_SCHEMA = {
  type: "object",
  properties: {
    styleMasterPrompt: { type: "string" },
    sceneByScenePrompt: { type: "string" },
    brollImagePrompts: { type: "string" },
    editingAudioBrief: { type: "string" },
    avoidMistakesList: { type: "string" },
    structuredSpecJson: { type: "string" },
    basedOnEvidenceNote: { type: "string" },
  },
  required: [
    "styleMasterPrompt",
    "sceneByScenePrompt",
    "brollImagePrompts",
    "editingAudioBrief",
    "avoidMistakesList",
    "structuredSpecJson",
    "basedOnEvidenceNote",
  ],
};

export function parsePromptPack(rawJson: string): PromptPack {
  const parsed = safeParseJsonObject(rawJson);
  return {
    generatedAt: new Date().toISOString(),
    styleMasterPrompt: String(parsed.styleMasterPrompt ?? ""),
    sceneByScenePrompt: String(parsed.sceneByScenePrompt ?? ""),
    brollImagePrompts: String(parsed.brollImagePrompts ?? ""),
    editingAudioBrief: String(parsed.editingAudioBrief ?? ""),
    avoidMistakesList: String(parsed.avoidMistakesList ?? ""),
    structuredSpecJson: String(parsed.structuredSpecJson ?? "{}"),
    basedOnEvidenceNote: String(parsed.basedOnEvidenceNote ?? ""),
  };
}

export const COMPARE_SCHEMA = {
  type: "object",
  properties: {
    executiveSummary: { type: "string" },
    criteria: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string" },
          title: { type: "string" },
          winnerLabel: { type: "string" },
          summary: { type: "string" },
          evidence: {
            type: "array",
            items: {
              type: "object",
              properties: {
                videoTitle: { type: "string" },
                observation: { type: "string" },
              },
              required: ["videoTitle", "observation"],
            },
          },
        },
        required: ["key", "title", "winnerLabel", "summary", "evidence"],
      },
    },
    styleDifferences: { type: "string" },
    recommendations: { type: "array", items: { type: "string" } },
    limitationsNote: { type: "string" },
  },
  required: [
    "executiveSummary",
    "criteria",
    "styleDifferences",
    "recommendations",
    "limitationsNote",
  ],
};

export function parseDeepComparison(
  rawJson: string,
  videoIds: string[],
  videoTitles: string[]
): DeepComparisonReport {
  const parsed = safeParseJsonObject(rawJson);
  return {
    generatedAt: new Date().toISOString(),
    videoIds,
    videoTitles,
    executiveSummary: String(parsed.executiveSummary ?? ""),
    criteria: Array.isArray(parsed.criteria)
      ? parsed.criteria.map((c: Record<string, unknown>, idx: number) => ({
          key: String(c.key ?? `crit_${idx}`),
          title: String(c.title ?? `معیار ${idx + 1}`),
          winnerLabel: String(c.winnerLabel ?? "مساوی / بدون برتری قطعی"),
          summary: String(c.summary ?? ""),
          evidence: Array.isArray(c.evidence)
            ? c.evidence.map((e: Record<string, unknown>) => ({
                videoTitle: String(e.videoTitle ?? ""),
                observation: String(e.observation ?? ""),
              }))
            : [],
        }))
      : [],
    styleDifferences: String(parsed.styleDifferences ?? ""),
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.map((r) => String(r)).filter(Boolean)
      : [],
    limitationsNote: String(parsed.limitationsNote ?? ""),
  };
}

export function safeParseJsonObject(rawJson: string): Record<string, any> {
  try {
    return JSON.parse(rawJson);
  } catch {
    const match = rawJson.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("پاسخ ساختاریافته دریافت‌شده قابل پردازش نبود.");
    }
    return JSON.parse(match[0]);
  }
}

export function summarizeReportForSynthesis(
  title: string,
  report: StructuredAnalysisReport
): string {
  const safeStr = (v: unknown, max: number) =>
    typeof v === "string" ? v.slice(0, max) : "";
  const safeArr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

  const compact = {
    title,
    genre: report.videoGenre ?? "",
    duration: report.estimatedDurationLabel ?? "",
    summary: safeStr(report.summary, 700),
    overallImpression: safeStr(report.overallImpression, 500),
    hookAnalysis: report.hookAnalysis ?? "",
    hookAudit: report.hookAudit
      ? {
          first3s: report.hookAudit.firstThreeSecondsAssessment ?? "",
          detail: report.hookAudit.firstThreeSecondsDetail ?? "",
          mainHook: `${report.hookAudit.mainHookTimestamp ?? ""} - ${report.hookAudit.mainHookDescription ?? ""}`,
          dropOffRisks: safeArr(report.hookAudit.dropOffRisks).slice(0, 6),
        }
      : undefined,
    scenes: Array.isArray(report.scenes)
      ? report.scenes.slice(0, 12).map((s) => ({
          time: `${s.startTime ?? ""}-${s.endTime ?? ""}`,
          title: s.title ?? "",
          visual: safeStr(s.visualEvents, 180),
          text: safeStr(s.onScreenText, 120),
          audio: safeStr(s.audioCues, 140),
          pacing: safeStr(s.pacingNote, 120),
        }))
      : undefined,
    audioAudit: report.audioAudit
      ? {
          speechClarity: report.audioAudit.speechClarity ?? "",
          loudness: report.audioAudit.loudnessAndClipping ?? "",
          noise: report.audioAudit.noiseAndIssues ?? "",
          sync: report.audioAudit.musicBeatSync ?? "",
          mix: report.audioAudit.mixRecommendation ?? "",
        }
      : undefined,
    categories: safeArr<StructuredAnalysisReport["categories"][number]>(report.categories)
      .slice(0, 12)
      .map((c) => ({
        key: c.key ?? "",
        title: c.title ?? "",
        assessment: c.assessment ?? "",
        analysis: safeStr(c.analysis, 320),
        examples: safeArr(c.examples).slice(0, 2),
      })),
    strengths: safeArr(report.strengths).slice(0, 6),
    weaknesses: safeArr(report.weaknesses).slice(0, 6),
    timeline: safeArr(report.timeline).slice(0, 14),
    actionPlan: safeArr(report.actionPlan).slice(0, 6),
    limitationsNote: report.limitationsNote ?? "",
  };
  return JSON.stringify(compact);
}
