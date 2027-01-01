export type FilterId =
  | "none"
  | "cinematic"
  | "vibrant"
  | "vintage"
  | "noir"
  | "warm"
  | "cool"
  | "dreamy"
  | "contrast";

export type EffectId =
  | "none"
  | "zoom_in"
  | "zoom_out"
  | "punch_in"
  | "shake"
  | "glitch"
  | "rgb_split"
  | "flash"
  | "vignette"
  | "letterbox"
  | "blur_pulse"
  | "motion_blur"
  | "velocity_zoom"
  | "whip_pan"
  | "cinematic_zoom"
  | "light_leaks"
  | "smoke"
  | "lightning"
  | "explosion"
  | "particles"
  | "cartoon_meme";

export type TransitionId =
  | "cut"
  | "fade"
  | "zoom"
  | "flash"
  | "wipe_left"
  | "wipe_right"
  | "whip_left"
  | "whip_right"
  | "light_leak"
  | "glitch"
  | "page_curl"
  | "circular_reveal"
  | "radial_wipe"
  | "zoom_blur"
  | "split_screen"
  | "morph"
  | "smooth_warp"
  | "film_burn"
  | "liquid"
  | "perspective"
  | "blur_cross"
  | "zoom_punch"
  | "rgb_warp"
  | "flip_page"
  | "flash_cut"
  | "slide_up"
  | "slide_down"
  | "cinematic_dip"
  // 24 New Transitions from CapCut screenshots
  | "slash_reveal"
  | "dreamy_halo"
  | "raindrops_tr"
  | "ink_bloom"
  | "diamond_zoom"
  | "retro_flicker"
  | "black_flash"
  | "vintage_film_tr"
  | "shake_tr"
  | "snow_morph"
  | "damaged_tape"
  | "horizontal_open"
  | "bokeh_fade"
  | "camera_focus"
  | "sunset_glow"
  | "smoke_unveil"
  | "neon_sweep"
  | "vertical_close"
  | "tv_on"
  | "eclipse_expand"
  | "vertical_blur"
  | "scan_flash"
  | "fire_line"
  | "square_shrink";

export type SfxId =
  | "whoosh"
  | "boom"
  | "bass_drop"
  | "cinematic_impact"
  | "dramatic_hit"
  | "riser"
  | "pop"
  | "badumtss"
  | "funny_boing"
  | "record_scratch"
  | "sad_trombone"
  | "levelup"
  | "glitch_sfx"
  | "suspense"
  | "shutter"
  | "beep"
  | "applause"
  | "crowd_cheer"
  | "typewriter"
  | "rewind"
  | "laugh_track"
  | "gasp_shock"
  | "mario_lose_retro"
  | "whistle_ref"
  | "goal_horn"
  | "sad_fail_buzz"
  | "bonk_hit"
  | "punch_hit"
  | "vinyl_stop"
  | "airhorn"
  | "camera_zoom"
  | "coin_pickup"
  | "victory_fanfare"
  | "countdown_beep"
  | "heartbeat"
  | "censor_multi"
  | "evil_laugh_synth"
  | "whoosh_deep"
  | "natural_applause"
  | "footsteps_gravel"
  | "door_knock"
  | "page_flip"
  | "camera_shutter_pro"
  | "wind_gust"
  // 15 Uploaded Real MP3 Sound Effects
  | "mp3_wow"
  | "mp3_wasted"
  | "mp3_suspence"
  | "mp3_stomp_logo"
  | "mp3_sneaky"
  | "mp3_scream"
  | "mp3_sad_violin"
  | "mp3_sad_piano"
  | "mp3_run"
  | "mp3_party_time"
  | "mp3_investigation"
  | "mp3_fun_play"
  | "mp3_fun_thinking"
  | "mp3_fail"
  | "mp3_crickets"
  // Extra Synthesized Categories (Animals, Cars, Typing, Game Over, Talking, Weather)
  | "animal_cat_meow"
  | "animal_dog_bark"
  | "animal_duck_quack"
  | "animal_bird_chirp"
  | "car_horn"
  | "car_engine_rev"
  | "car_tire_screech"
  | "typing_mechanical"
  | "typing_phone_tap"
  | "typing_fast_burst"
  | "gameover_classic"
  | "gameover_powerdown"
  | "gameover_buzzer"
  | "voice_mumble_talk"
  | "voice_huh_question"
  | "voice_radio_chatter"
  | "weather_rain_loop"
  | "weather_thunder"
  | "fx_firework_pop"
  | "sfx_cash_register"
  | "synth"
  | "custom";

export interface CustomSynthSfxSpec {
  id: string;
  name: string;
  waveform: "sine" | "triangle" | "sawtooth" | "square";
  startFreq: number; // Hz 40..2000
  endFreq: number; // Hz 30..3000
  duration: number; // seconds 0.08..4
  noiseMix: number; // 0..1
  filterFreq: number; // Hz 200..8000
  repeatCount?: number; // 1..4
  createdAt?: number;
}

export type MemeId =
  | "shocked_cat"
  | "cool_dog"
  | "mind_blown"
  | "popcorn_raccoon"
  | "side_eye_dog"
  | "crying_laugh"
  | "evil_genius"
  | "chill_chaos"
  | "wait_what"
  | "to_be_continued"
  | "pashmam"
  | "verified"
  | "rip_card"
  | "lets_go"
  | "oh_no"
  | "like_sub"
  | "che_shod"
  | "khodaya_shokr"
  | "sokoot"
  | "bakht"
  | "bacheha_in"
  | "alaki"
  | "khalas"
  | "be_khoda"
  | "en_emotional_damage"
  | "en_bruh"
  | "en_wasted"
  | "en_no_cap"
  | "en_skill_issue"
  | "en_sus"
  | "en_gg"
  | "en_directed_by"
  | "stk_fire"
  | "stk_100"
  | "stk_trophy"
  | "stk_skull"
  | "stk_crown"
  | "stk_alarm"
  | "stk_clown"
  | "stk_heart"
  | "stk_money"
  | "stk_star"
  // Expanded categorized memes & animated stickers
  | "fb_golazo"
  | "fb_var"
  | "fb_red_card"
  | "fb_offside"
  | "fb_penalty"
  | "gm_headshot"
  | "gm_clutch"
  | "gm_noob"
  | "gm_lag"
  | "gm_victory"
  | "gm_defeat"
  | "rx_jawdrop"
  | "rx_cringe"
  | "rx_bigbrain"
  | "rx_plot_twist"
  | "ch_impossible"
  | "ch_round_final"
  | "ch_fail_count"
  | "ch_win_streak"
  | "an_laugh_face"
  | "an_shock_face"
  | "an_fire_ring"
  | "an_sparkle_wow"
  | "an_arrow_right"
  | "an_arrow_down"
  | "an_circle_focus"
  | "an_bang_comic"
  | "an_pow_comic"
  | "an_question_mark"
  | "fa_ajab"
  | "fa_ya_ali"
  | "fa_bah_bah"
  | "fa_natoonestam"
  | "fa_chera"
  | "fa_berim"
  | "en_wait_a_minute"
  | "en_oof"
  | "en_no_way"
  | "en_pog"
  | "en_big_w"
  | "en_big_l"
  | "rx_angry_steam"
  | "rx_disappointed"
  | "rx_cry_rain"
  | "rx_laugh_tears"
  | "fb_hattrick"
  | "fb_save_pro"
  | "gm_respawn"
  | "gm_boss_music"
  // Iranian & Foreign funny photo memes + animated GIF-style memes
  | "ir_tea_drama"
  | "ir_tahdig_king"
  | "ir_taxi_math"
  | "en_this_is_fine"
  | "en_skeleton_wait"
  | "en_sigma_hero"
  | "ir_gif_salam"
  | "ir_gif_khoobe"
  | "ir_gif_vaghean"
  | "ir_gif_bodo"
  | "en_gif_mindblown"
  | "en_gif_nope"
  | "en_gif_bruh_spin"
  | "en_gif_sheesh"
  | "sh_fa_stop"
  | "sh_fa_plot_twist"
  | "sh_fa_secret"
  | "sh_fa_legend"
  | "sh_fa_mistake"
  | "sh_en_hold_up"
  | "sh_en_wait_what"
  | "sh_en_boom_fact"
  | "sh_en_real_talk"
  | "sh_en_ratio"
  | "custom";

export type OverlayAnimationId =
  | "none"
  | "pop"
  | "bounce"
  | "shake"
  | "spin"
  | "scale_zoom"
  | "slide_up"
  | "slide_left"
  | "slide_right"
  | "slide_down"
  | "slide"
  | "fade"
  | "rotate_3d"
  | "typewriter"
  | "word_by_word"
  | "combo_epic"
  | "blur_slide"
  | "elastic_pop"
  | "whip_zoom"
  | "glitch_flash"
  | "flip_3d"
  | "vapor_fade"
  | "drop_bounce"
  | "cinematic_push";

export type MemeAnimation = OverlayAnimationId;

export interface MotionKeyframe {
  offset: number; // 0..1 normalized within clip duration
  x: number; // normalized 0..1 frame X
  y: number; // normalized 0..1 frame Y
  scale: number; // multiplier (e.g. 0.5..2)
  rotation: number; // degrees (-180..180)
}

export type TextStyleId =
  | "bold_pop"
  | "subtitle"
  | "lower_third"
  | "meme_top"
  | "cinematic_title"
  | "callout"
  | "neon_glow"
  | "comic_burst"
  | "handwritten_tag"
  | "breaking_news"
  | "text_3d"
  | "gradient_pop"
  | "outlined_shadow"
  | "glass_card"
  | "metallic_chrome"
  | "embossed"
  | "animated_bg";

export type AspectRatio = "16:9" | "9:16" | "1:1";

export type ChannelModeId =
  | "general"
  | "football"
  | "boardgame"
  | "eating"
  | "jokes"
  | "comedy"
  | "shopping"
  | "dubbing"
  | "vlog"
  | "reaction"
  | "podcast"
  | "tech"
  | "horror"
  | "cooking";

export type SegmentCategory =
  | "goal"
  | "chance"
  | "lineup"
  | "table"
  | "reaction"
  | "intro"
  | "rules"
  | "countdown"
  | "climax"
  | "fail"
  | "laugh"
  | "buy"
  | "dialogue"
  | "other";

export type SpeedRampPresetId =
  | "none"
  | "montage"
  | "hero_slow"
  | "bullet_time"
  | "flash_in"
  | "flash_out"
  | "jump_cut"
  | "custom";

export type SpeedRampCurve = "linear" | "smooth";

export interface SpeedRampPoint {
  position: number; // 0..1 normalized within segment
  speed: number; // 0.25..4.0 playback multiplier
}

export interface SpeedRampConfig {
  enabled: boolean;
  preset: SpeedRampPresetId;
  startSpeed: number; // 0.25..4.0
  endSpeed: number; // 0.25..4.0
  curve: SpeedRampCurve;
  points: SpeedRampPoint[]; // sorted by position 0..1
}

export type FacecamPosition =
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left";

export type FacecamShape = "rounded" | "circle" | "vertical" | "square" | "frameless";

export type CameraMode =
  | "pip"
  | "pip_zoom"
  | "facecam_full"
  | "gameplay_full";

export interface FacecamConfig {
  enabled: boolean;
  position: FacecamPosition;
  shape: FacecamShape;
  size: number; // 0.16..0.5 of frame width
  offsetSeconds: number; // sync adjustment relative to main video
  mirror: boolean;
  border: boolean;
  volume: number; // facecam voice volume (0..1.5)
  gameplayVolume?: number; // gameplay audio volume (0..1)
  // Extended Facecam studio options (all optional for full backward compatibility)
  customX?: number; // 0..1 optional fine anchor X
  customY?: number; // 0..1 optional fine anchor Y
  useCustomPosition?: boolean;
  marginPct?: number; // 0.01..0.12 edge padding fraction
  zoom?: number; // 1.0..2.2 inner facecam zoom
  opacity?: number; // 0.25..1.0
  borderColor?: string;
  borderWidth?: number; // 0..12 px
  shadowStrength?: number; // 0..1
  noiseReduction?: number; // 0..1 DSP voice cleanup
  voiceBoost?: boolean; // emphasize speech frequencies via DSP
  // AI Eye Contact (intelligent gaze-zone framing & eye-region clarity lift)
  eyeContact?: boolean;
  eyeContactStrength?: number; // 0..1
  eyeContactOffsetX?: number; // -0.2..0.2
  eyeContactOffsetY?: number; // -0.2..0.2
}

export type CameraTrackMode = "follow_subject" | "auto_reframe" | "lock_zoom";

export interface CameraTrackKeyframe {
  time: number; // source time seconds
  x: number; // normalized 0..1 focal point X
  y: number; // normalized 0..1 focal point Y
  zoom: number; // 1.0..2.4
}

export interface CameraTrackingConfig {
  enabled: boolean;
  mode: CameraTrackMode;
  targetX: number; // normalized 0..1 initial focal point
  targetY: number; // normalized 0..1 initial focal point
  zoom: number; // 1.05..2.2
  smoothing: number; // 0..1 (higher = smoother camera pan)
  keyframes: CameraTrackKeyframe[];
}

export type PerformanceProfile =
  | "balanced"
  | "lite"
  | "high"
  | "s24_eco"
  | "s24_balanced"
  | "s24_ultra_8k";

export interface ColorAdjustments {
  brightness?: number; // -100..100 (0 = default)
  contrast?: number; // -100..100
  saturation?: number; // -100..100
  exposure?: number; // -100..100
  temperature?: number; // -100 (cool) .. 100 (warm)
  tint?: number; // -100 (green) .. 100 (magenta)
  highlights?: number; // -100..100
  shadows?: number; // -100..100
  sharpen?: number; // 0..100
  blur?: number; // 0..20 px
  vignette?: number; // 0..100
}

export interface ClipCrop {
  top: number; // 0..0.45
  right: number; // 0..0.45
  bottom: number; // 0..0.45
  left: number; // 0..0.45
}

export type ClipBlendMode =
  | "source-over"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "hard-light"
  | "soft-light"
  | "difference";

export type MaskShape =
  | "none"
  | "circle"
  | "ellipse"
  | "rect"
  | "rounded_rect"
  | "heart"
  | "split_h"
  | "split_v";

export interface MaskConfig {
  shape: MaskShape;
  x: number; // 0..1 center
  y: number; // 0..1 center
  scale: number; // 0.25..1.5
  feather: number; // 0..1
  invert?: boolean;
}

export interface ChromaKeyConfig {
  enabled: boolean;
  colorHex: string; // e.g. "#00ff00"
  similarity: number; // 0.05..0.65
  smoothness: number; // 0.02..0.4
  spillSuppress?: boolean;
}

export interface StabilizationConfig {
  enabled: boolean;
  strength: number; // 0..1
  cropMargin: number; // 1.0..1.2
}

export type AudioSeparationMode = "none" | "vocal_boost" | "instrumental_cut";

export interface AudioEffectsConfig {
  volume?: number; // 0..2
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  muted?: boolean;
  noiseReduction?: number; // 0..1 (DSP HPF/LPF/gate)
  ducking?: boolean;
  duckingAmount?: number; // 0..0.9
  separationMode?: AudioSeparationMode;
}

export interface VideoSegment {
  id: string;
  start: number; // source time seconds
  end: number; // source time seconds
  keep: boolean;
  label: string;
  category?: SegmentCategory;
  camMode?: CameraMode;
  speed: number;
  speedRamp?: SpeedRampConfig;
  filter: FilterId;
  effect: EffectId;
  effectIntensity?: number; // 0.2..1.5 (default 1)
  transition: TransitionId;
  transitionDuration?: number; // seconds 0.15..1.2 (default 0.42)
  zoomLevel: number;
  cameraTrack?: CameraTrackingConfig;
  order?: number; // explicit playback order; lower plays first
  protected?: boolean; // locked against AI deletion/modification
  // Pro editing extensions (all optional for full backward compatibility)
  color?: ColorAdjustments;
  crop?: ClipCrop;
  scaleX?: number; // 0.3..2.5
  scaleY?: number; // 0.3..2.5
  rotation?: number; // degrees -180..180
  flipH?: boolean;
  flipV?: boolean;
  opacity?: number; // 0..1
  blendMode?: ClipBlendMode;
  mask?: MaskConfig;
  chromaKey?: ChromaKeyConfig;
  stabilization?: StabilizationConfig;
  reversed?: boolean;
  freezeFrame?: boolean;
  freezeAt?: number; // source time to hold when freezeFrame is true
  smoothSlowMo?: boolean; // frame-blend ghosting for slow speed
  audioFx?: AudioEffectsConfig;
  sourceLabel?: string; // custom label when replaced
  bgRemoval?: BackgroundRemovalConfig;
}

export interface BackgroundRemovalConfig {
  enabled: boolean;
  mode: "edge_matte" | "chroma_plus";
  tolerance: number; // 10..120 RGB Euclidean distance threshold
  feather: number; // 0..40 soft edge transition
  replaceMode: "transparent" | "blur" | "color" | "gradient" | "image";
  bgColor?: string;
  bgColorEnd?: string;
  bgImageUrl?: string; // preset studio scene or uploaded virtual background
  manualMaskDataUrl?: string; // low-res PNG brush map: Red=Erase, Green=Keep
  targetColorHex?: string; // optional seed override for chroma_plus
  edgeBias?: number; // 0..1 preserve center subject
}

export type AevfxKind =
  | "liquid_glass"
  | "light_sweep"
  | "ground_shadow_3d"
  | "camera_perspective_3d"
  | "motion_tracking_hud"
  | "text_extrusion_3d"
  | "hologram"
  | "portal"
  | "energy"
  | "particles_pro"
  | "liquid_distortion"
  | "clone_echo"
  | "parallax_3d"
  | "object_attachment"
  | "cinematic_reveal"
  | "deep_glow"
  | "long_shadow"
  | "motion_blur_pro"
  | "chromatic_aberration"
  | "turbulent_displace"
  | "displacement_map"
  | "cc_light_sweep"
  | "gaussian_blur"
  | "roughen_edges"
  | "echo_trail"
  | "fractal_noise"
  | "radial_blur"
  | "eye_trace";

export type AevfxCategory =
  | "light_cinematic"
  | "depth_3d"
  | "energy_magic"
  | "distort_texture"
  | "motion_track";

export interface AevfxKeyframe {
  offset: number; // 0..1 normalized within clip duration
  intensity?: number;
  x?: number; // 0..1
  y?: number; // 0..1
  scale?: number; // 0.3..2.5
  angle?: number; // -180..180
}

export interface AevfxClip {
  id: string;
  trackId?: string;
  kind: AevfxKind;
  label: string;
  start: number;
  end: number;
  enabled: boolean;
  intensity: number; // 0.1..2.0
  speed: number; // 0.2..3.0
  color: string;
  secondaryColor?: string;
  angle: number; // -180..180 degrees
  x: number; // 0..1
  y: number; // 0..1
  scale: number; // 0.3..2.5
  radius?: number; // 0.1..1
  feather?: number; // 0..1
  blendMode?: ClipBlendMode;
  attachToTrack?: boolean;
  text?: string; // optional label used by 3D/glass/reveal text effects
  keyframes?: AevfxKeyframe[];
}

export interface AevfxPreset {
  id: string;
  name: string;
  kind: AevfxKind;
  createdAt: number;
  params: Omit<AevfxClip, "id" | "trackId" | "start" | "end" | "label" | "enabled">;
}

export interface AiConflictWarning {
  id: string;
  reason: string;
  existingItem: string;
  proposedAction: string;
  question: string;
}

export interface AiEditVariant {
  id: string;
  title: string;
  description: string;
  styleTag: string;
  musicMood?: string;
  reasoning: string;
  segments: VideoSegment[];
  sfxEvents: SfxEvent[];
  memeEvents: MemeEvent[];
  textOverlays: TextOverlay[];
  animatedOverlays?: AnimatedOverlayClip[];
  aevfxClips?: AevfxClip[];
  imageSuggestions?: ImageSuggestion[];
}

export interface AiDirectorPlan {
  prompt: string;
  summary: string;
  detectedMoments?: Array<{ time: number; label: string; mood: string }>;
  conflicts: AiConflictWarning[];
  variants: AiEditVariant[];
  createdAt: number;
}

export type TimelineTrackKind =
  | "video"
  | "broll"
  | "facecam"
  | "audio"
  | "text"
  | "image"
  | "overlay"
  | "fx"
  | "transition"
  | "sfx";

export interface TimelineTrackConfig {
  id: string;
  kind: TimelineTrackKind;
  label: string;
  order: number; // lower = behind/bottom, higher = front/top
  visible: boolean;
  locked: boolean;
  muted: boolean;
  solo: boolean;
  volume: number; // 0..1.5
  opacity: number; // 0..1
  collapsed?: boolean;
}

export interface OverlayVideoClip {
  id: string;
  trackId: string;
  name: string;
  start: number; // timeline seconds
  end: number; // timeline seconds
  trimStart: number; // source offset seconds
  sourceDuration: number;
  x: number; // 0..1 center X
  y: number; // 0..1 center Y
  width: number; // 0.1..1 fraction of frame width
  opacity: number; // 0..1
  volume: number; // 0..1.5
  muted?: boolean;
  mediaRefId?: string;
  objectUrl?: string; // ephemeral, never persisted
  isDemoPattern?: boolean;
  accentColor?: string;
  // Green-screen / image overlay / crop / entrance & exit animation support
  mediaKind?: "video" | "image";
  chromaKey?: ChromaKeyConfig;
  crop?: ClipCrop;
  cropAspect?: string; // "free" | "16:9" | "9:16" | "1:1" | "4:5" | "4:3" | "21:9"
  animIn?: OverlayAnimationId;
  animOut?: OverlayAnimationId;
  animDuration?: number; // 0.12..1.2s
}

export type AnimatedOverlayKind =
  | "rec_badge"
  | "confetti"
  | "speed_lines"
  | "light_leak"
  | "floating_hearts"
  | "pulse_ring"
  | "matrix_rain"
  | "smoke_plume"
  | "lightning_bolt"
  | "explosion_burst"
  | "magic_particles"
  | "cartoon_burst"
  | "arrow_pointer"
  | "highlight_circle"
  | "highlight_box"
  | "goal_our_team"
  | "goal_opponent"
  | "var_check"
  | "red_card_flash"
  | "trophy_rain"
  | "gaming_killfeed"
  | "comic_shock_lines"
  | "rain_fall"
  | "snow_fall"
  | "crying_tears"
  | "wind_gust_fx"
  | "fireworks_spark"
  | "falling_leaves"
  | "bubble_float"
  | "star_twinkle";

export interface AnimatedOverlayClip {
  id: string;
  trackId: string;
  kind: AnimatedOverlayKind;
  label: string;
  start: number;
  end: number;
  opacity: number; // 0..1
  intensity: number; // 0.2..1.5
  speed?: number; // 0.25..3.0 animation speed multiplier
  color?: string;
  x?: number; // normalized 0..1 anchor X
  y?: number; // normalized 0..1 anchor Y
  scale?: number; // 0.4..2.2
  rotation?: number; // degrees
  targetX?: number; // optional target X for arrow_pointer
  targetY?: number; // optional target Y for arrow_pointer
  attachToTrack?: boolean;
}

export interface FxLayerClip {
  id: string;
  trackId: string;
  effect: EffectId;
  filter?: FilterId;
  label: string;
  start: number;
  end: number;
  intensity: number; // 0.2..1.5
}

export interface TransitionClip {
  id: string;
  trackId: string;
  transition: TransitionId;
  label: string;
  start: number;
  end: number;
}

export interface AudioClip {
  id: string;
  name: string;
  trackId?: string;
  start: number; // output/timeline start time (seconds)
  duration: number; // duration in seconds
  sourceDuration?: number; // original file duration in seconds
  trimStart: number; // trim offset within audio source file
  volume: number; // 0..1.5
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  muted?: boolean;
  mediaRefId?: string; // OPFS media reference key
  objectUrl?: string; // ephemeral in-memory playback URL (never persisted)
  noiseReduction?: number; // 0..1
  ducking?: boolean;
  duckingAmount?: number; // 0..0.9
  separationMode?: AudioSeparationMode;
  extractedFromVideo?: boolean;
}

export interface CustomSfxAsset {
  id: string;
  name: string;
  duration: number;
  mimeType?: string;
  sizeBytes?: number;
  opfsKey?: string;
  objectUrl?: string; // ephemeral playback URL
  createdAt: number;
}

export interface SfxEvent {
  id: string;
  time: number;
  sfxId: SfxId;
  volume: number;
  label: string;
  trackId?: string;
  durationScale?: number; // 0.5..2.0 multiplier for procedural SFX duration
  customAudioRefId?: string; // links to CustomSfxAsset.id
  customAudioUrl?: string; // ephemeral blob/object URL
  synthSpec?: CustomSynthSfxSpec; // used when sfxId === "synth"
}

export interface MemeEvent {
  id: string;
  start: number;
  end: number;
  memeId: MemeId;
  caption: string;
  x: number; // 0..1
  y: number; // 0..1
  scale: number; // 0.5..1.6
  animation: MemeAnimation;
  animOut?: OverlayAnimationId;
  animDuration?: number; // seconds 0.12..1.2
  animIntensity?: number; // 0.3..1.8
  rotation?: number; // degrees
  motionKeyframes?: MotionKeyframe[];
  customImageUrl?: string;
  trackId?: string;
  attachToTrack?: boolean;
  crop?: ClipCrop;
  cropAspect?: string; // "free" | "16:9" | "9:16" | "1:1" | "4:5" | "4:3" | "21:9"
  chromaKey?: ChromaKeyConfig;
}

export interface TextOverlay {
  id: string;
  start: number;
  end: number;
  text: string;
  style: TextStyleId;
  x: number; // 0..1
  y: number; // 0..1
  scale: number;
  customColor?: string;
  trackId?: string;
  animIn?: OverlayAnimationId;
  animOut?: OverlayAnimationId;
  animDuration?: number; // seconds 0.12..1.2
  animIntensity?: number; // 0.3..1.8
  rotation?: number; // degrees
  motionKeyframes?: MotionKeyframe[];
  // Advanced typography options
  fontFamily?: string;
  shadowColor?: string;
  shadowBlur?: number; // 0..40
  strokeColor?: string;
  strokeWidth?: number; // 0..12
  bgColor?: string;
  gradientTo?: string;
  animSpeed?: number; // 0.4..2.5
  opacity?: number; // 0.1..1
  attachToTrack?: boolean;
  aevfxStyle?: "none" | "liquid_glass" | "light_sweep" | "ground_shadow_3d" | "camera_perspective_3d" | "text_extrusion_3d" | "long_shadow" | "deep_glow" | "cinematic_reveal" | "hologram" | "roughen_edges";
}

export type PhotoAssetRole = "host" | "friend" | "topic";

export interface PhotoAsset {
  id: string;
  label: string;
  role: PhotoAssetRole;
  dataUrl: string;
}

export interface ImageSuggestion {
  id: string;
  time: number;
  duration: number;
  title: string;
  caption: string;
  reason: string;
  visualPrompt: string;
  includeHosts: boolean;
  status: "pending" | "generating" | "added" | "rejected" | "error";
  error?: string;
}

export type SelectionTarget =
  | { type: "segment"; id: string }
  | { type: "sfx"; id: string }
  | { type: "meme"; id: string }
  | { type: "text"; id: string }
  | { type: "audio"; id: string }
  | { type: "broll"; id: string }
  | { type: "overlay"; id: string }
  | { type: "fx"; id: string }
  | { type: "transition"; id: string }
  | null;

export interface AiHistoryEntry {
  id: string;
  prompt: string;
  summary: string;
  timestamp: string;
}

export interface EditorState {
  segments: VideoSegment[];
  sfxEvents: SfxEvent[];
  memeEvents: MemeEvent[];
  textOverlays: TextOverlay[];
  audioClips?: AudioClip[];
  tracks?: TimelineTrackConfig[];
  videoOverlayClips?: OverlayVideoClip[];
  animatedOverlays?: AnimatedOverlayClip[];
  fxClips?: FxLayerClip[];
  transitionClips?: TransitionClip[];
  customSfxAssets?: CustomSfxAsset[];
  aevfxClips?: AevfxClip[];
}

export type EditingStylePresetId =
  | "comedy_meme"
  | "football_cinematic"
  | "gaming_highlights"
  | "challenge_competition"
  | "reaction_commentary"
  | "fast_montage"
  | "documentary_story";

export interface EditingStylePreset {
  id: EditingStylePresetId;
  name: string;
  englishName: string;
  tagline: string;
  accentHex: string;
  filter: FilterId;
  effect: EffectId;
  effectIntensity: number;
  transition: TransitionId;
  transitionDuration: number;
  speedRampPreset: SpeedRampPresetId;
  textStyle: TextStyleId;
  textAnimIn: OverlayAnimationId;
  textAnimOut: OverlayAnimationId;
  sampleText: string;
  sampleColor?: string;
  overlayKind: AnimatedOverlayKind;
  overlayColor?: string;
  overlayIntensity: number;
  sfxPrimary: SfxId;
  sfxSecondary: SfxId;
  mobileCost: "سبک" | "متوسط";
  suggestions: string[];
}

export type ProxyResolution = "360p" | "480p" | "540p" | "720p" | "1080p";
export type ProxyQuality = "fast" | "balanced" | "sharp";
export type ProxyMediaStatus =
  | "none"
  | "queued"
  | "generating"
  | "ready"
  | "interrupted"
  | "unsupported"
  | "error";

export interface ProxySettings {
  enabled: boolean; // use proxies in preview when ready
  autoGenerateForLarge: boolean;
  resolution: ProxyResolution;
  quality: ProxyQuality;
  largeThresholdMB: number;
}

export interface ProxyMediaRecord {
  mediaId: string;
  sourceName: string;
  sourceKind: "main_video" | "facecam_video" | "broll_video";
  sourceSizeBytes: number;
  sourceWidth?: number;
  sourceHeight?: number;
  sourceDurationSec?: number;
  status: ProxyMediaStatus;
  resolution: ProxyResolution;
  quality: ProxyQuality;
  progress: number; // 0..100
  proxyOpfsKey?: string;
  proxySizeBytes?: number;
  codec?: string;
  engine?: "webcodecs_mp4" | "mediarecorder_webm";
  message?: string;
  updatedAt: number;
}

export type ExportResolution =
  | "source"
  | "240p"
  | "360p"
  | "480p"
  | "720p"
  | "1080p"
  | "2k"
  | "4k"
  | "8k";
export type ExportFps = 24 | 25 | 30 | 50 | 60 | 120;
export type ExportQuality = "standard" | "high" | "ultra" | "source_match" | "custom";
export type ExportFormat = "mp4" | "webm" | "gif";
export type ExportCodec = "auto" | "h264" | "hevc" | "vp9" | "av1";
export type ExportMode = "quality" | "target_size";
export type ExportTargetSizeGb = 2 | 4 | 6 | 8 | 16 | 24;
export type ExportEngineKind =
  | "webcodecs_mp4"
  | "mediarecorder_mp4"
  | "mediarecorder_webm"
  | "gif_encoder";
export type OpticalFlowLevel = "off" | "smooth_2x" | "ultra_4x";

export interface ExportSettings {
  format: ExportFormat;
  resolution: ExportResolution;
  fps: ExportFps;
  quality: ExportQuality;
  includeAudio: boolean;
  codec?: ExportCodec;
  mode?: ExportMode;
  targetSizeGb?: ExportTargetSizeGb;
  customVideoBitrateMbps?: number;
  audioBitrateKbps?: number;
  aiUltraHd?: boolean;
  opticalFlow?: boolean;
  opticalFlowLevel?: OpticalFlowLevel;
  bitrateMode?: "vbr" | "cbr";
}

export interface ResolutionSupport {
  resolution: ExportResolution;
  width: number;
  height: number;
  fps30: boolean;
  fps60: boolean;
  fps120?: boolean;
  h264Fps30?: boolean;
  h264Fps60?: boolean;
  h264Fps120?: boolean;
  hevcFps30?: boolean;
  hevcFps60?: boolean;
  hevcFps120?: boolean;
}

export interface ExportCapabilities {
  webCodecsVideo: boolean;
  webCodecsAudioAac: boolean;
  webCodecsAudioOpus: boolean;
  h264Supported?: boolean;
  hevcSupported?: boolean;
  mediaRecorderMp4: boolean;
  mediaRecorderWebm: boolean;
  opfsAvailable: boolean;
  opfsWritable: boolean;
  preferredEngine: ExportEngineKind;
  resolutions: ResolutionSupport[];
  storageQuotaBytes: number | null;
  storageUsageBytes: number | null;
  storageFreeBytes: number | null;
  isAndroid: boolean;
}

export interface ExportProgressInfo {
  phase: "preparing" | "audio" | "video" | "muxing" | "verifying" | "done";
  percent: number;
  renderedFrames: number;
  totalFrames: number;
  elapsedSec: number;
  etaSec: number | null;
  speedFps?: number;
  bytesWritten?: number;
  message: string;
}

export interface ExportValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface ExportValidationReport {
  valid: boolean;
  containerOk: boolean;
  hasMoovOrMoof: boolean;
  hasMdat: boolean;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  sizeBytes: number;
  estimatedBytes: number;
  sizeDeviationPct: number;
  durationSec: number;
  expectedDurationSec: number;
  reason: string;
  checks: ExportValidationCheck[];
}

export interface ExportResultInfo {
  blob: Blob;
  url: string;
  filename: string;
  format: ExportFormat;
  engine: ExportEngineKind;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  sizeBytes: number;
  estimatedBytes?: number;
  targetVideoBitrateBps?: number;
  targetAudioBitrateBps?: number;
  codecRequested?: ExportCodec;
  elapsedSec?: number;
  videoCodec: string;
  audioCodec: string;
  verified: boolean;
  verificationNote: string;
  validationReport?: ExportValidationReport;
  warning?: string;
  cleanupTempFile?: () => Promise<void>;
}

export interface StoredMediaRef {
  id: string;
  kind:
    | "main_video"
    | "facecam_video"
    | "audio_clip"
    | "broll_video"
    | "proxy_video"
    | "custom_sfx"
    | "vault_image"
    | "vault_gif";
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  opfsKey: string;
  createdAt: number;
}

export interface ProjectRecord {
  id: string;
  name: string;
  version: number;
  updatedAt: number;
  deletedAt?: number | null;
  estimatedBytes?: number;
  thumbnailDataUrl?: string | null;
  channelMode: ChannelModeId;
  aspectRatio: AspectRatio;
  targetMinutes: number;
  duration: number;
  isDemoMode: boolean;
  isDemoFacecam: boolean;
  facecamName: string | null;
  facecamConfig: FacecamConfig;
  editorState: EditorState;
  aiHistory: AiHistoryEntry[];
  photoAssets: PhotoAsset[];
  mediaRefs: {
    mainVideo?: StoredMediaRef;
    facecamVideo?: StoredMediaRef;
    audioClips?: StoredMediaRef[];
    brollVideos?: StoredMediaRef[];
    proxies?: StoredMediaRef[];
  };
  proxySettings?: ProxySettings;
  proxyRecords?: ProxyMediaRecord[];
}

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  label: string;
  reason: "manual" | "pre_ai" | "pre_export" | "recovery";
  createdAt: number;
  keptDurationSec: number;
  segmentCount: number;
  editorState: EditorState;
  facecamConfig: FacecamConfig;
  aspectRatio: AspectRatio;
  targetMinutes: number;
  channelMode: ChannelModeId;
}

export interface ProjectBackupFile {
  schema: "tadvingar_project_backup_v1";
  exportedAt: number;
  project: Omit<ProjectRecord, "mediaRefs"> & {
    mediaRefs?: ProjectRecord["mediaRefs"];
  };
  snapshots?: ProjectSnapshot[];
}

// ============================================================
// Part 2: AI Shorts Maker Types
// ============================================================
export type ShortsStyleId =
  | "funny"
  | "exciting"
  | "reaction"
  | "twist"
  | "dialogue"
  | "fast_viral";

export interface ShortsClipCut {
  start: number;
  end: number;
  label?: string;
  speed?: number;
  speedRampPreset?: SpeedRampPresetId;
  effect?: EffectId;
  zoomLevel?: number;
  freezeFrame?: boolean;
  cameraMode?: CameraMode;
}

export interface ShortsOverlaySuggestion {
  timeOffset: number; // relative seconds from start of Short
  duration: number;
  text: string;
  style?: TextStyleId;
  customColor?: string;
  fontFamily?: string;
  scale?: number;
  animIn?: OverlayAnimationId;
  animOut?: OverlayAnimationId;
}

export interface ShortsTransitionSuggestion {
  timeOffset: number;
  transition: TransitionId;
  label?: string;
}

export interface ShortsMemeSuggestion {
  timeOffset: number;
  duration: number;
  memeId: MemeId;
  caption: string;
}

export interface ShortsSfxSuggestion {
  timeOffset: number;
  sfxId: SfxId;
  label: string;
  volume?: number;
}

export interface ShortsCandidate {
  id: string;
  title: string;
  hookLine: string;
  style: ShortsStyleId;
  reason: string;
  start: number;
  end: number;
  targetDuration: number;
  cropFocusX: number; // 0..1 vertical 9:16 crop center
  cropFocusY: number; // 0..1
  musicMood: string;
  estimatedScore: number; // 0..100 honest heuristic estimate
  status: "pending" | "approved" | "rejected";
  cuts: ShortsClipCut[];
  captions: ShortsOverlaySuggestion[];
  memes: ShortsMemeSuggestion[];
  sfx: ShortsSfxSuggestion[];
  transitions?: ShortsTransitionSuggestion[];
}

// ============================================================
// Part 3: AI Hook & Retention Studio Types
// ============================================================
export type HookCategory =
  | "comedy"
  | "challenge"
  | "football_gaming"
  | "curiosity"
  | "dramatic"
  | "direct_value";

export interface HookSuggestion {
  id: string;
  category: HookCategory;
  text: string;
  onScreenText: string;
  groundedReason: string;
  sourceTime: number;
  teaserDuration: number;
  recommendedStyle: IntroStyleId;
  noSpoilerSafe: boolean;
}

export type IntroStyleId =
  | "comedy"
  | "energetic"
  | "cinematic"
  | "mysterious"
  | "gaming_football"
  | "fast_viral";

export interface IntroTeaserBeat {
  start: number;
  end: number;
  label: string;
  effect: EffectId;
  speedRampPreset: SpeedRampPresetId;
  sfxId: SfxId;
  memeId?: MemeId;
}

export interface HookIntroPlan {
  hookId: string;
  hookText: string;
  style: IntroStyleId;
  totalDuration: number;
  musicMood: string;
  beats: IntroTeaserBeat[];
  onScreenHook: string;
}

export interface RetentionDropPoint {
  id: string;
  time: number;
  endTime: number;
  severity: "low" | "medium" | "high";
  reason: string;
  fixType: "cut" | "zoom" | "meme" | "sfx" | "pace" | "caption" | "suspense";
  suggestion: string;
  suggestedText?: string;
  suggestedMemeId?: MemeId;
  suggestedSfxId?: SfxId;
  applied?: boolean;
}

export interface RetentionBridgePhrase {
  id: string;
  time: number;
  text: string;
  paysOffAt: number;
  reason: string;
  applied?: boolean;
}

export interface RetentionCriterionScore {
  id: string;
  label: string;
  score: number; // 0..100 estimated
  note: string;
}

export interface RealYouTubeAnalyticsInput {
  source: "manual" | "csv" | "json";
  averageViewDurationSec?: number;
  averagePercentViewed?: number;
  first30sRetentionPct?: number;
  curvePoints?: Array<{ pctTime: number; retentionPct: number }>;
  notes?: string;
}

export interface RetentionReport {
  isEstimated: true;
  overallEstimatedScore: number; // 0..100
  summary: string;
  criteria: RetentionCriterionScore[];
  curve: Array<{ time: number; retentionPct: number }>;
  hooks: HookSuggestion[];
  introPlans: HookIntroPlan[];
  dropPoints: RetentionDropPoint[];
  bridges: RetentionBridgePhrase[];
  actionableFixes: string[];
  realAnalytics?: RealYouTubeAnalyticsInput;
  createdAt: number;
}


