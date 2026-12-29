export type DissectionConfidence = "بالا" | "متوسط" | "پایین";
export type DissectionEvidenceType = "مشاهده‌شده" | "تخمین تحلیلی" | "پیشنهاد اجرایی";
export type DissectionPriority = "فوری" | "مهم" | "پیشنهادی";
export type DissectionSeverity = "بحرانی" | "بالا" | "متوسط" | "کم";

export interface DissectionVideoMetadata {
  title: string;
  source_type: "youtube" | "upload";
  source_url: string;
  duration_seconds: number | null;
  duration_label: string;
  aspect_ratio: string;
  resolution: string;
  frame_rate: string;
  topic: string;
  style: string;
  genre: string;
  probable_goal: string;
  target_audience: string;
  probable_platform: string;
  visual_content_type: string;
  narrative_structure: string;
  technical_limitations: string[];
}

export interface DissectionGlobalStyle {
  visual_mood: string;
  color_palette: string;
  lighting_style: string;
  pacing_profile: string;
  audio_identity: string;
  typography_style: string;
  overall_craft_summary: string;
}

export interface DissectionTimelineItem {
  id: string;
  start_seconds: number;
  end_seconds: number;
  is_approximate: boolean;
  phase: string;
  title: string;
  description: string;
  transition_type: string;
  narrative_role: string;
  confidence: DissectionConfidence;
  evidence_type: DissectionEvidenceType;
}

export interface DissectionShotItem {
  id: string;
  start_seconds: number;
  end_seconds: number;
  is_approximate: boolean;
  what_seen_or_heard: string;
  subjects_and_setting: string;
  shot_type_and_framing: string;
  camera_angle_and_movement: string;
  frame_change_or_zoom: string;
  lighting_and_color: string;
  cut_transition_effect_speed: string;
  onscreen_text_and_graphics: string;
  audio_changes: string;
  narrative_role_and_effect: string;
  issues_and_improvement: string;
  change_kind: "کات واقعی" | "تغییر داخل تصویر" | "ترنزیشن نرم" | "نامشخص";
  confidence: DissectionConfidence;
}

export interface DissectionCameraItem {
  technique: string;
  what_is_seen: string;
  why_used: string;
  how_to_recreate: string;
  settings_or_tools: string;
  mistakes_to_avoid: string;
  confidence: DissectionConfidence;
}

export interface DissectionEditingEvent {
  start_seconds: number;
  end_seconds: number;
  is_approximate: boolean;
  event_type: string;
  description: string;
  probable_purpose: string;
  recreation_method: string;
  alternatives_if_uncertain: string;
  confidence: DissectionConfidence;
}

export interface DissectionVisualEffect {
  start_seconds: number;
  end_seconds: number;
  effect_name: string;
  description: string;
  dependencies: string;
  recreation_method: string;
  confidence: DissectionConfidence;
}

export interface DissectionTextGraphic {
  start_seconds: number;
  end_seconds: number;
  element_kind: string;
  content_summary: string;
  animation_and_placement: string;
  readability_note: string;
  recreation_method: string;
  confidence: DissectionConfidence;
}

export interface DissectionAudioEvent {
  start_seconds: number;
  end_seconds: number;
  is_approximate: boolean;
  audio_type: "گفتار" | "موسیقی" | "افکت صوتی" | "محیط" | "سکوت";
  description: string;
  sync_with_visual: string;
  role: string;
  priority: DissectionPriority;
  recreation_method: string;
  confidence: DissectionConfidence;
}

export interface DissectionMusicAnalysis {
  presence_and_mood: string;
  energy_changes: string;
  beat_and_accent_notes: string;
  loudness_clarity_issues: string;
  layering_and_mix: string;
  limitations: string;
  confidence: DissectionConfidence;
}

export interface DissectionMemeGifItem {
  start_seconds: number;
  end_seconds: number;
  kind: "میم تصویری/ویدیویی" | "GIF" | "تصویر واکنشی" | "تصویر آرشیوی" | "استیکر/گرافیک";
  description: string;
  role_in_scene: string;
  source_status: string;
  how_to_find_similar: string;
  search_keywords: string[];
  alternative_creation: string;
  legal_note: string;
  confidence: DissectionConfidence;
}

export interface DissectionAssetSource {
  asset_id: string;
  type: string;
  description: string;
  time_range_seconds: [number, number];
  source_status: string;
  suggested_alternative: string;
  fallback_prompt: string;
  legal_note: string;
}

export interface DissectionHookAnalysis {
  first_visual_line_sound: string;
  initial_curiosity_or_promise: string;
  is_opening_fast_or_slow: string;
  main_hook_seconds: number;
  evidence: string;
  note_qualitative_only: string;
  confidence: DissectionConfidence;
}

export interface DissectionRetentionAnalysis {
  peak_attention_moments: string[];
  monotony_breakers: string[];
  psychological_triggers: string[];
  drop_off_risks: Array<{
    start_seconds: number;
    end_seconds: number;
    reason: string;
    evidence: string;
  }>;
  repetitive_or_long_parts: string[];
  ending_matches_promise: string;
  qualitative_disclaimer: string;
  keep_techniques: string[];
  fix_techniques: string[];
  remove_or_replace_techniques: string[];
}

export interface DissectionIssueItem {
  id: string;
  start_seconds: number;
  end_seconds: number;
  location_label: string;
  issue: string;
  detection_reason: string;
  severity: DissectionSeverity;
  priority: DissectionPriority;
  prevention_instruction: string;
  confidence: DissectionConfidence;
}

export interface DissectionRecommendedFix {
  issue_id: string;
  priority: DissectionPriority;
  action: string;
  expected_impact: string;
}

export interface DissectionScenePrompt {
  scene_id: string;
  start_seconds: number;
  end_seconds: number;
  duration_seconds: number;
  subject_and_action: string;
  environment_lighting_color: string;
  shot_and_camera: string;
  motion_sequence: string;
  entry_and_exit: string;
  cut_or_transition: string;
  text_and_graphics: string;
  audio_and_music: string;
  hook_retention_role: string;
  continuity_requirements: string;
  standalone_prompt: string;
}

export interface DissectionEditingInstruction {
  start_seconds: number;
  end_seconds: number;
  clip_placement: string;
  cut_and_pacing: string;
  effects_to_apply: string;
  audio_and_music_sync: string;
  text_and_subtitle_timing: string;
  color_and_audio_corrections: string;
}

export interface DissectionQualityCheckItem {
  check: string;
  passed: boolean;
  note: string;
}

export interface DissectionJsonPackage {
  video_metadata: DissectionVideoMetadata;
  global_style: DissectionGlobalStyle;
  timeline: DissectionTimelineItem[];
  shots: DissectionShotItem[];
  camera_and_composition: DissectionCameraItem[];
  editing_events: DissectionEditingEvent[];
  visual_effects: DissectionVisualEffect[];
  text_and_graphics: DissectionTextGraphic[];
  audio_events: DissectionAudioEvent[];
  music_analysis: DissectionMusicAnalysis;
  memes_and_gifs: DissectionMemeGifItem[];
  assets_and_sources: DissectionAssetSource[];
  hook_analysis: DissectionHookAnalysis;
  retention_analysis: DissectionRetentionAnalysis;
  identified_issues: DissectionIssueItem[];
  recommended_fixes: DissectionRecommendedFix[];
  generation_prompt: string;
  scene_prompts: DissectionScenePrompt[];
  editing_instructions: DissectionEditingInstruction[];
  negative_constraints: string[];
  quality_checklist: DissectionQualityCheckItem[];
  uncertainties_and_limitations: string[];
}

export interface DissectionHumanReport {
  executive_summary: string;
  how_it_was_made: string;
  why_it_works: string;
  production_breakdown_summary: string;
  recreation_guide: string;
  target_tool_notes: string;
  analyzed_coverage_note: string;
}

export interface DissectionTargetOptions {
  targetTopic: string;
  targetDuration: string;
  targetAspectRatio: string;
  targetPlatform: string;
  targetAiTool: string;
  startTime: string;
  endTime: string;
}

export interface DissectionPayload {
  generatedAt: string;
  human_report: DissectionHumanReport;
  ai_package: DissectionJsonPackage;
}

export interface SavedDissection {
  id: string;
  createdAt: string;
  sourceType: "youtube" | "upload";
  videoId: string;
  title: string;
  authorName: string;
  canonicalUrl: string;
  thumbnailUrl: string;
  targetOptions: DissectionTargetOptions;
  payload: DissectionPayload;
  editablePrompt?: string;
}

export function fmtSec(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function buildDissectionPromptText(entry: SavedDissection): string {
  const pkg = entry.payload.ai_package;
  const master = (entry.editablePrompt ?? pkg.generation_prompt).trim();
  const lines: string[] = [
    `=== دستور جامع بازسازی ویدیو: ${entry.title} ===`,
    "",
    "--- پرامپت اصلی (Master Generation Prompt) ---",
    master,
    "",
  ];

  if (pkg.scene_prompts.length > 0) {
    lines.push("--- پرامپت صحنه‌به‌صحنه ---");
    for (const sc of pkg.scene_prompts) {
      lines.push(
        `[${sc.scene_id}] ${fmtSec(sc.start_seconds)} تا ${fmtSec(sc.end_seconds)} (${sc.duration_seconds}s)`
      );
      lines.push(`پرامپت: ${sc.standalone_prompt}`);
      lines.push(`نما/دوربین: ${sc.shot_and_camera} | نور/رنگ: ${sc.environment_lighting_color}`);
      lines.push(`ترنزیشن: ${sc.cut_or_transition} | صدا/موزیک: ${sc.audio_and_music}`);
      lines.push(`تداوم: ${sc.continuity_requirements}`);
      lines.push("");
    }
  }

  if (pkg.editing_instructions.length > 0) {
    lines.push("--- دستور اجرای تدوین ---");
    for (const ed of pkg.editing_instructions) {
      lines.push(
        `[${fmtSec(ed.start_seconds)}–${fmtSec(ed.end_seconds)}] جایگذاری: ${ed.clip_placement} | ریتم/کات: ${ed.cut_and_pacing} | افکت: ${ed.effects_to_apply} | صدا: ${ed.audio_and_music_sync}`
      );
    }
    lines.push("");
  }

  if (pkg.negative_constraints.length > 0) {
    lines.push("--- فهرست جلوگیری از خطا (Negative Constraints) ---");
    for (const c of pkg.negative_constraints) {
      lines.push(`- ${c}`);
    }
  }

  return lines.join("\n");
}

export function buildDissectionHumanMarkdown(entry: SavedDissection): string {
  const hr = entry.payload.human_report;
  const pkg = entry.payload.ai_package;
  const m = pkg.video_metadata;
  const lines: string[] = [
    `# کالبدشکافی هوشمند ویدیو: ${entry.title}`,
    "",
    `- منبع: ${entry.sourceType === "youtube" ? entry.canonicalUrl : "فایل آپلودشده روی دستگاه"}`,
    `- مدت: ${m.duration_label} | نسبت تصویر: ${m.aspect_ratio} | وضوح: ${m.resolution} | نرخ فریم: ${m.frame_rate}`,
    `- موضوع/ژانر: ${m.topic} / ${m.genre} | نوع محتوا: ${m.visual_content_type}`,
    `- ساختار روایت: ${m.narrative_structure}`,
    `- پوشش بررسی‌شده: ${hr.analyzed_coverage_note}`,
    "",
    "## خلاصه اجرایی",
    hr.executive_summary,
    "",
    "## ویدیو چگونه ساخته شده است",
    hr.how_it_was_made,
    "",
    "## چرا لحظات کلیدی اثرگذار هستند",
    hr.why_it_works,
    "",
    "## هویت بصری و سبکی",
    `- فضای بصری: ${pkg.global_style.visual_mood}`,
    `- پالت رنگ: ${pkg.global_style.color_palette}`,
    `- نورپردازی: ${pkg.global_style.lighting_style}`,
    `- ریتم: ${pkg.global_style.pacing_profile}`,
    `- هویت صوتی: ${pkg.global_style.audio_identity}`,
    `- تایپوگرافی: ${pkg.global_style.typography_style}`,
    "",
  ];

  if (pkg.shots.length > 0) {
    lines.push("## کالبدشکافی زمان‌بندی‌شده نماها");
    for (const s of pkg.shots) {
      const approx = s.is_approximate ? " (تقریبی)" : "";
      lines.push(`### ${s.id} — ${fmtSec(s.start_seconds)} تا ${fmtSec(s.end_seconds)}${approx} [${s.change_kind} | اطمینان: ${s.confidence}]`);
      lines.push(`- دیده/شنیده: ${s.what_seen_or_heard}`);
      lines.push(`- سوژه/محیط: ${s.subjects_and_setting}`);
      lines.push(`- نما و زاویه: ${s.shot_type_and_framing} — ${s.camera_angle_and_movement}`);
      lines.push(`- نور/رنگ: ${s.lighting_and_color}`);
      lines.push(`- تدوین/افکت/سرعت: ${s.cut_transition_effect_speed}`);
      lines.push(`- متن/گرافیک: ${s.onscreen_text_and_graphics}`);
      lines.push(`- صدا: ${s.audio_changes}`);
      lines.push(`- نقش روایی: ${s.narrative_role_and_effect}`);
      lines.push(`- بهبود پیشنهادی: ${s.issues_and_improvement}`);
      lines.push("");
    }
  }

  if (pkg.camera_and_composition.length > 0) {
    lines.push("## فیلم‌برداری و زبان تصویر");
    for (const c of pkg.camera_and_composition) {
      lines.push(`### ${c.technique} (اطمینان: ${c.confidence})`);
      lines.push(`- چه دیده می‌شود: ${c.what_is_seen}`);
      lines.push(`- چرا استفاده شده: ${c.why_used}`);
      lines.push(`- چگونه بازسازی شود: ${c.how_to_recreate}`);
      lines.push(`- ابزار/تنظیمات: ${c.settings_or_tools}`);
      lines.push(`- اشتباهات: ${c.mistakes_to_avoid}`);
      lines.push("");
    }
  }

  if (pkg.memes_and_gifs.length > 0) {
    lines.push("## میم، GIF، تصاویر و دارایی‌های مکمل");
    for (const mg of pkg.memes_and_gifs) {
      lines.push(`- [${fmtSec(mg.start_seconds)}–${fmtSec(mg.end_seconds)}] **${mg.kind}:** ${mg.description} | وضعیت منبع: ${mg.source_status} | کلیدواژه: ${mg.search_keywords.join("، ")} | جایگزین: ${mg.alternative_creation}`);
    }
    lines.push("");
  }

  if (pkg.audio_events.length > 0) {
    lines.push("## نقشه صوتی زمان‌بندی‌شده");
    lines.push(`- موسیقی: ${pkg.music_analysis.presence_and_mood} | انرژی: ${pkg.music_analysis.energy_changes}`);
    for (const a of pkg.audio_events) {
      lines.push(`- [${fmtSec(a.start_seconds)}–${fmtSec(a.end_seconds)}] (${a.audio_type} / ${a.priority}) ${a.description} — همزمانی: ${a.sync_with_visual}`);
    }
    lines.push("");
  }

  lines.push("## قلاب و نگه‌داشت مخاطب (تحلیل کیفی)");
  lines.push(`- شروع: ${pkg.hook_analysis.first_visual_line_sound}`);
  lines.push(`- قلاب اصلی (${fmtSec(pkg.hook_analysis.main_hook_seconds)}): ${pkg.hook_analysis.initial_curiosity_or_promise}`);
  lines.push(`- حفظ شود: ${pkg.retention_analysis.keep_techniques.join("؛ ")}`);
  lines.push(`- اصلاح شود: ${pkg.retention_analysis.fix_techniques.join("؛ ")}`);
  lines.push(`- حذف/جایگزین شود: ${pkg.retention_analysis.remove_or_replace_techniques.join("؛ ")}`);
  lines.push(`> ${pkg.retention_analysis.qualitative_disclaimer}`);
  lines.push("");

  if (pkg.identified_issues.length > 0) {
    lines.push("## نقد تخصصی و ایرادها");
    for (const iss of pkg.identified_issues) {
      lines.push(`- [${fmtSec(iss.start_seconds)}–${fmtSec(iss.end_seconds)}] (${iss.severity} / ${iss.priority}) **${iss.issue}** — دلیل: ${iss.detection_reason} — پیشگیری: ${iss.prevention_instruction}`);
    }
    lines.push("");
  }

  lines.push("## راهنمای بازسازی و نکات ابزار مقصد");
  lines.push(hr.recreation_guide);
  if (hr.target_tool_notes) lines.push(hr.target_tool_notes);
  lines.push("");

  if (pkg.uncertainties_and_limitations.length > 0) {
    lines.push("## عدم‌قطعیت‌ها و محدودیت‌ها");
    for (const u of pkg.uncertainties_and_limitations) {
      lines.push(`- ${u}`);
    }
  }

  return lines.join("\n");
}

export function buildDissectionJsonPackage(entry: SavedDissection): string {
  const pkg = entry.payload.ai_package;
  const output: DissectionJsonPackage = {
    ...pkg,
    generation_prompt: entry.editablePrompt ?? pkg.generation_prompt,
  };
  return JSON.stringify(output, null, 2);
}
