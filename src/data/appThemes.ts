export type AppThemeId =
  | "amber_espresso"
  | "midnight_ocean"
  | "emerald_forest"
  | "royal_plum"
  | "warm_cream"
  | "arctic_mist";

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  tone: "dark" | "light";
  description: string;
  swatches: [string, string, string];
  vars: {
    bg: string;
    surface: string;
    surfaceElevated: string;
    border: string;
    accent: string;
    accentWarm: string;
    text: string;
    textMuted: string;
    scrollbarTrack: string;
    scrollbarThumb: string;
    heroGradient: string;
  };
}

export const APP_THEME_STORAGE_KEY = "tadvingar_app_theme_v1";
export const DEFAULT_APP_THEME_ID: AppThemeId = "amber_espresso";

export const APP_THEMES: AppThemeOption[] = [
  {
    id: "amber_espresso",
    name: "کهربا و اسپرسو",
    tone: "dark",
    description: "تم سینمایی گرم و کلاسیک (پیش‌فرض)",
    swatches: ["#0E0B0A", "#211915", "#F59E0B"],
    vars: {
      bg: "#0E0B0A",
      surface: "#171210",
      surfaceElevated: "#211915",
      border: "rgba(255, 224, 194, 0.09)",
      accent: "#F59E0B",
      accentWarm: "#EA580C",
      text: "#FBF4ED",
      textMuted: "#B8A79B",
      scrollbarTrack: "#140F0D",
      scrollbarThumb: "rgba(245, 178, 108, 0.34)",
      heroGradient:
        "radial-gradient(62% 85% at 14% 0%, rgba(234, 88, 12, 0.34), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(190, 24, 93, 0.24), transparent 62%), linear-gradient(180deg, #2B1710 0%, #1F120E 42%, #130E0C 82%, #0E0B0A 100%)",
    },
  },
  {
    id: "midnight_ocean",
    name: "اقیانوس نیمه‌شب",
    tone: "dark",
    description: "آبی شبانه عمیق با تأکید فیروزه‌ای",
    swatches: ["#08111E", "#122138", "#38BDF8"],
    vars: {
      bg: "#08111E",
      surface: "#0E1A2D",
      surfaceElevated: "#152640",
      border: "rgba(148, 197, 255, 0.14)",
      accent: "#38BDF8",
      accentWarm: "#0EA5E9",
      text: "#EDF6FF",
      textMuted: "#9AB4CE",
      scrollbarTrack: "#0B1626",
      scrollbarThumb: "rgba(56, 189, 248, 0.35)",
      heroGradient:
        "radial-gradient(62% 85% at 14% 0%, rgba(14, 165, 233, 0.32), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(99, 102, 241, 0.26), transparent 62%), linear-gradient(180deg, #0D223D 0%, #0A182D 48%, #08111E 100%)",
    },
  },
  {
    id: "emerald_forest",
    name: "جنگل زمردی",
    tone: "dark",
    description: "سبز تیره آرامش‌بخش با درخشش نعنایی",
    swatches: ["#071411", "#112822", "#34D399"],
    vars: {
      bg: "#071411",
      surface: "#0D1E1A",
      surfaceElevated: "#142B25",
      border: "rgba(110, 231, 183, 0.14)",
      accent: "#34D399",
      accentWarm: "#10B981",
      text: "#ECFCF5",
      textMuted: "#97C2B4",
      scrollbarTrack: "#0A1915",
      scrollbarThumb: "rgba(52, 211, 153, 0.34)",
      heroGradient:
        "radial-gradient(62% 85% at 14% 0%, rgba(16, 185, 129, 0.28), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(20, 184, 166, 0.22), transparent 62%), linear-gradient(180deg, #0E2B24 0%, #0A1D18 48%, #071411 100%)",
    },
  },
  {
    id: "royal_plum",
    name: "آلویی سلطنتی",
    tone: "dark",
    description: "بنفش مخملی تیره با تناژ رز و یاسی",
    swatches: ["#120B18", "#241730", "#E879F9"],
    vars: {
      bg: "#120B18",
      surface: "#1B1124",
      surfaceElevated: "#271834",
      border: "rgba(232, 121, 249, 0.14)",
      accent: "#E879F9",
      accentWarm: "#C026D3",
      text: "#FBF1FF",
      textMuted: "#C2A9CE",
      scrollbarTrack: "#160E1E",
      scrollbarThumb: "rgba(232, 121, 249, 0.34)",
      heroGradient:
        "radial-gradient(62% 85% at 14% 0%, rgba(192, 38, 211, 0.28), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(244, 63, 94, 0.22), transparent 62%), linear-gradient(180deg, #2D153B 0%, #1C0E26 48%, #120B18 100%)",
    },
  },
  {
    id: "warm_cream",
    name: "کِرِم روزانه (روشن)",
    tone: "light",
    description: "روشن و لطیف با حس کاغذ گرم و کهربایی",
    swatches: ["#FBF7F0", "#EFE5D5", "#D97706"],
    vars: {
      bg: "#F8F3EA",
      surface: "#FFFDF9",
      surfaceElevated: "#EFE7D9",
      border: "rgba(120, 82, 42, 0.16)",
      accent: "#D97706",
      accentWarm: "#EA580C",
      text: "#241911",
      textMuted: "#6B5645",
      scrollbarTrack: "#ECE3D3",
      scrollbarThumb: "rgba(180, 112, 36, 0.38)",
      heroGradient:
        "radial-gradient(62% 85% at 14% 0%, rgba(245, 158, 11, 0.22), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(234, 88, 12, 0.14), transparent 62%), linear-gradient(180deg, #F4E8D5 0%, #F7EFE2 52%, #F8F3EA 100%)",
    },
  },
  {
    id: "arctic_mist",
    name: "مه قطبی (روشن)",
    tone: "light",
    description: "تم روشن، تمیز و مدرن با طیف آبی‌فیروزه‌ای",
    swatches: ["#F1F5F9", "#E2E8F0", "#0284C7"],
    vars: {
      bg: "#F1F5F9",
      surface: "#FFFFFF",
      surfaceElevated: "#E2E8F0",
      border: "rgba(15, 23, 42, 0.12)",
      accent: "#0284C7",
      accentWarm: "#0EA5E9",
      text: "#0F172A",
      textMuted: "#475569",
      scrollbarTrack: "#E2E8F0",
      scrollbarThumb: "rgba(2, 132, 199, 0.35)",
      heroGradient:
        "radial-gradient(62% 85% at 14% 0%, rgba(14, 165, 233, 0.18), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(99, 102, 241, 0.12), transparent 62%), linear-gradient(180deg, #E0EEF8 0%, #EAF2F9 52%, #F1F5F9 100%)",
    },
  },
];

export function isValidAppThemeId(value: string | null | undefined): value is AppThemeId {
  return APP_THEMES.some((t) => t.id === value);
}

export function getAppThemeById(id: string | null | undefined): AppThemeOption {
  return APP_THEMES.find((t) => t.id === id) ?? APP_THEMES[0];
}

export function loadSavedAppTheme(): AppThemeId {
  if (typeof window === "undefined") return DEFAULT_APP_THEME_ID;
  try {
    const raw = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    return isValidAppThemeId(raw) ? raw : DEFAULT_APP_THEME_ID;
  } catch {
    return DEFAULT_APP_THEME_ID;
  }
}

export function saveAndApplyAppTheme(id: AppThemeId): AppThemeOption {
  const theme = getAppThemeById(id);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.appTheme = theme.id;
    root.dataset.themeTone = theme.tone;
    root.style.colorScheme = theme.tone;
    root.style.setProperty("--studio-bg", theme.vars.bg);
    root.style.setProperty("--studio-surface", theme.vars.surface);
    root.style.setProperty("--studio-surface-elevated", theme.vars.surfaceElevated);
    root.style.setProperty("--studio-border", theme.vars.border);
    root.style.setProperty("--studio-accent", theme.vars.accent);
    root.style.setProperty("--studio-accent-warm", theme.vars.accentWarm);
    root.style.setProperty("--studio-text", theme.vars.text);
    root.style.setProperty("--studio-text-muted", theme.vars.textMuted);
    root.style.setProperty("--studio-scroll-track", theme.vars.scrollbarTrack);
    root.style.setProperty("--studio-scroll-thumb", theme.vars.scrollbarThumb);
    root.style.setProperty("--studio-hero-gradient", theme.vars.heroGradient);
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(APP_THEME_STORAGE_KEY, theme.id);
    } catch {
      // ignore storage quota errors
    }
  }
  return theme;
}
