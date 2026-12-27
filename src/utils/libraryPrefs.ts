import type { CustomSynthSfxSpec } from "../types/editor";

const FAVORITES_KEY = "tadvingar_lib_favorites_v1";
const SYNTH_SFX_KEY = "tadvingar_custom_synth_sfx_v1";

export interface LibraryFavorites {
  memes: string[];
  sfx: string[];
  transitions: string[];
  overlays: string[];
  fonts: string[];
}

const EMPTY_FAVS: LibraryFavorites = {
  memes: [],
  sfx: [],
  transitions: [],
  overlays: [],
  fonts: [],
};

export function loadLibraryFavorites(): LibraryFavorites {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return { ...EMPTY_FAVS };
    const parsed = JSON.parse(raw) as Partial<LibraryFavorites>;
    return {
      memes: Array.isArray(parsed.memes) ? parsed.memes : [],
      sfx: Array.isArray(parsed.sfx) ? parsed.sfx : [],
      transitions: Array.isArray(parsed.transitions) ? parsed.transitions : [],
      overlays: Array.isArray(parsed.overlays) ? parsed.overlays : [],
      fonts: Array.isArray(parsed.fonts) ? parsed.fonts : [],
    };
  } catch {
    return { ...EMPTY_FAVS };
  }
}

export function saveLibraryFavorites(favs: LibraryFavorites): void {
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleFavoriteItem(
  favs: LibraryFavorites,
  bucket: keyof LibraryFavorites,
  id: string
): LibraryFavorites {
  const list = favs[bucket];
  const exists = list.includes(id);
  const next: LibraryFavorites = {
    ...favs,
    [bucket]: exists ? list.filter((item) => item !== id) : [...list, id],
  };
  saveLibraryFavorites(next);
  return next;
}

export function loadCustomSynthSfxList(): CustomSynthSfxSpec[] {
  try {
    const raw = window.localStorage.getItem(SYNTH_SFX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSynthSfxList(list: CustomSynthSfxSpec[]): void {
  try {
    window.localStorage.setItem(SYNTH_SFX_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}
