// Pure, deterministic AI response parsing, clamping, and error-mapping utilities.
// Safe to import in both server.ts (Node/tsx) and browser components.

export function clampNum(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function round2(n: number): number {
  return Number(n.toFixed(2));
}

export function safeParseJsonObject(raw: string | undefined | null): Record<string, unknown> | null {
  if (typeof raw !== "string") return null;
  let cleaned = raw.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return null;

  // Strip common markdown code fences
  cleaned = cleaned
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParse = (str: string): Record<string, unknown> | null => {
    try {
      const val = JSON.parse(str);
      if (val && typeof val === "object" && !Array.isArray(val)) {
        return val as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  // Fallback: extract outermost balanced JSON object ignoring braces inside strings
  const firstBrace = cleaned.indexOf("{");
  if (firstBrace === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  let endIndex = -1;

  for (let i = firstBrace; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        endIndex = i;
        break;
      }
    }
  }

  if (endIndex > firstBrace) {
    return tryParse(cleaned.slice(firstBrace, endIndex + 1));
  }

  const lastBrace = cleaned.lastIndexOf("}");
  if (lastBrace > firstBrace) {
    return tryParse(cleaned.slice(firstBrace, lastBrace + 1));
  }

  return null;
}

export function mapFriendlyAiError(status: number, rawMessage: string, contextLabel = "هوش مصنوعی"): string {
  const msg = String(rawMessage || "").trim();
  if (/timeout|timed out|aborted|ETIMEDOUT/i.test(msg) || status === 504) {
    return `زمان پاسخ‌گویی ${contextLabel} به پایان رسید. لطفاً دوباره امتحان کنید یا دستور را کوتاه‌تر بنویسید.`;
  }
  if (status === 400 && /API_KEY/i.test(msg)) {
    return "کلید API نامعتبر است. لطفاً کلید GEMINI_API_KEY را در بخش Settings > Secrets بررسی کنید.";
  }
  if (status === 403 || /PERMISSION_DENIED/i.test(msg)) {
    return "دسترسی به API مجاز نیست. لطفاً کلید خود را در بخش Settings > Secrets بررسی کنید.";
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return "سهمیه درخواست‌های API موقتاً پر شده است. چند لحظه صبر کنید یا پلن خود را در Settings > Secrets بررسی کنید.";
  }
  if (status === 503 || /overloaded|unavailable/i.test(msg)) {
    return `سرویس ${contextLabel} موقتاً شلوغ است. لطفاً چند ثانیه دیگر دوباره تلاش کنید.`;
  }
  return msg
    ? `خطا در ${contextLabel}: ${msg}`
    : `خطا در ارتباط با ${contextLabel}. لطفاً دوباره تلاش کنید.`;
}

const VALID_SHORT_STYLES = new Set([
  "funny",
  "exciting",
  "reaction",
  "twist",
  "dialogue",
  "fast_viral",
]);

const VALID_HOOK_CATEGORIES = new Set([
  "comedy",
  "challenge",
  "football_gaming",
  "curiosity",
  "dramatic",
  "direct_value",
]);

const VALID_INTRO_STYLES = new Set([
  "comedy",
  "energetic",
  "cinematic",
  "mysterious",
  "gaming_football",
  "fast_viral",
]);

const VALID_SEVERITIES = new Set(["low", "medium", "high"]);
const VALID_FIX_TYPES = new Set([
  "cut",
  "zoom",
  "meme",
  "sfx",
  "pace",
  "caption",
  "suspense",
]);

export function sanitizeShortsList(
  rawShorts: unknown,
  duration: number,
  minDur: number,
  maxDur: number,
  allowedMemes: Set<string>,
  allowedSfx: Set<string>
) {
  const safeDur = Math.max(5, Number(duration) || 60);
  const safeMin = Math.min(safeDur, Math.max(3, minDur));
  const safeMax = Math.min(safeDur, Math.max(safeMin + 2, maxDur));

  const list = Array.isArray(rawShorts) ? rawShorts : [];
  return list
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const s = item as Record<string, unknown>;

      let start = clampNum(s.start, 0, Math.max(0, safeDur - 3), idx * 5);
      let end = clampNum(s.end, start + 3, safeDur, Math.min(safeDur, start + Math.min(20, safeMax)));
      if (end - start < Math.min(3, safeDur)) {
        start = Math.max(0, safeDur - Math.min(safeDur, safeMin));
        end = safeDur;
      }
      if (end - start > safeMax + 5) {
        end = Math.min(safeDur, start + safeMax);
      }
      const clipLen = Math.max(1, end - start);

      const cutsRaw = Array.isArray(s.cuts) ? s.cuts : [];
      const cuts = cutsRaw
        .map((cItem, ci) => {
          if (!cItem || typeof cItem !== "object") return null;
          const c = cItem as Record<string, unknown>;
          const cs = clampNum(c.start, start, end - 0.3, start);
          const ce = clampNum(c.end, cs + 0.3, end, end);
          return {
            start: round2(cs),
            end: round2(ce),
            label:
              typeof c.label === "string" && c.label.trim()
                ? c.label.trim().slice(0, 60)
                : `برش ${ci + 1}`,
            speed: round2(clampNum(c.speed, 0.4, 3, 1)),
            effect:
              typeof c.effect === "string" && c.effect.trim()
                ? c.effect.trim().slice(0, 32)
                : "none",
            zoomLevel: round2(clampNum(c.zoomLevel, 1, 2.2, 1)),
            freezeFrame: Boolean(c.freezeFrame),
            cameraMode:
              c.cameraMode === "facecam_zoom" || c.cameraMode === "pip"
                ? c.cameraMode
                : "normal",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 12);

      const captionsRaw = Array.isArray(s.captions) ? s.captions : [];
      const captions = captionsRaw
        .map((capItem) => {
          if (!capItem || typeof capItem !== "object") return null;
          const cap = capItem as Record<string, unknown>;
          const text = typeof cap.text === "string" ? cap.text.trim().slice(0, 100) : "";
          if (!text) return null;
          const timeOffset = clampNum(cap.timeOffset, 0, Math.max(0, clipLen - 0.5), 0);
          const dur = clampNum(cap.duration, 0.6, Math.max(0.6, clipLen - timeOffset), 2.5);
          return {
            timeOffset: round2(timeOffset),
            duration: round2(dur),
            text,
            ...(typeof cap.style === "string" && cap.style.trim() ? { style: cap.style.trim().slice(0, 32) } : {}),
            ...(typeof cap.customColor === "string" && /^#[0-9a-fA-F]{6}$/.test(cap.customColor.trim())
              ? { customColor: cap.customColor.trim() }
              : {}),
            ...(typeof cap.fontFamily === "string" && cap.fontFamily.trim()
              ? { fontFamily: cap.fontFamily.trim().slice(0, 48) }
              : {}),
            ...(Number.isFinite(Number(cap.scale))
              ? { scale: round2(clampNum(cap.scale, 0.7, 1.8, 1.05)) }
              : {}),
            ...(typeof cap.animIn === "string" && cap.animIn.trim()
              ? { animIn: cap.animIn.trim().slice(0, 32) }
              : {}),
            ...(typeof cap.animOut === "string" && cap.animOut.trim()
              ? { animOut: cap.animOut.trim().slice(0, 32) }
              : {}),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 16);

      const memesRaw = Array.isArray(s.memes) ? s.memes : [];
      const memes = memesRaw
        .map((mItem) => {
          if (!mItem || typeof mItem !== "object") return null;
          const m = mItem as Record<string, unknown>;
          const memeId =
            typeof m.memeId === "string" && allowedMemes.has(m.memeId)
              ? m.memeId
              : "shocked_cat";
          const timeOffset = clampNum(m.timeOffset, 0, Math.max(0, clipLen - 0.5), 1);
          const dur = clampNum(m.duration, 0.6, Math.max(0.6, clipLen - timeOffset), 2);
          return {
            timeOffset: round2(timeOffset),
            duration: round2(dur),
            memeId,
            caption: typeof m.caption === "string" ? m.caption.trim().slice(0, 60) : "",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 6);

      const sfxRaw = Array.isArray(s.sfx) ? s.sfx : [];
      const sfx = sfxRaw
        .map((sfItem) => {
          if (!sfItem || typeof sfItem !== "object") return null;
          const sf = sfItem as Record<string, unknown>;
          const sfxId =
            typeof sf.sfxId === "string" && allowedSfx.has(sf.sfxId)
              ? sf.sfxId
              : "whoosh";
          return {
            timeOffset: round2(clampNum(sf.timeOffset, 0, Math.max(0, clipLen - 0.1), 0.2)),
            sfxId,
            label:
              typeof sf.label === "string" && sf.label.trim()
                ? sf.label.trim().slice(0, 40)
                : sfxId,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 10);

      const transitionsRaw = Array.isArray(s.transitions) ? s.transitions : [];
      const transitions = transitionsRaw
        .map((trItem) => {
          if (!trItem || typeof trItem !== "object") return null;
          const tr = trItem as Record<string, unknown>;
          const transition =
            typeof tr.transition === "string" && tr.transition.trim()
              ? tr.transition.trim().slice(0, 32)
              : "";
          if (!transition || transition === "cut") return null;
          return {
            timeOffset: round2(clampNum(tr.timeOffset, 0, Math.max(0, clipLen - 0.2), 1)),
            transition,
            label:
              typeof tr.label === "string" && tr.label.trim()
                ? tr.label.trim().slice(0, 36)
                : transition,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 8);

      const styleStr = typeof s.style === "string" ? s.style.trim() : "";

      return {
        id:
          typeof s.id === "string" && s.id.trim()
            ? s.id.trim().slice(0, 32)
            : `short_${Date.now()}_${idx + 1}`,
        title:
          typeof s.title === "string" && s.title.trim()
            ? s.title.trim().slice(0, 90)
            : `شورت پیشنهادی ${idx + 1}`,
        hookLine:
          typeof s.hookLine === "string" && s.hookLine.trim()
            ? s.hookLine.trim().slice(0, 140)
            : "این لحظه رو از دست نده!",
        style: VALID_SHORT_STYLES.has(styleStr) ? styleStr : "exciting",
        reason:
          typeof s.reason === "string" && s.reason.trim()
            ? s.reason.trim().slice(0, 220)
            : "مناسب برای جذب سریع مخاطب در یوتیوب شورتز",
        start: round2(start),
        end: round2(end),
        cropFocusX: round2(clampNum(s.cropFocusX, 0.15, 0.85, 0.5)),
        cropFocusY: round2(clampNum(s.cropFocusY, 0.15, 0.85, 0.45)),
        musicMood:
          typeof s.musicMood === "string" && s.musicMood.trim()
            ? s.musicMood.trim().slice(0, 48)
            : "پرانرژی",
        estimatedScore: Math.round(clampNum(s.estimatedScore, 50, 96, 76)),
        cuts:
          cuts.length > 0
            ? cuts
            : [
                {
                  start: round2(start),
                  end: round2(end),
                  label: "بخش اصلی شورت",
                  speed: 1,
                  effect: "none",
                  zoomLevel: 1,
                  freezeFrame: false,
                  cameraMode: "normal",
                },
              ],
        captions,
        memes,
        sfx,
        ...(transitions.length > 0 ? { transitions } : {}),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 6);
}

export function sanitizeHookRetentionResponse(
  parsed: Record<string, unknown>,
  duration: number
) {
  const safeDur = Math.max(5, Number(duration) || 60);

  const criteria = (Array.isArray(parsed.criteria) ? parsed.criteria : [])
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const c = item as Record<string, unknown>;
      return {
        id: typeof c.id === "string" && c.id.trim() ? c.id.trim().slice(0, 32) : `c_${idx + 1}`,
        label:
          typeof c.label === "string" && c.label.trim()
            ? c.label.trim().slice(0, 60)
            : `معیار ${idx + 1}`,
        score: Math.round(clampNum(c.score, 20, 98, 70)),
        note: typeof c.note === "string" ? c.note.trim().slice(0, 180) : "",
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 8);

  const hooks = (Array.isArray(parsed.hooks) ? parsed.hooks : [])
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const h = item as Record<string, unknown>;
      const text = typeof h.text === "string" ? h.text.trim().slice(0, 180) : "";
      if (!text) return null;
      const category = typeof h.category === "string" ? h.category.trim() : "";
      const recStyle = typeof h.recommendedStyle === "string" ? h.recommendedStyle.trim() : "";
      return {
        id: typeof h.id === "string" && h.id.trim() ? h.id.trim().slice(0, 32) : `h_${idx + 1}`,
        category: VALID_HOOK_CATEGORIES.has(category) ? category : "curiosity",
        text,
        onScreenText:
          typeof h.onScreenText === "string" && h.onScreenText.trim()
            ? h.onScreenText.trim().slice(0, 80)
            : text.slice(0, 48),
        groundedReason:
          typeof h.groundedReason === "string"
            ? h.groundedReason.trim().slice(0, 220)
            : "مرتبط با محتوای فعلی تایم‌لاین",
        sourceTime: round2(clampNum(h.sourceTime, 0, Math.max(0, safeDur - 0.5), 0)),
        teaserDuration: round2(clampNum(h.teaserDuration, 1.5, Math.min(12, safeDur), 4)),
        recommendedStyle: VALID_INTRO_STYLES.has(recStyle) ? recStyle : "energetic",
        noSpoilerSafe: typeof h.noSpoilerSafe === "boolean" ? h.noSpoilerSafe : true,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 8);

  const introPlans = (Array.isArray(parsed.introPlans) ? parsed.introPlans : [])
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const p = item as Record<string, unknown>;
      const style = typeof p.style === "string" ? p.style.trim() : "";
      const totalDuration = round2(clampNum(p.totalDuration, 3, Math.min(20, safeDur), 8));
      const beatsRaw = Array.isArray(p.beats) ? p.beats : [];
      const beats = beatsRaw
        .map((bItem, bi) => {
          if (!bItem || typeof bItem !== "object") return null;
          const b = bItem as Record<string, unknown>;
          const start = clampNum(b.start, 0, Math.max(0, totalDuration - 0.5), bi * 2);
          const end = clampNum(b.end, start + 0.5, totalDuration, Math.min(totalDuration, start + 2.5));
          return {
            start: round2(start),
            end: round2(end),
            label:
              typeof b.label === "string" && b.label.trim()
                ? b.label.trim().slice(0, 70)
                : `ضرب‌آهنگ ${bi + 1}`,
            effect:
              typeof b.effect === "string" && b.effect.trim() ? b.effect.trim().slice(0, 32) : "zoom",
            speedRampPreset:
              typeof b.speedRampPreset === "string" && b.speedRampPreset.trim()
                ? b.speedRampPreset.trim().slice(0, 32)
                : "none",
            sfxId:
              typeof b.sfxId === "string" && b.sfxId.trim() ? b.sfxId.trim().slice(0, 32) : "whoosh",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 5);

      return {
        hookId:
          typeof p.hookId === "string" && p.hookId.trim()
            ? p.hookId.trim().slice(0, 32)
            : hooks[idx]?.id || `h_${idx + 1}`,
        hookText:
          typeof p.hookText === "string" && p.hookText.trim()
            ? p.hookText.trim().slice(0, 180)
            : hooks[idx]?.text || "شروع پرانرژی",
        style: VALID_INTRO_STYLES.has(style) ? style : "energetic",
        totalDuration,
        musicMood:
          typeof p.musicMood === "string" && p.musicMood.trim()
            ? p.musicMood.trim().slice(0, 50)
            : "پرانرژی",
        onScreenHook:
          typeof p.onScreenHook === "string" && p.onScreenHook.trim()
            ? p.onScreenHook.trim().slice(0, 90)
            : hooks[idx]?.onScreenText || "شروع هیجانی!",
        beats,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 4);

  const dropPoints = (Array.isArray(parsed.dropPoints) ? parsed.dropPoints : [])
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const d = item as Record<string, unknown>;
      const time = clampNum(d.time, 0, Math.max(0, safeDur - 0.5), 0);
      const endTime = clampNum(d.endTime, time + 1, safeDur, Math.min(safeDur, time + 8));
      const sev = typeof d.severity === "string" ? d.severity.trim() : "";
      const fixType = typeof d.fixType === "string" ? d.fixType.trim() : "";
      return {
        id: typeof d.id === "string" && d.id.trim() ? d.id.trim().slice(0, 32) : `d_${idx + 1}`,
        time: round2(time),
        endTime: round2(endTime),
        severity: VALID_SEVERITIES.has(sev) ? sev : "medium",
        reason:
          typeof d.reason === "string" && d.reason.trim()
            ? d.reason.trim().slice(0, 200)
            : "احتمال کاهش ریتم",
        fixType: VALID_FIX_TYPES.has(fixType) ? fixType : "zoom",
        suggestion:
          typeof d.suggestion === "string" && d.suggestion.trim()
            ? d.suggestion.trim().slice(0, 200)
            : "یک زوم نرم یا تغییر ریتم در این نقطه اضافه کنید.",
        suggestedText: typeof d.suggestedText === "string" ? d.suggestedText.trim().slice(0, 80) : "",
        suggestedMemeId: typeof d.suggestedMemeId === "string" ? d.suggestedMemeId.trim().slice(0, 40) : "",
        suggestedSfxId: typeof d.suggestedSfxId === "string" ? d.suggestedSfxId.trim().slice(0, 40) : "",
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 8);

  const bridges = (Array.isArray(parsed.bridges) ? parsed.bridges : [])
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const b = item as Record<string, unknown>;
      const text = typeof b.text === "string" ? b.text.trim().slice(0, 140) : "";
      if (!text) return null;
      const time = clampNum(b.time, 0, Math.max(0, safeDur - 1), 0);
      const paysOffAt = clampNum(b.paysOffAt, time + 1, safeDur, Math.min(safeDur, time + 15));
      return {
        id: typeof b.id === "string" && b.id.trim() ? b.id.trim().slice(0, 32) : `b_${idx + 1}`,
        time: round2(time),
        text,
        paysOffAt: round2(paysOffAt),
        reason: typeof b.reason === "string" ? b.reason.trim().slice(0, 160) : "",
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 6);

  const actionableFixes = (Array.isArray(parsed.actionableFixes) ? parsed.actionableFixes : [])
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim().slice(0, 180))
    .slice(0, 8);

  return {
    summary:
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 500)
        : "تحلیل محتوایی جذب و نگه‌داشت مخاطب آماده شد.",
    overallEstimatedScore: Math.round(clampNum(parsed.overallEstimatedScore, 40, 98, 72)),
    criteria,
    hooks,
    introPlans,
    dropPoints,
    bridges,
    actionableFixes,
  };
}
