import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Music,
  ShieldAlert,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import { buildDissectionJsonPackage, fmtSec } from "../../shared/dissection";
import type { SavedDissection } from "../../shared/dissection";

export type ReportATab = "overview" | "shots" | "camera_edit" | "assets_audio" | "hook_critique";

function confidenceBadge(c: "بالا" | "متوسط" | "پایین") {
  if (c === "بالا") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  if (c === "پایین") return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  return "border-white/[0.12] bg-white/[0.04] text-[#CEC0B1]";
}

function priorityBadge(p: "فوری" | "مهم" | "پیشنهادی") {
  if (p === "فوری") return "border-[#D62839]/40 bg-[#D62839]/15 text-[#FCA5A5]";
  if (p === "مهم") return "border-amber-500/35 bg-amber-500/10 text-amber-300";
  return "border-white/[0.12] bg-white/[0.04] text-[#AD9B8B]";
}

export function DissectionHumanReportPanel({
  entry,
  keyframes,
  onSeek,
}: {
  entry: SavedDissection;
  keyframes?: Record<number, string>;
  onSeek: (seconds: number) => void;
}) {
  const [tab, setTab] = useState<ReportATab>("overview");
  const hr = entry.payload.human_report;
  const pkg = entry.payload.ai_package;
  const m = pkg.video_metadata;

  const tabs: Array<{ id: ReportATab; label: string }> = [
    { id: "overview", label: "خلاصه و مشخصات" },
    { id: "shots", label: `نماها و تایم‌لاین (${pkg.shots.length})` },
    { id: "camera_edit", label: "فیلم‌برداری و تدوین" },
    { id: "assets_audio", label: "میم، افکت و صدا" },
    { id: "hook_critique", label: "قلاب و نقد تخصصی" },
  ];

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg border border-white/[0.08] bg-[#1A1310] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? "bg-[#33261F] text-[#FBF4ED]"
                : "text-[#9D8B7B] hover:text-[#EDE2D6]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-5">
          {/* Coverage honesty banner */}
          <div className="rounded-lg border border-white/[0.1] bg-[#1A1310] p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#FBF4ED]">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
              <span>پوشش واقعی بررسی و محدودیت‌ها</span>
            </div>
            <p className="leading-6 text-[#CEC0B1]">{hr.analyzed_coverage_note}</p>
            {pkg.uncertainties_and_limitations.length > 0 && (
              <ul className="list-disc pr-5 space-y-1 text-[#AD9B8B]">
                {pkg.uncertainties_and_limitations.map((u, i) => (
                  <li key={i} className="leading-6">
                    {u}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Initial metadata grid */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#FBF4ED]">مشخصات اولیه ویدیوی مرجع</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-md bg-[#120D0B] p-2.5 border border-white/[0.06]">
                <span className="block text-[#847364]">مدت</span>
                <span className="block mt-1 font-medium text-[#FBF4ED] tabular-time">{m.duration_label}</span>
              </div>
              <div className="rounded-md bg-[#120D0B] p-2.5 border border-white/[0.06]">
                <span className="block text-[#847364]">نسبت تصویر</span>
                <span className="block mt-1 font-medium text-[#FBF4ED] tabular-time">{m.aspect_ratio}</span>
              </div>
              <div className="rounded-md bg-[#120D0B] p-2.5 border border-white/[0.06]">
                <span className="block text-[#847364]">وضوح</span>
                <span className="block mt-1 font-medium text-[#FBF4ED] tabular-time">{m.resolution}</span>
              </div>
              <div className="rounded-md bg-[#120D0B] p-2.5 border border-white/[0.06]">
                <span className="block text-[#847364]">نرخ فریم</span>
                <span className="block mt-1 font-medium text-[#FBF4ED] tabular-time">{m.frame_rate}</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-6">
              <div><span className="text-[#9D8B7B]">موضوع / ژانر:</span> <span className="text-[#EDE2D6]">{m.topic} — {m.genre}</span></div>
              <div><span className="text-[#9D8B7B]">سبک و نوع محتوا:</span> <span className="text-[#EDE2D6]">{m.style} ({m.visual_content_type})</span></div>
              <div><span className="text-[#9D8B7B]">مخاطب و پلتفرم:</span> <span className="text-[#EDE2D6]">{m.target_audience} · {m.probable_platform}</span></div>
              <div><span className="text-[#9D8B7B]">هدف احتمالی:</span> <span className="text-[#EDE2D6]">{m.probable_goal}</span></div>
              <div className="sm:col-span-2"><span className="text-[#9D8B7B]">ساختار روایت:</span> <span className="text-[#EDE2D6]">{m.narrative_structure}</span></div>
            </div>
          </section>

          {/* Narrative human summary */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-4 text-sm leading-7 text-[#E0D4C7]">
            <div>
              <h3 className="text-sm font-semibold text-[#FBF4ED] mb-1.5">خلاصه‌ی اجرایی</h3>
              <p>{hr.executive_summary}</p>
            </div>
            <div className="border-t border-white/[0.06] pt-3">
              <h4 className="text-xs font-semibold text-[#EDE2D6] mb-1">این ویدیو چگونه ساخته شده است؟</h4>
              <p className="text-[13px] text-[#CEC0B1]">{hr.how_it_was_made}</p>
            </div>
            <div className="border-t border-white/[0.06] pt-3">
              <h4 className="text-xs font-semibold text-[#EDE2D6] mb-1">چرا لحظات کلیدی جذاب هستند؟</h4>
              <p className="text-[13px] text-[#CEC0B1]">{hr.why_it_works}</p>
            </div>
            <div className="border-t border-white/[0.06] pt-3">
              <h4 className="text-xs font-semibold text-[#EDE2D6] mb-1">راهنمای بازسازی خلاقانه (بدون کپی‌برداری)</h4>
              <p className="text-[13px] text-[#CEC0B1]">{hr.recreation_guide}</p>
              {hr.target_tool_notes && (
                <p className="mt-2 text-xs text-[#AD9B8B]">{hr.target_tool_notes}</p>
              )}
            </div>
          </section>

          {/* Global Style */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#FBF4ED]">هویت بصری و سبکی</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-6">
              <div className="rounded-md bg-[#120D0B] p-3 border border-white/[0.06]"><strong className="text-[#FBF4ED] block mb-0.5">فضای بصری</strong><span className="text-[#CEC0B1]">{pkg.global_style.visual_mood}</span></div>
              <div className="rounded-md bg-[#120D0B] p-3 border border-white/[0.06]"><strong className="text-[#FBF4ED] block mb-0.5">پالت رنگ و نور</strong><span className="text-[#CEC0B1]">{pkg.global_style.color_palette} — {pkg.global_style.lighting_style}</span></div>
              <div className="rounded-md bg-[#120D0B] p-3 border border-white/[0.06]"><strong className="text-[#FBF4ED] block mb-0.5">ریتم و پیسینگ</strong><span className="text-[#CEC0B1]">{pkg.global_style.pacing_profile}</span></div>
              <div className="rounded-md bg-[#120D0B] p-3 border border-white/[0.06]"><strong className="text-[#FBF4ED] block mb-0.5">هویت صوتی و تایپوگرافی</strong><span className="text-[#CEC0B1]">{pkg.global_style.audio_identity} · {pkg.global_style.typography_style}</span></div>
            </div>
          </section>

          {/* Stage 11 Quality Checklist */}
          {pkg.quality_checklist.length > 0 && (
            <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#FBF4ED]">کنترل کیفیت گزارش (مرحله ۱۱)</h3>
              <div className="divide-y divide-white/[0.06]">
                {pkg.quality_checklist.map((q, i) => (
                  <div key={i} className="flex items-start gap-2.5 py-2.5 text-xs">
                    {q.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <p className="font-medium text-[#EDE2D6]">{q.check}</p>
                      <p className="text-[#AD9B8B] leading-5">{q.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "shots" && (
        <div className="space-y-4">
          {entry.sourceType === "youtube" && (
            <p className="rounded-md border border-white/[0.08] bg-[#1A1310] px-3.5 py-2.5 text-xs text-[#AD9B8B] leading-6">
              به دلیل محدودیت امنیتی CORS در مرورگر، استخراج تصویر فریم از پخش‌کننده‌ی یوتیوب امکان‌پذیر نیست؛ روی هر زمان کلیک کنید تا ویدیو دقیقاً به همان ثانیه بپرد. (برای ویدیوهای آپلودشده، فریم‌های واقعی استخراج و نمایش داده می‌شوند.)
            </p>
          )}

          {pkg.shots.length === 0 && (
            <p className="text-xs text-[#9D8B7B] py-8 text-center">نمایی ثبت نشده است.</p>
          )}

          {pkg.shots.map((shot) => {
            const frameImg = keyframes?.[Math.floor(shot.start_seconds)];
            return (
              <details
                key={shot.id}
                open={shot.id === pkg.shots[0]?.id}
                className="group rounded-lg border border-white/[0.08] bg-[#1A1310] overflow-hidden"
              >
                <summary className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4 cursor-pointer list-none hover:bg-white/[0.02]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onSeek(shot.start_seconds);
                      }}
                      className="rounded border border-[#D62839]/40 bg-[#D62839]/15 px-2 py-0.5 font-mono text-[11px] text-[#FCA5A5] hover:bg-[#D62839]/25 cursor-pointer tabular-time shrink-0"
                    >
                      {fmtSec(shot.start_seconds)}–{fmtSec(shot.end_seconds)}
                      {shot.is_approximate ? "~" : ""}
                    </button>
                    <span className="text-sm font-semibold text-[#FBF4ED] truncate">
                      {shot.id}: {shot.shot_type_and_framing || shot.subjects_and_setting}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] shrink-0">
                    <span className="rounded border border-white/[0.1] bg-[#120D0B] px-2 py-0.5 text-[#CEC0B1]">
                      {shot.change_kind}
                    </span>
                    <span className={`rounded border px-2 py-0.5 ${confidenceBadge(shot.confidence)}`}>
                      اطمینان: {shot.confidence}
                    </span>
                  </div>
                </summary>

                <div className="border-t border-white/[0.06] p-4 space-y-3 text-xs leading-6">
                  {frameImg && (
                    <img
                      src={frameImg}
                      alt={`فریم ${shot.id}`}
                      className="w-full max-w-sm rounded-md border border-white/[0.1]"
                    />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[#CEC0B1]">
                    <div><strong className="text-[#FBF4ED]">دیده و شنیده:</strong> {shot.what_seen_or_heard}</div>
                    <div><strong className="text-[#FBF4ED]">سوژه و محیط:</strong> {shot.subjects_and_setting}</div>
                    <div><strong className="text-[#FBF4ED]">نوع نما و قاب:</strong> {shot.shot_type_and_framing}</div>
                    <div><strong className="text-[#FBF4ED]">زاویه و حرکت دوربین:</strong> {shot.camera_angle_and_movement}</div>
                    <div><strong className="text-[#FBF4ED]">زوم / تغییر قاب:</strong> {shot.frame_change_or_zoom}</div>
                    <div><strong className="text-[#FBF4ED]">نور، رنگ و فضا:</strong> {shot.lighting_and_color}</div>
                    <div><strong className="text-[#FBF4ED]">کات، ترنزیشن و سرعت:</strong> {shot.cut_transition_effect_speed}</div>
                    <div><strong className="text-[#FBF4ED]">متن، زیرنویس و گرافیک:</strong> {shot.onscreen_text_and_graphics}</div>
                    <div><strong className="text-[#FBF4ED]">موسیقی، گفتار و افکت صدا:</strong> {shot.audio_changes}</div>
                    <div><strong className="text-[#FBF4ED]">نقش در روایت و اثر:</strong> {shot.narrative_role_and_effect}</div>
                    <div className="sm:col-span-2 rounded-md bg-[#120D0B] border border-white/[0.06] p-2.5">
                      <strong className="text-amber-300">مشکل احتمالی و پیشنهاد بهبود:</strong>{" "}
                      <span>{shot.issues_and_improvement}</span>
                    </div>
                  </div>
                </div>
              </details>
            );
          })}

          {pkg.timeline.length > 0 && (
            <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[#FBF4ED]">نمای کلی تایم‌لاین</h3>
              <div className="divide-y divide-white/[0.06]">
                {pkg.timeline.map((t) => (
                  <div key={t.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSeek(t.start_seconds)}
                          className="font-mono text-[#FCA5A5] hover:underline cursor-pointer tabular-time"
                        >
                          {fmtSec(t.start_seconds)}–{fmtSec(t.end_seconds)}
                        </button>
                        <span className="font-semibold text-[#FBF4ED]">{t.phase}: {t.title}</span>
                      </div>
                      <p className="text-[#AD9B8B] leading-5">{t.description}</p>
                    </div>
                    <span className="rounded border border-white/[0.1] px-1.5 py-0.5 text-[10px] text-[#AD9B8B] shrink-0">
                      {t.evidence_type}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "camera_edit" && (
        <div className="space-y-5">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#FBF4ED] flex items-center gap-2">
              <Film className="h-4 w-4 text-[#D62839]" />
              <span>تحلیل فیلم‌برداری و زبان تصویر (قالب ۵ بخشی)</span>
            </h3>
            {pkg.camera_and_composition.map((c, idx) => (
              <div key={idx} className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2 text-xs leading-6">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#FBF4ED]">{c.technique}</h4>
                  <span className={`rounded border px-2 py-0.5 text-[11px] ${confidenceBadge(c.confidence)}`}>
                    اطمینان: {c.confidence}
                  </span>
                </div>
                <p><strong className="text-[#EDE2D6]">چه چیزی دیده می‌شود:</strong> <span className="text-[#CEC0B1]">{c.what_is_seen}</span></p>
                <p><strong className="text-[#EDE2D6]">چرا استفاده شده:</strong> <span className="text-[#CEC0B1]">{c.why_used}</span></p>
                <p><strong className="text-[#EDE2D6]">چگونه مشابه آن را بسازیم:</strong> <span className="text-[#CEC0B1]">{c.how_to_recreate}</span></p>
                <p><strong className="text-[#EDE2D6]">تنظیمات و ابزار:</strong> <span className="text-[#CEC0B1]">{c.settings_or_tools}</span></p>
                <p><strong className="text-[#FCA5A5]">اشتباهاتی که باید از آن پرهیز کرد:</strong> <span className="text-[#CEC0B1]">{c.mistakes_to_avoid}</span></p>
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#FBF4ED]">جزئیات مهندسی‌معکوس تدوین</h3>
            <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#1A1310]">
              {pkg.editing_events.map((ev, idx) => (
                <div key={idx} className="p-3.5 text-xs space-y-1 leading-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSeek(ev.start_seconds)}
                        className="font-mono text-[#FCA5A5] hover:underline cursor-pointer tabular-time"
                      >
                        {fmtSec(ev.start_seconds)}–{fmtSec(ev.end_seconds)}{ev.is_approximate ? "~" : ""}
                      </button>
                      <span className="font-semibold text-[#FBF4ED]">{ev.event_type}</span>
                    </div>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] ${confidenceBadge(ev.confidence)}`}>
                      اطمینان: {ev.confidence}
                    </span>
                  </div>
                  <p className="text-[#CEC0B1]">{ev.description}</p>
                  <p className="text-[#AD9B8B]"><strong className="text-[#EDE2D6]">هدف:</strong> {ev.probable_purpose} | <strong className="text-[#EDE2D6]">روش اجرا:</strong> {ev.recreation_method}</p>
                  {ev.alternatives_if_uncertain && (
                    <p className="text-[#9D8B7B]">احتمال‌های دیگر: {ev.alternatives_if_uncertain}</p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {pkg.visual_effects.length > 0 && (
            <section className="space-y-2 rounded-lg border border-white/[0.08] bg-[#1A1310] p-4">
              <h3 className="text-sm font-semibold text-[#FBF4ED]">جلوه‌های بصری (VFX)</h3>
              {pkg.visual_effects.map((fx, i) => (
                <div key={i} className="border-t border-white/[0.06] pt-2 text-xs leading-6 text-[#CEC0B1]">
                  <button type="button" onClick={() => onSeek(fx.start_seconds)} className="font-mono text-[#FCA5A5] ml-2 cursor-pointer tabular-time">
                    {fmtSec(fx.start_seconds)}–{fmtSec(fx.end_seconds)}
                  </button>
                  <strong className="text-[#FBF4ED]">{fx.effect_name}:</strong> {fx.description} — <span className="text-[#AD9B8B]">بازسازی: {fx.recreation_method}</span>
                </div>
              ))}
            </section>
          )}

          {pkg.text_and_graphics.length > 0 && (
            <section className="space-y-2 rounded-lg border border-white/[0.08] bg-[#1A1310] p-4">
              <h3 className="text-sm font-semibold text-[#FBF4ED]">متن، زیرنویس و گرافیک</h3>
              {pkg.text_and_graphics.map((tg, i) => (
                <div key={i} className="border-t border-white/[0.06] pt-2 text-xs leading-6 text-[#CEC0B1]">
                  <button type="button" onClick={() => onSeek(tg.start_seconds)} className="font-mono text-[#FCA5A5] ml-2 cursor-pointer tabular-time">
                    {fmtSec(tg.start_seconds)}–{fmtSec(tg.end_seconds)}
                  </button>
                  <strong className="text-[#FBF4ED]">{tg.element_kind}:</strong> {tg.content_summary} · <span className="text-[#AD9B8B]">{tg.animation_and_placement} | خوانایی: {tg.readability_note}</span>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      {tab === "assets_audio" && (
        <div className="space-y-5">
          {/* Music independent analysis */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2.5 text-xs leading-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#FBF4ED] flex items-center gap-2">
                <Music className="h-4 w-4 text-[#D62839]" />
                <span>تحلیل مستقل موسیقی و میکس</span>
              </h3>
              <span className={`rounded border px-2 py-0.5 text-[11px] ${confidenceBadge(pkg.music_analysis.confidence)}`}>
                اطمینان: {pkg.music_analysis.confidence}
              </span>
            </div>
            <p><strong className="text-[#FBF4ED]">فضا و حس:</strong> <span className="text-[#CEC0B1]">{pkg.music_analysis.presence_and_mood}</span></p>
            <p><strong className="text-[#FBF4ED]">تغییرات انرژی:</strong> <span className="text-[#CEC0B1]">{pkg.music_analysis.energy_changes}</span></p>
            <p><strong className="text-[#FBF4ED]">ضرب و تأکیدها:</strong> <span className="text-[#CEC0B1]">{pkg.music_analysis.beat_and_accent_notes}</span></p>
            <p><strong className="text-[#FBF4ED]">بلندی، وضوح و ایرادها:</strong> <span className="text-[#CEC0B1]">{pkg.music_analysis.loudness_clarity_issues}</span></p>
            <p><strong className="text-[#FBF4ED]">لایه‌بندی صدا:</strong> <span className="text-[#CEC0B1]">{pkg.music_analysis.layering_and_mix}</span></p>
            {pkg.music_analysis.limitations && (
              <p className="text-amber-300/90">محدودیت صوتی: {pkg.music_analysis.limitations}</p>
            )}
          </section>

          {/* Audio Map */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#FBF4ED] flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-[#D62839]" />
              <span>نقشه‌ی صوتی زمان‌بندی‌شده</span>
            </h3>
            <div className="divide-y divide-white/[0.06]">
              {pkg.audio_events.map((a, i) => (
                <div key={i} className="py-2.5 text-xs space-y-1 leading-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => onSeek(a.start_seconds)} className="font-mono text-[#FCA5A5] cursor-pointer tabular-time">
                        {fmtSec(a.start_seconds)}–{fmtSec(a.end_seconds)}
                      </button>
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[#EDE2D6]">{a.audio_type}</span>
                    </div>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] ${priorityBadge(a.priority)}`}>
                      {a.priority}
                    </span>
                  </div>
                  <p className="text-[#CEC0B1]">{a.description}</p>
                  <p className="text-[#AD9B8B]">همزمانی: {a.sync_with_visual} | بازسازی: {a.recreation_method}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Memes & GIFs */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#FBF4ED]">میم‌ها، GIFها و عناصر مکمل شناسایی‌شده</h3>
            {pkg.memes_and_gifs.length === 0 ? (
              <p className="text-xs text-[#9D8B7B]">در این ویدیو میم یا تصویر واکنشی مشخصی ثبت نشد.</p>
            ) : (
              pkg.memes_and_gifs.map((mg, i) => (
                <div key={i} className="rounded-md border border-white/[0.06] bg-[#120D0B] p-3 text-xs space-y-1.5 leading-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => onSeek(mg.start_seconds)} className="font-mono text-[#FCA5A5] cursor-pointer tabular-time">
                        {fmtSec(mg.start_seconds)}–{fmtSec(mg.end_seconds)}
                      </button>
                      <strong className="text-[#FBF4ED]">{mg.kind}</strong>
                    </div>
                    <span className="text-[11px] text-amber-300">{mg.source_status}</span>
                  </div>
                  <p className="text-[#CEC0B1]">{mg.description} — نقش: {mg.role_in_scene}</p>
                  {mg.search_keywords.length > 0 && (
                    <p className="text-[#AD9B8B]">کلیدواژه‌های جست‌وجو: <span className="text-[#EDE2D6]">{mg.search_keywords.join("، ")}</span></p>
                  )}
                  <p className="text-[#AD9B8B]">ساخت جایگزین اصیل: {mg.alternative_creation}</p>
                  <p className="text-[11px] text-[#9D8B7B]">حقوقی/مجوز: {mg.legal_note}</p>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {tab === "hook_critique" && (
        <div className="space-y-5">
          {/* Hook */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2.5 text-xs leading-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#FBF4ED]">قلاب ابتدایی و روان‌شناسی توجه</h3>
              <button
                type="button"
                onClick={() => onSeek(pkg.hook_analysis.main_hook_seconds)}
                className="font-mono text-[#FCA5A5] hover:underline cursor-pointer tabular-time"
              >
                قلاب: {fmtSec(pkg.hook_analysis.main_hook_seconds)}
              </button>
            </div>
            <p><strong className="text-[#FBF4ED]">اولین تصویر/جمله/صدا:</strong> <span className="text-[#CEC0B1]">{pkg.hook_analysis.first_visual_line_sound}</span></p>
            <p><strong className="text-[#FBF4ED]">وعده یا کنجکاوی:</strong> <span className="text-[#CEC0B1]">{pkg.hook_analysis.initial_curiosity_or_promise}</span></p>
            <p><strong className="text-[#FBF4ED]">سرعت ورود:</strong> <span className="text-[#CEC0B1]">{pkg.hook_analysis.is_opening_fast_or_slow}</span></p>
            <p className="text-[11px] text-amber-300/90">{pkg.retention_analysis.qualitative_disclaimer}</p>
          </section>

          {/* 3 Retention Lists */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-6">
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-1.5">
              <h4 className="font-semibold text-emerald-300">حفظ شود</h4>
              <ul className="list-disc pr-4 space-y-1 text-[#CEC0B1]">
                {pkg.retention_analysis.keep_techniques.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-1.5">
              <h4 className="font-semibold text-amber-300">اصلاح شود</h4>
              <ul className="list-disc pr-4 space-y-1 text-[#CEC0B1]">
                {pkg.retention_analysis.fix_techniques.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border border-[#D62839]/30 bg-[#D62839]/5 p-3.5 space-y-1.5">
              <h4 className="font-semibold text-[#FCA5A5]">حذف یا جایگزین شود</h4>
              <ul className="list-disc pr-4 space-y-1 text-[#CEC0B1]">
                {pkg.retention_analysis.remove_or_replace_techniques.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
          </section>

          {/* Strict Critique Issues (4 parts each) */}
          <section className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#FBF4ED]">نقد تخصصی و رفع ایرادها</h3>
            <div className="space-y-2.5">
              {pkg.identified_issues.map((iss) => (
                <div key={iss.id} className="rounded-md border border-white/[0.06] bg-[#120D0B] p-3 text-xs space-y-1.5 leading-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSeek(iss.start_seconds)}
                        className="font-mono text-[#FCA5A5] cursor-pointer tabular-time"
                      >
                        {fmtSec(iss.start_seconds)}–{fmtSec(iss.end_seconds)}
                      </button>
                      <strong className="text-[#FBF4ED]">{iss.issue}</strong>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[#CEC0B1]">شدت: {iss.severity}</span>
                      <span className={`rounded border px-1.5 py-0.5 ${priorityBadge(iss.priority)}`}>
                        {iss.priority}
                      </span>
                    </div>
                  </div>
                  <p className="text-[#CEC0B1]"><strong className="text-[#EDE2D6]">محل:</strong> {iss.location_label} — <strong className="text-[#EDE2D6]">دلیل تشخیص:</strong> {iss.detection_reason}</p>
                  <p className="text-emerald-300/90"><strong className="text-emerald-200">دستور پیشگیری:</strong> {iss.prevention_instruction}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export function DissectionAiPackagePanel({
  entry,
  onUpdatePrompt,
  onCopyPrompt,
  onDownloadJson,
  copiedPrompt,
}: {
  entry: SavedDissection;
  onUpdatePrompt: (next: string) => void;
  onCopyPrompt: () => void;
  onDownloadJson: () => void;
  copiedPrompt: boolean;
}) {
  const [sub, setSub] = useState<"prompt" | "scenes" | "edit" | "json">("prompt");
  const pkg = entry.payload.ai_package;
  const jsonText = buildDissectionJsonPackage(entry);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 rounded-lg border border-white/[0.08] bg-[#1A1310] p-1">
          {[
            { id: "prompt" as const, label: "پرامپت اصلی و محدودیت‌ها" },
            { id: "scenes" as const, label: `صحنه‌ها (${pkg.scene_prompts.length})` },
            { id: "edit" as const, label: "نقشه تدوین و دارایی‌ها" },
            { id: "json" as const, label: "خروجی JSON (۲۲ کلید)" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSub(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                sub === t.id ? "bg-[#33261F] text-[#FBF4ED]" : "text-[#9D8B7B] hover:text-[#EDE2D6]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCopyPrompt}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#D62839] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#BE2030] cursor-pointer"
          >
            {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedPrompt ? "کپی شد" : "کپی پرامپت نهایی"}</span>
          </button>
          <button
            type="button"
            onClick={onDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#1A1310] px-3 py-1.5 text-xs font-medium text-[#EDE2D6] hover:bg-[#2A201B] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>دریافت JSON</span>
          </button>
        </div>
      </div>

      {sub === "prompt" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2">
            <label htmlFor="master-dissect-prompt" className="flex items-center gap-2 text-sm font-semibold text-[#FBF4ED]">
              <Sparkles className="h-4 w-4 text-[#D62839]" />
              <span>پرامپت اصلی قابل ویرایش برای هوش مصنوعی سازنده‌ی ویدیو</span>
            </label>
            <textarea
              id="master-dissect-prompt"
              rows={9}
              value={entry.editablePrompt ?? pkg.generation_prompt}
              onChange={(e) => onUpdatePrompt(e.target.value)}
              className="w-full rounded-md border border-white/[0.12] bg-[#120D0B] p-3 text-xs sm:text-sm leading-7 text-[#EDE2D6] focus:border-[#D62839] focus:outline-none"
            />
          </div>

          {pkg.negative_constraints.length > 0 && (
            <div className="rounded-lg border border-[#D62839]/30 bg-[#D62839]/5 p-4 space-y-2">
              <h4 className="text-sm font-semibold text-[#FCA5A5]">فهرست جلوگیری از خطا (Negative Constraints)</h4>
              <ul className="list-disc pr-5 space-y-1 text-xs leading-6 text-[#E0D4C7]">
                {pkg.negative_constraints.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {sub === "scenes" && (
        <div className="space-y-3">
          {pkg.scene_prompts.map((sc) => (
            <div key={sc.scene_id} className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2 text-xs leading-6">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[#FBF4ED]">
                  {sc.scene_id} · {fmtSec(sc.start_seconds)}–{fmtSec(sc.end_seconds)} ({sc.duration_seconds}s)
                </strong>
                <span className="text-[#9D8B7B]">{sc.cut_or_transition}</span>
              </div>
              <p className="rounded-md bg-[#120D0B] border border-white/[0.06] p-3 text-[#EDE2D6]">
                {sc.standalone_prompt}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#AD9B8B]">
                <div><strong className="text-[#E0D4C7]">سوژه/حرکت:</strong> {sc.subject_and_action}</div>
                <div><strong className="text-[#E0D4C7]">دوربین/نور/رنگ:</strong> {sc.shot_and_camera} · {sc.environment_lighting_color}</div>
                <div><strong className="text-[#E0D4C7]">صدا/گرافیک:</strong> {sc.audio_and_music} · {sc.text_and_graphics}</div>
                <div><strong className="text-[#E0D4C7]">تداوم:</strong> {sc.continuity_requirements}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === "edit" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2.5">
            <h4 className="text-sm font-semibold text-[#FBF4ED]">دستور اجرای تدوین</h4>
            {pkg.editing_instructions.map((ei, i) => (
              <div key={i} className="border-t border-white/[0.06] pt-2.5 text-xs leading-6 text-[#CEC0B1]">
                <strong className="font-mono text-[#FCA5A5] tabular-time">
                  {fmtSec(ei.start_seconds)}–{fmtSec(ei.end_seconds)}
                </strong>{" "}
                — جایگذاری: {ei.clip_placement} | کات/ریتم: {ei.cut_and_pacing} | افکت: {ei.effects_to_apply} | صدا: {ei.audio_and_music_sync} | متن: {ei.text_and_subtitle_timing} | رنگ/اصلاح: {ei.color_and_audio_corrections}
              </div>
            ))}
          </div>

          {pkg.assets_and_sources.length > 0 && (
            <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2.5">
              <h4 className="text-sm font-semibold text-[#FBF4ED]">فهرست منابع و دارایی‌های جایگزین</h4>
              {pkg.assets_and_sources.map((a) => (
                <div key={a.asset_id} className="rounded-md bg-[#120D0B] border border-white/[0.06] p-3 text-xs space-y-1 leading-6">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="text-[#FBF4ED]">{a.asset_id}: {a.type}</strong>
                    <span className="text-amber-300">{a.source_status}</span>
                  </div>
                  <p className="text-[#CEC0B1]">{a.description}</p>
                  <p className="text-[#AD9B8B]">پرامپت جایگزین: {a.fallback_prompt}</p>
                  <p className="text-[11px] text-[#9D8B7B]">{a.legal_note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {sub === "json" && (
        <div className="rounded-lg border border-white/[0.08] bg-[#0E0B0A] p-4 overflow-x-auto">
          <pre dir="ltr" className="text-left font-mono text-[11px] leading-5 text-[#E0D4C7] whitespace-pre">
            {jsonText}
          </pre>
        </div>
      )}
    </div>
  );
}
