import type express from "express";
import type { GoogleGenAI } from "@google/genai";
import {
  PLATFORM_META,
  detectReferencePlatform,
  inferSceneSectionType,
  normalizeReferenceUrl,
  resolveBlueprintMode,
  type ProductionBlueprint,
  type ReferenceStyleProfile,
} from "../src/utils/referenceLinks.ts";
import { extractYouTubeVideoId, canonicalYouTubeUrl } from "../src/shared/youtube.ts";
import { safeParseJsonObject } from "./analysisExtensions.ts";
import { sanitizeCastProfileGroup } from "../src/utils/castProfiles.ts";
import {
  getSpecialistAgentMeta,
  sanitizeSpecialistResult,
  type SpecialistAgentId,
} from "../src/utils/aiSpecialists.ts";

interface ModelCandidate {
  model: string;
  thinkingLevel: "minimal" | "low" | "medium" | "high";
}

const FAST_CANDIDATES: ModelCandidate[] = [
  { model: "gemini-helium", thinkingLevel: "low" },
  { model: "gemini-3.5-flash-lite", thinkingLevel: "low" },
];

const REASONING_CANDIDATES: ModelCandidate[] = [
  { model: "gemini-helium", thinkingLevel: "low" },
  { model: "gemini-3.5-flash-lite", thinkingLevel: "low" },
];

async function runTextInteractionWithFallback(
  ai: GoogleGenAI,
  systemInstruction: string,
  input: string | Array<Record<string, unknown>>,
  candidates: ModelCandidate[],
  wantJson: boolean,
  timeoutMs = 35_000
): Promise<string> {
  let lastErr: unknown = null;
  for (const cand of candidates) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const respPromise = ai.interactions.create({
        model: cand.model,
        system_instruction: systemInstruction,
        input: input as never,
        store: false,
        generation_config: {
          thinking_level: cand.thinkingLevel,
        },
        ...(wantJson
          ? { response_format: { type: "text", mime_type: "application/json" } }
          : {}),
      });
      const resp = await Promise.race([
        respPromise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`timeout:${cand.model}`)), timeoutMs);
        }),
      ]);
      if (timer) clearTimeout(timer);
      const text = (resp.output_text ?? "").trim();
      if (text) return text;
      lastErr = new Error("Empty model response");
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastErr = err;
      const msg = String((err as Error)?.message || err);
      console.warn(`[TB-ext] ${cand.model} failed:`, msg.slice(0, 140));
      // Fast-switch on 404/429/5xx/timeout
      if (/404|NOT_FOUND|429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|overloaded|timeout/i.test(msg)) {
        continue;
      }
      continue;
    }
  }
  throw lastErr ?? new Error("خطا در ارتباط با هوش مصنوعی");
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'");
}

function extractMetaTag(html: string, names: string[]): string {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const r1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']{1,600})["']`,
      "i"
    );
    const m1 = html.match(r1);
    if (m1?.[1]) return decodeHtmlEntities(m1[1].trim());
    const r2 = new RegExp(
      `<meta[^>]+content=["']([^"']{1,600})["'][^>]+(?:property|name)=["']${escaped}["']`,
      "i"
    );
    const m2 = html.match(r2);
    if (m2?.[1]) return decodeHtmlEntities(m2[1].trim());
  }
  return "";
}

async function fetchPublicOpenGraph(url: string): Promise<{
  title: string;
  description: string;
  siteName: string;
  thumbnailUrl: string;
  fetched: boolean;
}> {
  const safe = normalizeReferenceUrl(url);
  if (!safe) {
    return { title: "", description: "", siteName: "", thumbnailUrl: "", fetched: false };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5500);
  try {
    const resp = await fetch(safe, {
      method: "GET",
      redirect: "manual",
      signal: ctrl.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TadvingarStudio/1.0)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      },
    });
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (!resp.ok || !ct.includes("text/html")) {
      return { title: "", description: "", siteName: "", thumbnailUrl: "", fetched: false };
    }
    const text = (await resp.text()).slice(0, 120_000);
    const titleMatch = text.match(/<title[^>]*>([^<]{1,300})<\/title>/i);
    const ogTitle = extractMetaTag(text, ["og:title", "twitter:title"]);
    const ogDesc = extractMetaTag(text, ["og:description", "twitter:description", "description"]);
    const ogSite = extractMetaTag(text, ["og:site_name", "twitter:site"]);
    const ogImage = extractMetaTag(text, ["og:image", "twitter:image"]);
    return {
      title: ogTitle || (titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1].trim()) : ""),
      description: ogDesc,
      siteName: ogSite,
      thumbnailUrl: ogImage.startsWith("http") ? ogImage : "",
      fetched: Boolean(ogTitle || ogDesc || titleMatch?.[1]),
    };
  } catch {
    return { title: "", description: "", siteName: "", thumbnailUrl: "", fetched: false };
  } finally {
    clearTimeout(timer);
  }
}

export function registerTadvinBinExtendedRoutes(
  app: express.Express,
  ai: GoogleGenAI,
  deps: {
    checkRateLimit: (req: express.Request, res: express.Response, limit?: number) => boolean;
    hasValidGeminiKey: () => boolean;
    respondMissingKey: (res: express.Response) => void;
    formatApiError: (err: unknown) => { status: number; message: string };
  }
) {
  // 1) Multi-platform Reference Link Analyzer (YouTube, Instagram, TikTok, Aparat, Vimeo, Twitch, X, Telegram, Drive, direct mp4, Web)
  app.post("/api/tadvinbin/analyze-link", async (req, res) => {
    if (!deps.checkRateLimit(req, res, 20)) return;
    if (!deps.hasValidGeminiKey()) return deps.respondMissingKey(res);

    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const userNotes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 2500) : "";
    const userTitle = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 200) : "";
    const normalized = normalizeReferenceUrl(rawUrl);

    if (!normalized) {
      res.status(400).json({
        error: "آدرس لینک معتبر نیست. لطفاً یک لینک عمومی http یا https وارد کنید.",
      });
      return;
    }

    const platform = detectReferencePlatform(normalized);
    const meta = PLATFORM_META[platform];
    const ytId = platform === "youtube" ? extractYouTubeVideoId(normalized) : null;

    try {
      let og = { title: "", description: "", siteName: "", thumbnailUrl: "", fetched: false };
      let analysisBasis: ReferenceStyleProfile["analysisBasis"] = "notes_only";
      let accessNote = "";

      if (platform === "youtube" && ytId) {
        const canonical = canonicalYouTubeUrl(ytId);
        try {
          const r = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`
          );
          if (r.ok) {
            const j = (await r.json()) as {
              title?: string;
              author_name?: string;
              thumbnail_url?: string;
            };
            og = {
              title: j.title || "",
              description: "",
              siteName: j.author_name || "YouTube",
              thumbnailUrl: j.thumbnail_url || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
              fetched: true,
            };
          }
        } catch {
          // continue cleanly
        }
        analysisBasis = "video_direct";
        accessNote = "ویدیوی یوتیوب به‌صورت مستقیم برای تحلیل سبک ارسال شد.";
      } else if (platform === "direct_video") {
        og = {
          title: userTitle || normalized.split("/").pop()?.split("?")[0] || "لینک مستقیم ویدیو",
          description: userNotes,
          siteName: meta.label,
          thumbnailUrl: "",
          fetched: true,
        };
        analysisBasis = "metadata_and_notes";
        accessNote =
          "لینک مستقیم ویدیو ثبت شد. برای کالبدشکافی دقیق فریم‌به‌فریم، می‌توانید فایل را در بخش «تحلیلگر» یا «کالبدشکافی» آپلود کنید.";
      } else {
        og = await fetchPublicOpenGraph(normalized);
        analysisBasis = og.fetched ? "metadata_and_notes" : "notes_only";
        accessNote = og.fetched
          ? `اطلاعات عمومی صفحه از ${meta.label} خوانده شد و با توضیحات شما ترکیب شد.`
          : `پلتفرم ${meta.label} معمولاً دسترسی مستقیم ربات به ویدیو را محدود می‌کند؛ پروفایل سبک بر اساس لینک، ساختار پلتفرم و توضیحات شما ساخته شد. برای تحلیل دقیق تصویر‌به‌تصویر، می‌توانید فایل دانلودشده را در بخش «آپلود فایل» تدوین‌بین بارگذاری کنید.`;
      }

      const systemPrompt = `تو «تدوین‌بین» هستی — یک متخصص ارشد تحلیل سبک تدوین ویدیو برای سازندگان محتوای ایرانی.
وظیفه: با توجه به لینک مرجع از پلتفرم «${meta.label}»، اطلاعات عمومی صفحه و توضیحات کاربر، یک پروفایل دقیق و کاربردی به زبان فارسی برگردان تا هم کاربر بتواند ویدیوی مشابه بسازد و هم هوش مصنوعی «تدوینگر» از آن الگوبرداری کند.
فقط JSON معتبر با این کلیدها برگردان:
{
  "title": "عنوان کوتاه و گویا به فارسی",
  "summary": "جمع‌بندی سبک، انرژی و ساختار این مرجع در ۲ تا ۳ جمله",
  "hookStyle": "سبک قلاب و شروع ۳ ثانیه اول",
  "pacing": "سرعت کات، ضرباهنگ و طول تقریبی نماها",
  "visualTone": "حال‌وهوای بصری، کادربندی و حرکت دوربین",
  "audioAndSfx": "سبک موسیقی، افکت صوتی، سکوت و انرژی صدا",
  "textAndSubtitleStyle": "سبک زیرنویس، تایپوگرافی و نمایش متن روی تصویر",
  "colorMood": "تم رنگی، کنتراست و حال‌وهوای نور",
  "keyTechniques": ["تکنیک ۱", "تکنیک ۲", "تکنیک ۳", "تکنیک ۴"],
  "replicationPrompt": "یک پرامپت دقیق، آماده و فارسی برای ارسال مستقیم به هوش مصنوعی تدوینگر تا تدوین جدید را شبیه این سبک در بیاورد"
}
صادق باش: اگر اطلاعات ویدیو محدود بود، فقط بر اساس سبک رایج آن پلتفرم و یادداشت کاربر پیشنهادهای حرفه‌ای و عملی بده و ادعای دیدن فریم‌های خصوصی نکن.`;

      const userPayloadText = [
        `لینک مرجع: ${normalized}`,
        `پلتفرم: ${meta.label}`,
        userTitle ? `عنوان واردشده توسط کاربر: ${userTitle}` : "",
        og.title ? `عنوان صفحه: ${og.title}` : "",
        og.siteName ? `سازنده/سایت: ${og.siteName}` : "",
        og.description ? `توضیحات عمومی صفحه: ${og.description}` : "",
        userNotes ? `یادداشت و هدف کاربر درباره این ویدیو: ${userNotes}` : "یادداشت کاربر: (وارد نشده — بهترین استاندارد سبک این پلتفرم را پیشنهاد بده)",
      ]
        .filter(Boolean)
        .join("\n");

      const modelInput =
        platform === "youtube" && ytId
          ? [
              { type: "text", text: userPayloadText },
              { type: "video", uri: canonicalYouTubeUrl(ytId), mime_type: "video/mp4" },
            ]
          : userPayloadText;

      let rawJson = "";
      try {
        rawJson = await runTextInteractionWithFallback(
          ai,
          systemPrompt,
          modelInput,
          platform === "youtube" ? FAST_CANDIDATES : REASONING_CANDIDATES,
          true
        );
      } catch {
        // Fallback to text-only if YouTube URI fails on non-public clip
        if (platform === "youtube" && ytId) {
          analysisBasis = og.fetched ? "metadata_and_notes" : "notes_only";
          accessNote =
            "دسترسی مستقیم به فریم‌های این ویدیوی یوتیوب ممکن نشد؛ پروفایل سبک بر اساس عنوان و توضیحات شما ساخته شد.";
          rawJson = await runTextInteractionWithFallback(
            ai,
            systemPrompt,
            userPayloadText,
            FAST_CANDIDATES,
            true
          );
        } else {
          throw new Error("تحلیل لینک مرجع ناموفق بود.");
        }
      }

      const parsed = safeParseJsonObject(rawJson) ?? {};
      const profile: ReferenceStyleProfile = {
        title: String(parsed.title || userTitle || og.title || `مرجع ${meta.label}`).slice(0, 140),
        platformLabel: meta.label,
        author: og.siteName || undefined,
        thumbnailUrl: og.thumbnailUrl || undefined,
        summary: String(parsed.summary || "پروفایل سبک تدوین آماده الگوبرداری است.").slice(0, 700),
        hookStyle: String(parsed.hookStyle || "شروع پرانرژی با سوال یا تصویر اوج در ۳ ثانیه اول").slice(0, 320),
        pacing: String(parsed.pacing || "کات‌های سریع و ریتم منظم متناسب با پلتفرم").slice(0, 320),
        visualTone: String(parsed.visualTone || "کادربندی نزدیک، حرکت نرم و تمرکز روی سوژه").slice(0, 320),
        audioAndSfx: String(parsed.audioAndSfx || "موزیک زمینه‌ی هماهنگ + افکت‌های صوتی در لحظات کلیدی").slice(0, 320),
        textAndSubtitleStyle: String(parsed.textAndSubtitleStyle || "زیرنویس درشت و خوانا با کنتراست بالا").slice(0, 320),
        colorMood: String(parsed.colorMood || "گرم و سینمایی با کنتراست متعادل").slice(0, 260),
        keyTechniques: Array.isArray(parsed.keyTechniques)
          ? parsed.keyTechniques.map((x) => String(x).trim()).filter(Boolean).slice(0, 8)
          : [],
        replicationPrompt: String(
          parsed.replicationPrompt ||
            `این ویدیو را با ریتم، قلاب، افکت‌های صوتی و زیرنویس شبیه مرجع «${userTitle || og.title || meta.label}» تدوین کن.`
        ).slice(0, 1800),
        analysisBasis,
        accessNote,
      };

      res.json({ platform, normalizedUrl: normalized, profile });
    } catch (err) {
      console.error("[/api/tadvinbin/analyze-link]", err);
      const formatted = deps.formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2) Full Start-to-Finish Persian Production Blueprint (Topic-only OR with similar reference video link)
  app.post("/api/tadvinbin/production-blueprint", async (req, res) => {
    if (!deps.checkRateLimit(req, res, 15)) return;
    if (!deps.hasValidGeminiKey()) return deps.respondMissingKey(res);

    const requestedMode =
      req.body?.mode === "with_reference_link" || req.body?.mode === "topic_only"
        ? (req.body.mode as "topic_only" | "with_reference_link")
        : undefined;
    const goalTopic = typeof req.body?.goalTopic === "string" ? req.body.goalTopic.trim().slice(0, 1500) : "";
    const styleContext = typeof req.body?.styleContext === "string" ? req.body.styleContext.trim().slice(0, 5000) : "";
    const sourceTitle = typeof req.body?.sourceTitle === "string" ? req.body.sourceTitle.trim().slice(0, 200) : "";
    const rawRefUrl =
      typeof req.body?.referenceUrl === "string" && req.body.referenceUrl.trim()
        ? req.body.referenceUrl.trim().slice(0, 500)
        : typeof req.body?.sourceUrl === "string"
        ? req.body.sourceUrl.trim().slice(0, 500)
        : "";
    const targetDuration = typeof req.body?.targetDuration === "string" ? req.body.targetDuration.trim().slice(0, 80) : "۶۰ ثانیه تا ۳ دقیقه";
    const targetPlatform = typeof req.body?.targetPlatform === "string" ? req.body.targetPlatform.trim().slice(0, 80) : "یوتیوب / ریلز / شورتز";
    const gearLevel = typeof req.body?.gearLevel === "string" ? req.body.gearLevel.trim().slice(0, 120) : "گوشی هوشمند + نور معمولی اتاق";

    let normalizedRefUrl = "";
    if (rawRefUrl) {
      const safe = normalizeReferenceUrl(rawRefUrl);
      if (!safe) {
        res.status(400).json({
          error: "لینک ویدیوی مشابه معتبر نیست. لطفاً یک لینک عمومی http یا https وارد کنید.",
        });
        return;
      }
      normalizedRefUrl = safe;
    }

    if (requestedMode === "with_reference_link" && !normalizedRefUrl && !styleContext) {
      res.status(400).json({
        error: "در حالت «با لینک ویدیوی مشابه»، لطفاً لینک ویدیوی مشابه را وارد کنید یا حالت «فقط با موضوع» را انتخاب کنید.",
      });
      return;
    }

    if (!goalTopic && !styleContext && !normalizedRefUrl) {
      res.status(400).json({ error: "لطفاً موضوع ویدیوی جدید، لینک ویدیوی مشابه یا یک مرجع تحلیل‌شده را وارد کنید." });
      return;
    }

    const mode = resolveBlueprintMode(Boolean(normalizedRefUrl), Boolean(styleContext));
    const refPlatform = normalizedRefUrl ? detectReferencePlatform(normalizedRefUrl) : undefined;
    const refMeta = refPlatform ? PLATFORM_META[refPlatform] : undefined;
    const ytId = refPlatform === "youtube" ? extractYouTubeVideoId(normalizedRefUrl) : null;

    try {
      let og = { title: "", description: "", siteName: "", thumbnailUrl: "", fetched: false };
      let referenceBasis: NonNullable<ProductionBlueprint["referenceBasis"]> = "topic_only";
      let referenceAccessNote = "";

      if (normalizedRefUrl && refPlatform && refMeta) {
        if (refPlatform === "youtube" && ytId) {
          const canonical = canonicalYouTubeUrl(ytId);
          try {
            const r = await fetch(
              `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`
            );
            if (r.ok) {
              const j = (await r.json()) as {
                title?: string;
                author_name?: string;
                thumbnail_url?: string;
              };
              og = {
                title: j.title || "",
                description: "",
                siteName: j.author_name || "YouTube",
                thumbnailUrl: j.thumbnail_url || "",
                fetched: true,
              };
            }
          } catch {
            // continue gracefully
          }
          referenceBasis = "video_direct";
          referenceAccessNote =
            "ویدیوی مشابه یوتیوب به‌صورت مستقیم بررسی شد تا ساختار قلاب، ریتم و نماها در نقشه ضبط لحاظ شود.";
        } else if (refPlatform === "direct_video") {
          og = {
            title: sourceTitle || normalizedRefUrl.split("/").pop()?.split("?")[0] || "ویدیوی مشابه",
            description: "",
            siteName: refMeta.label,
            thumbnailUrl: "",
            fetched: true,
          };
          referenceBasis = "metadata_and_notes";
          referenceAccessNote =
            "لینک مستقیم ویدیوی مشابه ثبت شد. برای کالبدشکافی فریم‌به‌فریم، می‌توانید فایل آن را در بخش «تحلیلگر» نیز بارگذاری کنید.";
        } else {
          og = await fetchPublicOpenGraph(normalizedRefUrl);
          referenceBasis = og.fetched ? "metadata_and_notes" : "notes_only";
          referenceAccessNote = og.fetched
            ? `اطلاعات عمومی ویدیوی مشابه از ${refMeta.label} خوانده شد و در نقشه تولید لحاظ گردید.`
            : `پلتفرم ${refMeta.label} اجازه دسترسی مستقیم به فریم‌های ویدیو را نمی‌دهد؛ نقشه تولید بر اساس استاندارد این پلتفرم، لینک و موضوع شما طراحی شد.`;
        }
      } else if (styleContext) {
        referenceBasis = "metadata_and_notes";
      }

      const systemPrompt = `تو «تدوین‌بین» هستی — کارگردان خلاق، فیلمنامه‌نویس و مشاور ارشد پیش‌تولید و جذب مخاطب برای سازندگان محتوای ایرانی.
وظیفه: چه کاربر **فقط موضوع ویدیوی جدیدش را بگوید** و چه **لینک یک ویدیوی مشابه** بفرستد، یک نقشه کامل، عملی و بخش‌به‌بخش (از قبل از زدن دکمه Record تا لحظه ادیت توسط هوش مصنوعی «تدوینگر» و انتشار) به زبان فارسی روان طراحی کن تا:
1. شروع ویدیو و قلاب (Hook) مخاطب را در ۳ ثانیه اول قفل کند.
2. ساختار بخش‌های مختلف (قلاب، معرفی، بدنه اصلی، نقطه اوج، جمع‌بندی و CTA، و نماهای مکمل B-roll) دقیق و آماده اجرا باشد.
3. کاربر موقع فیلمبرداری دقیقاً طوری ضبط کند که **هوش مصنوعی تدوینگر** در این برنامه هنگام ادیت خودکار (کات سکوت، حذف نویز، زیرنویس فارسی، زوم، B-roll، پرده سبز و شورتز) هیچ مشکلی نداشته باشد.

فقط JSON معتبر با این ساختار برگردان:
{
  "title": "عنوان جذاب و کوتاه برای نقشه تولید",
  "conceptSummary": "خلاصه ایده اصلی، زاویه متفاوت و دلیل جذابیت برای مخاطب",
  "targetAudience": "مخاطب هدف دقیق",
  "estimatedDuration": "مدت پیشنهادی خروجی",
  "estimatedShootTime": "زمان تقریبی ضبط و اجرا",
  "hookOptions": ["قلاب ۱ برای ۳ ثانیه اول", "قلاب ۲ متفاوت", "قلاب ۳ سوالی یا شوکه‌کننده"],
  "equipmentAndSetup": ["تنظیم دوربین/گوشی و فریم‌ریت", "نورپردازی ساده", "صدابرداری تمیز", "کادربندی و لوکیشن"],
  "scenes": [
    {
      "index": 1,
      "timeRange": "00:00 - 00:05",
      "title": "نام بخش",
      "sectionType": "hook | intro | body | climax | cta | broll",
      "whatToFilm": "دقیقاً چه چیزی جلوی دوربین اتفاق بیفتد",
      "spokenLine": "جمله یا دیالوگ پیشنهادی کوتاه و طبیعی فارسی",
      "cameraNote": "زاویه، فاصله و حرکت دوربین",
      "onScreenText": "متن روی صفحه",
      "sfxNote": "افکت صوتی یا موسیقی مناسب",
      "aiEditTip": "یک نکته کوتاه تا این صحنه برای ادیت خودکار در هوش مصنوعی تدوینگر آماده باشد"
    }
  ],
  "filmingChecklist": ["چک‌لیست عملی ۱", "چک‌لیست عملی ۲", "چک‌لیست عملی ۳", "چک‌لیست عملی ۴"],
  "aiEditPrepTips": [
    "مکث کوتاه ۱.۵ تا ۲ ثانیه‌ای بین جملات و تیک‌های اشتباه تا AI تدوینگر راحت کات بزند",
    "ضبط ۵ ثانیه صدای ساکت محیط برای حذف نویز دقیق‌تر",
    "نکته کادربندی و حاشیه امن بالا/پایین برای زیرنویس و تبدیل به شورتز ۹:۱۶",
    "نکته تلفظ شفاف یا نور ثابت برای فیس‌کم و پرده سبز",
    "نکته جداگرفتن نماهای B-roll و ری‌اکشن برای تنوع ریتم"
  ],
  "audienceRetentionTips": [
    "راهکار جذب در ۳ ثانیه اول",
    "راهکار تغییر الگو و جلوگیری از خروج مخاطب در میانه ویدیو",
    "راهکار ساخت انتظار تا لحظه اوج",
    "راهکار دعوت به تعامل و پایان قدرتمند"
  ],
  "avoidMistakes": [
    "اشتباه رایج ۱ در ضبط یا قلاب که مخاطب را می‌پراند",
    "اشتباه رایج ۲ که کار ادیت هوش مصنوعی را سخت می‌کند",
    "اشتباه رایج ۳ در صدا، نور یا ریتم"
  ],
  "editingPlan": {
    "pacing": "سرعت کات و ریتم تدوین",
    "transitions": "ترنزیشن‌های پیشنهادی",
    "audioMusic": "موسیقی، حجم صدا و حذف نویز",
    "colorMood": "رنگ‌گذاری و نور",
    "subtitlesFont": "فونت، اندازه و انیمیشن زیرنویس"
  },
  "creativeUpgrades": ["ایده خلاقانه اضافه ۱", "ایده خلاقانه اضافه ۲", "ایده خلاقانه اضافه ۳"],
  "editorAiPrompt": "یک پرامپت کامل و آماده برای ارسال مستقیم به هوش مصنوعی تدوینگر تا بعد از ضبط و آپلود، کل تدوین را با همین ساختار و ریتم اجرا کند"
}
حتماً حداقل ۵ تا ۷ صحنه شامل hook و intro و حداقل دو body و climax و cta بساز.
صادق باش: اگر لینک ویدیو محدود به اطلاعات متنی بود ادعای دیدن فریم‌های خصوصی نکن و فقط بر اساس موضوع و استاندارد حرفه‌ای آن پلتفرم راهنمایی دقیق بده.`;

      const effectiveRefTitle = sourceTitle || og.title || (refMeta ? `ویدیوی مشابه (${refMeta.label})` : "");
      const userText = [
        mode === "with_reference_link"
          ? "حالت: طراحی نقشه ضبط ویدیوی جدید با الهام از لینک یا مرجع مشابه"
          : "حالت: طراحی نقشه ضبط ویدیوی جدید از صفر (فقط بر اساس موضوع)",
        effectiveRefTitle ? `عنوان مرجع / ویدیوی مشابه: ${effectiveRefTitle}` : "",
        normalizedRefUrl ? `لینک ویدیوی مشابه: ${normalizedRefUrl}` : "",
        refMeta ? `پلتفرم مرجع: ${refMeta.label}` : "",
        og.siteName ? `کانال/سازنده مرجع: ${og.siteName}` : "",
        og.description ? `توضیحات عمومی مرجع: ${og.description}` : "",
        goalTopic
          ? `موضوع و هدف کاربر برای ویدیوی جدید: ${goalTopic}`
          : "موضوع: ساخت یک ویدیوی جدید، خلاقانه و ایرانیزه هم‌سبک با ویدیوی مشابه",
        `مدت هدف: ${targetDuration}`,
        `پلتفرم انتشار: ${targetPlatform}`,
        `سطح تجهیزات: ${gearLevel}`,
        styleContext ? `جزئیات سبک/تحلیل مرجع:\n${styleContext}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const modelInput =
        refPlatform === "youtube" && ytId
          ? [
              { type: "text", text: userText },
              { type: "video", uri: canonicalYouTubeUrl(ytId), mime_type: "video/mp4" },
            ]
          : userText;

      let rawJson = "";
      try {
        rawJson = await runTextInteractionWithFallback(
          ai,
          systemPrompt,
          modelInput,
          REASONING_CANDIDATES,
          true
        );
      } catch {
        // Fallback to text-only if YouTube video URI fails on non-public/restricted clip
        if (refPlatform === "youtube" && ytId) {
          referenceBasis = og.fetched ? "metadata_and_notes" : "notes_only";
          referenceAccessNote =
            "دسترسی مستقیم به فریم‌های این ویدیوی یوتیوب ممکن نشد؛ نقشه تولید بر اساس عنوان، لینک و موضوع شما ساخته شد.";
          rawJson = await runTextInteractionWithFallback(
            ai,
            systemPrompt,
            userText,
            FAST_CANDIDATES,
            true
          );
        } else {
          throw new Error("ساخت راهنمای تولید ناموفق بود.");
        }
      }

      const p = safeParseJsonObject(rawJson) ?? {};
      const scenesRaw = Array.isArray(p.scenes) ? p.scenes : [];
      const ep = (p.editingPlan && typeof p.editingPlan === "object"
        ? p.editingPlan
        : {}) as Record<string, unknown>;
      const boundedScenes = scenesRaw.slice(0, 10);

      const blueprint: ProductionBlueprint = {
        id: `bp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        mode,
        referencePlatform: refPlatform,
        referenceBasis,
        referenceAccessNote: referenceAccessNote || undefined,
        sourceTitle: effectiveRefTitle || goalTopic.slice(0, 60) || "راهنمای تولید جدید",
        sourceUrl: normalizedRefUrl || undefined,
        goalTopic: goalTopic || `بازآفرینی حرفه‌ای به سبک «${effectiveRefTitle}»`,
        title: String(p.title || `راهنمای تولید: ${goalTopic || effectiveRefTitle}`).slice(0, 160),
        conceptSummary: String(p.conceptSummary || "").slice(0, 1000),
        targetAudience: String(p.targetAudience || "").slice(0, 260),
        estimatedDuration: String(p.estimatedDuration || targetDuration).slice(0, 80),
        estimatedShootTime: String(p.estimatedShootTime || "۴۵ تا ۹۰ دقیقه").slice(0, 100),
        hookOptions: Array.isArray(p.hookOptions)
          ? p.hookOptions.map((x) => String(x)).filter(Boolean).slice(0, 5)
          : [],
        equipmentAndSetup: Array.isArray(p.equipmentAndSetup)
          ? p.equipmentAndSetup.map((x) => String(x)).filter(Boolean).slice(0, 8)
          : [],
        scenes: boundedScenes.map((s, idx) => {
          const obj = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
          const sceneTitle = String(obj.title || `بخش ${idx + 1}`).slice(0, 120);
          return {
            index: Number(obj.index) || idx + 1,
            timeRange: String(obj.timeRange || "").slice(0, 40),
            title: sceneTitle,
            sectionType: inferSceneSectionType(
              obj.sectionType,
              sceneTitle,
              idx,
              boundedScenes.length
            ),
            whatToFilm: String(obj.whatToFilm || "").slice(0, 600),
            spokenLine: String(obj.spokenLine || "").slice(0, 500),
            cameraNote: String(obj.cameraNote || "").slice(0, 260),
            onScreenText: String(obj.onScreenText || "").slice(0, 220),
            sfxNote: String(obj.sfxNote || "").slice(0, 220),
            aiEditTip: obj.aiEditTip ? String(obj.aiEditTip).slice(0, 260) : undefined,
          };
        }),
        filmingChecklist: Array.isArray(p.filmingChecklist)
          ? p.filmingChecklist.map((x) => String(x)).filter(Boolean).slice(0, 10)
          : [],
        aiEditPrepTips: Array.isArray(p.aiEditPrepTips)
          ? p.aiEditPrepTips.map((x) => String(x)).filter(Boolean).slice(0, 8)
          : [],
        audienceRetentionTips: Array.isArray(p.audienceRetentionTips)
          ? p.audienceRetentionTips.map((x) => String(x)).filter(Boolean).slice(0, 8)
          : [],
        avoidMistakes: Array.isArray(p.avoidMistakes)
          ? p.avoidMistakes.map((x) => String(x)).filter(Boolean).slice(0, 6)
          : [],
        editingPlan: {
          pacing: String(ep.pacing || "ریتم منظم با کات‌های به‌موقع").slice(0, 320),
          transitions: String(ep.transitions || "کات ساده و زوم کوتاه در نقاط اوج").slice(0, 320),
          audioMusic: String(ep.audioMusic || "صدای واضح گوینده + موزیک آرام در پس‌زمینه").slice(0, 320),
          colorMood: String(ep.colorMood || "گرم، طبیعی و شفاف").slice(0, 260),
          subtitlesFont: String(ep.subtitlesFont || "فونت فارسی درشت و خوانا").slice(0, 260),
        },
        creativeUpgrades: Array.isArray(p.creativeUpgrades)
          ? p.creativeUpgrades.map((x) => String(x)).filter(Boolean).slice(0, 6)
          : [],
        editorAiPrompt: String(p.editorAiPrompt || "").slice(0, 2200),
        qaHistory: [],
      };

      res.json({ blueprint });
    } catch (err) {
      console.error("[/api/tadvinbin/production-blueprint]", err);
      const formatted = deps.formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3) Follow-up Q&A inside Production Guide ("اگر فقط گوشی داشته باشم چی؟ / این بخش را خنده‌دارتر کن")
  app.post("/api/tadvinbin/production-qa", async (req, res) => {
    if (!deps.checkRateLimit(req, res, 25)) return;
    if (!deps.hasValidGeminiKey()) return deps.respondMissingKey(res);

    const question = typeof req.body?.question === "string" ? req.body.question.trim().slice(0, 1800) : "";
    const blueprint = req.body?.blueprint && typeof req.body.blueprint === "object"
      ? (req.body.blueprint as Partial<ProductionBlueprint>)
      : null;
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

    if (!question) {
      res.status(400).json({ error: "لطفاً سوال خود را بنویسید." });
      return;
    }

    try {
      const systemPrompt = `تو مشاور کارگردانی و تولید ویدیو در «تدوین‌بین» هستی.
پاسخ را دقیق، مرحله‌به‌مرحله، صمیمی و به فارسی بنویس. مستقیم به سوال کاربر جواب بده و راه‌حل عملی متناسب با راهنمای تولید فعلی ارائه کن.`;

      const contextText = blueprint
        ? `نقشه تولید فعلی:\nعنوان: ${blueprint.title || ""}\nموضوع: ${blueprint.goalTopic || ""}\nمدت: ${blueprint.estimatedDuration || ""}\nمفهوم: ${blueprint.conceptSummary || ""}\nصحنه‌ها: ${(blueprint.scenes || []).map((s) => `[${s.timeRange}] ${s.title}: ${s.whatToFilm}`).join(" | ")}`
        : "";

      const conv = history
        .map((m: { role?: string; content?: string }) =>
          `${m.role === "assistant" ? "دستیار" : "کاربر"}: ${String(m.content || "").slice(0, 500)}`
        )
        .join("\n");

      const prompt = [
        contextText,
        conv ? `گفت‌وگوی قبلی:\n${conv}` : "",
        `سوال جدید کاربر: ${question}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const answer = await runTextInteractionWithFallback(
        ai,
        systemPrompt,
        prompt,
        FAST_CANDIDATES,
        false
      );
      res.json({ answer });
    } catch (err) {
      console.error("[/api/tadvinbin/production-qa]", err);
      const formatted = deps.formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4) Proactive Conversational AI Co-Pilot (separate from main prompt executor!)
  app.post("/api/ai-coach-suggest", async (req, res) => {
    if (!deps.checkRateLimit(req, res, 20)) return;
    if (!deps.hasValidGeminiKey()) return deps.respondMissingKey(res);

    const projectName = typeof req.body?.projectName === "string" ? req.body.projectName.slice(0, 140) : "پروژه";
    const duration = Number(req.body?.duration) || 60;
    const aspectRatio = String(req.body?.aspectRatio || "16:9");
    const channelMode = String(req.body?.channelMode || "football");
    const segmentCount = Number(req.body?.segmentCount) || 0;
    const textCount = Number(req.body?.textCount) || 0;
    const memeCount = Number(req.body?.memeCount) || 0;
    const sfxCount = Number(req.body?.sfxCount) || 0;
    const fxCount = Number(req.body?.fxCount) || 0;
    const lastPrompt = typeof req.body?.lastPrompt === "string" ? req.body.lastPrompt.slice(0, 400) : "";
    const activeStyleTitle = typeof req.body?.activeStyleTitle === "string" ? req.body.activeStyleTitle.slice(0, 140) : "";
    const activeStyleHint = typeof req.body?.activeStyleHint === "string" ? req.body.activeStyleHint.slice(0, 1200) : "";

    try {
      const systemPrompt = `تو هم‌فکر خلاق و صمیمی کاربر داخل استودیوی تدوینگر هستی (جدا از موتور اجرای دستورات اصلی).
لحن تو دوستانه، کوتاه و واقعی است — انگار یک تدوینگر حرفه‌ای کنار دست کاربر نشسته و از روی وضعیت پروژه فعلی چند ایده تازه و جذاب پیشنهاد می‌دهد.
فقط JSON معتبر با این شکل برگردان:
{
  "greeting": "یک یا دو جمله کوتاه و صمیمی خطاب به کاربر درباره وضعیت فعلی ویدیو و یک پیشنهاد کلی",
  "suggestions": [
    {
      "id": "s1",
      "title": "عنوان کوتاه پیشنهاد (۴ تا ۶ کلمه)",
      "reason": "چرا این ایده ویدیو را بهتر می‌کند (یک جمله کوتاه)",
      "prompt": "متن دقیق و آماده پرامپت که اگر کاربر خواست روی تایم‌لاین اجرا شود"
    }
  ]
}
دقیقاً ۳ پیشنهاد متنوع، تازه و کاربردی بده که از حالت فعلی پروژه کم باشد (مثلاً اگر میم کم دارد، یا زیرنویس/افکت صوتی/قلاب کم دارد).`;

      const userSummary = [
        `نام پروژه: ${projectName}`,
        `مدت: ${Math.round(duration)} ثانیه | نسبت: ${aspectRatio} | سبک کانال: ${channelMode}`,
        `تعداد بخش‌ها: ${segmentCount} | متن/زیرنویس: ${textCount} | میم: ${memeCount} | افکت صوتی: ${sfxCount} | افکت تصویری: ${fxCount}`,
        lastPrompt ? `آخرین دستور کاربر: ${lastPrompt}` : "",
        activeStyleTitle ? `مرجع فعال از تدوین‌بین: ${activeStyleTitle}` : "",
        activeStyleHint ? `خلاصه سبک مرجع:\n${activeStyleHint}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const rawJson = await runTextInteractionWithFallback(
        ai,
        systemPrompt,
        userSummary,
        FAST_CANDIDATES,
        true
      );
      const parsed = safeParseJsonObject(rawJson) ?? {};
      const suggestions = Array.isArray(parsed.suggestions)
        ? parsed.suggestions.slice(0, 3).map((item, idx) => {
            const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
            return {
              id: String(obj.id || `sug-${idx + 1}`),
              title: String(obj.title || `ایده ${idx + 1}`).slice(0, 80),
              reason: String(obj.reason || "").slice(0, 200),
              prompt: String(obj.prompt || "").slice(0, 500),
            };
          })
        : [];

      res.json({
        greeting: String(
          parsed.greeting ||
            "سلام! یه نگاهی به وضعیت تایم‌لاین انداختم — این ۳ ایده به نظرم ویدیوت رو خیلی جذاب‌تر می‌کنه:"
        ).slice(0, 360),
        suggestions,
      });
    } catch (err) {
      console.error("[/api/ai-coach-suggest]", err);
      const formatted = deps.formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5) Multi-Person Cast & Behavioral Profiler (any platform link + optional notes)
  app.post("/api/tadvinbin/analyze-people", async (req, res) => {
    if (!deps.checkRateLimit(req, res, 16)) return;
    if (!deps.hasValidGeminiKey()) return deps.respondMissingKey(res);

    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    const groupTitle = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 140) : "";
    const userNotes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 4000) : "";

    let normalizedUrl = "";
    if (rawUrl) {
      const safe = normalizeReferenceUrl(rawUrl);
      if (!safe) {
        res.status(400).json({
          error: "آدرس لینک معتبر نیست. لطفاً یک لینک عمومی http یا https وارد کنید.",
        });
        return;
      }
      normalizedUrl = safe;
    }

    if (!normalizedUrl && !userNotes) {
      res.status(400).json({
        error: "لطفاً لینک ویدیو/کانال (از هر پلتفرمی) یا توضیح کوتاهی درباره افراد حاضر وارد کنید.",
      });
      return;
    }

    const platform = normalizedUrl ? detectReferencePlatform(normalizedUrl) : "web";
    const meta = PLATFORM_META[platform];
    const ytId = platform === "youtube" && normalizedUrl ? extractYouTubeVideoId(normalizedUrl) : null;

    try {
      let og = { title: "", description: "", siteName: "", thumbnailUrl: "", fetched: false };
      let analysisBasis: "video_direct" | "metadata_and_notes" | "manual_notes" = "manual_notes";
      let accessNote = "";

      if (normalizedUrl && platform === "youtube" && ytId) {
        const canonical = canonicalYouTubeUrl(ytId);
        try {
          const r = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`
          );
          if (r.ok) {
            const j = (await r.json()) as {
              title?: string;
              author_name?: string;
              thumbnail_url?: string;
            };
            og = {
              title: j.title || "",
              description: "",
              siteName: j.author_name || "YouTube",
              thumbnailUrl: j.thumbnail_url || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
              fetched: true,
            };
          }
        } catch {
          // continue cleanly
        }
        analysisBasis = "video_direct";
        accessNote = "ویدیوی یوتیوب برای شناخت دقیق تمام افراد حاضر و رفتارهایشان به‌صورت مستقیم بررسی شد.";
      } else if (normalizedUrl && platform === "direct_video") {
        og = {
          title: groupTitle || normalizedUrl.split("/").pop()?.split("?")[0] || "ویدیوی مستقیم",
          description: userNotes,
          siteName: meta.label,
          thumbnailUrl: "",
          fetched: true,
        };
        analysisBasis = "metadata_and_notes";
        accessNote = "لینک مستقیم ثبت شد و پروفایل افراد بر اساس اطلاعات لینک و توضیحات شما ساخته شد.";
      } else if (normalizedUrl) {
        og = await fetchPublicOpenGraph(normalizedUrl);
        analysisBasis = og.fetched ? "metadata_and_notes" : "manual_notes";
        accessNote = og.fetched
          ? `اطلاعات عمومی صفحه از ${meta.label} خوانده شد و با توضیحات شما درباره افراد ترکیب شد.`
          : `پلتفرم ${meta.label} دسترسی مستقیم به فریم‌های ویدیو را محدود می‌کند؛ پروفایل بر اساس لینک و یادداشت‌های شما ساخته شد و می‌توانید هر جزئیاتی را ویرایش کنید.`;
      } else {
        analysisBasis = "manual_notes";
        accessNote = "پروفایل بر اساس توضیحات نوشته‌شده شما درباره افراد ساخته شد.";
      }

      const systemPrompt = `تو روانشناس رفتار رسانه، کارگردان بازیگری و مشاور ارشد تولید محتوا برای سازندگان فارسی هستی.
وظیفه: با بررسی لینک/ویدیو و توضیحات کاربر، **تمام افراد حاضر (نه فقط یک نفر)** را شناسایی و پروفایل رفتاری، شخصیتی و اخلاقی هر کدام را به زبان فارسی دقیق، محترمانه و کاربردی استخراج کن تا در ادامه پرامپت‌های ضبط و تدوین ویدیو دقیقاً متناسب با خودِ آن افراد ساخته شود.
قوانین حیاتی صداقت:
- اگر بیشتر از یک نفر در ویدیو یا یادداشت هست، برای تک‌تک آن‌ها (مثلاً ۲ تا ۶ نفر) یک آیتم جدا در people بساز.
- اگر نام دقیق کسی را نمی‌دانی، از عنوان قابل‌تشخیص مثل «میزبان اصلی (پیراهن مشکی / سمت راست)» یا «هم‌بازی / مهمان ۱» استفاده کن و هرگز اسم ساختگی نزن.
- قضاوت توهین‌آمیز نکن؛ خصوصیات اخلاقی/ارزشی را مثبت، سازنده و حرفه‌ای بنویس (مثلاً احترام به مخاطب، طنز سالم، رقابت‌جویی دوستانه).
- اگر ویدیو مستقیم دیده نشده، صادقانه فقط بر مبنای یادداشت و اطلاعات عمومی پلتفرم پیشنهاد بده.

فقط JSON معتبر با این ساختار دقیق برگردان:
{
  "title": "نام کوتاه گروه یا کانال",
  "summary": "جمع‌بندی شناخت افراد حاضر در ۲ تا ۳ جمله",
  "groupDynamics": "شیمی، نوع تعامل، کل‌کل یا هماهنگی بین این افراد",
  "sharedAudienceTone": "لحن مشترک مناسب مخاطب این جمع",
  "people": [
    {
      "name": "نام یا عنوان قابل تشخیص فرد",
      "role": "نقش در ویدیو (میزبان اصلی، هم‌بازی، مهمان، منتقد، ...)",
      "personalityTraits": ["ویژگی ۱", "ویژگی ۲", "ویژگی ۳", "ویژگی ۴"],
      "behavioralStyle": "سبک رفتاری، انرژی و واکنش‌های رایج جلوی دوربین",
      "moralAndValues": "خصوصیات اخلاقی، حدود شوخی و ارزش‌هایی که رعایت می‌کند",
      "speakingStyle": "لحن صحبت، سرعت کلام، تکیه‌کلام یا فرم بیان",
      "humorAndTriggers": "چه نوع شوخی، کل‌کل یا موقعیتی باعث بهترین واکنش او می‌شود",
      "strengthsOnCamera": "نقاط قوت اصلی او جلوی دوربین",
      "recordingTips": "پیشنهاد مشخص برای اینکه این فرد در ضبط و اجرا بهتر بدرخشد",
      "editingNotes": "پیشنهاد مشخص تدوین (زوم، کات، میم، رنگ، زیرنویس، افکت صوتی) مناسب همین فرد",
      "avoidNotes": "چه نوع شوخی، کات یا افکتی به شخصیت او نمی‌آید"
    }
  ]
}`;

      const userPayloadText = [
        normalizedUrl ? `لینک منبع: ${normalizedUrl}` : "",
        `پلتفرم: ${meta.label}`,
        groupTitle ? `عنوان گروه/ویدیو: ${groupTitle}` : "",
        og.title ? `عنوان صفحه: ${og.title}` : "",
        og.siteName ? `کانال/سازنده: ${og.siteName}` : "",
        og.description ? `توضیحات صفحه: ${og.description}` : "",
        userNotes
          ? `توضیحات کاربر درباره افراد، نام‌ها و ویژگی‌ها:\n${userNotes}`
          : "توضیحات کاربر: (وارد نشده — تمام افراد قابل‌تشخیص را بررسی کن)",
      ]
        .filter(Boolean)
        .join("\n\n");

      const modelInput =
        platform === "youtube" && ytId
          ? [
              { type: "text", text: userPayloadText },
              { type: "video", uri: canonicalYouTubeUrl(ytId), mime_type: "video/mp4" },
            ]
          : userPayloadText;

      let rawJson = "";
      try {
        rawJson = await runTextInteractionWithFallback(
          ai,
          systemPrompt,
          modelInput,
          REASONING_CANDIDATES,
          true,
          65_000
        );
      } catch {
        if (platform === "youtube" && ytId) {
          analysisBasis = og.fetched ? "metadata_and_notes" : "manual_notes";
          accessNote =
            "دسترسی مستقیم به فریم‌های این ویدیوی یوتیوب ممکن نشد؛ پروفایل افراد بر اساس عنوان، کانال و توضیحات شما ساخته شد.";
          rawJson = await runTextInteractionWithFallback(
            ai,
            systemPrompt,
            userPayloadText,
            FAST_CANDIDATES,
            true,
            40_000
          );
        } else {
          throw new Error("تحلیل افراد ناموفق بود.");
        }
      }

      const parsed = safeParseJsonObject(rawJson) ?? {};
      const castGroup = sanitizeCastProfileGroup({
        title: parsed.title || groupTitle || og.title || `افراد ${meta.label}`,
        sourceUrl: normalizedUrl || undefined,
        platform,
        platformLabel: meta.label,
        thumbnailUrl: og.thumbnailUrl || undefined,
        summary: parsed.summary,
        groupDynamics: parsed.groupDynamics,
        sharedAudienceTone: parsed.sharedAudienceTone,
        analysisBasis,
        accessNote,
        people: parsed.people,
      });

      res.json({ castGroup });
    } catch (err) {
      console.error("[/api/tadvinbin/analyze-people]", err);
      const formatted = deps.formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6) Specialized Multi-Agent AI Suite (Title/Thumbnail, Script/Caption, SEO/Chapters, Sound/Pacing)
  app.post("/api/ai-specialist", async (req, res) => {
    if (!deps.checkRateLimit(req, res, 20)) return;
    if (!deps.hasValidGeminiKey()) return deps.respondMissingKey(res);

    const rawAgent = String(req.body?.agent || "title_thumbnail");
    const allowedAgents = new Set<SpecialistAgentId>([
      "title_thumbnail",
      "script_caption",
      "seo_chapters",
      "sound_pacing",
    ]);
    const agent: SpecialistAgentId = allowedAgents.has(rawAgent as SpecialistAgentId)
      ? (rawAgent as SpecialistAgentId)
      : "title_thumbnail";
    const meta = getSpecialistAgentMeta(agent);

    const projectName = typeof req.body?.projectName === "string" ? req.body.projectName.trim().slice(0, 160) : "ویدیو";
    const duration = Math.max(5, Math.min(43200, Number(req.body?.duration) || 60));
    const channelMode = typeof req.body?.channelMode === "string" ? req.body.channelMode.slice(0, 40) : "general";
    const userPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 2000) : "";
    const castContext = typeof req.body?.castContext === "string" ? req.body.castContext.trim().slice(0, 3200) : "";
    const segments = Array.isArray(req.body?.segments)
      ? req.body.segments.slice(0, 30).map((s: Record<string, unknown>) => ({
          start: Number(s?.start) || 0,
          end: Number(s?.end) || 0,
          label: String(s?.label || "").slice(0, 60),
          keep: Boolean(s?.keep),
        }))
      : [];

    const roleSpecificRules: Record<SpecialistAgentId, string> = {
      title_thumbnail:
        "حداقل ۵ پیشنهاد شامل عنوان‌های کلیک‌خور صادقانه فارسی، ایده‌های ترکیب‌بندی تامبنیل (متن حداکثر ۳ کلمه‌ای + حس چهره + رنگ‌بندی) و یک readyPrompt برای اعمال تیتر شروع روی تایم‌لاین بده.",
      script_caption:
        "شامل ۳ گزینه قلاب گفتاری ۳ ثانیه اول، بازنویسی طبیعی یک دیالوگ یا نریشن کوتاه فارسی، کپشن آماده اینستاگرام/یوتیوب و هشتگ‌های هدفمند باشد. لحن را دقیقاً با افراد حاضر هماهنگ کن.",
      seo_chapters:
        "شامل فصل‌بندی دقیق تایم‌کددار از 00:00 تا پایان مدت ویدیو، عنوان و توضیحات سئوشده فارسی، تگ‌های جستجوپذیر و یک کامنت پین‌شده برای گرفتن نظر مخاطب باشد.",
      sound_pacing:
        "شامل نقشه بالانس صدا (گوینده، موزیک، افکت‌ها به dB)، پیشنهاد سبک موزیک/BPM، ریتم کات‌ها و آرایه soundCues شامل ۴ تا ۱۰ افکت صوتی دقیق با زمان (بین 0 تا duration)، شناسه sfxId واقعی (whoosh, boom, bass_drop, cinematic_impact, dramatic_hit, riser, pop, badumtss, funny_boing, record_scratch, suspense, shutter, applause, typewriter, rewind, gasp_shock, victory_fanfare, heartbeat) و دلیل انتخاب باشد.",
    };

    try {
      const systemPrompt = `تو «${meta.title}» در استودیوی هوش مصنوعی تدوینگر هستی.
وظیفه تخصصی: ${roleSpecificRules[agent]}
اگر پروفایل افراد حاضر ارسال شده باشد، خروجی را کاملاً متناسب با شخصیت، اخلاق، شوخی‌ها و لحن همان افراد شخصی‌سازی کن.
فقط JSON معتبر با این ساختار برگردان:
{
  "title": "عنوان کوتاه نتیجه به فارسی",
  "summary": "جمع‌بندی ۱ تا ۲ جمله‌ای فارسی",
  "items": [
    { "heading": "عنوان مورد", "tag": "برچسب کوتاه", "body": "متن دقیق و قابل استفاده" }
  ],
  "readyPrompt": "پرامپت آماده و کوتاه برای ارسال به تدوینگر AI (اختیاری)",
  "soundCues": [
    { "time": 0.2, "sfxId": "whoosh", "label": "ورود قلاب", "reason": "دلیل کوتاه" }
  ]
}`;

      const userText = [
        `نام پروژه: ${projectName}`,
        `مدت ویدیو: ${Math.round(duration)} ثانیه | سبک: ${channelMode}`,
        segments.length > 0 ? `بخش‌های تایم‌لاین: ${JSON.stringify(segments)}` : "",
        castContext ? `پروفایل افراد حاضر:\n${castContext}` : "",
        userPrompt ? `درخواست کاربر:\n${userPrompt}` : "درخواست کاربر: بهترین پیشنهاد حرفه‌ای را برای همین پروژه تولید کن.",
      ]
        .filter(Boolean)
        .join("\n\n");

      const rawJson = await runTextInteractionWithFallback(
        ai,
        systemPrompt,
        userText,
        REASONING_CANDIDATES,
        true,
        55_000
      );
      const parsed = safeParseJsonObject(rawJson) ?? {};
      const result = sanitizeSpecialistResult(parsed, agent, duration);
      res.json({ result });
    } catch (err) {
      console.error("[/api/ai-specialist]", err);
      const formatted = deps.formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
}
