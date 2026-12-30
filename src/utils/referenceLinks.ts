export type ReferencePlatform =
  | "youtube"
  | "instagram"
  | "tiktok"
  | "aparat"
  | "vimeo"
  | "twitch"
  | "x"
  | "telegram"
  | "gdrive"
  | "direct_video"
  | "web";

export interface PlatformMeta {
  id: ReferencePlatform;
  label: string;
  shortLabel: string;
  badgeClass: string;
  supportsDirectVideoHint: boolean;
}

export const PLATFORM_META: Record<ReferencePlatform, PlatformMeta> = {
  youtube: {
    id: "youtube",
    label: "یوتیوب",
    shortLabel: "YouTube",
    badgeClass: "bg-red-500/18 text-red-200 border-red-400/35",
    supportsDirectVideoHint: true,
  },
  instagram: {
    id: "instagram",
    label: "اینستاگرام",
    shortLabel: "Instagram",
    badgeClass: "bg-pink-500/18 text-pink-200 border-pink-400/35",
    supportsDirectVideoHint: false,
  },
  tiktok: {
    id: "tiktok",
    label: "تیک‌تاک",
    shortLabel: "TikTok",
    badgeClass: "bg-cyan-500/18 text-cyan-200 border-cyan-400/35",
    supportsDirectVideoHint: false,
  },
  aparat: {
    id: "aparat",
    label: "آپارات",
    shortLabel: "Aparat",
    badgeClass: "bg-rose-500/18 text-rose-200 border-rose-400/35",
    supportsDirectVideoHint: false,
  },
  vimeo: {
    id: "vimeo",
    label: "ویمیو",
    shortLabel: "Vimeo",
    badgeClass: "bg-sky-500/18 text-sky-200 border-sky-400/35",
    supportsDirectVideoHint: false,
  },
  twitch: {
    id: "twitch",
    label: "توییچ",
    shortLabel: "Twitch",
    badgeClass: "bg-violet-500/18 text-violet-200 border-violet-400/35",
    supportsDirectVideoHint: false,
  },
  x: {
    id: "x",
    label: "ایکس / توییتر",
    shortLabel: "X",
    badgeClass: "bg-stone-500/20 text-stone-200 border-stone-400/35",
    supportsDirectVideoHint: false,
  },
  telegram: {
    id: "telegram",
    label: "تلگرام",
    shortLabel: "Telegram",
    badgeClass: "bg-sky-500/18 text-sky-200 border-sky-400/35",
    supportsDirectVideoHint: false,
  },
  gdrive: {
    id: "gdrive",
    label: "گوگل درایو",
    shortLabel: "Drive",
    badgeClass: "bg-emerald-500/18 text-emerald-200 border-emerald-400/35",
    supportsDirectVideoHint: false,
  },
  direct_video: {
    id: "direct_video",
    label: "لینک مستقیم ویدیو",
    shortLabel: "MP4/Video",
    badgeClass: "bg-amber-500/18 text-amber-200 border-amber-400/35",
    supportsDirectVideoHint: true,
  },
  web: {
    id: "web",
    label: "لینک وب / پلتفرم دیگر",
    shortLabel: "Web",
    badgeClass: "bg-orange-500/18 text-orange-200 border-orange-400/35",
    supportsDirectVideoHint: false,
  },
};

export interface ReferenceStyleProfile {
  title: string;
  platformLabel: string;
  author?: string;
  thumbnailUrl?: string;
  summary: string;
  hookStyle: string;
  pacing: string;
  visualTone: string;
  audioAndSfx: string;
  textAndSubtitleStyle: string;
  colorMood: string;
  keyTechniques: string[];
  replicationPrompt: string;
  analysisBasis: "video_direct" | "metadata_and_notes" | "notes_only";
  accessNote?: string;
}

export interface ReferenceLinkRecord {
  id: string;
  url: string;
  platform: ReferencePlatform;
  userNotes: string;
  tags: string[];
  createdAt: string;
  profile: ReferenceStyleProfile;
}

export type ProductionSceneSection = "hook" | "intro" | "body" | "climax" | "cta" | "broll";

export const SCENE_SECTION_META: Record<
  ProductionSceneSection,
  { label: string; badgeClass: string }
> = {
  hook: {
    label: "قلاب (Hook)",
    badgeClass: "bg-[#D62839]/20 text-rose-200 border-[#D62839]/45",
  },
  intro: {
    label: "معرفی و ورود",
    badgeClass: "bg-amber-500/18 text-amber-200 border-amber-400/35",
  },
  body: {
    label: "بدنه اصلی",
    badgeClass: "bg-orange-500/15 text-orange-200 border-orange-400/30",
  },
  climax: {
    label: "نقطه اوج",
    badgeClass: "bg-yellow-500/20 text-yellow-200 border-yellow-400/40",
  },
  cta: {
    label: "جمع‌بندی و CTA",
    badgeClass: "bg-emerald-500/18 text-emerald-200 border-emerald-400/35",
  },
  broll: {
    label: "نمای مکمل (B-roll)",
    badgeClass: "bg-stone-500/20 text-stone-200 border-stone-400/35",
  },
};

export interface ProductionScene {
  index: number;
  timeRange: string;
  title: string;
  sectionType?: ProductionSceneSection;
  whatToFilm: string;
  spokenLine: string;
  cameraNote: string;
  onScreenText: string;
  sfxNote: string;
  aiEditTip?: string;
}

export interface ProductionBlueprint {
  id: string;
  createdAt: string;
  mode?: "topic_only" | "with_reference_link";
  referencePlatform?: ReferencePlatform;
  referenceBasis?: "video_direct" | "metadata_and_notes" | "notes_only" | "topic_only";
  referenceAccessNote?: string;
  sourceTitle: string;
  sourceUrl?: string;
  goalTopic: string;
  title: string;
  conceptSummary: string;
  targetAudience: string;
  estimatedDuration: string;
  estimatedShootTime: string;
  hookOptions: string[];
  equipmentAndSetup: string[];
  scenes: ProductionScene[];
  filmingChecklist: string[];
  aiEditPrepTips?: string[];
  audienceRetentionTips?: string[];
  avoidMistakes?: string[];
  editingPlan: {
    pacing: string;
    transitions: string;
    audioMusic: string;
    colorMood: string;
    subtitlesFont: string;
  };
  creativeUpgrades: string[];
  editorAiPrompt: string;
  qaHistory: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: string;
  }>;
}

export function resolveBlueprintMode(
  hasReferenceUrl: boolean,
  hasStyleContext: boolean
): "topic_only" | "with_reference_link" {
  return hasReferenceUrl || hasStyleContext ? "with_reference_link" : "topic_only";
}

export function inferSceneSectionType(
  rawType: unknown,
  title: string,
  index: number,
  total: number
): ProductionSceneSection {
  const clean = String(rawType || "").trim().toLowerCase();
  if (
    clean === "hook" ||
    clean === "intro" ||
    clean === "body" ||
    clean === "climax" ||
    clean === "cta" ||
    clean === "broll"
  ) {
    return clean;
  }
  const t = `${clean} ${title}`.toLowerCase();
  if (/قلاب|hook|شروع|۳ ثانیه|سه ثانیه/.test(t)) return "hook";
  if (/معرفی|مقدمه|intro|ورود/.test(t)) return "intro";
  if (/اوج|کلیدی|هیجان|climax|نقطه عطف/.test(t)) return "climax";
  if (/پایان|دعوت|cta|جمع‌بندی|جمع بندی|خداحافظی|outro/.test(t)) return "cta";
  if (/b-roll|broll|مکمل|میان‌پرده|پرده سبز/.test(t)) return "broll";
  if (index === 0) return "hook";
  if (total >= 3 && index === total - 1) return "cta";
  return "body";
}

/** Shared live style reference bridge connecting Tadvin-bin -> Editor AI */
export interface ActiveStyleBridge {
  id: string;
  sourceKind: "reference_link" | "analysis_report" | "blueprint" | "dissection";
  title: string;
  platformLabel?: string;
  summary: string;
  hookStyle?: string;
  pacing?: string;
  audioAndSfx?: string;
  textStyle?: string;
  colorMood?: string;
  keyTechniques?: string[];
  promptTemplate: string;
  createdAt: string;
}

const DIRECT_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|mkv|ogv)(\?|#|$)/i;

export function isPrivateOrUnsafeHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h === "::1" || h === "0.0.0.0" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export function normalizeReferenceUrl(raw: string): string | null {
  let trimmed = (raw || "").trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
      trimmed = `https://${trimmed}`;
    } else {
      return null;
    }
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (isPrivateOrUnsafeHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectReferencePlatform(rawUrl: string): ReferencePlatform {
  const normalized = normalizeReferenceUrl(rawUrl) ?? rawUrl.trim();
  let host = "";
  let pathname = "";
  try {
    const u = new URL(normalized);
    host = u.hostname.toLowerCase().replace(/^www\./, "");
    pathname = u.pathname.toLowerCase();
  } catch {
    return "web";
  }

  if (DIRECT_VIDEO_EXT_RE.test(pathname) || DIRECT_VIDEO_EXT_RE.test(normalized)) {
    return "direct_video";
  }
  if (host === "youtu.be" || host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    return "youtube";
  }
  if (host === "instagr.am" || host.endsWith("instagram.com")) {
    return "instagram";
  }
  if (host.endsWith("tiktok.com")) {
    return "tiktok";
  }
  if (host.endsWith("aparat.com")) {
    return "aparat";
  }
  if (host.endsWith("vimeo.com")) {
    return "vimeo";
  }
  if (host.endsWith("twitch.tv")) {
    return "twitch";
  }
  if (host === "x.com" || host === "twitter.com" || host.endsWith(".twitter.com") || host === "t.co") {
    return "x";
  }
  if (host === "t.me" || host.endsWith("telegram.me") || host.endsWith("telegram.org")) {
    return "telegram";
  }
  if (host.endsWith("drive.google.com")) {
    return "gdrive";
  }
  return "web";
}

export function buildStyleHintFromBridge(bridge: ActiveStyleBridge | null | undefined): string {
  if (!bridge) return "";
  const lines = [
    `[مرجع سبک فعال از تدوین‌بین — «${bridge.title}»${bridge.platformLabel ? ` (${bridge.platformLabel})` : ""}]`,
    bridge.summary ? `خلاصه سبک: ${bridge.summary}` : "",
    bridge.hookStyle ? `سبک قلاب: ${bridge.hookStyle}` : "",
    bridge.pacing ? `ریتم و کات: ${bridge.pacing}` : "",
    bridge.audioAndSfx ? `صدا و افکت صوتی: ${bridge.audioAndSfx}` : "",
    bridge.textStyle ? `سبک متن و زیرنویس: ${bridge.textStyle}` : "",
    bridge.colorMood ? `رنگ و نور: ${bridge.colorMood}` : "",
    bridge.keyTechniques && bridge.keyTechniques.length > 0
      ? `تکنیک‌های کلیدی: ${bridge.keyTechniques.slice(0, 6).join(" | ")}`
      : "",
    `دستور الهام‌گیری: تدوین، کات‌ها، میم‌ها، زیرنویس و افکت‌های صوتی را تا حد امکان به حال‌وهوا و ریتم این مرجع نزدیک کن.`,
  ];
  return lines.filter(Boolean).join("\n").slice(0, 2200);
}

export function bridgeFromReferenceLink(item: ReferenceLinkRecord): ActiveStyleBridge {
  return {
    id: `bridge-ref-${item.id}`,
    sourceKind: "reference_link",
    title: item.profile.title || "مرجع ویدیویی",
    platformLabel: item.profile.platformLabel || PLATFORM_META[item.platform].label,
    summary: item.profile.summary,
    hookStyle: item.profile.hookStyle,
    pacing: item.profile.pacing,
    audioAndSfx: item.profile.audioAndSfx,
    textStyle: item.profile.textAndSubtitleStyle,
    colorMood: item.profile.colorMood,
    keyTechniques: item.profile.keyTechniques,
    promptTemplate:
      item.profile.replicationPrompt ||
      `این ویدیو را با حال‌وهوا و ریتم مرجع «${item.profile.title}» تدوین کن.`,
    createdAt: new Date().toISOString(),
  };
}

export function bridgeFromBlueprint(bp: ProductionBlueprint): ActiveStyleBridge {
  const combinedTechniques = [
    ...bp.creativeUpgrades.slice(0, 3),
    ...(bp.audienceRetentionTips ?? []).slice(0, 2),
    ...(bp.aiEditPrepTips ?? []).slice(0, 1),
  ].filter(Boolean);
  return {
    id: `bridge-bp-${bp.id}`,
    sourceKind: "blueprint",
    title: bp.title,
    platformLabel:
      bp.mode === "with_reference_link" && bp.referencePlatform
        ? `راهنمای تولید · ${PLATFORM_META[bp.referencePlatform].label}`
        : "راهنمای تولید تدوین‌بین",
    summary: bp.conceptSummary,
    hookStyle: bp.hookOptions[0] || "",
    pacing: bp.editingPlan.pacing,
    audioAndSfx: bp.editingPlan.audioMusic,
    textStyle: bp.editingPlan.subtitlesFont,
    colorMood: bp.editingPlan.colorMood,
    keyTechniques: combinedTechniques.slice(0, 6),
    promptTemplate: bp.editorAiPrompt,
    createdAt: new Date().toISOString(),
  };
}
