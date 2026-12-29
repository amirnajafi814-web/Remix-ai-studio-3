import type {
  DissectionConfidence,
  DissectionEvidenceType,
  DissectionPayload,
  DissectionPriority,
  DissectionSeverity,
  DissectionTargetOptions,
} from "../src/shared/dissection.ts";
import { safeParseJsonObject } from "./analysisExtensions.ts";

function asStr(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v.trim() : v != null ? String(v) : fallback;
}

function asNum(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : fallback;
}

function asBool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function asStrArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => asStr(x)).filter(Boolean) : [];
}

function normConfidence(v: unknown): DissectionConfidence {
  if (v === "بالا" || v === "متوسط" || v === "پایین") return v;
  return "متوسط";
}

function normEvidence(v: unknown): DissectionEvidenceType {
  if (v === "مشاهده‌شده" || v === "تخمین تحلیلی" || v === "پیشنهاد اجرایی") return v;
  return "تخمین تحلیلی";
}

function normPriority(v: unknown): DissectionPriority {
  if (v === "فوری" || v === "مهم" || v === "پیشنهادی") return v;
  return "مهم";
}

function normSeverity(v: unknown): DissectionSeverity {
  if (v === "بحرانی" || v === "بالا" || v === "متوسط" || v === "کم") return v;
  return "متوسط";
}

export const DISSECTION_SCHEMA = {
  type: "object",
  properties: {
    human_report: {
      type: "object",
      properties: {
        executive_summary: { type: "string" },
        how_it_was_made: { type: "string" },
        why_it_works: { type: "string" },
        production_breakdown_summary: { type: "string" },
        recreation_guide: { type: "string" },
        target_tool_notes: { type: "string" },
        analyzed_coverage_note: { type: "string" },
      },
      required: [
        "executive_summary",
        "how_it_was_made",
        "why_it_works",
        "production_breakdown_summary",
        "recreation_guide",
        "target_tool_notes",
        "analyzed_coverage_note",
      ],
    },
    ai_package: {
      type: "object",
      properties: {
        video_metadata: {
          type: "object",
          properties: {
            duration_seconds: { type: "number" },
            duration_label: { type: "string" },
            aspect_ratio: { type: "string" },
            resolution: { type: "string" },
            frame_rate: { type: "string" },
            topic: { type: "string" },
            style: { type: "string" },
            genre: { type: "string" },
            probable_goal: { type: "string" },
            target_audience: { type: "string" },
            probable_platform: { type: "string" },
            visual_content_type: { type: "string" },
            narrative_structure: { type: "string" },
            technical_limitations: { type: "array", items: { type: "string" } },
          },
          required: [
            "duration_label",
            "aspect_ratio",
            "resolution",
            "frame_rate",
            "topic",
            "style",
            "genre",
            "probable_goal",
            "target_audience",
            "probable_platform",
            "visual_content_type",
            "narrative_structure",
            "technical_limitations",
          ],
        },
        global_style: {
          type: "object",
          properties: {
            visual_mood: { type: "string" },
            color_palette: { type: "string" },
            lighting_style: { type: "string" },
            pacing_profile: { type: "string" },
            audio_identity: { type: "string" },
            typography_style: { type: "string" },
            overall_craft_summary: { type: "string" },
          },
          required: [
            "visual_mood",
            "color_palette",
            "lighting_style",
            "pacing_profile",
            "audio_identity",
            "typography_style",
            "overall_craft_summary",
          ],
        },
        timeline: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              is_approximate: { type: "boolean" },
              phase: { type: "string" },
              title: { type: "string" },
              description: { type: "string" },
              transition_type: { type: "string" },
              narrative_role: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
              evidence_type: {
                type: "string",
                enum: ["مشاهده‌شده", "تخمین تحلیلی", "پیشنهاد اجرایی"],
              },
            },
            required: [
              "id",
              "start_seconds",
              "end_seconds",
              "is_approximate",
              "phase",
              "title",
              "description",
              "transition_type",
              "narrative_role",
              "confidence",
              "evidence_type",
            ],
          },
        },
        shots: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              is_approximate: { type: "boolean" },
              what_seen_or_heard: { type: "string" },
              subjects_and_setting: { type: "string" },
              shot_type_and_framing: { type: "string" },
              camera_angle_and_movement: { type: "string" },
              frame_change_or_zoom: { type: "string" },
              lighting_and_color: { type: "string" },
              cut_transition_effect_speed: { type: "string" },
              onscreen_text_and_graphics: { type: "string" },
              audio_changes: { type: "string" },
              narrative_role_and_effect: { type: "string" },
              issues_and_improvement: { type: "string" },
              change_kind: {
                type: "string",
                enum: ["کات واقعی", "تغییر داخل تصویر", "ترنزیشن نرم", "نامشخص"],
              },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "id",
              "start_seconds",
              "end_seconds",
              "is_approximate",
              "what_seen_or_heard",
              "subjects_and_setting",
              "shot_type_and_framing",
              "camera_angle_and_movement",
              "frame_change_or_zoom",
              "lighting_and_color",
              "cut_transition_effect_speed",
              "onscreen_text_and_graphics",
              "audio_changes",
              "narrative_role_and_effect",
              "issues_and_improvement",
              "change_kind",
              "confidence",
            ],
          },
        },
        camera_and_composition: {
          type: "array",
          items: {
            type: "object",
            properties: {
              technique: { type: "string" },
              what_is_seen: { type: "string" },
              why_used: { type: "string" },
              how_to_recreate: { type: "string" },
              settings_or_tools: { type: "string" },
              mistakes_to_avoid: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "technique",
              "what_is_seen",
              "why_used",
              "how_to_recreate",
              "settings_or_tools",
              "mistakes_to_avoid",
              "confidence",
            ],
          },
        },
        editing_events: {
          type: "array",
          items: {
            type: "object",
            properties: {
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              is_approximate: { type: "boolean" },
              event_type: { type: "string" },
              description: { type: "string" },
              probable_purpose: { type: "string" },
              recreation_method: { type: "string" },
              alternatives_if_uncertain: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "start_seconds",
              "end_seconds",
              "is_approximate",
              "event_type",
              "description",
              "probable_purpose",
              "recreation_method",
              "alternatives_if_uncertain",
              "confidence",
            ],
          },
        },
        visual_effects: {
          type: "array",
          items: {
            type: "object",
            properties: {
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              effect_name: { type: "string" },
              description: { type: "string" },
              dependencies: { type: "string" },
              recreation_method: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "start_seconds",
              "end_seconds",
              "effect_name",
              "description",
              "dependencies",
              "recreation_method",
              "confidence",
            ],
          },
        },
        text_and_graphics: {
          type: "array",
          items: {
            type: "object",
            properties: {
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              element_kind: { type: "string" },
              content_summary: { type: "string" },
              animation_and_placement: { type: "string" },
              readability_note: { type: "string" },
              recreation_method: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "start_seconds",
              "end_seconds",
              "element_kind",
              "content_summary",
              "animation_and_placement",
              "readability_note",
              "recreation_method",
              "confidence",
            ],
          },
        },
        audio_events: {
          type: "array",
          items: {
            type: "object",
            properties: {
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              is_approximate: { type: "boolean" },
              audio_type: {
                type: "string",
                enum: ["گفتار", "موسیقی", "افکت صوتی", "محیط", "سکوت"],
              },
              description: { type: "string" },
              sync_with_visual: { type: "string" },
              role: { type: "string" },
              priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
              recreation_method: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "start_seconds",
              "end_seconds",
              "is_approximate",
              "audio_type",
              "description",
              "sync_with_visual",
              "role",
              "priority",
              "recreation_method",
              "confidence",
            ],
          },
        },
        music_analysis: {
          type: "object",
          properties: {
            presence_and_mood: { type: "string" },
            energy_changes: { type: "string" },
            beat_and_accent_notes: { type: "string" },
            loudness_clarity_issues: { type: "string" },
            layering_and_mix: { type: "string" },
            limitations: { type: "string" },
            confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
          },
          required: [
            "presence_and_mood",
            "energy_changes",
            "beat_and_accent_notes",
            "loudness_clarity_issues",
            "layering_and_mix",
            "limitations",
            "confidence",
          ],
        },
        memes_and_gifs: {
          type: "array",
          items: {
            type: "object",
            properties: {
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              kind: {
                type: "string",
                enum: ["میم تصویری/ویدیویی", "GIF", "تصویر واکنشی", "تصویر آرشیوی", "استیکر/گرافیک"],
              },
              description: { type: "string" },
              role_in_scene: { type: "string" },
              source_status: { type: "string" },
              how_to_find_similar: { type: "string" },
              search_keywords: { type: "array", items: { type: "string" } },
              alternative_creation: { type: "string" },
              legal_note: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "start_seconds",
              "end_seconds",
              "kind",
              "description",
              "role_in_scene",
              "source_status",
              "how_to_find_similar",
              "search_keywords",
              "alternative_creation",
              "legal_note",
              "confidence",
            ],
          },
        },
        assets_and_sources: {
          type: "array",
          items: {
            type: "object",
            properties: {
              asset_id: { type: "string" },
              type: { type: "string" },
              description: { type: "string" },
              time_range_seconds: { type: "array", items: { type: "number" } },
              source_status: { type: "string" },
              suggested_alternative: { type: "string" },
              fallback_prompt: { type: "string" },
              legal_note: { type: "string" },
            },
            required: [
              "asset_id",
              "type",
              "description",
              "time_range_seconds",
              "source_status",
              "suggested_alternative",
              "fallback_prompt",
              "legal_note",
            ],
          },
        },
        hook_analysis: {
          type: "object",
          properties: {
            first_visual_line_sound: { type: "string" },
            initial_curiosity_or_promise: { type: "string" },
            is_opening_fast_or_slow: { type: "string" },
            main_hook_seconds: { type: "number" },
            evidence: { type: "string" },
            note_qualitative_only: { type: "string" },
            confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
          },
          required: [
            "first_visual_line_sound",
            "initial_curiosity_or_promise",
            "is_opening_fast_or_slow",
            "main_hook_seconds",
            "evidence",
            "note_qualitative_only",
            "confidence",
          ],
        },
        retention_analysis: {
          type: "object",
          properties: {
            peak_attention_moments: { type: "array", items: { type: "string" } },
            monotony_breakers: { type: "array", items: { type: "string" } },
            psychological_triggers: { type: "array", items: { type: "string" } },
            drop_off_risks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  start_seconds: { type: "number" },
                  end_seconds: { type: "number" },
                  reason: { type: "string" },
                  evidence: { type: "string" },
                },
                required: ["start_seconds", "end_seconds", "reason", "evidence"],
              },
            },
            repetitive_or_long_parts: { type: "array", items: { type: "string" } },
            ending_matches_promise: { type: "string" },
            qualitative_disclaimer: { type: "string" },
            keep_techniques: { type: "array", items: { type: "string" } },
            fix_techniques: { type: "array", items: { type: "string" } },
            remove_or_replace_techniques: { type: "array", items: { type: "string" } },
          },
          required: [
            "peak_attention_moments",
            "monotony_breakers",
            "psychological_triggers",
            "drop_off_risks",
            "repetitive_or_long_parts",
            "ending_matches_promise",
            "qualitative_disclaimer",
            "keep_techniques",
            "fix_techniques",
            "remove_or_replace_techniques",
          ],
        },
        identified_issues: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              location_label: { type: "string" },
              issue: { type: "string" },
              detection_reason: { type: "string" },
              severity: { type: "string", enum: ["بحرانی", "بالا", "متوسط", "کم"] },
              priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
              prevention_instruction: { type: "string" },
              confidence: { type: "string", enum: ["بالا", "متوسط", "پایین"] },
            },
            required: [
              "id",
              "start_seconds",
              "end_seconds",
              "location_label",
              "issue",
              "detection_reason",
              "severity",
              "priority",
              "prevention_instruction",
              "confidence",
            ],
          },
        },
        recommended_fixes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              issue_id: { type: "string" },
              priority: { type: "string", enum: ["فوری", "مهم", "پیشنهادی"] },
              action: { type: "string" },
              expected_impact: { type: "string" },
            },
            required: ["issue_id", "priority", "action", "expected_impact"],
          },
        },
        generation_prompt: { type: "string" },
        scene_prompts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              scene_id: { type: "string" },
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              duration_seconds: { type: "number" },
              subject_and_action: { type: "string" },
              environment_lighting_color: { type: "string" },
              shot_and_camera: { type: "string" },
              motion_sequence: { type: "string" },
              entry_and_exit: { type: "string" },
              cut_or_transition: { type: "string" },
              text_and_graphics: { type: "string" },
              audio_and_music: { type: "string" },
              hook_retention_role: { type: "string" },
              continuity_requirements: { type: "string" },
              standalone_prompt: { type: "string" },
            },
            required: [
              "scene_id",
              "start_seconds",
              "end_seconds",
              "duration_seconds",
              "subject_and_action",
              "environment_lighting_color",
              "shot_and_camera",
              "motion_sequence",
              "entry_and_exit",
              "cut_or_transition",
              "text_and_graphics",
              "audio_and_music",
              "hook_retention_role",
              "continuity_requirements",
              "standalone_prompt",
            ],
          },
        },
        editing_instructions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              start_seconds: { type: "number" },
              end_seconds: { type: "number" },
              clip_placement: { type: "string" },
              cut_and_pacing: { type: "string" },
              effects_to_apply: { type: "string" },
              audio_and_music_sync: { type: "string" },
              text_and_subtitle_timing: { type: "string" },
              color_and_audio_corrections: { type: "string" },
            },
            required: [
              "start_seconds",
              "end_seconds",
              "clip_placement",
              "cut_and_pacing",
              "effects_to_apply",
              "audio_and_music_sync",
              "text_and_subtitle_timing",
              "color_and_audio_corrections",
            ],
          },
        },
        negative_constraints: { type: "array", items: { type: "string" } },
        quality_checklist: {
          type: "array",
          items: {
            type: "object",
            properties: {
              check: { type: "string" },
              passed: { type: "boolean" },
              note: { type: "string" },
            },
            required: ["check", "passed", "note"],
          },
        },
        uncertainties_and_limitations: { type: "array", items: { type: "string" } },
      },
      required: [
        "video_metadata",
        "global_style",
        "timeline",
        "shots",
        "camera_and_composition",
        "editing_events",
        "visual_effects",
        "text_and_graphics",
        "audio_events",
        "music_analysis",
        "memes_and_gifs",
        "assets_and_sources",
        "hook_analysis",
        "retention_analysis",
        "identified_issues",
        "recommended_fixes",
        "generation_prompt",
        "scene_prompts",
        "editing_instructions",
        "negative_constraints",
        "quality_checklist",
        "uncertainties_and_limitations",
      ],
    },
  },
  required: ["human_report", "ai_package"],
};

export const DISSECTION_SYSTEM_INSTRUCTION = `تو سیستم «کالبدشکافی هوشمند ویدیو» هستی: ترکیبی از تدوینگر ارشد، کارگردان، فیلم‌بردار، طراح صدا و منتقد حرفه‌ای.
ماموریت تو این است که ویدیوی مرجع را از ابتدا تا انتها بررسی کنی و از یک تحلیل مشترک و مبتنی بر شواهد واقعی، همزمان دو خروجی دقیق و سازگار بسازی:
1) human_report: گزارش کامل انسانی به زبان فارسی روان و حرفه‌ای.
2) ai_package: بسته‌ی اجرایی ساختاریافته و معتبر برای بازسازی خلاقانه‌ی سبک ویدیو (نه کپی‌برداری عین‌به‌عین محتوای دارای حق نشر).

قوانین بسیار سخت‌گیرانه صداقت و کیفیت:
- فقط بر اساس آنچه واقعاً در تصویر و صدای این ویدیو دیده یا شنیده می‌شود تحلیل کن؛ نه صرفاً از عنوان یا حدس.
- بین مشاهده واقعی، تفسیر تحلیلی و پیشنهاد اجرایی تفاوت بگذار.
- تمام زمان‌ها (start_seconds و end_seconds) را به ثانیه و عددی ثبت کن. اگر زمان دقیق قابل تشخیص نیست، is_approximate را true بگذار.
- بین «کات واقعی»، «تغییر داخل تصویر» و «ترنزیشن نرم» تفکیک قائل شو.
- اگر نوع دوربین، لنز یا تنظیمات ضبط اثبات‌پذیر نیست، حدس قطعی نزن و روش بازسازی ظاهری را بنویس.
- برای میم‌ها، GIFها، افکت‌ها و موسیقی‌ها اگر منبع دقیق قابل تأیید نیست، در source_status دقیقاً بنویس «منبع اصلی شناسایی نشد» و هرگز لینک، نام فایل یا منبع ساختگی نساز؛ کلیدواژه جست‌وجو و روش ساخت جایگزین اصیل ارائه کن.
- چون داده‌ی واقعی نگه‌داشت مخاطب (Analytics) در دسترس نیست، هر ارزیابی خروج/توجه مخاطب را صریحاً «تحلیل کیفی» معرفی کن، نه آمار واقعی.
- در camera_and_composition برای هر تکنیک هر ۵ بخش قالب (چه دیده می‌شود، چرا استفاده شده، چگونه مشابه آن را ساخت، ابزار/تنظیمات، اشتباهات برای پرهیز) را کامل پر کن.
- در identified_issues هر ایراد باید محل دقیق، دلیل تشخیص، شدت/اولویت و دستور عملی پیشگیری داشته باشد.
- در generation_prompt و scene_prompts و editing_instructions دستورهایی کاملاً مشخص، قابل اجرا و قابل ارزیابی بنویس (نه عبارات کلی مانند «ویدیو را حرفه‌ای‌تر بساز»).
- در negative_constraints ایرادهای واقعی ویدیوی مرجع را به دستورهای صریح «جلوگیری از خطا» تبدیل کن.
- اگر بخشی از ویدیو به دلیل محدودیت فنی قابل بررسی کامل نبود، آن را در uncertainties_and_limitations و analyzed_coverage_note صریحاً اعلام کن.
- از نظر کپی‌رایت، بازسازی سبک و حس بصری را از کپی‌برداری عین‌به‌عین جدا کن و برای دارایی‌های احتمالی دارای حق نشر جایگزین مجاز یا اصیل پیشنهاد بده.`;

export function buildDissectionPrompt(
  options: DissectionTargetOptions,
  context: { title: string; sourceType: "youtube" | "upload"; segmentLabel?: string }
): string {
  const parts: string[] = [
    `ویدیوی مرجع: «${context.title}» (${context.sourceType === "youtube" ? "لینک عمومی یوتیوب" : "فایل ویدیوی آپلودشده"})`,
  ];
  if (context.segmentLabel) {
    parts.push(`بازه زمانی مدنظر کاربر برای تمرکز: ${context.segmentLabel}`);
  } else {
    parts.push("کل طول ویدیو را از ابتدا تا انتها با پوشش زمانی یکنواخت (شروع، میانه، اوج و پایان) بررسی کن.");
  }

  parts.push("", "مشخصات ویدیوی جدید که کاربر قصد بازسازی به سبک مرجع را دارد:");
  parts.push(`- موضوع یا محتوای جدید: ${options.targetTopic.trim() || "مشخص نشده (پرامپت را عمومی و قابل تطبیق بساز)"}`);
  parts.push(`- مدت هدف: ${options.targetDuration.trim() || "مشابه ویدیوی مرجع"}`);
  parts.push(`- نسبت تصویر هدف: ${options.targetAspectRatio.trim() || "مشابه ویدیوی مرجع"}`);
  parts.push(`- پلتفرم انتشار هدف: ${options.targetPlatform.trim() || "یوتیوب / شبکه‌های اجتماعی"}`);
  parts.push(
    `- ابزار/هوش مصنوعی مقصد: ${
      options.targetAiTool.trim() ||
      "نامشخص (پرامپت را عمومی و قابل انتقال طراحی کن و مراحل تصویر/ویدیو، تدوین، گرافیک و صدا را جداگانه توضیح بده)"
    }`
  );

  parts.push(
    "",
    "تعداد و دقت مورد انتظار (از یک تحلیل واحد — بسیار مهم: الگوی پایین فقط ساختار یک آیتم را نشان می‌دهد، نباید فقط ۱ آیتم برگردانی! کل طول ویدیو را از ابتدا تا انتها پوشش بده):",
    "- timeline: حداقل ۶ تا ۱۰ بخش از ابتدا تا انتهای ویدیو با start_seconds و end_seconds عددی و توزیع واقعی در شروع، میانه، اوج و پایان.",
    "- shots: حداقل ۶ تا ۱۰ نما/صحنه کلیدی واقعی با تمام ۱۲ فیلد کامل.",
    "- camera_and_composition: حداقل ۴ تا ۶ تکنیک فیلم‌برداری و زبان تصویر با قالب ۵ قسمتی کامل.",
    "- editing_events: حداقل ۵ تا ۸ رویداد تدوین (کات‌ها، ترنزیشن‌ها، زوم‌ها، تایم‌رمپ).",
    "- audio_events: حداقل ۶ تا ۸ رویداد صوتی (گفتار، موسیقی، افکت صوتی، محیط، سکوت) + music_analysis مستقل.",
    "- memes_and_gifs و assets_and_sources: تمام عناصر مکمل واقعی قابل مشاهده یا شنیدن در طول ویدیو (در صورت نبودن، آرایه خالی بگذار و چیزی نساز).",
    "- retention_analysis: حداقل ۳ مورد در هر یک از سه لیست keep_techniques و fix_techniques و remove_or_replace_techniques.",
    "- identified_issues و recommended_fixes: حداقل ۴ تا ۶ نقد سخت‌گیرانه واقعی با محل دقیق، دلیل، شدت، اولویت و روش پیشگیری.",
    "- scene_prompts: حداقل ۵ تا ۸ صحنه‌ی پیشنهادی ویدیوی جدید با تداوم بصری و پرامپت مستقل.",
    "- editing_instructions: حداقل ۵ تا ۸ مرحله‌ی زمانی اجرای تدوین.",
    "- negative_constraints: حداقل ۵ تا ۸ دستور صریح جلوگیری از تکرار ایرادهای ویدیوی مرجع.",
    "- quality_checklist: حداقل ۵ آیتم ارزیابی واقعی کنترل کیفیت خود گزارش (صداقت در مورد بخش‌های بررسی‌نشده).",
    "",
    "خروجی باید دقیقاً یک شیء JSON معتبر بدون markdown یا متن اضافه باشد با این دو کلید ریشه (مقادیر داخل الگوی زیر فقط نوع داده هستند، آن‌ها را با داده‌های متعدد واقعی جایگزین کن):",
    JSON.stringify({
      human_report: {
        executive_summary: "string",
        how_it_was_made: "string",
        why_it_works: "string",
        production_breakdown_summary: "string",
        recreation_guide: "string",
        target_tool_notes: "string",
        analyzed_coverage_note: "string",
      },
      ai_package: {
        video_metadata: {
          duration_seconds: 0,
          duration_label: "MM:SS",
          aspect_ratio: "16:9",
          resolution: "string",
          frame_rate: "string",
          topic: "string",
          style: "string",
          genre: "string",
          probable_goal: "string",
          target_audience: "string",
          probable_platform: "string",
          visual_content_type: "string",
          narrative_structure: "string",
          technical_limitations: ["string"],
        },
        global_style: {
          visual_mood: "string",
          color_palette: "string",
          lighting_style: "string",
          pacing_profile: "string",
          audio_identity: "string",
          typography_style: "string",
          overall_craft_summary: "string",
        },
        timeline: [{ id: "T01", start_seconds: 0, end_seconds: 10, is_approximate: false, phase: "string", title: "string", description: "string", transition_type: "string", narrative_role: "string", confidence: "بالا|متوسط|پایین", evidence_type: "مشاهده‌شده|تخمین تحلیلی|پیشنهاد اجرایی" }],
        shots: [{ id: "S01", start_seconds: 0, end_seconds: 10, is_approximate: false, what_seen_or_heard: "string", subjects_and_setting: "string", shot_type_and_framing: "string", camera_angle_and_movement: "string", frame_change_or_zoom: "string", lighting_and_color: "string", cut_transition_effect_speed: "string", onscreen_text_and_graphics: "string", audio_changes: "string", narrative_role_and_effect: "string", issues_and_improvement: "string", change_kind: "کات واقعی|تغییر داخل تصویر|ترنزیشن نرم|نامشخص", confidence: "بالا|متوسط|پایین" }],
        camera_and_composition: [{ technique: "string", what_is_seen: "string", why_used: "string", how_to_recreate: "string", settings_or_tools: "string", mistakes_to_avoid: "string", confidence: "بالا|متوسط|پایین" }],
        editing_events: [{ start_seconds: 0, end_seconds: 5, is_approximate: false, event_type: "string", description: "string", probable_purpose: "string", recreation_method: "string", alternatives_if_uncertain: "string", confidence: "بالا|متوسط|پایین" }],
        visual_effects: [{ start_seconds: 0, end_seconds: 5, effect_name: "string", description: "string", dependencies: "string", recreation_method: "string", confidence: "بالا|متوسط|پایین" }],
        text_and_graphics: [{ start_seconds: 0, end_seconds: 5, element_kind: "string", content_summary: "string", animation_and_placement: "string", readability_note: "string", recreation_method: "string", confidence: "بالا|متوسط|پایین" }],
        audio_events: [{ start_seconds: 0, end_seconds: 5, is_approximate: false, audio_type: "گفتار|موسیقی|افکت صوتی|محیط|سکوت", description: "string", sync_with_visual: "string", role: "string", priority: "فوری|مهم|پیشنهادی", recreation_method: "string", confidence: "بالا|متوسط|پایین" }],
        music_analysis: { presence_and_mood: "string", energy_changes: "string", beat_and_accent_notes: "string", loudness_clarity_issues: "string", layering_and_mix: "string", limitations: "string", confidence: "بالا|متوسط|پایین" },
        memes_and_gifs: [{ start_seconds: 0, end_seconds: 3, kind: "میم تصویری/ویدیویی|GIF|تصویر واکنشی|تصویر آرشیوی|استیکر/گرافیک", description: "string", role_in_scene: "string", source_status: "منبع اصلی شناسایی نشد", how_to_find_similar: "string", search_keywords: ["string"], alternative_creation: "string", legal_note: "string", confidence: "متوسط" }],
        assets_and_sources: [{ asset_id: "A01", type: "string", description: "string", time_range_seconds: [0, 3], source_status: "منبع اصلی شناسایی نشد", suggested_alternative: "string", fallback_prompt: "string", legal_note: "string" }],
        hook_analysis: { first_visual_line_sound: "string", initial_curiosity_or_promise: "string", is_opening_fast_or_slow: "string", main_hook_seconds: 0, evidence: "string", note_qualitative_only: "string", confidence: "بالا|متوسط|پایین" },
        retention_analysis: { peak_attention_moments: ["string"], monotony_breakers: ["string"], psychological_triggers: ["string"], drop_off_risks: [{ start_seconds: 0, end_seconds: 5, reason: "string", evidence: "string" }], repetitive_or_long_parts: ["string"], ending_matches_promise: "string", qualitative_disclaimer: "string", keep_techniques: ["string"], fix_techniques: ["string"], remove_or_replace_techniques: ["string"] },
        identified_issues: [{ id: "I01", start_seconds: 0, end_seconds: 5, location_label: "string", issue: "string", detection_reason: "string", severity: "بحرانی|بالا|متوسط|کم", priority: "فوری|مهم|پیشنهادی", prevention_instruction: "string", confidence: "بالا|متوسط|پایین" }],
        recommended_fixes: [{ issue_id: "I01", priority: "فوری|مهم|پیشنهادی", action: "string", expected_impact: "string" }],
        generation_prompt: "string",
        scene_prompts: [{ scene_id: "SC01", start_seconds: 0, end_seconds: 10, duration_seconds: 10, subject_and_action: "string", environment_lighting_color: "string", shot_and_camera: "string", motion_sequence: "string", entry_and_exit: "string", cut_or_transition: "string", text_and_graphics: "string", audio_and_music: "string", hook_retention_role: "string", continuity_requirements: "string", standalone_prompt: "string" }],
        editing_instructions: [{ start_seconds: 0, end_seconds: 10, clip_placement: "string", cut_and_pacing: "string", effects_to_apply: "string", audio_and_music_sync: "string", text_and_subtitle_timing: "string", color_and_audio_corrections: "string" }],
        negative_constraints: ["string"],
        quality_checklist: [{ check: "string", passed: true, note: "string" }],
        uncertainties_and_limitations: ["string"],
      },
    })
  );

  return parts.join("\n");
}

export function parseDissectionPayload(
  rawJson: string,
  metaSeed: { title: string; sourceType: "youtube" | "upload"; sourceUrl: string }
): DissectionPayload {
  const parsed = safeParseJsonObject(rawJson);
  const hr = (parsed.human_report ?? {}) as Record<string, unknown>;
  const pkg = (parsed.ai_package ?? parsed) as Record<string, unknown>;
  const vm = (pkg.video_metadata ?? {}) as Record<string, unknown>;
  const gs = (pkg.global_style ?? {}) as Record<string, unknown>;
  const ma = (pkg.music_analysis ?? {}) as Record<string, unknown>;
  const ha = (pkg.hook_analysis ?? {}) as Record<string, unknown>;
  const ra = (pkg.retention_analysis ?? {}) as Record<string, unknown>;

  const rawTimeline = Array.isArray(pkg.timeline) ? pkg.timeline : [];
  const rawShots = Array.isArray(pkg.shots) ? pkg.shots : [];
  const rawCamera = Array.isArray(pkg.camera_and_composition) ? pkg.camera_and_composition : [];
  const rawEdit = Array.isArray(pkg.editing_events) ? pkg.editing_events : [];
  const rawVfx = Array.isArray(pkg.visual_effects) ? pkg.visual_effects : [];
  const rawText = Array.isArray(pkg.text_and_graphics) ? pkg.text_and_graphics : [];
  const rawAudio = Array.isArray(pkg.audio_events) ? pkg.audio_events : [];
  const rawMemes = Array.isArray(pkg.memes_and_gifs) ? pkg.memes_and_gifs : [];
  const rawAssets = Array.isArray(pkg.assets_and_sources) ? pkg.assets_and_sources : [];
  const rawIssues = Array.isArray(pkg.identified_issues) ? pkg.identified_issues : [];
  const rawFixes = Array.isArray(pkg.recommended_fixes) ? pkg.recommended_fixes : [];
  const rawScenePrompts = Array.isArray(pkg.scene_prompts) ? pkg.scene_prompts : [];
  const rawEditInst = Array.isArray(pkg.editing_instructions) ? pkg.editing_instructions : [];
  const rawQuality = Array.isArray(pkg.quality_checklist) ? pkg.quality_checklist : [];

  const durationNum =
    typeof vm.duration_seconds === "number" && Number.isFinite(vm.duration_seconds)
      ? Math.max(0, Math.round(vm.duration_seconds))
      : null;

  return {
    generatedAt: new Date().toISOString(),
    human_report: {
      executive_summary: asStr(hr.executive_summary),
      how_it_was_made: asStr(hr.how_it_was_made),
      why_it_works: asStr(hr.why_it_works),
      production_breakdown_summary: asStr(hr.production_breakdown_summary),
      recreation_guide: asStr(hr.recreation_guide),
      target_tool_notes: asStr(hr.target_tool_notes),
      analyzed_coverage_note: asStr(
        hr.analyzed_coverage_note,
        "تحلیل بر اساس بخش‌های قابل دسترس ویدیو انجام شد."
      ),
    },
    ai_package: {
      video_metadata: {
        title: metaSeed.title,
        source_type: metaSeed.sourceType,
        source_url: metaSeed.sourceUrl,
        duration_seconds: durationNum,
        duration_label: asStr(vm.duration_label, "نامشخص"),
        aspect_ratio: asStr(vm.aspect_ratio, "نامشخص"),
        resolution: asStr(vm.resolution, "قابل تأیید نیست"),
        frame_rate: asStr(vm.frame_rate, "قابل تأیید نیست"),
        topic: asStr(vm.topic, "نامشخص"),
        style: asStr(vm.style, "نامشخص"),
        genre: asStr(vm.genre, "نامشخص"),
        probable_goal: asStr(vm.probable_goal, "نامشخص"),
        target_audience: asStr(vm.target_audience, "نامشخص"),
        probable_platform: asStr(vm.probable_platform, "یوتیوب"),
        visual_content_type: asStr(vm.visual_content_type, "ترکیبی"),
        narrative_structure: asStr(vm.narrative_structure, "نامشخص"),
        technical_limitations: asStrArr(vm.technical_limitations),
      },
      global_style: {
        visual_mood: asStr(gs.visual_mood),
        color_palette: asStr(gs.color_palette),
        lighting_style: asStr(gs.lighting_style),
        pacing_profile: asStr(gs.pacing_profile),
        audio_identity: asStr(gs.audio_identity),
        typography_style: asStr(gs.typography_style),
        overall_craft_summary: asStr(gs.overall_craft_summary),
      },
      timeline: rawTimeline.map((t: Record<string, unknown>, i: number) => ({
        id: asStr(t.id, `T${String(i + 1).padStart(2, "0")}`),
        start_seconds: asNum(t.start_seconds, 0),
        end_seconds: Math.max(asNum(t.start_seconds, 0), asNum(t.end_seconds, 0)),
        is_approximate: asBool(t.is_approximate, false),
        phase: asStr(t.phase, "بخش"),
        title: asStr(t.title, `بخش ${i + 1}`),
        description: asStr(t.description),
        transition_type: asStr(t.transition_type, "نامشخص"),
        narrative_role: asStr(t.narrative_role),
        confidence: normConfidence(t.confidence),
        evidence_type: normEvidence(t.evidence_type),
      })),
      shots: rawShots.map((s: Record<string, unknown>, i: number) => {
        const start = asNum(s.start_seconds, 0);
        const end = Math.max(start, asNum(s.end_seconds, start));
        const ck = s.change_kind;
        const changeKind =
          ck === "کات واقعی" || ck === "تغییر داخل تصویر" || ck === "ترنزیشن نرم"
            ? ck
            : "نامشخص";
        return {
          id: asStr(s.id, `S${String(i + 1).padStart(2, "0")}`),
          start_seconds: start,
          end_seconds: end,
          is_approximate: asBool(s.is_approximate, false),
          what_seen_or_heard: asStr(s.what_seen_or_heard),
          subjects_and_setting: asStr(s.subjects_and_setting),
          shot_type_and_framing: asStr(s.shot_type_and_framing),
          camera_angle_and_movement: asStr(s.camera_angle_and_movement),
          frame_change_or_zoom: asStr(s.frame_change_or_zoom),
          lighting_and_color: asStr(s.lighting_and_color),
          cut_transition_effect_speed: asStr(s.cut_transition_effect_speed),
          onscreen_text_and_graphics: asStr(s.onscreen_text_and_graphics),
          audio_changes: asStr(s.audio_changes),
          narrative_role_and_effect: asStr(s.narrative_role_and_effect),
          issues_and_improvement: asStr(s.issues_and_improvement),
          change_kind: changeKind,
          confidence: normConfidence(s.confidence),
        };
      }),
      camera_and_composition: rawCamera.map((c: Record<string, unknown>) => ({
        technique: asStr(c.technique),
        what_is_seen: asStr(c.what_is_seen),
        why_used: asStr(c.why_used),
        how_to_recreate: asStr(c.how_to_recreate),
        settings_or_tools: asStr(c.settings_or_tools),
        mistakes_to_avoid: asStr(c.mistakes_to_avoid),
        confidence: normConfidence(c.confidence),
      })),
      editing_events: rawEdit.map((e: Record<string, unknown>) => {
        const start = asNum(e.start_seconds, 0);
        return {
          start_seconds: start,
          end_seconds: Math.max(start, asNum(e.end_seconds, start)),
          is_approximate: asBool(e.is_approximate, false),
          event_type: asStr(e.event_type, "کات"),
          description: asStr(e.description),
          probable_purpose: asStr(e.probable_purpose),
          recreation_method: asStr(e.recreation_method),
          alternatives_if_uncertain: asStr(e.alternatives_if_uncertain),
          confidence: normConfidence(e.confidence),
        };
      }),
      visual_effects: rawVfx.map((v: Record<string, unknown>) => {
        const start = asNum(v.start_seconds, 0);
        return {
          start_seconds: start,
          end_seconds: Math.max(start, asNum(v.end_seconds, start)),
          effect_name: asStr(v.effect_name),
          description: asStr(v.description),
          dependencies: asStr(v.dependencies),
          recreation_method: asStr(v.recreation_method),
          confidence: normConfidence(v.confidence),
        };
      }),
      text_and_graphics: rawText.map((t: Record<string, unknown>) => {
        const start = asNum(t.start_seconds, 0);
        return {
          start_seconds: start,
          end_seconds: Math.max(start, asNum(t.end_seconds, start)),
          element_kind: asStr(t.element_kind, "متن روی تصویر"),
          content_summary: asStr(t.content_summary),
          animation_and_placement: asStr(t.animation_and_placement),
          readability_note: asStr(t.readability_note),
          recreation_method: asStr(t.recreation_method),
          confidence: normConfidence(t.confidence),
        };
      }),
      audio_events: rawAudio.map((a: Record<string, unknown>) => {
        const start = asNum(a.start_seconds, 0);
        const at = a.audio_type;
        const audioType =
          at === "گفتار" || at === "موسیقی" || at === "افکت صوتی" || at === "محیط" || at === "سکوت"
            ? at
            : "گفتار";
        return {
          start_seconds: start,
          end_seconds: Math.max(start, asNum(a.end_seconds, start)),
          is_approximate: asBool(a.is_approximate, false),
          audio_type: audioType,
          description: asStr(a.description),
          sync_with_visual: asStr(a.sync_with_visual),
          role: asStr(a.role),
          priority: normPriority(a.priority),
          recreation_method: asStr(a.recreation_method),
          confidence: normConfidence(a.confidence),
        };
      }),
      music_analysis: {
        presence_and_mood: asStr(ma.presence_and_mood),
        energy_changes: asStr(ma.energy_changes),
        beat_and_accent_notes: asStr(ma.beat_and_accent_notes),
        loudness_clarity_issues: asStr(ma.loudness_clarity_issues),
        layering_and_mix: asStr(ma.layering_and_mix),
        limitations: asStr(ma.limitations),
        confidence: normConfidence(ma.confidence),
      },
      memes_and_gifs: rawMemes.map((m: Record<string, unknown>) => {
        const start = asNum(m.start_seconds, 0);
        const k = m.kind;
        const kind =
          k === "میم تصویری/ویدیویی" ||
          k === "GIF" ||
          k === "تصویر واکنشی" ||
          k === "تصویر آرشیوی" ||
          k === "استیکر/گرافیک"
            ? k
            : "تصویر واکنشی";
        return {
          start_seconds: start,
          end_seconds: Math.max(start, asNum(m.end_seconds, start)),
          kind,
          description: asStr(m.description),
          role_in_scene: asStr(m.role_in_scene),
          source_status: asStr(m.source_status, "منبع اصلی شناسایی نشد"),
          how_to_find_similar: asStr(m.how_to_find_similar),
          search_keywords: asStrArr(m.search_keywords),
          alternative_creation: asStr(m.alternative_creation),
          legal_note: asStr(m.legal_note, "پیش از انتشار، مجوز استفاده را بررسی کنید."),
          confidence: normConfidence(m.confidence),
        };
      }),
      assets_and_sources: rawAssets.map((a: Record<string, unknown>, i: number) => {
        const rangeArr = Array.isArray(a.time_range_seconds) ? a.time_range_seconds : [0, 0];
        const s = asNum(rangeArr[0], 0);
        const e = Math.max(s, asNum(rangeArr[1], s));
        return {
          asset_id: asStr(a.asset_id, `A${String(i + 1).padStart(2, "0")}`),
          type: asStr(a.type),
          description: asStr(a.description),
          time_range_seconds: [s, e],
          source_status: asStr(a.source_status, "منبع اصلی شناسایی نشد"),
          suggested_alternative: asStr(a.suggested_alternative),
          fallback_prompt: asStr(a.fallback_prompt),
          legal_note: asStr(a.legal_note, "استفاده از منبع مجاز یا جایگزین اصیل توصیه می‌شود."),
        };
      }),
      hook_analysis: {
        first_visual_line_sound: asStr(ha.first_visual_line_sound),
        initial_curiosity_or_promise: asStr(ha.initial_curiosity_or_promise),
        is_opening_fast_or_slow: asStr(ha.is_opening_fast_or_slow),
        main_hook_seconds: asNum(ha.main_hook_seconds, 0),
        evidence: asStr(ha.evidence),
        note_qualitative_only: asStr(
          ha.note_qualitative_only,
          "این بررسی کیفی است و جایگزین آمار واقعی نگه‌داشت مخاطب در یوتیوب نیست."
        ),
        confidence: normConfidence(ha.confidence),
      },
      retention_analysis: {
        peak_attention_moments: asStrArr(ra.peak_attention_moments),
        monotony_breakers: asStrArr(ra.monotony_breakers),
        psychological_triggers: asStrArr(ra.psychological_triggers),
        drop_off_risks: Array.isArray(ra.drop_off_risks)
          ? ra.drop_off_risks.map((d: Record<string, unknown>) => ({
              start_seconds: asNum(d.start_seconds, 0),
              end_seconds: Math.max(asNum(d.start_seconds, 0), asNum(d.end_seconds, 0)),
              reason: asStr(d.reason),
              evidence: asStr(d.evidence),
            }))
          : [],
        repetitive_or_long_parts: asStrArr(ra.repetitive_or_long_parts),
        ending_matches_promise: asStr(ra.ending_matches_promise),
        qualitative_disclaimer: asStr(
          ra.qualitative_disclaimer,
          "به دلیل نبود دسترسی به داده‌های تحلیلی پلتفرم، احتمال افزایش یا افت توجه به‌عنوان تحلیل کیفی ارائه شده است."
        ),
        keep_techniques: asStrArr(ra.keep_techniques),
        fix_techniques: asStrArr(ra.fix_techniques),
        remove_or_replace_techniques: asStrArr(ra.remove_or_replace_techniques),
      },
      identified_issues: rawIssues.map((iss: Record<string, unknown>, i: number) => {
        const start = asNum(iss.start_seconds, 0);
        return {
          id: asStr(iss.id, `I${String(i + 1).padStart(2, "0")}`),
          start_seconds: start,
          end_seconds: Math.max(start, asNum(iss.end_seconds, start)),
          location_label: asStr(iss.location_label),
          issue: asStr(iss.issue),
          detection_reason: asStr(iss.detection_reason),
          severity: normSeverity(iss.severity),
          priority: normPriority(iss.priority),
          prevention_instruction: asStr(iss.prevention_instruction),
          confidence: normConfidence(iss.confidence),
        };
      }),
      recommended_fixes: rawFixes.map((f: Record<string, unknown>, i: number) => ({
        issue_id: asStr(f.issue_id, `I${String(i + 1).padStart(2, "0")}`),
        priority: normPriority(f.priority),
        action: asStr(f.action),
        expected_impact: asStr(f.expected_impact),
      })),
      generation_prompt: asStr(pkg.generation_prompt),
      scene_prompts: rawScenePrompts.map((sc: Record<string, unknown>, i: number) => {
        const start = asNum(sc.start_seconds, 0);
        const end = Math.max(start, asNum(sc.end_seconds, start));
        return {
          scene_id: asStr(sc.scene_id, `SC${String(i + 1).padStart(2, "0")}`),
          start_seconds: start,
          end_seconds: end,
          duration_seconds: Math.max(1, asNum(sc.duration_seconds, end - start || 5)),
          subject_and_action: asStr(sc.subject_and_action),
          environment_lighting_color: asStr(sc.environment_lighting_color),
          shot_and_camera: asStr(sc.shot_and_camera),
          motion_sequence: asStr(sc.motion_sequence),
          entry_and_exit: asStr(sc.entry_and_exit),
          cut_or_transition: asStr(sc.cut_or_transition),
          text_and_graphics: asStr(sc.text_and_graphics),
          audio_and_music: asStr(sc.audio_and_music),
          hook_retention_role: asStr(sc.hook_retention_role),
          continuity_requirements: asStr(sc.continuity_requirements),
          standalone_prompt: asStr(sc.standalone_prompt),
        };
      }),
      editing_instructions: rawEditInst.map((ei: Record<string, unknown>) => {
        const start = asNum(ei.start_seconds, 0);
        return {
          start_seconds: start,
          end_seconds: Math.max(start, asNum(ei.end_seconds, start)),
          clip_placement: asStr(ei.clip_placement),
          cut_and_pacing: asStr(ei.cut_and_pacing),
          effects_to_apply: asStr(ei.effects_to_apply),
          audio_and_music_sync: asStr(ei.audio_and_music_sync),
          text_and_subtitle_timing: asStr(ei.text_and_subtitle_timing),
          color_and_audio_corrections: asStr(ei.color_and_audio_corrections),
        };
      }),
      negative_constraints: asStrArr(pkg.negative_constraints),
      quality_checklist: rawQuality.map((q: Record<string, unknown>) => ({
        check: asStr(q.check),
        passed: asBool(q.passed, true),
        note: asStr(q.note),
      })),
      uncertainties_and_limitations: asStrArr(pkg.uncertainties_and_limitations),
    },
  };
}
