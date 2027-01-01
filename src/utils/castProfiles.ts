// Shared multi-person cast & behavioral profiling engine for both Tadvin-bin & Tadvin-gar.
// Safe to import in both Node.js (server routes & unit tests) and browser React components.

import {
  PLATFORM_META,
  detectReferencePlatform,
  type ReferencePlatform,
} from "./referenceLinks.ts";

export interface PersonProfile {
  id: string;
  name: string;
  role: string;
  personalityTraits: string[];
  behavioralStyle: string;
  moralAndValues: string;
  speakingStyle: string;
  humorAndTriggers: string;
  strengthsOnCamera: string;
  recordingTips: string;
  editingNotes: string;
  avoidNotes: string;
}

export type CastAnalysisBasis = "video_direct" | "metadata_and_notes" | "manual_notes";

export interface CastProfileGroup {
  id: string;
  title: string;
  sourceUrl?: string;
  platform: ReferencePlatform;
  platformLabel: string;
  thumbnailUrl?: string;
  summary: string;
  groupDynamics: string;
  sharedAudienceTone: string;
  analysisBasis: CastAnalysisBasis;
  accessNote: string;
  people: PersonProfile[];
  activePersonIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActiveCastSelection {
  groupId: string;
  selectedPersonIds: string[];
}

export type CastPromptPurpose = "filming" | "editing" | "both";

export const CAST_STORAGE_KEY = "tadvingar_cast_profiles_v1";
export const ACTIVE_CAST_KEY = "tadvingar_active_cast_v1";

function cleanStr(raw: unknown, maxLen: number, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().replace(/\s+/g, " ");
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function cleanStrArray(raw: unknown, maxItems = 8, maxLen = 60): string[] {
  if (!Array.isArray(raw)) {
    if (typeof raw === "string" && raw.trim()) {
      return raw
        .split(/[،,|\n]+/)
        .map((x) => x.trim().slice(0, maxLen))
        .filter(Boolean)
        .slice(0, maxItems);
    }
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const s = cleanStr(item, maxLen);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function createEmptyPerson(index = 1): PersonProfile {
  return {
    id: `person-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `فرد ${index}`,
    role: index === 1 ? "میزبان اصلی" : "هم‌بازی / مهمان",
    personalityTraits: [],
    behavioralStyle: "",
    moralAndValues: "",
    speakingStyle: "",
    humorAndTriggers: "",
    strengthsOnCamera: "",
    recordingTips: "",
    editingNotes: "",
    avoidNotes: "",
  };
}

export function sanitizePersonProfile(raw: unknown, idx: number): PersonProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const name = cleanStr(p.name, 80, `فرد ${idx + 1}`);
  const idRaw = cleanStr(p.id, 64);
  return {
    id: idRaw || `person-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    role: cleanStr(p.role, 80, idx === 0 ? "میزبان اصلی" : "هم‌بازی / مهمان"),
    personalityTraits: cleanStrArray(p.personalityTraits, 8, 42),
    behavioralStyle: cleanStr(p.behavioralStyle, 360),
    moralAndValues: cleanStr(p.moralAndValues, 300),
    speakingStyle: cleanStr(p.speakingStyle, 300),
    humorAndTriggers: cleanStr(p.humorAndTriggers, 300),
    strengthsOnCamera: cleanStr(p.strengthsOnCamera, 300),
    recordingTips: cleanStr(p.recordingTips, 360),
    editingNotes: cleanStr(p.editingNotes, 360),
    avoidNotes: cleanStr(p.avoidNotes, 280),
  };
}

export function sanitizeCastProfileGroup(raw: unknown): CastProfileGroup {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const sourceUrl = cleanStr(obj.sourceUrl, 500) || undefined;
  const detectedPlatform =
    typeof obj.platform === "string" && obj.platform in PLATFORM_META
      ? (obj.platform as ReferencePlatform)
      : sourceUrl
      ? detectReferencePlatform(sourceUrl)
      : "web";
  const platformLabel =
    cleanStr(obj.platformLabel, 60) || PLATFORM_META[detectedPlatform].label;

  const rawPeople = Array.isArray(obj.people) ? obj.people : [];
  const people = rawPeople
    .map((item, idx) => sanitizePersonProfile(item, idx))
    .filter((x): x is PersonProfile => x !== null)
    .slice(0, 12);

  if (people.length === 0) {
    people.push({
      ...createEmptyPerson(1),
      name: "میزبان اصلی",
      personalityTraits: ["پرانرژی", "صمیمی"],
    });
  }

  const validIds = new Set(people.map((p) => p.id));
  const rawActiveIds = Array.isArray(obj.activePersonIds)
    ? obj.activePersonIds.map((id) => String(id)).filter((id) => validIds.has(id))
    : [];
  const activePersonIds = rawActiveIds.length > 0 ? rawActiveIds : people.map((p) => p.id);

  const basis: CastAnalysisBasis =
    obj.analysisBasis === "video_direct" ||
    obj.analysisBasis === "metadata_and_notes" ||
    obj.analysisBasis === "manual_notes"
      ? obj.analysisBasis
      : "metadata_and_notes";

  const nowIso = new Date().toISOString();
  return {
    id: cleanStr(obj.id, 64) || `cast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanStr(obj.title, 140, `گروه افراد (${platformLabel})`),
    sourceUrl,
    platform: detectedPlatform,
    platformLabel,
    thumbnailUrl: cleanStr(obj.thumbnailUrl, 500) || undefined,
    summary: cleanStr(obj.summary, 800, "پروفایل رفتاری و شخصیتی افراد برای شخصی‌سازی ضبط و تدوین."),
    groupDynamics: cleanStr(obj.groupDynamics, 600),
    sharedAudienceTone: cleanStr(obj.sharedAudienceTone, 280),
    analysisBasis: basis,
    accessNote: cleanStr(obj.accessNote, 400),
    people,
    activePersonIds,
    createdAt: cleanStr(obj.createdAt, 48, nowIso),
    updatedAt: cleanStr(obj.updatedAt, 48, nowIso),
  };
}

export function getSelectedPeople(
  group: CastProfileGroup | null | undefined,
  explicitIds?: string[]
): PersonProfile[] {
  if (!group || !Array.isArray(group.people) || group.people.length === 0) return [];
  const ids =
    Array.isArray(explicitIds) && explicitIds.length > 0
      ? explicitIds
      : group.activePersonIds;
  if (!Array.isArray(ids) || ids.length === 0) return group.people;
  const set = new Set(ids);
  const matched = group.people.filter((p) => set.has(p.id));
  return matched.length > 0 ? matched : group.people;
}

/**
 * Builds a concise, high-signal Persian context block describing all selected people
 * for direct injection into Tadvin-gar (/api/ai-edit, /api/ai-director, /api/ai-specialist)
 * and Tadvin-bin (/api/tadvinbin/production-blueprint, /api/analysis/prompts).
 */
export function buildCastPromptContext(
  group: CastProfileGroup | null | undefined,
  explicitIds?: string[],
  maxLength = 3200
): string {
  if (!group) return "";
  const selected = getSelectedPeople(group, explicitIds);
  if (selected.length === 0) return "";

  const lines: string[] = [
    `پروفایل افراد حاضر (منبع: ${group.title} · ${group.platformLabel}):`,
  ];
  if (group.sharedAudienceTone) {
    lines.push(`لحن مشترک کانال/مخاطب: ${group.sharedAudienceTone}`);
  }
  if (selected.length > 1 && group.groupDynamics) {
    lines.push(`شیمی و پویایی بین افراد: ${group.groupDynamics}`);
  }

  for (const p of selected) {
    const parts: string[] = [`- ${p.name} (${p.role})`];
    if (p.personalityTraits.length > 0) {
      parts.push(`ویژگی‌ها: ${p.personalityTraits.join("، ")}`);
    }
    if (p.behavioralStyle) parts.push(`رفتار: ${p.behavioralStyle}`);
    if (p.moralAndValues) parts.push(`اخلاق و ارزش‌ها: ${p.moralAndValues}`);
    if (p.speakingStyle) parts.push(`لحن و بیان: ${p.speakingStyle}`);
    if (p.humorAndTriggers) parts.push(`شوخی/واکنش‌ها: ${p.humorAndTriggers}`);
    if (p.strengthsOnCamera) parts.push(`نقطه قوت جلوی دوربین: ${p.strengthsOnCamera}`);
    if (p.recordingTips) parts.push(`توصیه ضبط: ${p.recordingTips}`);
    if (p.editingNotes) parts.push(`توصیه ادیت: ${p.editingNotes}`);
    if (p.avoidNotes) parts.push(`پرهیز از: ${p.avoidNotes}`);
    lines.push(parts.join(" | "));
  }

  return lines.join("\n").slice(0, maxLength);
}

/**
 * Enhances any user prompt about creating, recording, or editing a video
 * with tailored guidance based on the selected people's profiles.
 */
export function enrichPromptWithCast(
  rawPrompt: string,
  group: CastProfileGroup | null | undefined,
  options: {
    selectedPersonIds?: string[];
    purpose?: CastPromptPurpose;
  } = {}
): string {
  const prompt = rawPrompt.trim();
  const purpose = options.purpose ?? "both";
  const selected = getSelectedPeople(group, options.selectedPersonIds);

  if (!group || selected.length === 0) return prompt;

  const names = selected.map((p) => p.name).join("، ");
  const header =
    purpose === "filming"
      ? `درخواست ساخت و ضبط ویدیو متناسب با شخصیت ${names}:`
      : purpose === "editing"
      ? `درخواست تدوین ویدیو متناسب با شخصیت ${names}:`
      : `درخواست ساخت، ضبط و تدوین ویدیو متناسب با شخصیت ${names}:`;

  const blocks: string[] = [];
  if (prompt) blocks.push(`${header}\n${prompt}`);

  const guidance: string[] = [];
  if (group.groupDynamics && selected.length > 1) {
    guidance.push(`- هماهنگی و تعامل گروهی (${names}): ${group.groupDynamics}`);
  }
  for (const p of selected) {
    const bits: string[] = [];
    if (p.personalityTraits.length > 0) bits.push(`ویژگی: ${p.personalityTraits.join("، ")}`);
    if (purpose !== "editing" && p.recordingTips) bits.push(`ضبط: ${p.recordingTips}`);
    if (purpose !== "filming" && p.editingNotes) bits.push(`ادیت: ${p.editingNotes}`);
    if (p.speakingStyle) bits.push(`بیان: ${p.speakingStyle}`);
    if (p.moralAndValues) bits.push(`مرزهای اخلاقی/ارزشی: ${p.moralAndValues}`);
    if (p.avoidNotes) bits.push(`پرهیز: ${p.avoidNotes}`);
    if (bits.length > 0) guidance.push(`- ${p.name} (${p.role}): ${bits.join(" | ")}`);
  }

  if (guidance.length > 0) {
    blocks.push(
      `اصول شخصی‌سازی‌شده بر اساس شناخت افراد (منبع: ${group.title}):\n${guidance.join("\n")}`
    );
  }

  if (purpose === "filming" || purpose === "both") {
    blocks.push(
      "خروجی باید قلاب شروع، دیالوگ‌های طبیعی متناسب با لحن هر فرد، نوع واکنش‌ها و نکات جلوی دوربین را مشخص کند."
    );
  }
  if (purpose === "editing" || purpose === "both") {
    blocks.push(
      "در تدوین، کات‌ها، زوم روی واکنش‌ها، نوع میم/زیرنویس و افکت‌های صوتی را کاملاً هماهنگ با اخلاق، حساسیت‌ها و انرژی هر فرد انتخاب کن."
    );
  }

  return blocks.join("\n\n").trim();
}

/**
 * Local offline fallback analyzer so multi-person profiling works smoothly even without internet.
 */
export function buildOfflineCastProfile(params: {
  sourceUrl?: string;
  title?: string;
  notes?: string;
}): CastProfileGroup {
  const url = params.sourceUrl?.trim() || "";
  const platform: ReferencePlatform = url ? detectReferencePlatform(url) : "web";
  const platformLabel = PLATFORM_META[platform].label;
  const notes = (params.notes || "").trim();

  // Extract potential Persian/Latin names mentioned after commas, "و", or numbered lines
  const extractedNames: string[] = [];
  const nameLineRegex = /(?:نام|اسم|فرد|نفر\s*\d+|میزبان|مهمان|رفیق|دوست)[:\s‌-]+([^\n،,|()]{2,30})/g;
  let match: RegExpExecArray | null;
  while ((match = nameLineRegex.exec(notes)) !== null) {
    const candidate = match[1].trim();
    if (candidate && !extractedNames.includes(candidate)) {
      extractedNames.push(candidate);
    }
    if (extractedNames.length >= 6) break;
  }

  const detectTraits = (text: string): string[] => {
    const traits: string[] = [];
    if (/شوخ|طنز|خنده|بامزه/.test(text)) traits.push("شوخ‌طبع");
    if (/جدی|آرام|متین|منطقی/.test(text)) traits.push("آرام و متین");
    if (/هیجان|پرانرژی|تند|پرشور/.test(text)) traits.push("پرانرژی");
    if (/رقابت|کل‌کل|چالش|برد/.test(text)) traits.push("رقابت‌جو");
    if (/محترم|مودب|اخلاق|خانوادگی/.test(text)) traits.push("محترم و خانوادگی");
    if (/صمیمی|دوستانه|خودمانی/.test(text)) traits.push("صمیمی");
    return traits.length > 0 ? traits : ["پرانرژی", "صمیمی", "قابل‌ارتباط"];
  };

  const traits = detectTraits(notes);
  const people: PersonProfile[] =
    extractedNames.length >= 2
      ? extractedNames.map((n, idx) => ({
          id: `offline-person-${Date.now()}-${idx}`,
          name: n,
          role: idx === 0 ? "میزبان اصلی" : "هم‌بازی / مهمان",
          personalityTraits: traits,
          behavioralStyle: notes
            ? `بر اساس توضیحات ثبت‌شده: ${notes.slice(0, 140)}`
            : "تعامل طبیعی و دوستانه جلوی دوربین.",
          moralAndValues: "رعایت احترام متقابل و فضای سالم مناسب مخاطبان کانال.",
          speakingStyle: idx === 0 ? "هدایت‌کننده، روان و پرانرژی" : "واکنشی، خودمانی و مکمل",
          humorAndTriggers: "کل‌کل دوستانه، واکنش‌های لحظه‌ای و شوخی‌های موقعیتی.",
          strengthsOnCamera: idx === 0 ? "شروع قوی و جمع‌بندی موضوع" : "ایجاد پویایی و شیمی دونفره",
          recordingTips: "نگاه مستقیم به لنز، مکث کوتاه ۱ ثانیه‌ای بین جملات برای کات راحت‌تر هوش مصنوعی.",
          editingNotes: "زوم نرم روی واکنش‌های واقعی، زیرنویس خوانا و پرهیز از افکت‌های شلوغ.",
          avoidNotes: "شوخی‌های توهین‌آمیز یا کات‌های بی‌ربط وسط جملات کلیدی.",
        }))
      : [
          {
            id: `offline-person-${Date.now()}-0`,
            name: extractedNames[0] || "میزبان اصلی",
            role: "میزبان و راوی اصلی",
            personalityTraits: traits,
            behavioralStyle: notes
              ? `بر اساس توضیحات شما: ${notes.slice(0, 160)}`
              : "هدایت جریان ویدیو با انرژی و بیان صمیمی.",
            moralAndValues: "احترام به مخاطب، صداقت و فضای سالم.",
            speakingStyle: "خودمانی، مستقیم و با انرژی متناسب با موضوع.",
            humorAndTriggers: "شوخی‌های طبیعی لحظه‌ای و واکنش واقعی.",
            strengthsOnCamera: "حفظ ارتباط با مخاطب و روایت روان.",
            recordingTips: "شروع سریع با قلاب ۳ ثانیه‌ای، نور یکنواخت صورت و فاصله ثابت تا میکروفون.",
            editingNotes: "برش سکوت‌ها، زوم پانچ ملایم در نکات مهم و زیرنویس درشت و خوانا.",
            avoidNotes: "مقدمه طولانی، افکت صوتی بی‌جا و کات روی کلمات مهم.",
          },
          {
            id: `offline-person-${Date.now()}-1`,
            name: "هم‌بازی / مهمان",
            role: "واکنش‌گر و مکمل گفتگو",
            personalityTraits: ["واکنش‌گر", "دوستانه", "رقابت‌جو"],
            behavioralStyle: "افزودن ریتم، دیالوگ متقابل و لحظات غیرمنتظره به ویدیو.",
            moralAndValues: "تعامل محترمانه و پرهیز از حاشیه‌های منفی.",
            speakingStyle: "کوتاه، تیز و پر از واکنش‌های طبیعی.",
            humorAndTriggers: "مکث‌های کمدی و لحظات شکست/پیروزی.",
            strengthsOnCamera: "زنده کردن فضا و افزایش جذابیت بخش‌های دونفره/گروهی.",
            recordingTips: "میکروفون جدا یا نزدیک، نگه داشتن واکنش تا ۲ ثانیه پس از جمله اوج.",
            editingNotes: "بزرگ‌نمایی فیس‌کم روی ری‌اکشن‌ها و استفاده متعادل از افکت صوتی.",
            avoidNotes: "بریدن ری‌اکشن‌های کوتاه و پوشاندن چهره با متن.",
          },
        ];

  return sanitizeCastProfileGroup({
    title: params.title?.trim() || `افراد ${platformLabel} (تحلیل محلی)`,
    sourceUrl: url || undefined,
    platform,
    platformLabel,
    summary:
      "پروفایل اولیه به‌صورت آفلاین و بر اساس توضیحات شما ساخته شد. برای تحلیل عمیق‌تر ویدیو و رفتارهای دقیق، هنگام اتصال به اینترنت دوباره تحلیل را اجرا کنید یا ویژگی‌ها را دستی ویرایش کنید.",
    groupDynamics:
      "شیمی چندنفره بر پایه تعامل زنده، کل‌کل محترمانه و تکمیل نقش‌های میزبان و هم‌بازی شکل می‌گیرد.",
    sharedAudienceTone: "صمیمی، سرگرم‌کننده و قابل‌اعتماد",
    analysisBasis: "manual_notes",
    accessNote:
      "حالت آفلاین/محلی فعال است؛ می‌توانید نام افراد و خصوصیات اخلاقی و رفتاری را مستقیماً تکمیل یا ویرایش کنید.",
    people,
    activePersonIds: people.map((p) => p.id),
  });
}

export function loadCastGroups(): CastProfileGroup[] {
  try {
    const raw = window.localStorage.getItem(CAST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => sanitizeCastProfileGroup(item)).slice(0, 20);
  } catch {
    return [];
  }
}

export function saveCastGroups(groups: CastProfileGroup[]): void {
  try {
    window.localStorage.setItem(CAST_STORAGE_KEY, JSON.stringify(groups.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveCastSelection(): ActiveCastSelection | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_CAST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveCastSelection>;
    if (typeof parsed?.groupId !== "string" || !parsed.groupId.trim()) return null;
    return {
      groupId: parsed.groupId,
      selectedPersonIds: Array.isArray(parsed.selectedPersonIds)
        ? parsed.selectedPersonIds.map((id) => String(id))
        : [],
    };
  } catch {
    return null;
  }
}

export function saveActiveCastSelection(sel: ActiveCastSelection | null): void {
  try {
    if (!sel) {
      window.localStorage.removeItem(ACTIVE_CAST_KEY);
      return;
    }
    window.localStorage.setItem(ACTIVE_CAST_KEY, JSON.stringify(sel));
  } catch {
    // ignore storage quota errors
  }
}
