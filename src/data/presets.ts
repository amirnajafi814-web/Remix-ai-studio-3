import type {
  ChannelModeId,
  EffectId,
  EditorState,
  FilterId,
  MemeId,
  SfxId,
  TextStyleId,
  TransitionId,
} from "../types/editor";
import { createSpeedRampFromPreset } from "../utils/speedRamp";

export interface FilterPreset {
  id: FilterId;
  name: string;
  css: string;
  tint?: string;
  swatch: string;
}

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: "none",
    name: "اصلی",
    css: "none",
    swatch: "from-slate-600 to-slate-800",
  },
  {
    id: "cinematic",
    name: "سینمایی",
    css: "contrast(1.16) saturate(0.88) brightness(0.96)",
    tint: "rgba(18, 52, 74, 0.16)",
    swatch: "from-cyan-900 to-amber-700",
  },
  {
    id: "vibrant",
    name: "پررنگ وایرال",
    css: "saturate(1.38) contrast(1.12) brightness(1.04)",
    swatch: "from-orange-500 to-pink-600",
  },
  {
    id: "vintage",
    name: "نوستالژیک",
    css: "sepia(0.38) contrast(0.95) brightness(1.02) saturate(0.85)",
    tint: "rgba(180, 120, 60, 0.12)",
    swatch: "from-amber-700 to-stone-700",
  },
  {
    id: "noir",
    name: "سیاه و سفید",
    css: "grayscale(1) contrast(1.28) brightness(0.98)",
    swatch: "from-zinc-200 to-zinc-900",
  },
  {
    id: "warm",
    name: "طلایی گرم",
    css: "sepia(0.18) saturate(1.22) brightness(1.05) contrast(1.05)",
    tint: "rgba(245, 158, 11, 0.12)",
    swatch: "from-amber-500 to-orange-800",
  },
  {
    id: "cool",
    name: "آبی سرد",
    css: "saturate(0.95) contrast(1.08) hue-rotate(14deg) brightness(0.97)",
    tint: "rgba(56, 189, 248, 0.14)",
    swatch: "from-sky-500 to-slate-900",
  },
  {
    id: "dreamy",
    name: "رویایی",
    css: "brightness(1.08) saturate(1.1) contrast(0.92)",
    tint: "rgba(232, 121, 249, 0.1)",
    swatch: "from-fuchsia-500 to-indigo-800",
  },
  {
    id: "contrast",
    name: "دراماتیک",
    css: "contrast(1.36) saturate(1.08) brightness(0.92)",
    swatch: "from-neutral-500 to-black",
  },
];

export interface EffectPreset {
  id: EffectId;
  name: string;
  desc: string;
  defaultIntensity?: number;
  mobileCost?: "سبک" | "متوسط";
}

export const EFFECT_PRESETS: EffectPreset[] = [
  { id: "none", name: "بدون افکت", desc: "نمایش ثابت و طبیعی", mobileCost: "سبک" },
  { id: "zoom_in", name: "زوم نرم داخل", desc: "نزدیک‌شدن تدریجی دوربین", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "zoom_out", name: "زوم نرم بیرون", desc: "دورشدن تدریجی دوربین", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "punch_in", name: "پانچ زوم", desc: "ضربه زوم سریع در شروع بخش", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "cinematic_zoom", name: "زوم سینمایی", desc: "حرکت آرام و نرم همراه وینت ظریف", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "velocity_zoom", name: "زوم ولاسیتی", desc: "جهش سرعت و زوم تهاجمی گیمینگ", defaultIntensity: 1.1, mobileCost: "سبک" },
  { id: "whip_pan", name: "ویپ‌پن سریع", desc: "چرخش افقی تند همراه رد حرکت", defaultIntensity: 1, mobileCost: "متوسط" },
  { id: "motion_blur", name: "موشن بلور", desc: "رد حرکت جهت‌دار در لحظه اکشن", defaultIntensity: 1, mobileCost: "متوسط" },
  { id: "shake", name: "لرزش دوربین", desc: "حس اکشن و شوک لحظه‌ای", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "glitch", name: "گلیچ دیجیتال", desc: "خطوط و پرش تصویر مدرن", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "rgb_split", name: "تفکیک رنگ RGB", desc: "هاله قرمز و آبی سینمایی", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "flash", name: "فلش ضربه‌ای", desc: "نور سفید کوتاه روی کات", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "light_leaks", name: "نشت نور سینمایی", desc: "پرتوهای طلایی و گرم متحرک", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "smoke", name: "دود اتمسفریک", desc: "لایه دود نرم و متحرک روی تصویر", defaultIntensity: 0.9, mobileCost: "متوسط" },
  { id: "lightning", name: "رعد و برق", desc: "صاعقه و فلش الکتریکی ناگهانی", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "explosion", name: "انفجار و جرقه", desc: "موج انفجار، آتش و ذرات داغ", defaultIntensity: 1, mobileCost: "متوسط" },
  { id: "particles", name: "ذرات نورانی", desc: "ذرات معلق و درخشش متحرک", defaultIntensity: 0.9, mobileCost: "متوسط" },
  { id: "cartoon_meme", name: "حالت کارتونی/میم", desc: "کادر کمیک، خطوط سرعت و لرزش طنز", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "vignette", name: "سایه اطراف", desc: "تمرکز نگاه روی سوژه وسط", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "letterbox", name: "کادر سینمایی", desc: "نوارهای مشکی بالا و پایین", defaultIntensity: 1, mobileCost: "سبک" },
  { id: "blur_pulse", name: "نبض فوکوس", desc: "بلور نرم لحظه‌ای در شروع", defaultIntensity: 1, mobileCost: "متوسط" },
];

export const TRANSITION_PRESETS: Array<{ id: TransitionId; name: string; defaultDuration: number }> = [
  { id: "cut", name: "کات سریع", defaultDuration: 0.15 },
  { id: "fade", name: "محو نرم", defaultDuration: 0.5 },
  { id: "zoom", name: "زوم ترنزیشن", defaultDuration: 0.4 },
  { id: "flash", name: "فلش سفید", defaultDuration: 0.3 },
  { id: "wipe_left", name: "اسلاید چپ", defaultDuration: 0.38 },
  { id: "wipe_right", name: "اسلاید راست", defaultDuration: 0.38 },
  { id: "whip_left", name: "ویپ چپ", defaultDuration: 0.26 },
  { id: "whip_right", name: "ویپ راست", defaultDuration: 0.26 },
  { id: "light_leak", name: "نشت نور", defaultDuration: 0.48 },
  { id: "glitch", name: "گلیچ", defaultDuration: 0.32 },
  // 10 New Unique Transitions
  { id: "page_curl", name: "ورق‌خوردن صفحه", defaultDuration: 0.58 },
  { id: "circular_reveal", name: "بازشدن دایره‌ای", defaultDuration: 0.5 },
  { id: "radial_wipe", name: "رفت‌وآمد شعاعی", defaultDuration: 0.52 },
  { id: "zoom_blur", name: "زوم بلور", defaultDuration: 0.38 },
  { id: "split_screen", name: "تقسیم صفحه", defaultDuration: 0.46 },
  { id: "morph", name: "مورف نرم", defaultDuration: 0.55 },
  { id: "smooth_warp", name: "وارپ نرم", defaultDuration: 0.48 },
  { id: "film_burn", name: "سوختن فیلم", defaultDuration: 0.52 },
  { id: "liquid", name: "مایع موجی", defaultDuration: 0.6 },
  { id: "perspective", name: "چرخش پرسپکتیو", defaultDuration: 0.55 },
  // 8 New CapCut / Reel-Style Transitions
  { id: "blur_cross", name: "محو تاری (Blur Cross)", defaultDuration: 0.45 },
  { id: "zoom_punch", name: "پانچ زوم سریع", defaultDuration: 0.32 },
  { id: "rgb_warp", name: "وارپ رنگی RGB", defaultDuration: 0.42 },
  { id: "flip_page", name: "برگ‌زدن سه‌بعدی", defaultDuration: 0.5 },
  { id: "flash_cut", name: "کات فلش نئون", defaultDuration: 0.28 },
  { id: "slide_up", name: "لغزش به بالا", defaultDuration: 0.4 },
  { id: "slide_down", name: "لغزش به پایین", defaultDuration: 0.4 },
  { id: "cinematic_dip", name: "فید سینمایی تیره", defaultDuration: 0.55 },
  // 24 New Transitions from CapCut Screenshots
  { id: "slash_reveal", name: "اسلش مورب (Slash Reveal)", defaultDuration: 0.36 },
  { id: "dreamy_halo", name: "هاله رویایی (Dreamy Halo)", defaultDuration: 0.56 },
  { id: "raindrops_tr", name: "قطرات باران (Raindrops)", defaultDuration: 0.58 },
  { id: "ink_bloom", name: "شکوفه جوهر (Ink Bloom)", defaultDuration: 0.62 },
  { id: "diamond_zoom", name: "زوم الماسی (Diamond Zoom)", defaultDuration: 0.44 },
  { id: "retro_flicker", name: "فلیکر رترو (Retro Flicker)", defaultDuration: 0.42 },
  { id: "black_flash", name: "فلش سیاه (Black Flash)", defaultDuration: 0.28 },
  { id: "vintage_film_tr", name: "فیلم قدیمی خط‌دار (Vintage Film)", defaultDuration: 0.54 },
  { id: "shake_tr", name: "لرزش ضربه‌ای (Shake)", defaultDuration: 0.34 },
  { id: "snow_morph", name: "مورف برفی (Snow Morph)", defaultDuration: 0.56 },
  { id: "damaged_tape", name: "نوار VHS خراب (Damaged Tape)", defaultDuration: 0.48 },
  { id: "horizontal_open", name: "بازشدن افقی (Horizontal Open)", defaultDuration: 0.44 },
  { id: "bokeh_fade", name: "محو بوکه طلایی (Bokeh Fade)", defaultDuration: 0.58 },
  { id: "camera_focus", name: "فوکوس دوربین (Camera Focus)", defaultDuration: 0.46 },
  { id: "sunset_glow", name: "تابش غروب (Sunset Glow)", defaultDuration: 0.54 },
  { id: "smoke_unveil", name: "پرده‌برداری دود (Smoke Unveil)", defaultDuration: 0.6 },
  { id: "neon_sweep", name: "جاروب نئون (Neon Sweep)", defaultDuration: 0.42 },
  { id: "vertical_close", name: "بسته‌شدن عمودی (Vertical Close)", defaultDuration: 0.4 },
  { id: "tv_on", name: "روشن‌شدن تلویزیون (TV On)", defaultDuration: 0.36 },
  { id: "eclipse_expand", name: "بازشدن کسوف (Eclipse Expand)", defaultDuration: 0.52 },
  { id: "vertical_blur", name: "تاری عمودی (Vertical Blur)", defaultDuration: 0.42 },
  { id: "scan_flash", name: "اسکن فلش (Scan Flash)", defaultDuration: 0.34 },
  { id: "fire_line", name: "خط آتش (Fire Line)", defaultDuration: 0.48 },
  { id: "square_shrink", name: "جمع‌شدن مربعی (Square Shrink)", defaultDuration: 0.42 },
];

export type SfxCategory =
  | "ترنزیشن"
  | "طنز"
  | "هیجان"
  | "تأکید"
  | "سینمایی"
  | "فوتبال و گیم"
  | "طبیعی و محیطی"
  | "حیوانات"
  | "ماشین"
  | "تایپ"
  | "گیم اور"
  | "صحبت"
  | "سفارشی";

export interface SfxPreset {
  id: SfxId;
  name: string;
  category: SfxCategory;
  duration: number;
  note?: string;
}

export interface VirtualBackgroundPreset {
  id: string;
  name: string;
  imageUrl: string;
  tag: string;
}

export const VIRTUAL_BACKGROUNDS: VirtualBackgroundPreset[] = [
  {
    id: "gaming_studio",
    name: "استودیوی گیمینگ RGB",
    imageUrl: "/src/assets/images/bg_gaming_studio_1798460225475.jpg",
    tag: "گیمینگ",
  },
  {
    id: "podcast_desk",
    name: "استودیوی پادکست چوبی",
    imageUrl: "/src/assets/images/bg_podcast_desk_1798460225424.jpg",
    tag: "پادکست",
  },
  {
    id: "stadium_night",
    name: "ورزشگاه فوتبال در شب",
    imageUrl: "/src/assets/images/bg_stadium_night_1798460225239.jpg",
    tag: "فوتبال",
  },
  {
    id: "minimal_office",
    name: "آتلیه مینیمال و روشن",
    imageUrl: "/src/assets/images/bg_minimal_office_1798460226083.jpg",
    tag: "ولاگ",
  },
  {
    id: "cyber_city",
    name: "بالکن شهر در شب",
    imageUrl: "/src/assets/images/bg_cyber_city_1798460226900.jpg",
    tag: "سینمایی",
  },
];

export const SFX_PRESETS: SfxPreset[] = [
  { id: "whoosh", name: "ووش سریع", category: "ترنزیشن", duration: 0.45 },
  { id: "whoosh_deep", name: "ووش عمیق سینمایی", category: "ترنزیشن", duration: 0.85 },
  { id: "boom", name: "بیس بوم", category: "تأکید", duration: 0.9 },
  { id: "bass_drop", name: "بیس دراپ عمیق", category: "تأکید", duration: 1.35 },
  { id: "cinematic_impact", name: "ضربه سینمایی", category: "سینمایی", duration: 1.65 },
  { id: "dramatic_hit", name: "هیت دراماتیک", category: "سینمایی", duration: 1.1 },
  { id: "riser", name: "رایزِر (افزایش تنش)", category: "سینمایی", duration: 1.8 },
  { id: "heartbeat", name: "تپش قلب هیجانی", category: "سینمایی", duration: 1.4 },
  { id: "pop", name: "پاپ / دنگ", category: "تأکید", duration: 0.25 },
  { id: "bonk_hit", name: "ضربه طنز (Bonk)", category: "طنز", duration: 0.26 },
  { id: "punch_hit", name: "ضربه و برخورد سنگین", category: "تأکید", duration: 0.24 },
  { id: "badumtss", name: "با دام تس", category: "طنز", duration: 1.1 },
  { id: "laugh_track", name: "خنده واکنشی جمع", category: "طنز", duration: 1.15 },
  { id: "evil_laugh_synth", name: "خنده شیطانی سینت", category: "طنز", duration: 1.1 },
  { id: "gasp_shock", name: "شوک و نفس‌بریده", category: "طنز", duration: 0.45 },
  { id: "funny_boing", name: "بوینگ فنری طنز", category: "طنز", duration: 0.65 },
  { id: "record_scratch", name: "ترمز صفحه گرامافون", category: "طنز", duration: 0.55 },
  { id: "vinyl_stop", name: "توقف ناگهانی موزیک", category: "ترنزیشن", duration: 0.78 },
  { id: "sad_trombone", name: "ترومبون غمگین (فِیل)", category: "طنز", duration: 1.6 },
  { id: "sad_fail_buzz", name: "بوق باخت و خطا", category: "طنز", duration: 0.75 },
  { id: "mario_lose_retro", name: "باختن ۸بیتی رترو (الهام از بازی کلاسیک)", category: "فوتبال و گیم", duration: 1.2, note: "ملودی اورجینال بدون کپی‌رایت" },
  { id: "coin_pickup", name: "جمع‌کردن سکه بازی", category: "فوتبال و گیم", duration: 0.42 },
  { id: "levelup", name: "لول آپ / برد", category: "فوتبال و گیم", duration: 0.65 },
  { id: "victory_fanfare", name: "شیپور پیروزی", category: "فوتبال و گیم", duration: 1.15 },
  { id: "whistle_ref", name: "سوت داور فوتبال", category: "فوتبال و گیم", duration: 0.65 },
  { id: "goal_horn", name: "بوق استادیوم (گل!)", category: "فوتبال و گیم", duration: 1.65 },
  { id: "countdown_beep", name: "شمارش معکوس ۳-۲-۱", category: "فوتبال و گیم", duration: 1.25 },
  { id: "natural_applause", name: "تشویق طبیعی سالن", category: "طبیعی و محیطی", duration: 1.55, note: "صدای طبیعی‌تر لایه‌لایه" },
  { id: "footsteps_gravel", name: "قدم روی سنگ‌ریزه", category: "طبیعی و محیطی", duration: 1.3 },
  { id: "door_knock", name: "کوبیدن درِ چوبی", category: "طبیعی و محیطی", duration: 0.65 },
  { id: "page_flip", name: "ورق‌زدن کاغذ و کتاب", category: "طبیعی و محیطی", duration: 0.35 },
  { id: "camera_shutter_pro", name: "شاتر واقعی دوربین", category: "طبیعی و محیطی", duration: 0.18 },
  { id: "wind_gust", name: "وزش طبیعی باد", category: "طبیعی و محیطی", duration: 1.65 },
  { id: "airhorn", name: "بوق ایرهورن میم", category: "هیجان", duration: 0.95 },
  { id: "glitch_sfx", name: "صدای گلیچ", category: "ترنزیشن", duration: 0.38 },
  { id: "camera_zoom", name: "زوم سریع دوربین", category: "ترنزیشن", duration: 0.34 },
  { id: "suspense", name: "تنش و هیجان", category: "سینمایی", duration: 1.4 },
  { id: "shutter", name: "شاتر دوربین", category: "تأکید", duration: 0.2 },
  { id: "beep", name: "بوق سانسور", category: "طنز", duration: 0.45 },
  { id: "censor_multi", name: "چند بوق سانسور پیاپی", category: "طنز", duration: 0.5 },
  { id: "applause", name: "تشویق حضار", category: "هیجان", duration: 1.6 },
  { id: "crowd_cheer", name: "هیجان و هورای ورزشگاه", category: "هیجان", duration: 2.0 },
  { id: "typewriter", name: "کلیک تایپ", category: "تایپ", duration: 0.3 },
  { id: "rewind", name: "بازگشت زمان", category: "طنز", duration: 0.55 },
  // 15 Uploaded Real MP3 Sound Effects
  { id: "mp3_wow", name: "واااو! (WOW)", category: "هیجان", duration: 2.01, note: "MP3 اصلی" },
  { id: "mp3_wasted", name: "WASTED (باخت سینمایی)", category: "گیم اور", duration: 4.46, note: "MP3 اصلی" },
  { id: "mp3_suspence", name: "تعلیق و دلهره (Suspense)", category: "سینمایی", duration: 15.77, note: "MP3 اصلی" },
  { id: "mp3_stomp_logo", name: "کوبش لوگو (Stomp Logo)", category: "تأکید", duration: 6.53, note: "MP3 اصلی" },
  { id: "mp3_sneaky", name: "مخفی‌کاری و شیطنت (Sneaky)", category: "طنز", duration: 16.63, note: "MP3 اصلی" },
  { id: "mp3_scream", name: "فریاد شوک و وحشت (Scream)", category: "طنز", duration: 3.03, note: "MP3 اصلی" },
  { id: "mp3_sad_violin", name: "ویولن غمگین میم (Sad Violin)", category: "طنز", duration: 20.16, note: "MP3 اصلی" },
  { id: "mp3_sad_piano", name: "پیانو غمگین و درام (Sad Piano)", category: "سینمایی", duration: 8.46, note: "MP3 اصلی" },
  { id: "mp3_run", name: "فرار کن! (RUN)", category: "هیجان", duration: 8.42, note: "MP3 اصلی" },
  { id: "mp3_party_time", name: "جشن و پارتی (Party Time)", category: "هیجان", duration: 13.61, note: "MP3 اصلی" },
  { id: "mp3_investigation", name: "حالت کارآگاهی (Investigation)", category: "سینمایی", duration: 19.19, note: "MP3 اصلی" },
  { id: "mp3_fun_play", name: "ریتم شاد و بازیگوش (Fun Play)", category: "طنز", duration: 9.18, note: "MP3 اصلی" },
  { id: "mp3_fun_thinking", name: "فکر کردن خنده‌دار (Fun Thinking)", category: "طنز", duration: 13.97, note: "MP3 اصلی" },
  { id: "mp3_fail", name: "باخت و فیل (Fail)", category: "گیم اور", duration: 4.46, note: "MP3 اصلی" },
  { id: "mp3_crickets", name: "جیرجیرک سکوت معذب (Crickets)", category: "طبیعی و محیطی", duration: 8.32, note: "MP3 اصلی" },
  // Animals
  { id: "animal_cat_meow", name: "میو گربه", category: "حیوانات", duration: 0.65 },
  { id: "animal_dog_bark", name: "پارس سگ", category: "حیوانات", duration: 0.52 },
  { id: "animal_duck_quack", name: "کواک اردک (طنز)", category: "حیوانات", duration: 0.48 },
  { id: "animal_bird_chirp", name: "جیک‌جیک پرنده", category: "حیوانات", duration: 0.65 },
  // Cars & Vehicles
  { id: "car_horn", name: "بوق ماشین (بیپ بیپ)", category: "ماشین", duration: 0.78 },
  { id: "car_engine_rev", name: "گاز دادن موتور ماشین", category: "ماشین", duration: 1.4 },
  { id: "car_tire_screech", name: "ترمز شدید لاستیک", category: "ماشین", duration: 0.94 },
  // Typing
  { id: "typing_mechanical", name: "تایپ کیبورد مکانیکی", category: "تایپ", duration: 0.92 },
  { id: "typing_phone_tap", name: "تایپ لمسی گوشی", category: "تایپ", duration: 0.62 },
  { id: "typing_fast_burst", name: "تایپ تند و پیوسته", category: "تایپ", duration: 0.85 },
  // Lose / Game Over
  { id: "gameover_classic", name: "گیم اور کلاسیک ۸بیتی", category: "گیم اور", duration: 1.25 },
  { id: "gameover_powerdown", name: "خاموش‌شدن سیستم (Power Down)", category: "گیم اور", duration: 1.08 },
  { id: "gameover_buzzer", name: "بوق خطای باخت مسابقه", category: "گیم اور", duration: 0.74 },
  // Talking / Voice
  { id: "voice_mumble_talk", name: "پچ‌پچ کارتونی صحبت کردن", category: "صحبت", duration: 0.75 },
  { id: "voice_huh_question", name: "هان؟! (سؤالی کارتونی)", category: "صحبت", duration: 0.36 },
  { id: "voice_radio_chatter", name: "مکالمه بی‌سیم / رادیو", category: "صحبت", duration: 0.88 },
  // Weather & Extra FX
  { id: "weather_rain_loop", name: "ریزش باران آرام", category: "طبیعی و محیطی", duration: 1.95 },
  { id: "weather_thunder", name: "رعد و برق شدید", category: "طبیعی و محیطی", duration: 1.9 },
  { id: "fx_firework_pop", name: "فشفشه و ترکیدن آتش‌بازی", category: "هیجان", duration: 1.08 },
  { id: "sfx_cash_register", name: "صندوق پول (کا-چینگ!)", category: "تأکید", duration: 0.65 },
];

export const ANIMATED_OVERLAY_PRESETS: Array<{
  id: import("../types/editor").AnimatedOverlayKind;
  name: string;
  desc: string;
  defaultColor: string;
  category: "محیطی" | "اکشن" | "طنز" | "راهنما" | "فوتبال و گیم";
  mobileCost: "سبک" | "متوسط";
}> = [
  { id: "goal_our_team", name: "گل تیم ما (جشن طلایی)", desc: "فلر طلایی، کاغذ رنگی، بنر GOOOAL و موج انرژی", defaultColor: "#FBBF24", category: "فوتبال و گیم", mobileCost: "متوسط" },
  { id: "goal_opponent", name: "گل تیم حریف (شوک قرمز)", desc: "وینت قرمز تیره، لرزش شوک، ترک گرافیکی و بنر گل خورده", defaultColor: "#EF4444", category: "فوتبال و گیم", mobileCost: "سبک" },
  { id: "var_check", name: "بررسی VAR", desc: "قاب اسکن داور ویدیویی با نوار متحرک", defaultColor: "#38BDF8", category: "فوتبال و گیم", mobileCost: "سبک" },
  { id: "red_card_flash", name: "کارت قرمز!", desc: "پرتاب کارت قرمز با فلش هشدار استادیوم", defaultColor: "#DC2626", category: "فوتبال و گیم", mobileCost: "سبک" },
  { id: "trophy_rain", name: "باران جام و ستاره", desc: "ریزش جام‌های طلایی و درخشش قهرمانی", defaultColor: "#F59E0B", category: "فوتبال و گیم", mobileCost: "سبک" },
  { id: "gaming_killfeed", name: "اعلان کیل/امتیاز گیم", desc: "بنر متحرک امتیاز و برد سبک گیمینگ", defaultColor: "#10B981", category: "فوتبال و گیم", mobileCost: "سبک" },
  { id: "comic_shock_lines", name: "خطوط شوک انیمه", desc: "خطوط تمرکز پرتابی دور تصویر برای لحظه واکنش", defaultColor: "#FFFFFF", category: "طنز", mobileCost: "سبک" },
  { id: "arrow_pointer", name: "فلش متحرک", desc: "اشاره ضربان‌دار روی سوژه مهم", defaultColor: "#F59E0B", category: "راهنما", mobileCost: "سبک" },
  { id: "highlight_circle", name: "دایره هایلایت", desc: "کادر دایره‌ای درخشان دور نکته", defaultColor: "#F43F5E", category: "راهنما", mobileCost: "سبک" },
  { id: "highlight_box", name: "کادر هایلایت", desc: "قاب متحرک تأکید روی ناحیه", defaultColor: "#38BDF8", category: "راهنما", mobileCost: "سبک" },
  { id: "cartoon_burst", name: "انفجار کمیک", desc: "ستاره کارتونی مناسب میم و طنز", defaultColor: "#FDE047", category: "طنز", mobileCost: "سبک" },
  { id: "smoke_plume", name: "توده دود", desc: "دود نرم برای صحنه دراماتیک", defaultColor: "rgba(203,213,225,0.65)", category: "محیطی", mobileCost: "متوسط" },
  { id: "lightning_bolt", name: "صاعقه الکتریکی", desc: "خطوط برق و نور ناگهانی", defaultColor: "#22D3EE", category: "اکشن", mobileCost: "سبک" },
  { id: "explosion_burst", name: "موج انفجار", desc: "آتش، موج شوک و جرقه‌های پرتابی", defaultColor: "#F97316", category: "اکشن", mobileCost: "متوسط" },
  { id: "magic_particles", name: "ذرات نورانی", desc: "ذرات شناور و درخشان", defaultColor: "#FDE68A", category: "محیطی", mobileCost: "متوسط" },
  { id: "light_leak", name: "نور سینمایی", desc: "پرتو گرم و نرم فیلمی", defaultColor: "rgba(251,146,60,0.52)", category: "محیطی", mobileCost: "سبک" },
  { id: "speed_lines", name: "خطوط سرعت", desc: "خطوط انیمه‌ای اطراف کادر", defaultColor: "rgba(255,255,255,0.7)", category: "اکشن", mobileCost: "سبک" },
  { id: "confetti", name: "کاغذ رنگی", desc: "جشن برد و لحظه هیجان", defaultColor: "#F59E0B", category: "طنز", mobileCost: "سبک" },
  { id: "floating_hearts", name: "قلب شناور", desc: "واکنش دوستانه و مثبت", defaultColor: "#FB7185", category: "طنز", mobileCost: "سبک" },
  { id: "pulse_ring", name: "حلقه موجی", desc: "ضربه راداری روی مرکز تصویر", defaultColor: "#F59E0B", category: "اکشن", mobileCost: "سبک" },
  { id: "rec_badge", name: "نشان REC", desc: "نشانگر دوربین در حال ضبط", defaultColor: "#EF4444", category: "راهنما", mobileCost: "سبک" },
  { id: "matrix_rain", name: "باران دیجیتال", desc: "کدهای ریزان برای گیم و تک", defaultColor: "#34D399", category: "اکشن", mobileCost: "سبک" },
  { id: "rain_fall", name: "ریزش باران", desc: "قطرات واقعی باران با شدت و سرعت قابل تنظیم", defaultColor: "#93C5FD", category: "محیطی", mobileCost: "سبک" },
  { id: "snow_fall", name: "ریزش برف", desc: "دانه‌های لطیف برف با باد ملایم", defaultColor: "#F8FAFC", category: "محیطی", mobileCost: "سبک" },
  { id: "crying_tears", name: "گریه و اشک", desc: "قطرات اشک طنز و دراماتیک روی تصویر", defaultColor: "#38BDF8", category: "طنز", mobileCost: "سبک" },
  { id: "wind_gust_fx", name: "وزش باد و جریان هوا", desc: "خطوط تند باد و ذرات متحرک", defaultColor: "#CBD5E1", category: "محیطی", mobileCost: "سبک" },
  { id: "fireworks_spark", name: "فشفشه و آتش‌بازی", desc: "جرقه و انفجارهای رنگارنگ جشن", defaultColor: "#FDE047", category: "اکشن", mobileCost: "متوسط" },
  { id: "falling_leaves", name: "ریزش برگ پاییزی", desc: "برگ‌های نارنجی و طلایی معلق در هوا", defaultColor: "#F97316", category: "محیطی", mobileCost: "سبک" },
  { id: "bubble_float", name: "حباب‌های شناور", desc: "حباب‌های شفاف و درخشان صعودی", defaultColor: "#A5F3FC", category: "محیطی", mobileCost: "سبک" },
  { id: "star_twinkle", name: "درخشش ستاره‌ها", desc: "ستاره‌های چشمک‌زن رویایی", defaultColor: "#FEF08A", category: "محیطی", mobileCost: "سبک" },
];

export const OVERLAY_ANIMATION_PRESETS: Array<{
  id: import("../types/editor").OverlayAnimationId;
  label: string;
}> = [
  { id: "none", label: "بدون انیمیشن" },
  { id: "pop", label: "پاپ ناگهانی" },
  { id: "bounce", label: "پرش فنری (Bounce)" },
  { id: "shake", label: "لرزش (Shake)" },
  { id: "spin", label: "چرخش (Spin)" },
  { id: "rotate_3d", label: "چرخش سه‌بعدی (3D)" },
  { id: "scale_zoom", label: "اسکیل و مورف اندازه" },
  { id: "slide_up", label: "ورود از پایین" },
  { id: "slide_down", label: "ورود از بالا" },
  { id: "slide_left", label: "ورود از چپ" },
  { id: "slide_right", label: "ورود از راست" },
  { id: "typewriter", label: "تایپ‌شدن تدریجی" },
  { id: "word_by_word", label: "آشکارشدن کلمه‌به‌کلمه" },
  { id: "combo_epic", label: "ترکیبی حماسی (زوم + چرخش + پرش)" },
  { id: "fade", label: "محو نرم (Fade)" },
  // 8 New Entrance & Exit Animations
  { id: "blur_slide", label: "اسلاید محو (Blur Slide)" },
  { id: "elastic_pop", label: "پاپ کشسان (Elastic Pop)" },
  { id: "whip_zoom", label: "ویپ زوم سریع (Whip Zoom)" },
  { id: "glitch_flash", label: "گلیچ و فلش (Glitch Flash)" },
  { id: "flip_3d", label: "چرخش کارتی سه‌بعدی (Flip 3D)" },
  { id: "vapor_fade", label: "بخار محو (Vapor Fade)" },
  { id: "drop_bounce", label: "سقوط فنری (Drop Bounce)" },
  { id: "cinematic_push", label: "پوش سینمایی (Cinematic Push)" },
];

export interface MemePreset {
  id: Exclude<MemeId, "custom">;
  name: string;
  kind: "image" | "card" | "sticker";
  group:
    | "ir_meme"
    | "en_meme"
    | "gif"
    | "image"
    | "fa"
    | "en"
    | "sticker"
    | "football"
    | "gaming"
    | "reaction"
    | "challenge"
    | "animated";
  dir?: "rtl" | "ltr";
  imageUrl?: string;
  badgeText?: string;
  emoji?: string;
  cardBg?: string;
  cardAccent?: string;
  defaultCaption: string;
  suggestedSfx: SfxId;
  tags?: string[];
  animated?: boolean;
  gifEffect?: "bounce" | "shake" | "wobble" | "zoom_loop" | "glitch" | "spin_pop";
}

export const MEME_PRESETS: MemePreset[] = [
  // Iranian Viral Social Media Memes
  {
    id: "ir_tea_drama",
    name: "چای پرید تو گلوم!",
    kind: "image",
    group: "ir_meme",
    imageUrl: "/src/assets/images/viral_ir_tea_drama_1798461691745.jpg",
    defaultCaption: "وسط چایی یهو اینو شنیدم!",
    suggestedSfx: "record_scratch",
    tags: ["ایرانی", "وایرال", "چای", "شوک", "خنده", "اینستا"],
    animated: true,
    gifEffect: "zoom_loop",
  },
  {
    id: "ir_tahdig_king",
    name: "سلطان ته‌دیگ!",
    kind: "image",
    group: "ir_meme",
    imageUrl: "/src/assets/images/viral_ir_tahdig_king_1798461692392.jpg",
    defaultCaption: "وقتی کل ته‌دیگ مال خودته!",
    suggestedSfx: "victory_fanfare",
    tags: ["ایرانی", "وایرال", "ته‌دیگ", "غذا", "خنده", "طنز"],
    animated: true,
    gifEffect: "bounce",
  },
  {
    id: "ir_taxi_math",
    name: "مغزم ارور داد!",
    kind: "image",
    group: "ir_meme",
    imageUrl: "/src/assets/images/viral_ir_math_error_1798461693650.jpg",
    defaultCaption: "حساب و کتابش درنمیاد داداش!",
    suggestedSfx: "glitch_sfx",
    tags: ["ایرانی", "وایرال", "ریاضی", "گیج", "خنده", "طنز"],
    animated: true,
    gifEffect: "wobble",
  },

  // Global Viral Social Media Memes
  {
    id: "en_this_is_fine",
    name: "This Is Fine",
    kind: "image",
    group: "en_meme",
    dir: "ltr",
    imageUrl: "/src/assets/images/viral_this_is_fine_1798461674999.jpg",
    defaultCaption: "همه‌چی تحت کنترله...!",
    suggestedSfx: "badumtss",
    tags: ["خارجی", "وایرال", "this is fine", "آتیش", "شوک", "گیف"],
    animated: true,
    gifEffect: "zoom_loop",
  },
  {
    id: "en_skeleton_wait",
    name: "Still Waiting",
    kind: "image",
    group: "en_meme",
    dir: "ltr",
    imageUrl: "/src/assets/images/viral_waiting_skeleton_1798461674076.jpg",
    defaultCaption: "هنوز منتظرم...!",
    suggestedSfx: "sad_trombone",
    tags: ["خارجی", "وایرال", "اسکلت", "انتظار", "خنده", "گیف"],
    animated: true,
    gifEffect: "wobble",
  },
  {
    id: "en_sigma_hero",
    name: "Sigma / Chad Mode",
    kind: "image",
    group: "en_meme",
    dir: "ltr",
    imageUrl: "/src/assets/images/viral_sigma_gigachad_1798461672681.jpg",
    defaultCaption: "آروم و حرفه‌ای...",
    suggestedSfx: "bass_drop",
    tags: ["خارجی", "وایرال", "سیگما", "chad", "گنگ", "گیف"],
    animated: true,
    gifEffect: "zoom_loop",
  },

  // New Animated GIF-Style Iranian & Foreign Reaction Cards
  {
    id: "ir_gif_salam",
    name: "سلام بر شما!",
    kind: "sticker",
    group: "gif",
    emoji: "👋",
    badgeText: "سلام بر شما!",
    cardBg: "#064E3B",
    cardAccent: "#6EE7B7",
    defaultCaption: "خوش اومدید بچه‌ها!",
    suggestedSfx: "pop",
    tags: ["گیف", "ایرانی", "سلام", "طنز"],
    animated: true,
    gifEffect: "bounce",
  },
  {
    id: "ir_gif_khoobe",
    name: "عجب چیزی شد!",
    kind: "sticker",
    group: "gif",
    emoji: "🤯",
    badgeText: "عجب چیزی شد!",
    cardBg: "#312E81",
    cardAccent: "#FDE047",
    defaultCaption: "خدایی خیلی خفن بود",
    suggestedSfx: "cinematic_impact",
    tags: ["گیف", "ایرانی", "تعجب", "طنز"],
    animated: true,
    gifEffect: "zoom_loop",
  },
  {
    id: "ir_gif_vaghean",
    name: "واقعاً جدی میگی؟",
    kind: "sticker",
    group: "gif",
    emoji: "🤨",
    badgeText: "جدی میگی؟!",
    cardBg: "#422006",
    cardAccent: "#FBBF24",
    defaultCaption: "دروغ نباشه فقط",
    suggestedSfx: "record_scratch",
    tags: ["گیف", "ایرانی", "شک", "خنده"],
    animated: true,
    gifEffect: "wobble",
  },
  {
    id: "ir_gif_bodo",
    name: "بدو که دیر شد!",
    kind: "sticker",
    group: "gif",
    emoji: "🏃",
    badgeText: "بدو دیر شد!",
    cardBg: "#7C2D12",
    cardAccent: "#FDBA74",
    defaultCaption: "فرارررر!",
    suggestedSfx: "whoosh",
    tags: ["گیف", "ایرانی", "فرار", "طنز"],
    animated: true,
    gifEffect: "shake",
  },
  {
    id: "en_gif_mindblown",
    name: "BOOM Mind Blown",
    kind: "sticker",
    group: "gif",
    dir: "ltr",
    emoji: "💥",
    badgeText: "MIND BLOWN!",
    cardBg: "#450A0A",
    cardAccent: "#FCD34D",
    defaultCaption: "مغز ترکید!",
    suggestedSfx: "boom",
    tags: ["گیف", "خارجی", "انفجار", "وایرال"],
    animated: true,
    gifEffect: "shake",
  },
  {
    id: "en_gif_nope",
    name: "NOPE!",
    kind: "sticker",
    group: "gif",
    dir: "ltr",
    emoji: "🙅",
    badgeText: "NOPE!",
    cardBg: "#1F2937",
    cardAccent: "#F87171",
    defaultCaption: "اصلاً و ابداً!",
    suggestedSfx: "funny_boing",
    tags: ["گیف", "خارجی", "nope", "طنز"],
    animated: true,
    gifEffect: "spin_pop",
  },
  {
    id: "en_gif_bruh_spin",
    name: "BRUH 360",
    kind: "sticker",
    group: "gif",
    dir: "ltr",
    emoji: "💀",
    badgeText: "BRUH...",
    cardBg: "#0F172A",
    cardAccent: "#38BDF8",
    defaultCaption: "واقعاً چه کاری بود؟",
    suggestedSfx: "glitch_sfx",
    tags: ["گیف", "خارجی", "bruh", "اسکلت"],
    animated: true,
    gifEffect: "glitch",
  },
  {
    id: "en_gif_sheesh",
    name: "SHEESH!",
    kind: "sticker",
    group: "gif",
    dir: "ltr",
    emoji: "🥶",
    badgeText: "SHEESH!",
    cardBg: "#083344",
    cardAccent: "#67E8F9",
    defaultCaption: "عجب حرکتی!",
    suggestedSfx: "levelup",
    tags: ["گیف", "خارجی", "sheesh", "وایرال"],
    animated: true,
    gifEffect: "bounce",
  },

  // 8 Reaction Photo Memes
  {
    id: "shocked_cat",
    name: "گربه شوکه‌شده",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_shocked_cat_1797922628628.jpg",
    defaultCaption: "وقتی می‌فهمی...",
    suggestedSfx: "boom",
  },
  {
    id: "cool_dog",
    name: "رئیس باحال",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_deal_with_it_1797922629680.jpg",
    defaultCaption: "حرفه‌ای یعنی این!",
    suggestedSfx: "levelup",
  },
  {
    id: "mind_blown",
    name: "مغز منفجر",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_mind_blown_1797922630636.jpg",
    defaultCaption: "پشمام ریخت!",
    suggestedSfx: "boom",
  },
  {
    id: "popcorn_raccoon",
    name: "راکون پاپ‌کورن",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_dramatic_popcorn_1797922630126.jpg",
    defaultCaption: "الان جذاب میشه",
    suggestedSfx: "pop",
  },
  {
    id: "side_eye_dog",
    name: "نگاه مشکوک",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_side_eye_dog_1797924574074.jpg",
    defaultCaption: "مطمئنی داداش؟!",
    suggestedSfx: "suspense",
  },
  {
    id: "crying_laugh",
    name: "از خنده ترکید",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_crying_laugh_1797924574527.jpg",
    defaultCaption: "مردیم از خنده!",
    suggestedSfx: "badumtss",
  },
  {
    id: "evil_genius",
    name: "مغز متفکر",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_evil_genius_1797924575845.jpg",
    defaultCaption: "نقشه شیطانی",
    suggestedSfx: "suspense",
  },
  {
    id: "chill_chaos",
    name: "همه‌چی خوبه!",
    kind: "image",
    group: "image",
    imageUrl: "/src/assets/images/meme_chill_chaos_1797924575746.jpg",
    defaultCaption: "این کاملاً عادیه!",
    suggestedSfx: "badumtss",
  },

  // Persian Memes & Cards (FA)
  {
    id: "wait_what",
    name: "چی گفتی؟!",
    kind: "card",
    group: "fa",
    badgeText: "وات؟!",
    cardBg: "#111827",
    cardAccent: "#F59E0B",
    defaultCaption: "صبر کن ببینم...",
    suggestedSfx: "rewind",
  },
  {
    id: "che_shod",
    name: "این دیگه چی بود؟",
    kind: "card",
    group: "fa",
    badgeText: "این دیگه چی بود؟",
    cardBg: "#2E1065",
    cardAccent: "#C4B5FD",
    defaultCaption: "مغزم ارور داد",
    suggestedSfx: "glitch_sfx",
  },
  {
    id: "pashmam",
    name: "باورنکردنی",
    kind: "card",
    group: "fa",
    badgeText: "باورنکردنی!",
    cardBg: "#3B0A1A",
    cardAccent: "#FB7185",
    defaultCaption: "واقعاً همچین شد؟",
    suggestedSfx: "boom",
  },
  {
    id: "alaki",
    name: "الکی می‌گه!",
    kind: "card",
    group: "fa",
    badgeText: "الکی می‌گه!",
    cardBg: "#422006",
    cardAccent: "#FCD34D",
    defaultCaption: "باور نکنید بچه‌ها",
    suggestedSfx: "beep",
  },
  {
    id: "bacheha_in",
    name: "بچه‌ها واقعیه!",
    kind: "card",
    group: "fa",
    badgeText: "بچه‌ها این واقعیه",
    cardBg: "#083344",
    cardAccent: "#67E8F9",
    defaultCaption: "قسم می‌خورم!",
    suggestedSfx: "pop",
  },
  {
    id: "sokoot",
    name: "سکوت کامل",
    kind: "card",
    group: "fa",
    badgeText: "سکوت کامل...",
    cardBg: "#18181B",
    cardAccent: "#A1A1AA",
    defaultCaption: "بعد از اون جوک چرت",
    suggestedSfx: "badumtss",
  },
  {
    id: "bakht",
    name: "باخت تاریخی",
    kind: "card",
    group: "fa",
    badgeText: "باخت تاریخی!",
    cardBg: "#450A0A",
    cardAccent: "#FCA5A5",
    defaultCaption: "تسلیت می‌گم",
    suggestedSfx: "boom",
  },
  {
    id: "khodaya_shokr",
    name: "خدایا شکرت",
    kind: "card",
    group: "fa",
    badgeText: "خدایا شکرت!",
    cardBg: "#064E3B",
    cardAccent: "#6EE7B7",
    defaultCaption: "شانس آوردیم",
    suggestedSfx: "applause",
  },
  {
    id: "be_khoda",
    name: "به خدا قسم!",
    kind: "card",
    group: "fa",
    badgeText: "به خدا قسم!",
    cardBg: "#1E1B4B",
    cardAccent: "#A5B4FC",
    defaultCaption: "دروغ نمی‌گم",
    suggestedSfx: "shutter",
  },
  {
    id: "khalas",
    name: "خلاص شدم رفت",
    kind: "card",
    group: "fa",
    badgeText: "خلاص شدم رفت",
    cardBg: "#312E81",
    cardAccent: "#FDE047",
    defaultCaption: "تمام شد دیگه",
    suggestedSfx: "levelup",
  },
  {
    id: "to_be_continued",
    name: "ادامه دارد...",
    kind: "card",
    group: "fa",
    badgeText: "ادامه دارد ←",
    cardBg: "#3B2818",
    cardAccent: "#FDE68A",
    defaultCaption: "لحظه قبل از فاجعه",
    suggestedSfx: "suspense",
  },
  {
    id: "verified",
    name: "تأیید شده",
    kind: "card",
    group: "fa",
    badgeText: "✓ تأیید شد",
    cardBg: "#063626",
    cardAccent: "#34D399",
    defaultCaption: "۱۰۰٪ واقعی و تضمینی",
    suggestedSfx: "levelup",
  },
  {
    id: "lets_go",
    name: "برو بریم!",
    kind: "card",
    group: "fa",
    badgeText: "برو بریم!",
    cardBg: "#172554",
    cardAccent: "#60A5FA",
    defaultCaption: "شروع ماجرا",
    suggestedSfx: "whoosh",
  },
  {
    id: "oh_no",
    name: "اوه نوو",
    kind: "card",
    group: "fa",
    badgeText: "اوه نوو!",
    cardBg: "#431407",
    cardAccent: "#FB923C",
    defaultCaption: "اینجا خراب شد",
    suggestedSfx: "glitch_sfx",
  },
  {
    id: "like_sub",
    name: "لایک و دنبال",
    kind: "card",
    group: "fa",
    badgeText: "لایک + سابسکرایب",
    cardBg: "#450A0A",
    cardAccent: "#F87171",
    defaultCaption: "برای پارت بعدی حمایت کن",
    suggestedSfx: "pop",
  },

  // English Viral Memes (EN)
  {
    id: "en_emotional_damage",
    name: "EMOTIONAL DAMAGE",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "EMOTIONAL DAMAGE",
    cardBg: "#450A0A",
    cardAccent: "#FBBF24",
    defaultCaption: "ضربه روحی سنگین!",
    suggestedSfx: "boom",
  },
  {
    id: "en_bruh",
    name: "BRUH...",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "BRUH...",
    cardBg: "#111827",
    cardAccent: "#38BDF8",
    defaultCaption: "واقعاً جدی می‌گی؟",
    suggestedSfx: "badumtss",
  },
  {
    id: "en_wasted",
    name: "WASTED",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "WASTED",
    cardBg: "#09090B",
    cardAccent: "#EF4444",
    defaultCaption: "کارش تموم شد",
    suggestedSfx: "boom",
  },
  {
    id: "en_no_cap",
    name: "NO CAP",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "NO CAP",
    cardBg: "#0C4A6E",
    cardAccent: "#E0F2FE",
    defaultCaption: "بدون شوخی و اغراق",
    suggestedSfx: "pop",
  },
  {
    id: "en_skill_issue",
    name: "SKILL ISSUE",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "SKILL ISSUE",
    cardBg: "#3B0764",
    cardAccent: "#E879F9",
    defaultCaption: "مقصر خودتی داداش!",
    suggestedSfx: "glitch_sfx",
  },
  {
    id: "en_sus",
    name: "THAT'S SUS",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "THAT'S SUS",
    cardBg: "#7F1D1D",
    cardAccent: "#FCA5A5",
    defaultCaption: "خیلی مشکوک میزنه",
    suggestedSfx: "suspense",
  },
  {
    id: "en_gg",
    name: "GG EZ",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "GG EZ",
    cardBg: "#064E3B",
    cardAccent: "#34D399",
    defaultCaption: "برد خیلی راحت بود",
    suggestedSfx: "levelup",
  },
  {
    id: "en_directed_by",
    name: "DIRECTED BY...",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "DIRECTED BY...",
    cardBg: "#000000",
    cardAccent: "#F8FAFC",
    defaultCaption: "پایان دراماتیک طنز",
    suggestedSfx: "badumtss",
  },
  {
    id: "rip_card",
    name: "R.I.P",
    kind: "card",
    group: "en",
    dir: "ltr",
    badgeText: "R.I.P",
    cardBg: "#1E1B24",
    cardAccent: "#CBD5E1",
    defaultCaption: "روحش شاد",
    suggestedSfx: "badumtss",
  },

  // Expressive Stickers
  {
    id: "stk_fire",
    name: "آتشین",
    kind: "sticker",
    group: "sticker",
    emoji: "🔥",
    badgeText: "آتشین!",
    cardBg: "#431407",
    cardAccent: "#FB923C",
    defaultCaption: "چه لحظه‌ای!",
    suggestedSfx: "whoosh",
  },
  {
    id: "stk_100",
    name: "صد در صد",
    kind: "sticker",
    group: "sticker",
    emoji: "💯",
    badgeText: "۱۰۰٪",
    cardBg: "#450A0A",
    cardAccent: "#F87171",
    defaultCaption: "دقیقاً همین!",
    suggestedSfx: "pop",
  },
  {
    id: "stk_trophy",
    name: "جام قهرمانی",
    kind: "sticker",
    group: "sticker",
    emoji: "🏆",
    badgeText: "برنده!",
    cardBg: "#422006",
    cardAccent: "#FBBF24",
    defaultCaption: "سلطان چالش",
    suggestedSfx: "applause",
  },
  {
    id: "stk_skull",
    name: "مردیم از خنده",
    kind: "sticker",
    group: "sticker",
    emoji: "💀",
    badgeText: "مردم!",
    cardBg: "#18181B",
    cardAccent: "#E4E4E7",
    defaultCaption: "نمی‌تونم نفس بکشم",
    suggestedSfx: "badumtss",
  },
  {
    id: "stk_crown",
    name: "تاج سلطان",
    kind: "sticker",
    group: "sticker",
    emoji: "👑",
    badgeText: "سلطان",
    cardBg: "#3F2B04",
    cardAccent: "#FDE047",
    defaultCaption: "بهترین حرکت!",
    suggestedSfx: "levelup",
  },
  {
    id: "stk_alarm",
    name: "لحظه خطر",
    kind: "sticker",
    group: "sticker",
    emoji: "🚨",
    badgeText: "هشدار!",
    cardBg: "#450A0A",
    cardAccent: "#EF4444",
    defaultCaption: "الان خراب میشه",
    suggestedSfx: "beep",
  },
  {
    id: "stk_clown",
    name: "سوتی خفن",
    kind: "sticker",
    group: "sticker",
    emoji: "🤡",
    badgeText: "سوتی!",
    cardBg: "#3B0764",
    cardAccent: "#F472B6",
    defaultCaption: "چی کار کردی؟!",
    suggestedSfx: "badumtss",
  },
  {
    id: "stk_heart",
    name: "عشق",
    kind: "sticker",
    group: "sticker",
    emoji: "❤️",
    badgeText: "عالی",
    cardBg: "#4C0519",
    cardAccent: "#FB7185",
    defaultCaption: "مرسی از حمایت",
    suggestedSfx: "pop",
  },
  {
    id: "stk_money",
    name: "پول مفت",
    kind: "sticker",
    group: "sticker",
    emoji: "💸",
    badgeText: "مفت!",
    cardBg: "#064E3B",
    cardAccent: "#34D399",
    defaultCaption: "خرید اقتصادی",
    suggestedSfx: "shutter",
  },
  {
    id: "stk_star",
    name: "شاهکار",
    kind: "sticker",
    group: "sticker",
    emoji: "⭐",
    badgeText: "شاهکار",
    cardBg: "#172554",
    cardAccent: "#FACC15",
    defaultCaption: "امتیاز ۱۰ از ۱۰",
    suggestedSfx: "levelup",
  },
  // Football Memes & Stickers
  { id: "fb_golazo", name: "گولازو! (سوپرگل)", kind: "card", group: "football", emoji: "⚽", badgeText: "GOLAZO!", cardBg: "#064E3B", cardAccent: "#FBBF24", defaultCaption: "چه شوت غیرقابل مهاری!", suggestedSfx: "goal_horn", animated: true, tags: ["گل", "فوتبال", "تیم ما"] },
  { id: "fb_var", name: "چک VAR", kind: "card", group: "football", emoji: "📺", badgeText: "VAR CHECK", cardBg: "#0C4A6E", cardAccent: "#38BDF8", defaultCaption: "بررسی صحنه آهسته", suggestedSfx: "whistle_ref", animated: true, tags: ["فوتبال", "داور"] },
  { id: "fb_red_card", name: "کارت قرمز مستقیم", kind: "card", group: "football", emoji: "🟥", badgeText: "اخراج!", cardBg: "#7F1D1D", cardAccent: "#FCA5A5", defaultCaption: "مستقیم بیرون!", suggestedSfx: "whistle_ref", animated: true, tags: ["فوتبال", "خطا"] },
  { id: "fb_offside", name: "آفساید میلی‌متری", kind: "card", group: "football", emoji: "🚩", badgeText: "OFFSIDE!", cardBg: "#451A03", cardAccent: "#FB923C", defaultCaption: "پرچم بالا رفت!", suggestedSfx: "sad_fail_buzz", tags: ["فوتبال", "باخت"] },
  { id: "fb_penalty", name: "پنالتی سرنوشت‌ساز", kind: "card", group: "football", emoji: "🥅", badgeText: "PENALTY", cardBg: "#1E1B4B", cardAccent: "#FDE047", defaultCaption: "نفس‌ها حبس شد", suggestedSfx: "heartbeat", tags: ["فوتبال", "هیجان"] },
  // Gaming Memes
  { id: "gm_headshot", name: "هدشات تمیز", kind: "card", group: "gaming", dir: "ltr", emoji: "🎯", badgeText: "HEADSHOT!", cardBg: "#450A0A", cardAccent: "#F87171", defaultCaption: "تک‌تیراندازی دقیق", suggestedSfx: "punch_hit", animated: true, tags: ["گیم", "برد"] },
  { id: "gm_clutch", name: "کلاچ غیرممکن", kind: "card", group: "gaming", dir: "ltr", emoji: "⚡", badgeText: "CLUTCH!", cardBg: "#1E1B4B", cardAccent: "#22D3EE", defaultCaption: "تنهایی همه رو زد!", suggestedSfx: "victory_fanfare", animated: true, tags: ["گیم", "پیروزی"] },
  { id: "gm_noob", name: "نوب محض", kind: "card", group: "gaming", dir: "ltr", emoji: "🕹️", badgeText: "NOOB ALERT", cardBg: "#3F3F46", cardAccent: "#FACC15", defaultCaption: "این چه حرکتی بود؟", suggestedSfx: "mario_lose_retro", tags: ["گیم", "طنز", "شکست"] },
  { id: "gm_lag", name: "لگ اینترنت!", kind: "card", group: "gaming", emoji: "📶", badgeText: "LAG 999ms", cardBg: "#431407", cardAccent: "#FB923C", defaultCaption: "پینگ رفت رو فضا", suggestedSfx: "glitch_sfx", animated: true, tags: ["گیم", "فیل"] },
  { id: "gm_victory", name: "پیروزی! (VICTORY)", kind: "card", group: "gaming", dir: "ltr", emoji: "🏅", badgeText: "VICTORY", cardBg: "#064E3B", cardAccent: "#6EE7B7", defaultCaption: "برد شیرین!", suggestedSfx: "victory_fanfare", animated: true, tags: ["گیم", "برد"] },
  { id: "gm_defeat", name: "شکست! (GAME OVER)", kind: "card", group: "gaming", dir: "ltr", emoji: "💔", badgeText: "GAME OVER", cardBg: "#3B0A1A", cardAccent: "#FB7185", defaultCaption: "دوباره تلاش کن", suggestedSfx: "mario_lose_retro", tags: ["گیم", "باخت", "ماریو"] },
  // Reaction Memes
  { id: "rx_jawdrop", name: "فک افتاد پایین", kind: "card", group: "reaction", emoji: "😲", badgeText: "شوک کامل!", cardBg: "#312E81", cardAccent: "#FDE047", defaultCaption: "اصلاً انتظارش نداشتم", suggestedSfx: "gasp_shock", animated: true, tags: ["واکنش", "تعجب"] },
  { id: "rx_cringe", name: "کرینج خالص", kind: "card", group: "reaction", emoji: "😬", badgeText: "CRINGE...", cardBg: "#3B0764", cardAccent: "#F0ABFC", defaultCaption: "چشمام سوخت!", suggestedSfx: "record_scratch", tags: ["واکنش", "طنز"] },
  { id: "rx_bigbrain", name: "مغز نابغه", kind: "card", group: "reaction", emoji: "🧠", badgeText: "IQ 9999", cardBg: "#0C4A6E", cardAccent: "#7DD3FC", defaultCaption: "عقل کل وارد شد", suggestedSfx: "coin_pickup", animated: true, tags: ["واکنش", "هوش"] },
  { id: "rx_plot_twist", name: "پیچش داستانی!", kind: "card", group: "reaction", emoji: "🔄", badgeText: "PLOT TWIST!", cardBg: "#1E1B4B", cardAccent: "#F59E0B", defaultCaption: "برگ‌ها ریخت", suggestedSfx: "dramatic_hit", animated: true, tags: ["واکنش", "تعجب"] },
  // Challenge Memes
  { id: "ch_impossible", name: "چالش غیرممکن", kind: "card", group: "challenge", emoji: "🔥", badgeText: "IMPOSSIBLE", cardBg: "#7C2D12", cardAccent: "#FDE047", defaultCaption: "هیچ‌کس از پسش برنمیاد", suggestedSfx: "airhorn", animated: true, tags: ["چالش", "هیجان"] },
  { id: "ch_round_final", name: "راند فینال!", kind: "card", group: "challenge", emoji: "🥊", badgeText: "FINAL ROUND", cardBg: "#450A0A", cardAccent: "#FBBF24", defaultCaption: "لحظه تعیین‌کننده", suggestedSfx: "countdown_beep", animated: true, tags: ["چالش", "مسابقه"] },
  { id: "ch_fail_count", name: "فیل پشت فیل", kind: "card", group: "challenge", emoji: "📉", badgeText: "FAIL +1", cardBg: "#27272A", cardAccent: "#F87171", defaultCaption: "دوباره خراب شد", suggestedSfx: "bonk_hit", tags: ["چالش", "شکست"] },
  { id: "ch_win_streak", name: "برد متوالی", kind: "card", group: "challenge", emoji: "📈", badgeText: "WIN STREAK", cardBg: "#064E3B", cardAccent: "#34D399", defaultCaption: "توقف‌ناپذیر!", suggestedSfx: "levelup", animated: true, tags: ["چالش", "پیروزی"] },
  // Animated Emojis, Cartoon Elements & Arrows/Annotations
  { id: "an_laugh_face", name: "ایموجی خنده متحرک", kind: "sticker", group: "animated", emoji: "😂", badgeText: "HAHA!", cardBg: "#422006", cardAccent: "#FDE047", defaultCaption: "از خنده ترکیدم", suggestedSfx: "laugh_track", animated: true, tags: ["ایموجی", "متحرک", "خنده"] },
  { id: "an_shock_face", name: "ایموجی شوک متحرک", kind: "sticker", group: "animated", emoji: "🤯", badgeText: "BOOM!", cardBg: "#4C0519", cardAccent: "#FB7185", defaultCaption: "مغزم ترکید", suggestedSfx: "boom", animated: true, tags: ["ایموجی", "متحرک", "تعجب"] },
  { id: "an_fire_ring", name: "حلقه آتش متحرک", kind: "sticker", group: "animated", emoji: "🔥", badgeText: "ON FIRE", cardBg: "#431407", cardAccent: "#FB923C", defaultCaption: "داغ و وایرال", suggestedSfx: "whoosh_deep", animated: true, tags: ["افکت", "متحرک"] },
  { id: "an_sparkle_wow", name: "درخشش کارتونی", kind: "sticker", group: "animated", emoji: "✨", badgeText: "WOW!", cardBg: "#1E1B4B", cardAccent: "#FDE68A", defaultCaption: "چقدر تمیز!", suggestedSfx: "coin_pickup", animated: true, tags: ["کارتونی", "متحرک"] },
  { id: "an_arrow_right", name: "فلش اشاره راست", kind: "sticker", group: "animated", emoji: "➡️", badgeText: "اینجا!", cardBg: "#451A03", cardAccent: "#F59E0B", defaultCaption: "دقت کن به این", suggestedSfx: "pop", animated: true, tags: ["فلش", "علامت", "توضیح"] },
  { id: "an_arrow_down", name: "فلش اشاره پایین", kind: "sticker", group: "animated", emoji: "⬇️", badgeText: "نگاه کن", cardBg: "#0C4A6E", cardAccent: "#38BDF8", defaultCaption: "مهم!", suggestedSfx: "pop", animated: true, tags: ["فلش", "علامت", "توضیح"] },
  { id: "an_circle_focus", name: "نشانه فوکوس دایره‌ای", kind: "sticker", group: "animated", emoji: "⭕", badgeText: "مهم!", cardBg: "#450A0A", cardAccent: "#EF4444", defaultCaption: "سوژه اصلی", suggestedSfx: "camera_zoom", animated: true, tags: ["نشانه", "علامت"] },
  { id: "an_bang_comic", name: "انفجار کارتونی BANG!", kind: "sticker", group: "animated", emoji: "💥", badgeText: "BANG!", cardBg: "#7C2D12", cardAccent: "#FDE047", defaultCaption: "ضربه محکم!", suggestedSfx: "punch_hit", animated: true, tags: ["کارتونی", "ضربه"] },
  { id: "an_pow_comic", name: "افکت کمیک POW!", kind: "sticker", group: "animated", emoji: "⚡", badgeText: "POW!", cardBg: "#3B0764", cardAccent: "#38BDF8", defaultCaption: "بنگ!", suggestedSfx: "bonk_hit", animated: true, tags: ["کارتونی", "واکنش"] },
  { id: "an_question_mark", name: "علامت سؤال بزرگ", kind: "sticker", group: "animated", emoji: "❓", badgeText: "چرا؟!", cardBg: "#1E1B4B", cardAccent: "#FBBF24", defaultCaption: "چی شد اینجا؟", suggestedSfx: "funny_boing", animated: true, tags: ["علامت", "تعجب"] },
  // Expanded Persian & English Viral Memes
  { id: "fa_ajab", name: "عجب داستانی شد!", kind: "card", group: "fa", badgeText: "عجب داستانی!", cardBg: "#312E81", cardAccent: "#FBBF24", defaultCaption: "اصلاً فکرشو نمی‌کردم", suggestedSfx: "dramatic_hit", animated: true, tags: ["فارسی", "واکنش", "تعجب"] },
  { id: "fa_ya_ali", name: "یا خدا این دیگه چیه", kind: "card", group: "fa", badgeText: "یا خدا!", cardBg: "#450A0A", cardAccent: "#F87171", defaultCaption: "اوضاع خیط شد", suggestedSfx: "gasp_shock", animated: true, tags: ["فارسی", "تعجب", "ترس"] },
  { id: "fa_bah_bah", name: "به به چه حرکتی!", kind: "card", group: "fa", badgeText: "به به!", cardBg: "#064E3B", cardAccent: "#6EE7B7", defaultCaption: "لذت بردیم واقعاً", suggestedSfx: "applause", tags: ["فارسی", "خنده", "برد"] },
  { id: "fa_natoonestam", name: "نتونستم جلو خودمو بگیرم", kind: "card", group: "fa", badgeText: "باختم!", cardBg: "#4C0519", cardAccent: "#FB7185", defaultCaption: "یه لحظه خنده‌م گرفت", suggestedSfx: "sad_trombone", tags: ["فارسی", "چالش", "خنده"] },
  { id: "fa_chera", name: "آخه چرا این‌جوری شد؟", kind: "card", group: "fa", badgeText: "آخه چرا؟", cardBg: "#1E293B", cardAccent: "#38BDF8", defaultCaption: "منطق کجا رفت؟", suggestedSfx: "funny_boing", tags: ["فارسی", "ناامیدی", "طنز"] },
  { id: "fa_berim", name: "بزن بریم آتیش!", kind: "card", group: "fa", badgeText: "بزن بریم!", cardBg: "#7C2D12", cardAccent: "#FDE047", defaultCaption: "شروع طوفانی", suggestedSfx: "whoosh_deep", animated: true, tags: ["فارسی", "هیجان"] },
  { id: "en_wait_a_minute", name: "WAIT A MINUTE", kind: "card", group: "en", dir: "ltr", badgeText: "WAIT A MINUTE...", cardBg: "#1E1B4B", cardAccent: "#FDE047", defaultCaption: "یه لحظه صبر کن ببینم!", suggestedSfx: "record_scratch", animated: true, tags: ["انگلیسی", "تعجب", "واکنش"] },
  { id: "en_oof", name: "BIG OOF", kind: "card", group: "en", dir: "ltr", badgeText: "BIG OOF!", cardBg: "#450A0A", cardAccent: "#FB923C", defaultCaption: "دردناک بود!", suggestedSfx: "bonk_hit", tags: ["انگلیسی", "باخت", "گیم"] },
  { id: "en_no_way", name: "NO WAY!", kind: "card", group: "en", dir: "ltr", badgeText: "NO WAY!", cardBg: "#3B0764", cardAccent: "#38BDF8", defaultCaption: "غیرممکنه!", suggestedSfx: "gasp_shock", animated: true, tags: ["انگلیسی", "تعجب"] },
  { id: "en_pog", name: "POGGERS", kind: "card", group: "en", dir: "ltr", badgeText: "POGGERS!", cardBg: "#064E3B", cardAccent: "#FACC15", defaultCaption: "عجب حرکت نابی!", suggestedSfx: "levelup", animated: true, tags: ["انگلیسی", "گیم", "برد"] },
  { id: "en_big_w", name: "MASSIVE W", kind: "card", group: "en", dir: "ltr", badgeText: "MASSIVE W", cardBg: "#065F46", cardAccent: "#6EE7B7", defaultCaption: "برد سنگین و تمیز", suggestedSfx: "victory_fanfare", animated: true, tags: ["انگلیسی", "برد"] },
  { id: "en_big_l", name: "HUGE L", kind: "card", group: "en", dir: "ltr", badgeText: "HUGE L", cardBg: "#7F1D1D", cardAccent: "#FCA5A5", defaultCaption: "باخت تلخ", suggestedSfx: "sad_fail_buzz", tags: ["انگلیسی", "باخت", "ناامیدی"] },
  // Extra Expressive Emotions & Sports/Gaming
  { id: "rx_angry_steam", name: "عصبانی و جوش آورده", kind: "sticker", group: "reaction", emoji: "🤬", badgeText: "عصبانیت!", cardBg: "#450A0A", cardAccent: "#EF4444", defaultCaption: "دیگه تحملم تموم شد!", suggestedSfx: "boom", animated: true, tags: ["واکنش", "عصبانیت", "فیل"] },
  { id: "rx_disappointed", name: "ناامیدی مطلق", kind: "sticker", group: "reaction", emoji: "😞", badgeText: "حیف شد...", cardBg: "#1F2937", cardAccent: "#94A3B8", defaultCaption: "انتظار بیشتری داشتم", suggestedSfx: "sad_trombone", tags: ["واکنش", "ناامیدی", "غمگین"] },
  { id: "rx_cry_rain", name: "غمگین و بارونی", kind: "sticker", group: "reaction", emoji: "😭", badgeText: "وای گریه...", cardBg: "#172554", cardAccent: "#60A5FA", defaultCaption: "دل آدم می‌سوزه", suggestedSfx: "sad_trombone", animated: true, tags: ["واکنش", "غمگین", "باخت"] },
  { id: "rx_laugh_tears", name: "انفجار خنده با اشک", kind: "sticker", group: "reaction", emoji: "🤣", badgeText: "ترکیدم!", cardBg: "#422006", cardAccent: "#FDE047", defaultCaption: "دیگه نفسم بالا نمیاد", suggestedSfx: "laugh_track", animated: true, tags: ["واکنش", "خنده", "طنز"] },
  { id: "fb_hattrick", name: "هت‌تریک تاریخی!", kind: "card", group: "football", emoji: "🎩", badgeText: "HAT-TRICK!", cardBg: "#064E3B", cardAccent: "#FDE047", defaultCaption: "سه گل پشت سر هم!", suggestedSfx: "crowd_cheer", animated: true, tags: ["فوتبال", "گل", "برد"] },
  { id: "fb_save_pro", name: "سیو دیوانه‌وار!", kind: "card", group: "football", emoji: "🧤", badgeText: "WHAT A SAVE!", cardBg: "#0C4A6E", cardAccent: "#38BDF8", defaultCaption: "دروازه‌بان نجات داد!", suggestedSfx: "gasp_shock", animated: true, tags: ["فوتبال", "سیو"] },
  { id: "gm_respawn", name: "ریسپاون دوباره", kind: "card", group: "gaming", dir: "ltr", emoji: "♻️", badgeText: "RESPAWN...", cardBg: "#1E1B4B", cardAccent: "#A5B4FC", defaultCaption: "دوباره از اول", suggestedSfx: "rewind", tags: ["گیم", "باخت"] },
  { id: "gm_boss_music", name: "شروع موزیک باس!", kind: "card", group: "gaming", emoji: "👹", badgeText: "BOSS FIGHT", cardBg: "#3B0764", cardAccent: "#FB7185", defaultCaption: "الان جدی شد!", suggestedSfx: "dramatic_hit", animated: true, tags: ["گیم", "تنش", "هیجان"] },
];

export const TEXT_STYLE_PRESETS: Array<{
  id: TextStyleId;
  name: string;
  sample: string;
  defaultColor: string;
  previewClass: string;
}> = [
  {
    id: "bold_pop",
    name: "پاپ درشت",
    sample: "این لحظه عالیه!",
    defaultColor: "#FBBF24",
    previewClass: "font-extrabold text-amber-400 drop-shadow-[0_2px_0_rgba(0,0,0,0.95)]",
  },
  {
    id: "neon_glow",
    name: "نئون درخشان",
    sample: "حالت نئون خفن!",
    defaultColor: "#22D3EE",
    previewClass: "font-extrabold text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.9)]",
  },
  {
    id: "comic_burst",
    name: "کامیک طنز",
    sample: "بوووم! چی شد؟",
    defaultColor: "#FDE047",
    previewClass: "font-black bg-yellow-300 text-slate-950 px-2 py-0.5 rounded -rotate-1 border-2 border-black",
  },
  {
    id: "breaking_news",
    name: "خبر فوری",
    sample: "خبر فوری امروز!",
    defaultColor: "#EF4444",
    previewClass: "font-extrabold bg-red-600 text-white px-2 py-0.5 rounded-sm border-r-4 border-amber-300",
  },
  {
    id: "handwritten_tag",
    name: "برچسب یادداشت",
    sample: "نکته مهم ویدیو",
    defaultColor: "#FEF3C7",
    previewClass: "font-bold bg-amber-100 text-slate-900 px-2 py-0.5 rounded-md shadow",
  },
  {
    id: "subtitle",
    name: "زیرنویس خوانا",
    sample: "متن زیرنویس ویدیو",
    defaultColor: "#F8FAFC",
    previewClass: "font-semibold bg-black/75 text-slate-50 px-2 py-0.5 rounded",
  },
  {
    id: "lower_third",
    name: "تیتر پایینی",
    sample: "معرفی موضوع اصلی",
    defaultColor: "#F59E0B",
    previewClass: "font-bold bg-slate-900 text-white px-2 py-0.5 rounded-sm border-r-2 border-amber-400",
  },
  {
    id: "meme_top",
    name: "تیتر میم بالا",
    sample: "وقتی سعی می‌کنی...",
    defaultColor: "#FFFFFF",
    previewClass: "font-extrabold bg-white text-slate-950 px-2 py-0.5 rounded",
  },
  {
    id: "cinematic_title",
    name: "عنوان سینمایی",
    sample: "داستان شروع شد",
    defaultColor: "#F8FAFC",
    previewClass: "font-semibold text-white border-b-2 border-amber-400 pb-0.5 tracking-wide",
  },
  {
    id: "callout",
    name: "یادداشت برجسته",
    sample: "به اینجا دقت کن",
    defaultColor: "#F59E0B",
    previewClass: "font-bold bg-amber-500 text-slate-950 px-2.5 py-0.5 rounded-full",
  },
  // 7 New Advanced Typography Styles
  {
    id: "text_3d",
    name: "متن سه‌بعدی (3D)",
    sample: "سه بعدی خفن!",
    defaultColor: "#FBBF24",
    previewClass: "font-black text-amber-300 drop-shadow-[3px_3px_0_rgba(120,53,15,0.95)]",
  },
  {
    id: "gradient_pop",
    name: "گرادیانت رنگین",
    sample: "رنگ ترکیبی جذاب",
    defaultColor: "#F472B6",
    previewClass: "font-black bg-gradient-to-l from-amber-300 via-pink-400 to-cyan-300 bg-clip-text text-transparent",
  },
  {
    id: "outlined_shadow",
    name: "سایه و حاشیه ضخیم",
    sample: "تیتر واضح و خوانا",
    defaultColor: "#FFFFFF",
    previewClass: "font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,1)]",
  },
  {
    id: "glass_card",
    name: "متن شیشه‌ای (Glass)",
    sample: "کارت شیشه‌ای مدرن",
    defaultColor: "#E0F2FE",
    previewClass: "font-bold text-white bg-white/15 backdrop-blur-md border border-white/30 px-2 py-0.5 rounded-lg",
  },
  {
    id: "metallic_chrome",
    name: "فلزی و کرومی",
    sample: "افکت کروم نقره‌ای",
    defaultColor: "#E2E8F0",
    previewClass: "font-black bg-gradient-to-b from-white via-slate-300 to-slate-500 bg-clip-text text-transparent",
  },
  {
    id: "embossed",
    name: "افکت برجسته (Emboss)",
    sample: "متن برجسته شیک",
    defaultColor: "#F8FAFC",
    previewClass: "font-extrabold text-slate-100 drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]",
  },
  {
    id: "animated_bg",
    name: "پس‌زمینه متحرک نوری",
    sample: "کادر رنگی متحرک",
    defaultColor: "#22D3EE",
    previewClass: "font-extrabold text-white bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-amber-500 px-2.5 py-0.5 rounded-md",
  },
];

export const FONT_FAMILY_PRESETS: Array<{
  id: string;
  label: string;
  cssFamily: string;
  lang: "fa" | "en";
}> = [
  { id: "vazirmatn", label: "وزیرمتن (محلی TTF)", cssFamily: '"Vazirmatn", sans-serif', lang: "fa" },
  { id: "lalezar", label: "لاله‌زار (تیتر یوتیوب TTF)", cssFamily: '"Lalezar", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "sahel", label: "ساحل (محبوب و خوانا TTF)", cssFamily: '"Sahel", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "samim", label: "صمیم (نرم و دوستانه TTF)", cssFamily: '"Samim", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "shabnam", label: "شبنم (شیک و مینیمال TTF)", cssFamily: '"Shabnam", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "parastoo", label: "پرستو (رسمی و تمیز TTF)", cssFamily: '"Parastoo", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "tanha", label: "تنها (مدرن و متمایز TTF)", cssFamily: '"Tanha", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "baloo_fa", label: "بالو فارسی (گرد و طنز TTF)", cssFamily: '"Baloo Bhaijaan 2", "Lalezar", sans-serif', lang: "fa" },
  { id: "changa", label: "چانگا (گیمینگ و اسپرت TTF)", cssFamily: '"Changa", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "mada", label: "مدا (مکمل مدرن TTF)", cssFamily: '"Mada", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "markazi", label: "مرکزی تکست (تیتر خبری TTF)", cssFamily: '"Markazi Text", "Amiri", serif', lang: "fa" },
  { id: "readex", label: "ریدکس پرو (مدرن TTF)", cssFamily: '"Readex Pro", "Vazirmatn", sans-serif', lang: "fa" },
  { id: "amiri", label: "امیری (کلاسیک/سینمایی TTF)", cssFamily: '"Amiri", serif', lang: "fa" },
  { id: "nastaliq", label: "نستعلیق (شعر و عنوان TTF)", cssFamily: '"Noto Nastaliq Urdu", "Amiri", serif', lang: "fa" },
  { id: "vazircode", label: "وزیر کد (تک/گیم TTF)", cssFamily: '"Vazir Code", "JetBrains Mono", monospace', lang: "fa" },
  { id: "anton", label: "Anton (پانچ انگلیسی)", cssFamily: '"Anton", Impact, sans-serif', lang: "en" },
  { id: "bebas", label: "Bebas Neue (سینمایی)", cssFamily: '"Bebas Neue", sans-serif', lang: "en" },
  { id: "oswald", label: "Oswald (تیتر ورزشی)", cssFamily: '"Oswald", sans-serif', lang: "en" },
  { id: "marker", label: "Permanent Marker (کمیک)", cssFamily: '"Permanent Marker", cursive', lang: "en" },
  { id: "pacifico", label: "Pacifico (فانتزی)", cssFamily: '"Pacifico", cursive', lang: "en" },
  { id: "mono", label: "JetBrains Mono (کد/گیم)", cssFamily: '"JetBrains Mono", monospace', lang: "en" },
];

export const TEXT_COLOR_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: "طلایی", hex: "#FBBF24" },
  { label: "سفید", hex: "#F8FAFC" },
  { label: "قرمز", hex: "#EF4444" },
  { label: "آبی نئون", hex: "#22D3EE" },
  { label: "سبز", hex: "#34D399" },
  { label: "صورتی", hex: "#F472B6" },
  { label: "نارنجی", hex: "#FB923C" },
  { label: "بنفش", hex: "#C084FC" },
];

export const TEXT_TEMPLATES: Array<{ label: string; text: string; style: TextStyleId }> = [
  { label: "واکنش آخر!", text: "تا آخرش ببین!", style: "bold_pop" },
  { label: "گل تاریخی", text: "این دیگه شاهکار بود!", style: "neon_glow" },
  { label: "پارت ۲؟", text: "لایک کن برای پارت بعدی", style: "callout" },
  { label: "لحظه سوتی", text: "اینجا همه‌چی خراب شد", style: "comic_burst" },
  { label: "خبر فوری", text: "فوری: نتیجه غیرمنتظره!", style: "breaking_news" },
  { label: "WAIT FOR IT", text: "WAIT FOR IT...", style: "bold_pop" },
  { label: "UNBELIEVABLE", text: "UNBELIEVABLE!", style: "neon_glow" },
  { label: "Plot Twist", text: "PLOT TWIST!", style: "cinematic_title" },
];

export const AI_QUICK_COMMANDS: Array<{ label: string; prompt: string }> = [
  {
    label: "چالش یوتیوب / شیاطین سرخ",
    prompt:
      "ویدیو را مثل یک تدوینگر حرفه‌ای یوتیوب برای کانال چالش و سرگرمی فوتبالی (سبک هیجانی نجات منچستر یونایتد / شیاطین سرخ) ادیت بزن: شروعی پرانرژی با کات سریع، پانچ زوم و فلش در لحظات کلیدی، فیلتر سینمایی دراماتیک، ترنزیشن ووش و گلیچ، افکت‌های صوتی بوم، تشویق حضار، ووش و با دام تس، میم‌های واکنشی بامزه و زیرنویس‌های فارسی درشت و خوانا در سبک یوتیوب چالشی بگذار.",
  },
  {
    label: "ادیت وایرال ریلز",
    prompt:
      "کل ویدیو را مثل یک ادیتور حرفه‌ای ریلز و تیک‌تاک ادیت بزن: کات‌های سریع و ریتمیک بساز، زوم پانچ و ترنزیشن ووش/فلش بگذار، رنگ‌ها را پررنگ و جذاب کن، دو سه میم باحال و افکت صوتی بوم و پاپ اضافه کن و زیرنویس جذاب فارسی بگذار.",
  },
  {
    label: "حذف وسط ویدیو (ثانیه ۸ تا ۱۳)",
    prompt:
      "بخش بین ثانیه ۸ تا ۱۳ را کامل حذف کن و قبل و بعد آن را نگه دار، روی کات اتصالشان ترنزیشن زوم و افکت صوتی ووش بگذار.",
  },
  {
    label: "طنز و پر از میم",
    prompt:
      "ویدیو را با سبک فان و طنز ادیت کن: میم‌های گربه شوکه‌شده، مغز منفجر و ادامه دارد اضافه کن، افکت‌های صوتی با دام تس، بازگشت زمان و بوم بگذار و تیترهای خنده‌دار فارسی بزن.",
  },
  {
    label: "سینمایی و دراماتیک",
    prompt:
      "حال‌وهوای ویدیو را کاملاً سینمایی کن: فیلتر سینمایی و کادر مشکی لترباکس بگذار، سرعت بخش‌های مهم را اسلوموشن کن، ترنزیشن محو نرم و افکت صوتی تنش و بوم اضافه کن و یک عنوان سینمایی شیک در شروع بگذار.",
  },
  {
    label: "فقط ۱۰ ثانیه جذاب اول و آخر",
    prompt:
      "فقط ۶ ثانیه اول و ۶ ثانیه آخر ویدیو را نگه دار و بخش میانی را حذف کن. بین دو بخش یک ترنزیشن فلش سفید و افکت صوتی ووش بگذار.",
  },
];

export function createInitialDemoState(duration: number): EditorState {
  const d = Math.max(12, duration);
  const q1 = Number((d * 0.25).toFixed(2));
  const q2 = Number((d * 0.5).toFixed(2));
  const q3 = Number((d * 0.75).toFixed(2));

  return {
    segments: [
      {
        id: "seg-1",
        start: 0,
        end: q1,
        keep: true,
        label: "گل اول و شروع هیجانی",
        category: "goal",
        camMode: "pip",
        speed: 1,
        filter: "vibrant",
        effect: "punch_in",
        transition: "cut",
        zoomLevel: 1.06,
      },
      {
        id: "seg-2",
        start: q1,
        end: q2,
        keep: true,
        label: "بررسی کوتاه ترکیب تیم",
        category: "lineup",
        camMode: "gameplay_full",
        speed: 1,
        filter: "cinematic",
        effect: "zoom_in",
        transition: "zoom",
        zoomLevel: 1.04,
      },
      {
        id: "seg-3",
        start: q2,
        end: q3,
        keep: true,
        label: "جدول لیگ و رقابت قهرمانی",
        category: "table",
        camMode: "gameplay_full",
        speed: 1,
        filter: "warm",
        effect: "vignette",
        transition: "flash",
        zoomLevel: 1.02,
      },
      {
        id: "seg-4",
        start: q3,
        end: Number(d.toFixed(2)),
        keep: true,
        label: "گل کامبک دقیقه ۹۰",
        category: "goal",
        camMode: "pip_zoom",
        speed: 1,
        speedRamp: createSpeedRampFromPreset("hero_slow", "smooth"),
        filter: "cinematic",
        effect: "zoom_in",
        transition: "wipe_left",
        zoomLevel: 1.1,
      },
    ],
    sfxEvents: [
      {
        id: "sfx-1",
        time: 0.4,
        sfxId: "boom",
        volume: 0.75,
        label: "شروع هیجانی",
      },
      {
        id: "sfx-2",
        time: q1,
        sfxId: "whoosh",
        volume: 0.7,
        label: "ووش ورود",
      },
      {
        id: "sfx-3",
        time: q3,
        sfxId: "applause",
        volume: 0.7,
        label: "تشویق گل",
      },
    ],
    memeEvents: [
      {
        id: "meme-1",
        start: Number((q3 + 0.5).toFixed(2)),
        end: Number(Math.min(d - 0.5, q3 + 3.2).toFixed(2)),
        memeId: "shocked_cat",
        caption: "کامبک تاریخی!",
        x: 0.22,
        y: 0.28,
        scale: 0.85,
        animation: "pop",
      },
    ],
    textOverlays: [
      {
        id: "txt-1",
        start: 0.5,
        end: Number(Math.min(q1 - 0.5, 4).toFixed(2)),
        text: "چالش نجات منچستر یونایتد",
        style: "bold_pop",
        x: 0.5,
        y: 0.82,
        scale: 1,
      },
    ],
  };
}

export function createInitialStateForMode(
  duration: number,
  mode: ChannelModeId
): EditorState {
  if (mode === "football") return createInitialDemoState(duration);

  const d = Math.max(12, duration);
  const q1 = Number((d * 0.25).toFixed(2));
  const q2 = Number((d * 0.5).toFixed(2));
  const q3 = Number((d * 0.75).toFixed(2));

  const presets: Record<
    Exclude<ChannelModeId, "football">,
    {
      labels: [string, string, string, string];
      cats: ["rules" | "countdown" | "intro" | "buy" | "dialogue", "climax" | "fail" | "laugh", "fail" | "laugh" | "climax", "laugh" | "climax"];
      titleText: string;
      memeId: Exclude<MemeId, "custom">;
      memeCaption: string;
      sfxLast: SfxId;
      rampIdx: number;
      rampPreset: "hero_slow" | "montage" | "bullet_time" | "flash_in";
    }
  > = {
    boardgame: {
      labels: ["شروع بازی و چیدن مهره‌ها", "کل‌کل و بلوف سنگین", "خیانت غیرمنتظره!", "نوبت آخر و اعلام برنده"],
      cats: ["rules", "climax", "fail", "laugh"],
      titleText: "چالش بازی رومیزی",
      memeId: "popcorn_raccoon",
      memeCaption: "الان جذاب میشه",
      sfxLast: "badumtss",
      rampIdx: 2,
      rampPreset: "hero_slow",
    },
    eating: {
      labels: ["معرفی و شمارش معکوس", "شروع پرسرعت مسابقه", "گیر کردن و واکنش خنده‌دار", "پایان و اعلام برنده"],
      cats: ["countdown", "climax", "fail", "climax"],
      titleText: "کی سریع‌تر می‌خوره؟",
      memeId: "mind_blown",
      memeCaption: "چه سرعتی!",
      sfxLast: "applause",
      rampIdx: 1,
      rampPreset: "montage",
    },
    jokes: {
      labels: ["شروع جوک‌های چرت", "سکوت معذب‌کننده!", "ترکیدن از خنده", "نتیجه چالش نخندیدن"],
      cats: ["intro", "fail", "laugh", "laugh"],
      titleText: "چالش نخندیدن!",
      memeId: "wait_what",
      memeCaption: "این دیگه چی بود؟",
      sfxLast: "badumtss",
      rampIdx: 1,
      rampPreset: "bullet_time",
    },
    shopping: {
      labels: ["اعلام بودجه و قوانین", "گشت‌وگذار سریع در مغازه", "مقایسه فاکتورها", "بهترین خرید با کمترین پول"],
      cats: ["buy", "climax", "fail", "climax"],
      titleText: "چالش خرید اقتصادی",
      memeId: "cool_dog",
      memeCaption: "معامله حرفه‌ای!",
      sfxLast: "levelup",
      rampIdx: 1,
      rampPreset: "flash_in",
    },
    dubbing: {
      labels: ["معرفی فیلم کوتاه", "دیالوگ طنز اول", "اوج صداگذاری دراماتیک", "پشت‌صحنه و خنده‌ها"],
      cats: ["dialogue", "laugh", "climax", "laugh"],
      titleText: "دوبله خنده‌دار فیلم کوتاه",
      memeId: "shocked_cat",
      memeCaption: "صداش فوق‌العاده شد!",
      sfxLast: "boom",
      rampIdx: 2,
      rampPreset: "hero_slow",
    },
    vlog: {
      labels: ["شروع روز و معرفی ماجرا", "حرکت سریع در مسیر", "لحظه صمیمی و خنده‌دار", "جمع‌بندی روز"],
      cats: ["intro", "climax", "laugh", "climax"],
      titleText: "ولاگ روزمره جدید",
      memeId: "cool_dog",
      memeCaption: "حس‌وحال عالی!",
      sfxLast: "pop",
      rampIdx: 1,
      rampPreset: "montage",
    },
    reaction: {
      labels: ["معرفی ویدیوی مورد بررسی", "اولین شوک و واکنش", "مکث و کامنتری طنز", "امتیاز نهایی به ویدیو"],
      cats: ["intro", "climax", "laugh", "climax"],
      titleText: "ری‌اکشن زنده!",
      memeId: "mind_blown",
      memeCaption: "واقعاً جدی؟",
      sfxLast: "badumtss",
      rampIdx: 1,
      rampPreset: "hero_slow",
    },
    podcast: {
      labels: ["سؤال شروع گفتگو", "داستان جذاب مهمان", "نکته طلایی و بحث داغ", "جمع‌بندی و پیام آخر"],
      cats: ["dialogue", "climax", "climax", "laugh"],
      titleText: "پادکست و گپ خودمونی",
      memeId: "verified",
      memeCaption: "نکته طلایی",
      sfxLast: "pop",
      rampIdx: 2,
      rampPreset: "hero_slow",
    },
    tech: {
      labels: ["نتیجه تست در شروع", "آنباکس و نگاه سریع", "مقایسه مستقیم عملکرد", "ارزش خرید نهایی"],
      cats: ["intro", "climax", "climax", "climax"],
      titleText: "بررسی واقعی و مقایسه",
      memeId: "verified",
      memeCaption: "تأیید شده",
      sfxLast: "levelup",
      rampIdx: 1,
      rampPreset: "flash_in",
    },
    horror: {
      labels: ["شروع ماجرای رازآلود", "نشانه‌های عجیب اول", "اوج تعلیق و پیچش", "پایان ضربه‌دار"],
      cats: ["intro", "climax", "fail", "climax"],
      titleText: "پرونده رازآلود",
      memeId: "to_be_continued",
      memeCaption: "ادامه دارد...",
      sfxLast: "suspense",
      rampIdx: 2,
      rampPreset: "bullet_time",
    },
    cooking: {
      labels: ["نمایش غذای نهایی", "آماده‌سازی سریع مواد", "پخت و لحظه حساس", "تست اولین لقمه و امتیاز"],
      cats: ["intro", "climax", "fail", "laugh"],
      titleText: "آشپزی و تست طعم",
      memeId: "stk_fire",
      memeCaption: "عالی شد!",
      sfxLast: "applause",
      rampIdx: 1,
      rampPreset: "montage",
    },
  };

  const p = presets[mode];
  return {
    segments: [
      {
        id: "seg-1",
        start: 0,
        end: q1,
        keep: true,
        label: p.labels[0],
        category: p.cats[0],
        camMode: mode === "dubbing" ? "gameplay_full" : "facecam_full",
        speed: 1,
        filter: "vibrant",
        effect: "punch_in",
        transition: "cut",
        zoomLevel: 1.04,
      },
      {
        id: "seg-2",
        start: q1,
        end: q2,
        keep: true,
        label: p.labels[1],
        category: p.cats[1],
        camMode: "pip",
        speed: 1,
        speedRamp: p.rampIdx === 1 ? createSpeedRampFromPreset(p.rampPreset, "smooth") : undefined,
        filter: mode === "jokes" ? "noir" : "cinematic",
        effect: "zoom_in",
        transition: "zoom",
        zoomLevel: 1.05,
      },
      {
        id: "seg-3",
        start: q2,
        end: q3,
        keep: true,
        label: p.labels[2],
        category: p.cats[2],
        camMode: "pip_zoom",
        speed: 1,
        speedRamp: p.rampIdx === 2 ? createSpeedRampFromPreset(p.rampPreset, "smooth") : undefined,
        filter: "warm",
        effect: "shake",
        transition: "flash",
        zoomLevel: 1.08,
      },
      {
        id: "seg-4",
        start: q3,
        end: Number(d.toFixed(2)),
        keep: true,
        label: p.labels[3],
        category: p.cats[3],
        camMode: "pip_zoom",
        speed: 1,
        filter: "cinematic",
        effect: "zoom_in",
        transition: "wipe_left",
        zoomLevel: 1.06,
      },
    ],
    sfxEvents: [
      { id: "sfx-1", time: 0.3, sfxId: "whoosh", volume: 0.72, label: "شروع" },
      { id: "sfx-2", time: q2, sfxId: p.sfxLast, volume: 0.75, label: "تأکید طنز" },
    ],
    memeEvents: [
      {
        id: "meme-1",
        start: Number((q2 + 0.6).toFixed(2)),
        end: Number(Math.min(d - 0.5, q2 + 3.2).toFixed(2)),
        memeId: p.memeId,
        caption: p.memeCaption,
        x: 0.24,
        y: 0.3,
        scale: 0.85,
        animation: "pop",
      },
    ],
    textOverlays: [
      {
        id: "txt-1",
        start: 0.5,
        end: Number(Math.min(q1 - 0.5, 4).toFixed(2)),
        text: p.titleText,
        style: "bold_pop",
        x: 0.5,
        y: 0.82,
        scale: 1,
      },
    ],
  };
}
