import express from "express";
import fs from "fs";
import os from "os";
import path from "path";
import { pipeline } from "stream/promises";
import { GoogleGenAI } from "@google/genai";
import {
  canonicalYouTubeUrl,
  extractTimestampsFromText,
  extractYouTubeVideoId,
  formatSeconds,
  parseTimestampToSeconds,
} from "../src/shared/youtube.ts";
import type {
  AnalysisMode,
  CraftAssessment,
  CustomAnalysisReport,
  StructuredAnalysisReport,
  VideoMetadata,
} from "../src/shared/youtube.ts";
import {
  BLUEPRINT_SCHEMA,
  COMPARE_SCHEMA,
  DEEP_FIELDS_SCHEMA,
  PROMPT_PACK_SCHEMA,
  normalizeBasis,
  normalizeConfidence,
  parseAudioAudit,
  parseBlueprint,
  parseDeepComparison,
  parseHookAudit,
  parsePromptPack,
  parseScenes,
  safeParseJsonObject,
  summarizeReportForSynthesis,
} from "./analysisExtensions.ts";
import {
  DISSECTION_SYSTEM_INSTRUCTION,
  buildDissectionPrompt,
  parseDissectionPayload,
} from "./dissectionEngine.ts";
import type { DissectionTargetOptions } from "../src/shared/dissection.ts";
import { registerTadvinBinExtendedRoutes } from "./tadvinbinExtendedRoutes.ts";

export const TADVINBIN_MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

export type ThinkingLevel = "minimal" | "low" | "medium" | "high";

export interface ModelCandidate {
  model: string;
  thinkingLevel: ThinkingLevel;
}

// Verified active models for multimodal YouTube URLs & deep Persian editing reasoning
export const MULTIMODAL_MODEL_CANDIDATES: ModelCandidate[] = [
  { model: "gemini-3.5-flash-lite", thinkingLevel: "low" },
  { model: "gemini-helium", thinkingLevel: "low" },
];

export const STUDIO_REASONING_CANDIDATES: ModelCandidate[] = [
  { model: "gemini-helium", thinkingLevel: "medium" },
  { model: "gemini-3.5-flash-lite", thinkingLevel: "low" },
];

export const STUDIO_FAST_CANDIDATES: ModelCandidate[] = [
  { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal" },
  { model: "gemini-helium", thinkingLevel: "low" },
];

const STRUCTURED_REPORT_SCHEMA = {
  type: "object",
  properties: {
    videoGenre: {
      type: "string",
      description: "نوع و سبک محتوای ویدیو به فارسی (مثلاً گیمینگ فوتبالی / کریرمود).",
    },
    estimatedDurationLabel: {
      type: "string",
      description: "مدت تقریبی ویدیو به صورت MM:SS یا HH:MM:SS.",
    },
    summary: {
      type: "string",
      description: "خلاصه دقیق و مستند از محتوای اصلی ویدیو یا بازه بررسی‌شده به فارسی.",
    },
    overallImpression: {
      type: "string",
      description: "جمع‌بندی حرفه‌ای و منصفانه از سطح تدوین و کیفیت ارائه ویدیو به فارسی.",
    },
    hookAnalysis: {
      type: "object",
      properties: {
        timestamp: { type: "string", description: "تایم‌کد شروع یا اوج قلاب (مثلاً 00:05)." },
        assessment: { type: "string", enum: ["قوی", "متعادل", "نیازمند بهبود"] },
        detail: { type: "string", description: "بررسی دقیق شروع ویدیو، قلاب اول و نگه داشتن مخاطب." },
      },
      required: ["timestamp", "assessment", "detail"],
    },
    categories: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string" },
          title: { type: "string" },
          assessment: { type: "string", enum: ["قوی", "متعادل", "نیازمند بهبود"] },
          analysis: { type: "string", description: "تحلیل فنی، دقیق و موشکافانه این محور به فارسی." },
          examples: {
            type: "array",
            items: {
              type: "object",
              properties: {
                timestamp: { type: "string", description: "تایم‌کد دقیق MM:SS یا HH:MM:SS." },
                observation: { type: "string", description: "مثال عینی از همین لحظه ویدیو." },
                confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
                basis: {
                  type: "string",
                  enum: ["مشاهده‌شده", "تخمین تحلیلی", "پیشنهاد اجرایی"],
                },
              },
              required: ["timestamp", "observation", "confidence", "basis"],
            },
          },
        },
        required: ["key", "title", "assessment", "analysis", "examples"],
      },
    },
    strengths: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          detail: { type: "string" },
          timestamp: { type: "string" },
        },
        required: ["title", "detail", "timestamp"],
      },
    },
    weaknesses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          detail: { type: "string" },
          suggestion: { type: "string" },
          timestamp: { type: "string" },
          priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
        },
        required: ["title", "detail", "suggestion", "timestamp", "priority"],
      },
    },
    timeline: {
      type: "array",
      items: {
        type: "object",
        properties: {
          timestamp: { type: "string" },
          phase: { type: "string" },
          title: { type: "string" },
          note: { type: "string" },
        },
        required: ["timestamp", "phase", "title", "note"],
      },
    },
    actionPlan: {
      type: "array",
      items: {
        type: "object",
        properties: {
          priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
          title: { type: "string" },
          detail: { type: "string" },
        },
        required: ["priority", "title", "detail"],
      },
    },
    ...DEEP_FIELDS_SCHEMA,
    limitationsNote: {
      type: "string",
      description: "اگر جزئیاتی محدودیت داشت صادقانه بنویس، وگرنه رشته خالی بگذار.",
    },
  },
  required: [
    "videoGenre",
    "estimatedDurationLabel",
    "summary",
    "overallImpression",
    "hookAnalysis",
    "categories",
    "strengths",
    "weaknesses",
    "timeline",
    "actionPlan",
    "scenes",
    "hookAudit",
    "audioAudit",
    "limitationsNote",
  ],
};

function normalizeAssessment(value: unknown): CraftAssessment {
  if (value === "قوی" || value === "متعادل" || value === "نیازمند بهبود") {
    return value;
  }
  return "متعادل";
}

function normalizePriority(value: unknown): "فوری" | "مهم" | "پیشنهادی" {
  if (value === "فوری" || value === "مهم" || value === "پیشنهادی") {
    return value;
  }
  return "مهم";
}

function normalizeTimestamp(raw: unknown): { timestamp: string; seconds: number } {
  const str = typeof raw === "string" ? raw : "00:00";
  const seconds = parseTimestampToSeconds(str);
  return { timestamp: formatSeconds(seconds), seconds };
}

function cleanRangeString(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!/^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(trimmed)) return "";
  return formatSeconds(parseTimestampToSeconds(trimmed));
}

function buildSegmentLabel(startTime: string, endTime: string): string | undefined {
  if (startTime && endTime) return `${startTime} تا ${endTime}`;
  if (startTime) return `از ${startTime} به بعد`;
  if (endTime) return `تا ${endTime}`;
  return undefined;
}

function buildSystemInstruction(mode: AnalysisMode): string {
  const base = [
    "تو یک تدوینگر ارشد یوتیوب، کارشناس ریتم بصری، رنگ و نور و میکس صدا هستی.",
    "همیشه به زبان فارسی روان، دقیق، کاربردی و حرفه‌ای پاسخ بده.",
    "فقط بر اساس آنچه واقعاً در تصویر و صدای این ویدیو دیده و شنیده می‌شود تحلیل کن.",
    "هرگز تایم‌کد، افکت، صحنه یا نقل‌قول ساختگی اضافه نکن. اگر جزئیاتی قابل تشخیص دقیق نیست، آن را صادقانه در فیلد limitationsNote ذکر کن.",
    "تایم‌کدها را دقیقاً با فرمت استاندارد انگلیسی MM:SS یا HH:MM:SS بنویس (مثلاً 01:24).",
    "بسیار مهم: مثال‌ها و تایم‌کدها را فقط از ابتدای ویدیو نگیر؛ باید بخش‌های مختلف ویدیو (شروع، یک‌چهارم اول، میانه، یک‌چهارم آخر، لحظات اوج و پایان) را پوشش بدهی.",
  ];
  if (mode === "editing_review") {
    base.push(
      "تمرکز اصلی روی بازرسی عمیق ۱۲ محور تخصصی است و برای هر محور ۳ مثال واقعی با تایم‌کد از بخش‌های مختلف ویدیو بیاور."
    );
  } else if (mode === "timeline") {
    base.push(
      "ساختار زمانی کل ویدیو و نقاط اوج/افت ریتم را دقیق دسته‌بندی کن و حداقل ۱۰ تا ۱۴ نقطه مهم از ابتدا تا انتهای ویدیو را در timeline بیاور."
    );
  } else if (mode === "summary") {
    base.push(
      "تحلیل را فشرده، مستقیم و خواندنی نگه دار و مهم‌ترین لحظات و نقاط قوت و ضعف کلیدی ویدیو را با تایم‌کد مشخص کن."
    );
  }
  return base.join("\n");
}

function buildAnalysisPrompt(
  mode: Exclude<AnalysisMode, "custom">,
  focusPrompt: string,
  startTime: string,
  endTime: string
): string {
  const rangeLabel = buildSegmentLabel(startTime, endTime);
  const rangeClause = rangeLabel
    ? `\nبازه زمانی هدف برای بررسی دقیق‌تر: ${rangeLabel}. تمرکز اصلی تحلیل و مثال‌هایت را روی همین بازه زمانی بگذار.\n`
    : "\nمثال‌ها را حتماً از بخش‌های پراکنده کل ویدیو (شروع، میانه، لحظات کلیدی و پایان) انتخاب کن.\n";
  const focusClause = focusPrompt.trim() ? `\nتوجه ویژه کاربر: ${focusPrompt.trim()}\n` : "";

  if (mode === "editing_review") {
    return `این ویدیو را مستقیماً تماشا کن و از نظر فنی و هنری با حداکثر جزئیات بررسی و نقد کن.
تمام ۱۲ محور زیر را دقیقاً به همین ترتیب در آرایه categories قرار بده:
1. key: "editing", title: "تدوین و کات‌ها"
2. key: "effects", title: "افکت‌ها و جلوه‌های بصری"
3. key: "transitions", title: "ترنزیشن‌ها"
4. key: "zooms", title: "زوم‌ها و کادربندی"
5. key: "audio_mix", title: "میکس و بالانس صدا"
6. key: "sfx_music", title: "افکت صوتی و موزیک"
7. key: "pacing", title: "ریتم و پیسینگ"
8. key: "visuals", title: "جذابیت بصری و نور/رنگ"
9. key: "graphics", title: "متن، زیرنویس و گرافیک"
10. key: "hook_retention", title: "قلاب شروع و ریتنشن"
11. key: "storytelling", title: "داستان‌پردازی و ساختار"
12. key: "outro_cta", title: "پایان و دعوت به اقدام"

الزامات پوشش عمیق:
- برای هر محور تحلیل فنی دقیق + ۲ تا ۳ مثال واقعی با تایم‌کد از بخش‌های مختلف ویدیو، میزان اطمینان (بالا/متوسط/پایین) و نوع مبنا (مشاهده‌شده / تخمین تحلیلی / پیشنهاد اجرایی) بیاور.
- در scenes ویدیو را به ۶ تا ۱۰ صحنه و بخش زمانی تقسیم کن. هیچ متن یا افکتی را حدس نزن؛ اگر قابل تشخیص نیست بنویس «مشخص نشد».
- در hookAudit دقیقاً سه ثانیه اول، زمان قلاب اصلی، عوامل حفظ مخاطب، نقاط خطر خروج مخاطب و پیشنهاد اصلاح شروع، میانه و پایان را بنویس.
- در audioAudit گفتار، موسیقی پس‌زمینه، افکت‌های صوتی و سکوت‌ها را با زمان ورود و خروج، هماهنگی ضرب موسیقی با کات‌ها و پیشنهاد میکس بررسی کن.
- در strengths حداقل ۵ نقطه قوت واقعی و در weaknesses حداقل ۵ نقطه ضعف واقعی با تایم‌کد، اولویت و راهکار اجرایی بنویس.
- در timeline بین ۱۰ تا ۱۴ نقطه کلیدی از کل ویدیو ثبت کن.
- در actionPlan بین ۴ تا ۶ اقدام اولویت‌بندی‌شده بنویس.${rangeClause}${focusClause}`;
  }

  if (mode === "timeline") {
    return `این ویدیو را به شکل زمانی و ساختاری از ابتدا تا انتها بررسی کن.
تمرکز ویژه روی فصل‌بندی، تقسیم صحنه‌ها (scenes)، ضرب‌آهنگ، تحلیل قلاب و نقاط خروج (hookAudit) و هماهنگی صدا و موسیقی (audioAudit) داشته باش.
در categories محورهای «قلاب و مقدمه»، «ضرب‌آهنگ بخش اول»، «میانه ویدیو و تنوع بصری»، «نقاط اوج و درگیری مخاطب» و «جمع‌بندی و پایان» را تحلیل کن.
timeline را با ۱۰ تا ۱۴ نقطه واقعی و scenes را با ۶ تا ۱۰ صحنه از ابتدا تا انتهای ویدیو پر کن.${rangeClause}${focusClause}`;
  }

  return `یک جمع‌بندی سریع، دقیق و کاربردی از این ویدیو ارائه بده.
محتوای ویدیو، سبک تدوین، ارزیابی قلاب و سه ثانیه اول (hookAudit)، نمای کلی صحنه‌های مهم (scenes با حداقل ۴ تا ۶ صحنه)، نکات اصلی صدا (audioAudit) و نقاط قوت و ضعف کلیدی با تایم‌کد را مشخص کن.
در categories چهار محور «محتوا و روایت»، «کیفیت تدوین و ریتم»، «صدا، افکت و موزیک» و «جذابیت بصری و گرافیک» را قرار بده.${rangeClause}${focusClause}`;
}

export function isRetryableModelError(err: unknown): boolean {
  const errObj = err as { status?: number; message?: string };
  const status = typeof errObj?.status === "number" ? errObj.status : 0;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const lower = msg.toLowerCase();
  return (
    lower.includes("429") ||
    lower.includes("500") ||
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("resource_exhausted") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("unavailable") ||
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("socket hang up") ||
    lower.includes("not found")
  );
}

export async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: {
    system_instruction?: string;
    input: unknown;
    response_format?: Record<string, unknown>;
    candidates?: ModelCandidate[];
    timeoutMs?: number;
    label?: string;
  }
) {
  const candidates = params.candidates ?? MULTIMODAL_MODEL_CANDIDATES;
  const timeoutMs = params.timeoutMs ?? 80_000;
  const label = params.label ?? "ai";
  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const hasFallback = i < candidates.length - 1;
    // Cap first-attempt timeout when a fallback model exists so users never wait 160s on a stalled model
    const attemptTimeoutMs = hasFallback ? Math.min(timeoutMs, 32_000) : timeoutMs;
    for (let attempt = 0; attempt < 2; attempt++) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const callPromise = ai.interactions.create({
          model: candidate.model,
          system_instruction: params.system_instruction,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          input: params.input as any,
          store: false,
          generation_config: {
            thinking_level: candidate.thinkingLevel,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ...(params.response_format ? { response_format: params.response_format as any } : {}),
        });
        const interaction = await Promise.race([
          callPromise,
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error("timeout") as Error & { status?: number };
              err.status = 504;
              reject(err);
            }, attemptTimeoutMs);
          }),
        ]);
        if (timer) clearTimeout(timer);
        return { interaction, model: candidate.model };
      } catch (err) {
        if (timer) clearTimeout(timer);
        lastError = err;
        const retryable = isRetryableModelError(err);
        const errMsg = err instanceof Error ? err.message : String(err ?? "");
        const errStatus = (err as { status?: number })?.status;
        const isModelUnavailable =
          errStatus === 404 || /not[_\s-]?found|does not exist|unsupported model/i.test(errMsg);
        const isTimeout = errStatus === 504 || /timeout|timed out/i.test(errMsg);
        const isRateLimit = errStatus === 429 || /429|resource_exhausted|quota/i.test(errMsg);
        console.warn(`[AI:${label}] ${candidate.model} attempt ${attempt + 1}/2 failed`, {
          retryable,
          isModelUnavailable,
          isTimeout,
          isRateLimit,
          message: errMsg.slice(0, 180),
        });
        if (!retryable) throw err;
        // Immediately switch to next candidate on missing model, rate limit, or timeout when fallback exists
        if (isModelUnavailable || (hasFallback && (isRateLimit || isTimeout))) break;
        const waitMs = 350 * Math.pow(2, attempt) + Math.floor(Math.random() * 140);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastError ?? new Error("خطا در ارتباط با سرویس هوش مصنوعی.");
}

function parseStructuredReport(
  rawJson: string,
  mode: Exclude<AnalysisMode, "custom">,
  segmentLabel?: string
): StructuredAnalysisReport {
  const parsed = safeParseJsonObject(rawJson);
  const hookObj = (parsed.hookAnalysis ?? {}) as Record<string, unknown>;
  const hookTs = normalizeTimestamp(hookObj.timestamp);

  return {
    kind: "structured",
    mode,
    segmentLabel,
    videoGenre: String(parsed.videoGenre ?? "ویدیوی عمومی").trim() || "ویدیوی عمومی",
    estimatedDurationLabel: String(parsed.estimatedDurationLabel ?? "").trim(),
    summary: String(parsed.summary ?? "").trim(),
    overallImpression: String(parsed.overallImpression ?? "").trim(),
    hookAnalysis: {
      timestamp: hookTs.timestamp,
      seconds: hookTs.seconds,
      assessment: normalizeAssessment(hookObj.assessment),
      detail: String(hookObj.detail ?? "").trim(),
    },
    categories: Array.isArray(parsed.categories)
      ? parsed.categories.map((cat: Record<string, unknown>, idx: number) => ({
          key: String(cat.key ?? `cat_${idx}`),
          title: String(cat.title ?? `محور ${idx + 1}`),
          assessment: normalizeAssessment(cat.assessment),
          analysis: String(cat.analysis ?? ""),
          examples: Array.isArray(cat.examples)
            ? cat.examples.map((ex: Record<string, unknown>) => {
                const ts = normalizeTimestamp(ex.timestamp);
                return {
                  timestamp: ts.timestamp,
                  seconds: ts.seconds,
                  observation: String(ex.observation ?? ""),
                  confidence: normalizeConfidence(ex.confidence),
                  basis: normalizeBasis(ex.basis),
                };
              })
            : [],
        }))
      : [],
    strengths: Array.isArray(parsed.strengths)
      ? parsed.strengths.map((s: Record<string, unknown>) => {
          const ts = normalizeTimestamp(s.timestamp);
          return {
            title: String(s.title ?? ""),
            detail: String(s.detail ?? ""),
            timestamp: ts.timestamp,
            seconds: ts.seconds,
          };
        })
      : [],
    weaknesses: Array.isArray(parsed.weaknesses)
      ? parsed.weaknesses.map((w: Record<string, unknown>) => {
          const ts = normalizeTimestamp(w.timestamp);
          return {
            title: String(w.title ?? ""),
            detail: String(w.detail ?? ""),
            suggestion: String(w.suggestion ?? ""),
            timestamp: ts.timestamp,
            seconds: ts.seconds,
            priority: normalizePriority(w.priority),
          };
        })
      : [],
    timeline: Array.isArray(parsed.timeline)
      ? parsed.timeline
          .map((t: Record<string, unknown>) => {
            const ts = normalizeTimestamp(t.timestamp);
            return {
              timestamp: ts.timestamp,
              seconds: ts.seconds,
              phase: String(t.phase ?? ""),
              title: String(t.title ?? ""),
              note: String(t.note ?? ""),
            };
          })
          .sort((a: { seconds: number }, b: { seconds: number }) => a.seconds - b.seconds)
      : [],
    actionPlan: Array.isArray(parsed.actionPlan)
      ? parsed.actionPlan.map((a: Record<string, unknown>) => ({
          priority: normalizePriority(a.priority),
          title: String(a.title ?? ""),
          detail: String(a.detail ?? ""),
        }))
      : [],
    scenes: parseScenes(parsed.scenes),
    hookAudit: parseHookAudit(parsed.hookAudit),
    audioAudit: parseAudioAudit(parsed.audioAudit),
    limitationsNote: String(parsed.limitationsNote ?? "").trim(),
  };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  if (lower.includes("api_key_invalid") || lower.includes("api key not valid")) {
    return {
      status: 400,
      message: "کلید API معتبر نیست. لطفاً تنظیمات کلید را در بخش Settings > Secrets بررسی کنید.",
    };
  }
  if (lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message:
        "دسترسی به سرویس تحلیل رد شد (403). لطفاً وضعیت کلید را در بخش Settings > Secrets بررسی کنید.",
    };
  }
  if (
    lower.includes("resource_exhausted") ||
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      status: 429,
      message:
        "سهمیه روزانه سرویس تحلیل موقتاً پر شده است (429). کمی بعد دوباره تلاش کنید یا پلن کلید را در Settings > Secrets بررسی کنید.",
    };
  }
  if (lower.includes("503") || lower.includes("high demand") || lower.includes("overloaded")) {
    return {
      status: 503,
      message: "سرور تحلیل موقتاً شلوغ است (503). لطفاً چند لحظه بعد دوباره امتحان کنید.",
    };
  }
  if (
    lower.includes("private") ||
    lower.includes("unavailable") ||
    lower.includes("not found") ||
    lower.includes("cannot access") ||
    lower.includes("unsupported")
  ) {
    return {
      status: 422,
      message:
        "دسترسی مستقیم به این لینک ممکن نشد. لینک مستقیم یوتیوب فقط برای ویدیوهای «عمومی (Public)» فعال است. برای ویدیوهای خصوصی یا قبل از انتشار، از تب «آپلود فایل ویدیو» استفاده کنید.",
    };
  }
  return {
    status: 500,
    message: raw
      ? `خطا در تحلیل ویدیو: ${raw.slice(0, 240)}`
      : "خطای غیرمنتظره در ارتباط با سرویس تحلیل رخ داد.",
  };
}

async function fetchYouTubeMetadata(videoId: string): Promise<VideoMetadata> {
  const canonicalUrl = canonicalYouTubeUrl(videoId);
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(oembedUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return {
        videoId,
        canonicalUrl,
        title: `ویدیوی یوتیوب (${videoId})`,
        authorName: "کانال نامشخص",
        authorUrl: canonicalUrl,
        thumbnailUrl: fallbackThumb,
        fallbackUsed: true,
        sourceType: "youtube",
      };
    }
    const data = (await resp.json()) as {
      title?: string;
      author_name?: string;
      author_url?: string;
      thumbnail_url?: string;
    };
    return {
      videoId,
      canonicalUrl,
      title: data.title?.trim() || `ویدیوی یوتیوب (${videoId})`,
      authorName: data.author_name?.trim() || "کانال نامشخص",
      authorUrl: data.author_url?.trim() || canonicalUrl,
      thumbnailUrl: data.thumbnail_url?.trim() || fallbackThumb,
      fallbackUsed: false,
      sourceType: "youtube",
    };
  } catch {
    return {
      videoId,
      canonicalUrl,
      title: `ویدیوی یوتیوب (${videoId})`,
      authorName: "کانال نامشخص",
      authorUrl: canonicalUrl,
      thumbnailUrl: fallbackThumb,
      fallbackUsed: true,
      sourceType: "youtube",
    };
  }
}

const ALLOWED_VIDEO_MIMES = new Map<string, string>([
  ["video/mp4", ".mp4"],
  ["video/webm", ".webm"],
  ["video/quicktime", ".mov"],
  ["video/x-matroska", ".mkv"],
  ["video/mpeg", ".mpeg"],
]);

async function waitForGeminiFileActive(ai: GoogleGenAI, fileName: string, timeoutMs = 120000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const info = await ai.files.get({ name: fileName });
    if (info.state === "ACTIVE") return info;
    if (info.state === "FAILED") {
      throw new Error("پردازش فایل ویدیو در سرور با خطا مواجه شد. فرمت MP4 استاندارد را امتحان کنید.");
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error("زمان پردازش فایل ویدیو طولانی شد. لطفاً نسخه سبک‌تر (مثلاً 720p) را آپلود کنید.");
}

const rateBuckets = new Map<string, number[]>();
function checkRateLimit(req: express.Request, res: express.Response, limit = 25): boolean {
  const key = req.ip || "local";
  const now = Date.now();
  const windowMs = 60_000;
  if (rateBuckets.size > 150) {
    for (const [k, times] of rateBuckets) {
      const alive = times.filter((t) => now - t < windowMs);
      if (alive.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, alive);
    }
  }
  const recent = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    res.status(429).json({
      error: "تعداد درخواست‌ها در یک دقیقه گذشته زیاد بوده است. لطفاً چند لحظه صبر کنید.",
    });
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

function hasValidGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key !== "MY_GEMINI_API_KEY");
}

function respondMissingKey(res: express.Response) {
  res.status(500).json({
    error: "کلید سرویس تحلیل در محیط سرور تنظیم نشده است. لطفاً Settings > Secrets را بررسی کنید.",
  });
}

export function registerTadvinBinRoutes(app: express.Express, ai: GoogleGenAI) {
  app.post("/api/youtube/metadata", async (req, res) => {
    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: "لینک یوتیوب معتبر نیست." });
      return;
    }
    try {
      const metadata = await fetchYouTubeMetadata(videoId);
      res.json({ metadata });
    } catch {
      res.status(500).json({ error: "دریافت اطلاعات اولیه ویدیو ناموفق بود." });
    }
  });

  app.post("/api/youtube/analyze", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const modeInput = typeof req.body?.mode === "string" ? req.body.mode : "editing_review";
    const mode: AnalysisMode =
      modeInput === "editing_review" ||
      modeInput === "timeline" ||
      modeInput === "summary" ||
      modeInput === "custom"
        ? modeInput
        : "editing_review";
    const focusPrompt =
      typeof req.body?.focusPrompt === "string" ? req.body.focusPrompt.slice(0, 1800) : "";
    const startTime = cleanRangeString(req.body?.startTime);
    const endTime = cleanRangeString(req.body?.endTime);
    const segmentLabel = buildSegmentLabel(startTime, endTime);

    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: "لینک یوتیوب معتبر نیست. لطفاً لینک کامل ویدیو را وارد کنید." });
      return;
    }
    if (mode === "custom" && !focusPrompt.trim()) {
      res.status(400).json({ error: "لطفاً پرسش دلخواه خود را وارد کنید." });
      return;
    }

    const canonicalUrl = canonicalYouTubeUrl(videoId);
    try {
      const metadata = await fetchYouTubeMetadata(videoId);

      if (mode === "custom") {
        const rangeText = segmentLabel ? `\nبازه زمانی مدنظر: ${segmentLabel}` : "";
        const { interaction } = await createInteractionWithFallback(ai, {
          label: "tb-yt-custom",
          system_instruction: buildSystemInstruction("custom"),
          input: [
            { type: "video", uri: canonicalUrl },
            {
              type: "text",
              text: `${focusPrompt.trim()}${rangeText}\n\nپاسخ را کامل، مستند و به فارسی روان بنویس و تایم‌کدها را با فرمت MM:SS ذکر کن.`,
            },
          ],
        });
        const answer = (interaction.output_text ?? "").trim();
        if (!answer) throw new Error("پاسخ خالی از سرویس تحلیل دریافت شد.");
        const report: CustomAnalysisReport = {
          kind: "custom",
          mode: "custom",
          question: focusPrompt.trim(),
          answer,
          keyTimestamps: extractTimestampsFromText(answer),
        };
        res.json({ metadata, report });
        return;
      }

      const { interaction } = await createInteractionWithFallback(ai, {
        label: `tb-yt-${mode}`,
        system_instruction: buildSystemInstruction(mode),
        input: [
          { type: "video", uri: canonicalUrl },
          { type: "text", text: buildAnalysisPrompt(mode, focusPrompt, startTime, endTime) },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: STRUCTURED_REPORT_SCHEMA,
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("خروجی ساختاریافته‌ای از سرویس تحلیل دریافت نشد.");
      const report = parseStructuredReport(rawJson, mode, segmentLabel);
      res.json({ metadata, report });
    } catch (err) {
      console.error("[youtube/analyze] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/video/upload-raw", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const contentTypeHeader = String(req.headers["content-type"] || "video/mp4")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const ext = ALLOWED_VIDEO_MIMES.get(contentTypeHeader);
    if (!ext) {
      res.status(400).json({
        error: "فرمت ویدیو پشتیبانی نمی‌شود. لطفاً فایل MP4، WebM، MOV یا MKV ارسال کنید.",
      });
      return;
    }

    const contentLength = Number(req.headers["content-length"] || 0);
    if (contentLength > TADVINBIN_MAX_UPLOAD_BYTES) {
      res.status(413).json({
        error: "حجم فایل بیشتر از ۲۵۰ مگابایت است. لطفاً نسخه سبک‌تر (مثلاً 720p) خروجی بگیرید.",
      });
      return;
    }

    const rawFileName = String(req.headers["x-file-name"] || "prepublish-video.mp4");
    let fileName = "prepublish-video.mp4";
    try {
      fileName = decodeURIComponent(rawFileName).slice(0, 140) || fileName;
    } catch {
      fileName = rawFileName.slice(0, 140) || fileName;
    }
    const modeHeader = String(req.headers["x-analysis-mode"] || "editing_review");
    const mode: AnalysisMode =
      modeHeader === "editing_review" ||
      modeHeader === "timeline" ||
      modeHeader === "summary" ||
      modeHeader === "custom"
        ? modeHeader
        : "editing_review";
    let focusPrompt = "";
    try {
      focusPrompt = decodeURIComponent(String(req.headers["x-focus-prompt"] || "")).slice(0, 1800);
    } catch {
      focusPrompt = "";
    }
    const startTime = cleanRangeString(req.headers["x-start-time"]);
    const endTime = cleanRangeString(req.headers["x-end-time"]);
    const segmentLabel = buildSegmentLabel(startTime, endTime);

    if (mode === "custom" && !focusPrompt.trim()) {
      res.status(400).json({ error: "لطفاً پرسش دلخواه خود را وارد کنید." });
      return;
    }

    const tmpPath = path.join(
      os.tmpdir(),
      `tadvinbin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`
    );
    let remoteFileName: string | undefined;

    try {
      let receivedBytes = 0;
      req.on("data", (chunk: Buffer) => {
        receivedBytes += chunk.length;
        if (receivedBytes > TADVINBIN_MAX_UPLOAD_BYTES) {
          req.destroy(new Error("FILE_TOO_LARGE"));
        }
      });
      await pipeline(req, fs.createWriteStream(tmpPath));
      if (receivedBytes === 0) {
        res.status(400).json({ error: "فایل خالی است." });
        return;
      }

      const uploaded = await ai.files.upload({
        file: tmpPath,
        config: {
          mimeType: contentTypeHeader,
          displayName: fileName,
        },
      });
      remoteFileName = uploaded.name;
      if (!remoteFileName) throw new Error("آپلود فایل ویدیو به سرویس تحلیل کامل نشد.");

      const activeFile = await waitForGeminiFileActive(ai, remoteFileName);
      if (!activeFile.uri) throw new Error("آدرس پردازش‌شده فایل ویدیو دریافت نشد.");

      const metadata: VideoMetadata = {
        videoId: `clip-${Date.now()}`,
        canonicalUrl: "",
        title: fileName,
        authorName: "نسخه پیش از انتشار",
        authorUrl: "",
        thumbnailUrl: "",
        sourceType: "upload",
      };

      if (mode === "custom") {
        const rangeText = segmentLabel ? `\nبازه زمانی مدنظر: ${segmentLabel}` : "";
        const { interaction } = await createInteractionWithFallback(ai, {
          label: "tb-upload-custom",
          system_instruction: buildSystemInstruction("custom"),
          input: [
            { type: "video", uri: activeFile.uri, mime_type: activeFile.mimeType || contentTypeHeader },
            { type: "text", text: `${focusPrompt.trim()}${rangeText}\n\nتایم‌کدها را با فرمت MM:SS ذکر کن.` },
          ],
        });
        const answer = (interaction.output_text ?? "").trim();
        if (!answer) throw new Error("پاسخ خالی دریافت شد.");
        const report: CustomAnalysisReport = {
          kind: "custom",
          mode: "custom",
          question: focusPrompt.trim(),
          answer,
          keyTimestamps: extractTimestampsFromText(answer),
        };
        res.json({ metadata, report });
        return;
      }

      const { interaction } = await createInteractionWithFallback(ai, {
        label: `tb-upload-${mode}`,
        system_instruction: buildSystemInstruction(mode),
        input: [
          { type: "video", uri: activeFile.uri, mime_type: activeFile.mimeType || contentTypeHeader },
          { type: "text", text: buildAnalysisPrompt(mode, focusPrompt, startTime, endTime) },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: STRUCTURED_REPORT_SCHEMA,
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("خروجی ساختاریافته‌ای دریافت نشد.");
      const report = parseStructuredReport(rawJson, mode, segmentLabel);
      res.json({ metadata, report });
    } catch (err) {
      if (err instanceof Error && err.message === "FILE_TOO_LARGE") {
        res.status(413).json({
          error: "حجم فایل بیشتر از ۲۵۰ مگابایت است. لطفاً نسخه سبک‌تر (مثلاً 720p) خروجی بگیرید.",
        });
        return;
      }
      console.error("[video/upload-raw] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    } finally {
      fs.promises.unlink(tmpPath).catch(() => {});
      if (remoteFileName) {
        ai.files.delete({ name: remoteFileName }).catch(() => {});
      }
    }
  });

  app.post("/api/youtube/ask", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: "لینک یوتیوب معتبر نیست." });
      return;
    }
    if (!question) {
      res.status(400).json({ error: "لطفاً پرسش خود را بنویسید." });
      return;
    }

    const canonicalUrl = canonicalYouTubeUrl(videoId);
    const contextTranscript = history
      .filter(
        (m: unknown): m is { role: string; content: string } =>
          typeof m === "object" &&
          m !== null &&
          typeof (m as { content?: unknown }).content === "string"
      )
      .map(
        (m: { role: string; content: string }) =>
          `${m.role === "user" ? "کاربر" : "تحلیلگر"}: ${m.content.slice(0, 800)}`
      )
      .join("\n\n");

    const promptText = contextTranscript
      ? `سابقه گفتگوی قبلی درباره همین ویدیو:\n${contextTranscript}\n\nپرسش جدید کاربر:\n${question.slice(0, 1800)}\n\nفقط بر اساس محتوای واقعی تصویر و صدای ویدیو، دقیق و مختصر به فارسی پاسخ بده و تایم‌کدهای مرتبط را با فرمت MM:SS یا HH:MM:SS ذکر کن.`
      : `پرسش کاربر درباره این ویدیو:\n${question.slice(0, 1800)}\n\nفقط بر اساس محتوای واقعی تصویر و صدای ویدیو، دقیق و کاربردی به فارسی پاسخ بده و تایم‌کدهای مرتبط را با فرمت MM:SS یا HH:MM:SS ذکر کن.`;

    try {
      const { interaction } = await createInteractionWithFallback(ai, {
        label: "tb-yt-ask",
        system_instruction: buildSystemInstruction("custom"),
        input: [
          { type: "video", uri: canonicalUrl },
          { type: "text", text: promptText },
        ],
      });
      const answer = (interaction.output_text ?? "").trim();
      if (!answer) throw new Error("پاسخ خالی از سرویس تحلیل دریافت شد.");
      res.json({ answer });
    } catch (err) {
      console.error("[youtube/ask] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/analysis/blueprint", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const title = typeof req.body?.title === "string" ? req.body.title.slice(0, 200) : "ویدیوی بررسی‌شده";
    const report = req.body?.report as StructuredAnalysisReport | undefined;
    const userGoal = typeof req.body?.userGoal === "string" ? req.body.userGoal.slice(0, 1200) : "";
    if (!report || report.kind !== "structured") {
      res.status(400).json({ error: "برای ساخت نقشه تدوین، یک گزارش ساختاریافته معتبر لازم است." });
      return;
    }

    try {
      const digest = summarizeReportForSynthesis(title, report);
      const { interaction } = await createInteractionWithFallback(ai, {
        label: "tb-blueprint",
        candidates: STUDIO_REASONING_CANDIDATES,
        system_instruction:
          "تو یک کارگردان پس‌تولید و تدوینگر ارشد هستی. فقط بر اساس شواهد موجود در گزارش تحلیل، یک نقشه اجرایی بسیار دقیق و عملی به فارسی بساز تا تدوینگر یا استودیوی «تدوینگر» بتواند آن را اجرا کند. هرجا داده واقعی ناقص است در assumptionsAndLimits صادقانه قید کن.",
        input: [
          {
            type: "text",
            text: `گزارش تحلیل واقعی ویدیو:\n${digest}\n${
              userGoal.trim() ? `\nهدف کاربر برای این نسخه:\n${userGoal.trim()}\n` : ""
            }\nنقشه اجرایی تدوین را با ترتیب صحنه‌ها (حداقل ۶ تا ۱۰ صحنه)، زمان تقریبی، کات‌ها و کادربندی، زوم‌ها و ترنزیشن‌ها، متن و زیرنویس، تصاویر مکمل/میم‌ها، افکت‌های صوتی، موسیقی و ریتم، دستور اجرای دقیق، نتیجه مورد انتظار، اولویت، وابستگی مراحل (dependsOn) و ترتیب کلی اجرا (executionOrder) بساز.`,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: BLUEPRINT_SCHEMA,
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("پاسخ خالی از سرویس دریافت شد.");
      const blueprint = parseBlueprint(rawJson);
      res.json({ blueprint });
    } catch (err) {
      console.error("[analysis/blueprint] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/analysis/prompts", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const title = typeof req.body?.title === "string" ? req.body.title.slice(0, 200) : "ویدیوی بررسی‌شده";
    const report = req.body?.report as StructuredAnalysisReport | undefined;
    const blueprint = req.body?.blueprint;
    const customDirection =
      typeof req.body?.customDirection === "string" ? req.body.customDirection.slice(0, 1200) : "";
    if (!report || report.kind !== "structured") {
      res.status(400).json({ error: "برای تولید پرامپت‌ها، یک گزارش ساختاریافته معتبر لازم است." });
      return;
    }

    try {
      const digest = summarizeReportForSynthesis(title, report);
      const blueprintText = blueprint ? `\nنقشه اجرایی تدوین:\n${JSON.stringify(blueprint).slice(0, 5000)}` : "";
      const { interaction } = await createInteractionWithFallback(ai, {
        label: "tb-prompts",
        candidates: STUDIO_REASONING_CANDIDATES,
        system_instruction:
          "تو متخصص مهندسی پرامپت برای ابزارهای تدوین ویدیو و هوش مصنوعی (از جمله استودیوی تدوینگر، کپ‌کات و پریمیر) هستی. پرامپت‌های واضح، مستقیم، اجرایی و قابل کپی بساز.",
        input: [
          {
            type: "text",
            text: `گزارش تحلیل:\n${digest}${blueprintText}${
              customDirection.trim() ? `\nجهت‌دهی دلخواه کاربر: ${customDirection.trim()}` : ""
            }\n\nپک کامل پرامپت‌های اجرایی را دقیقاً با این فیلدها تولید کن:
1. styleMasterPrompt: پرامپت جامع برای ساخت ویدیوی مشابه از نظر سبک و ریتم (مناسب ارسال به استودیوی تدوینگر)
2. sceneByScenePrompt: پرامپت صحنه‌به‌صحنه با زمان‌بندی، کات، قاب، ترنزیشن و انرژی
3. brollImagePrompts: پرامپت تولید تصاویر و نماهای مکمل (B-Roll و میم)
4. editingAudioBrief: دستور کامل تدوین، صداگذاری، افکت صوتی و موسیقی پس‌زمینه (آماده اجرا در تدوینگر)
5. avoidMistakesList: فهرست ایرادات واقعی که باید از آن‌ها جلوگیری شود
6. structuredSpecJson: نسخه ساختاریافته JSON (رشته معتبر JSON) برای انتقال به سیستم‌های دیگر
7. basedOnEvidenceNote: توضیح کوتاه درباره شواهد واقعی و محدودیت‌ها.`,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: PROMPT_PACK_SCHEMA,
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("پاسخ خالی از سرویس دریافت شد.");
      const promptPack = parsePromptPack(rawJson);
      res.json({ promptPack });
    } catch (err) {
      console.error("[analysis/prompts] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/analysis/compare", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const validItems: Array<{ id: string; title: string; report: StructuredAnalysisReport }> = rawItems
      .filter(
        (it: unknown): it is { id: string; title: string; report: StructuredAnalysisReport } =>
          typeof it === "object" &&
          it !== null &&
          typeof (it as { id?: unknown }).id === "string" &&
          typeof (it as { title?: unknown }).title === "string" &&
          (it as { report?: { kind?: string } }).report?.kind === "structured"
      )
      .slice(0, 4);
    if (validItems.length < 2) {
      res.status(400).json({ error: "برای مقایسه حرفه‌ای حداقل ۲ گزارش ساختاریافته انتخاب کنید." });
      return;
    }

    try {
      const payloadText = validItems
        .map(
          (item, idx) =>
            `--- ویدیوی ${idx + 1}: ${item.title} ---\n${summarizeReportForSynthesis(item.title, item.report)}`
        )
        .join("\n\n");

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "tb-compare",
        candidates: STUDIO_REASONING_CANDIDATES,
        system_instruction:
          "تو یک کارشناس ارشد نقد ویدیو و مقایسه‌ی تدوین هستی. فقط بر اساس شواهد موجود در گزارش‌ها مقایسه کن. امتیاز ساختگی تولید نکن.",
        input: [
          {
            type: "text",
            text: `${payloadText}\n\nاین ویدیوها را دقیقاً در این ۷ معیار در آرایه criteria مقایسه کن:\n1. key: "hook_retention", title: "قلاب و حفظ مخاطب"\n2. key: "rhythm_visuals", title: "ریتم و تغییرات تصویری"\n3. key: "editing_color", title: "تدوین، ترنزیشن، افکت‌ها و رنگ"\n4. key: "audio_sync", title: "صداگذاری و هماهنگی صدا با تصویر"\n5. key: "storytelling", title: "ساختار روایت و انتقال پیام"\n6. key: "text_readability", title: "خوانایی متن و زیرنویس"\n7. key: "strengths_weaknesses", title: "نقاط قوت، ضعف و تفاوت‌های سبکی"\nبرای هر معیار evidence هر ویدیو را جداگانه بنویس.`,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: COMPARE_SCHEMA,
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("پاسخ خالی از سرویس دریافت شد.");
      const comparison = parseDeepComparison(
        rawJson,
        validItems.map((i) => i.id),
        validItems.map((i) => i.title)
      );
      res.json({ comparison });
    } catch (err) {
      console.error("[analysis/compare] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/dissect/youtube", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: "لینک یوتیوب معتبر نیست." });
      return;
    }

    const options: DissectionTargetOptions = {
      targetTopic: typeof req.body?.targetTopic === "string" ? req.body.targetTopic.slice(0, 600) : "",
      targetDuration:
        typeof req.body?.targetDuration === "string" ? req.body.targetDuration.slice(0, 80) : "",
      targetAspectRatio:
        typeof req.body?.targetAspectRatio === "string" ? req.body.targetAspectRatio.slice(0, 40) : "",
      targetPlatform:
        typeof req.body?.targetPlatform === "string" ? req.body.targetPlatform.slice(0, 120) : "",
      targetAiTool:
        typeof req.body?.targetAiTool === "string" ? req.body.targetAiTool.slice(0, 160) : "",
      startTime: cleanRangeString(req.body?.startTime),
      endTime: cleanRangeString(req.body?.endTime),
    };
    const segmentLabel = buildSegmentLabel(options.startTime, options.endTime);
    const canonicalUrl = canonicalYouTubeUrl(videoId);

    try {
      const metadata = await fetchYouTubeMetadata(videoId);
      const { interaction } = await createInteractionWithFallback(ai, {
        label: "tb-dissect-yt",
        system_instruction: DISSECTION_SYSTEM_INSTRUCTION,
        input: [
          { type: "video", uri: canonicalUrl },
          {
            type: "text",
            text: buildDissectionPrompt(options, {
              title: metadata.title,
              sourceType: "youtube",
              segmentLabel,
            }),
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("خروجی کالبدشکافی از سرویس تحلیل دریافت نشد.");
      const payload = parseDissectionPayload(rawJson, {
        title: metadata.title,
        sourceType: "youtube",
        sourceUrl: canonicalUrl,
      });
      res.json({ metadata, payload });
    } catch (err) {
      console.error("[dissect/youtube] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/dissect/upload-raw", async (req, res) => {
    if (!checkRateLimit(req, res)) return;
    if (!hasValidGeminiKey()) return respondMissingKey(res);

    const contentTypeHeader = String(req.headers["content-type"] || "video/mp4")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const ext = ALLOWED_VIDEO_MIMES.get(contentTypeHeader);
    if (!ext) {
      res.status(400).json({
        error: "فرمت ویدیو پشتیبانی نمی‌شود. لطفاً فایل MP4، WebM، MOV یا MKV ارسال کنید.",
      });
      return;
    }

    const contentLength = Number(req.headers["content-length"] || 0);
    if (contentLength > TADVINBIN_MAX_UPLOAD_BYTES) {
      res.status(413).json({
        error: "حجم فایل بیشتر از ۲۵۰ مگابایت است. لطفاً نسخه سبک‌تر (مثلاً 720p) خروجی بگیرید.",
      });
      return;
    }

    const rawFileName = String(req.headers["x-file-name"] || "reference-video.mp4");
    let fileName = "reference-video.mp4";
    try {
      fileName = decodeURIComponent(rawFileName).slice(0, 140) || fileName;
    } catch {
      fileName = rawFileName.slice(0, 140) || fileName;
    }
    const decodeHeader = (name: string, max = 300) => {
      try {
        return decodeURIComponent(String(req.headers[name] || "")).slice(0, max);
      } catch {
        return "";
      }
    };
    const options: DissectionTargetOptions = {
      targetTopic: decodeHeader("x-target-topic", 600),
      targetDuration: decodeHeader("x-target-duration", 80),
      targetAspectRatio: decodeHeader("x-target-ratio", 40),
      targetPlatform: decodeHeader("x-target-platform", 120),
      targetAiTool: decodeHeader("x-target-ai-tool", 160),
      startTime: cleanRangeString(req.headers["x-start-time"]),
      endTime: cleanRangeString(req.headers["x-end-time"]),
    };
    const segmentLabel = buildSegmentLabel(options.startTime, options.endTime);

    const tmpPath = path.join(
      os.tmpdir(),
      `tadvinbin-dissect-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`
    );
    let remoteFileName: string | undefined;

    try {
      let receivedBytes = 0;
      req.on("data", (chunk: Buffer) => {
        receivedBytes += chunk.length;
        if (receivedBytes > TADVINBIN_MAX_UPLOAD_BYTES) {
          req.destroy(new Error("FILE_TOO_LARGE"));
        }
      });
      await pipeline(req, fs.createWriteStream(tmpPath));
      if (receivedBytes === 0) {
        res.status(400).json({ error: "فایل خالی است." });
        return;
      }

      const uploaded = await ai.files.upload({
        file: tmpPath,
        config: {
          mimeType: contentTypeHeader,
          displayName: fileName,
        },
      });
      remoteFileName = uploaded.name;
      if (!remoteFileName) throw new Error("آپلود فایل ویدیو به سرویس تحلیل کامل نشد.");

      const activeFile = await waitForGeminiFileActive(ai, remoteFileName);
      if (!activeFile.uri) throw new Error("آدرس پردازش‌شده فایل ویدیو دریافت نشد.");

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "tb-dissect-upload",
        system_instruction: DISSECTION_SYSTEM_INSTRUCTION,
        input: [
          { type: "video", uri: activeFile.uri, mime_type: activeFile.mimeType || contentTypeHeader },
          {
            type: "text",
            text: buildDissectionPrompt(options, {
              title: fileName,
              sourceType: "upload",
              segmentLabel,
            }),
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      });
      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) throw new Error("خروجی کالبدشکافی از سرویس تحلیل دریافت نشد.");

      const metadata: VideoMetadata = {
        videoId: `dissect-${Date.now()}`,
        canonicalUrl: "",
        title: fileName,
        authorName: "ویدیوی مرجع آپلودشده",
        authorUrl: "",
        thumbnailUrl: "",
        sourceType: "upload",
      };
      const payload = parseDissectionPayload(rawJson, {
        title: fileName,
        sourceType: "upload",
        sourceUrl: "",
      });
      res.json({ metadata, payload });
    } catch (err) {
      if (err instanceof Error && err.message === "FILE_TOO_LARGE") {
        res.status(413).json({
          error: "حجم فایل بیشتر از ۲۵۰ مگابایت است. لطفاً نسخه سبک‌تر (مثلاً 720p) خروجی بگیرید.",
        });
        return;
      }
      console.error("[dissect/upload-raw] error:", err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    } finally {
      fs.promises.unlink(tmpPath).catch(() => {});
      if (remoteFileName) {
        ai.files.delete({ name: remoteFileName }).catch(() => {});
      }
    }
  });

  registerTadvinBinExtendedRoutes(app, ai, {
    checkRateLimit,
    hasValidGeminiKey,
    respondMissingKey,
    formatApiError,
  });
}
