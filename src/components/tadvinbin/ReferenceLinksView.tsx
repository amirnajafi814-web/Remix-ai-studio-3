import {
  AlertCircle,
  BookmarkCheck,
  BookOpenCheck,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { postAiJson } from "../../utils/aiClient";
import {
  PLATFORM_META,
  bridgeFromReferenceLink,
  detectReferencePlatform,
  normalizeReferenceUrl,
  type ActiveStyleBridge,
  type ReferenceLinkRecord,
  type ReferencePlatform,
  type ReferenceStyleProfile,
} from "../../utils/referenceLinks";

const STORAGE_KEY = "tadvinbin_reference_links_v1";

function loadLinks(): ReferenceLinkRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLinks(items: ReferenceLinkRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

function basisLabel(basis: ReferenceStyleProfile["analysisBasis"]): {
  text: string;
  className: string;
} {
  if (basis === "video_direct") {
    return {
      text: "تحلیل مستقیم ویدیو",
      className: "bg-emerald-500/15 text-emerald-200 border-emerald-400/35",
    };
  }
  if (basis === "metadata_and_notes") {
    return {
      text: "متادیتای صفحه + یادداشت",
      className: "bg-amber-500/15 text-amber-200 border-amber-400/35",
    };
  }
  return {
    text: "بر اساس لینک و یادداشت",
    className: "bg-orange-500/15 text-orange-200 border-orange-400/35",
  };
}

interface ReferenceLinksViewProps {
  activeStyleBridge?: ActiveStyleBridge | null;
  onSetActiveStyleBridge: (bridge: ActiveStyleBridge) => void;
  onOpenProductionGuide: (ctx: {
    sourceTitle: string;
    sourceUrl?: string;
    styleContext: string;
  }) => void;
  onSendPromptToEditor: (prompt: string, bridge?: ActiveStyleBridge) => void;
  onJumpToUpload: () => void;
  onNotify: (msg: string) => void;
}

export function ReferenceLinksView({
  activeStyleBridge,
  onSetActiveStyleBridge,
  onOpenProductionGuide,
  onSendPromptToEditor,
  onJumpToUpload,
  onNotify,
}: ReferenceLinksViewProps) {
  const [items, setItems] = useState<ReferenceLinkRecord[]>(() => loadLinks());
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterPlatform, setFilterPlatform] = useState<"all" | ReferencePlatform>("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    saveLinks(items);
  }, [items]);

  const detectedPlatform = useMemo(() => {
    if (!url.trim()) return null;
    return detectReferencePlatform(url);
  }, [url]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterPlatform !== "all" && item.platform !== filterPlatform) return false;
      if (!q) return true;
      const haystack = [
        item.profile.title,
        item.profile.summary,
        item.url,
        item.userNotes,
        item.tags.join(" "),
        PLATFORM_META[item.platform].label,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, filterPlatform, searchQuery]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<ReferencePlatform>();
    items.forEach((it) => set.add(it.platform));
    return Array.from(set);
  }, [items]);

  async function handleAnalyzeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizeReferenceUrl(url);
    if (!normalized) {
      setError("لطفاً یک لینک معتبر عمومی (با http یا https) از هر پلتفرم وارد کنید.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const resp = await postAiJson<{
        platform: ReferencePlatform;
        normalizedUrl: string;
        profile: ReferenceStyleProfile;
      }>(
        "/api/tadvinbin/analyze-link",
        {
          url: normalized,
          title: title.trim(),
          notes: notes.trim(),
        },
        { timeoutMs: 95_000, contextLabel: "تحلیل لینک مرجع" }
      );

      const tags = tagsInput
        .split(/[,،]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const record: ReferenceLinkRecord = {
        id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url: resp.normalizedUrl || normalized,
        platform: resp.platform || detectReferencePlatform(normalized),
        userNotes: notes.trim(),
        tags,
        createdAt: new Date().toISOString(),
        profile: resp.profile,
      };

      setItems((prev) => [record, ...prev]);
      setUrl("");
      setTitle("");
      setNotes("");
      setTagsInput("");
      onNotify("لینک مرجع تحلیل و در کتابخانه ذخیره شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تحلیل لینک مرجع.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function buildStyleContext(item: ReferenceLinkRecord): string {
    const p = item.profile;
    return [
      `عنوان: ${p.title}`,
      `پلتفرم: ${p.platformLabel}`,
      `خلاصه: ${p.summary}`,
      `قلاب: ${p.hookStyle}`,
      `ریتم: ${p.pacing}`,
      `تصویر و کادربندی: ${p.visualTone}`,
      `صدا و موزیک: ${p.audioAndSfx}`,
      `متن و زیرنویس: ${p.textAndSubtitleStyle}`,
      `رنگ و نور: ${p.colorMood}`,
      p.keyTechniques.length ? `تکنیک‌ها: ${p.keyTechniques.join(" | ")}` : "",
      item.userNotes ? `یادداشت کاربر: ${item.userNotes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return (
    <div className="space-y-5" data-testid="tb-references-view">
      {/* Submission Form */}
      <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#FBF4ED] flex items-center gap-2">
              <Link2 className="w-5 h-5 text-amber-400" />
              مرکز لینک‌های مرجع (همه پلتفرم‌ها)
            </h2>
            <p className="text-xs text-amber-100/60 mt-1 leading-5">
              لینک یوتیوب، اینستاگرام، تیک‌تاک، آپارات، ویمیو، توییچ، ایکس، تلگرام، گوگل درایو یا لینک مستقیم ویدیو را ذخیره و تحلیل سبک کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={onJumpToUpload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-100/[0.06] hover:bg-amber-100/[0.12] border border-amber-200/[0.12] text-amber-200 cursor-pointer shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            آپلود مستقیم فایل ویدیو
          </button>
        </div>

        {/* Supported platforms row */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              "youtube",
              "instagram",
              "tiktok",
              "aparat",
              "vimeo",
              "twitch",
              "x",
              "telegram",
              "gdrive",
              "direct_video",
            ] as ReferencePlatform[]
          ).map((pf) => (
            <span
              key={pf}
              className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${PLATFORM_META[pf].badgeClass}`}
            >
              {PLATFORM_META[pf].label}
            </span>
          ))}
        </div>

        <form onSubmit={handleAnalyzeSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="ref-url-input" className="text-xs font-medium text-amber-100/80">
                آدرس لینک ویدیو:
              </label>
              {detectedPlatform && (
                <span
                  data-testid="ref-detected-platform"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${PLATFORM_META[detectedPlatform].badgeClass}`}
                >
                  <Globe className="w-3 h-3" />
                  تشخیص: {PLATFORM_META[detectedPlatform].label}
                </span>
              )}
            </div>
            <input
              id="ref-url-input"
              type="text"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.instagram.com/reel/... | https://www.aparat.com/v/... | https://tiktok.com/..."
              className="w-full rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2.5 text-sm text-[#FBF4ED] placeholder:text-amber-100/30 font-mono focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان دلخواه (اختیاری، مثلاً: ریلز طنز فوتبالی سریع)"
              className="rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
            />
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="برچسب‌ها با کاما (مثلاً: سریع، طنز، ریلز، فوتبالی)"
              className="rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="چرا این لینک رو دوست داری؟ (مثلاً: شروعش با زوم سریع و صدای ضربه خیلی خوبه، می‌خوام همین حس رو روی ویدیو خودم پیاده کنم...)"
            className="w-full rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs leading-6 text-[#FBF4ED] placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-amber-100/45 leading-5">
              نکته شفاف: اگر پلتفرمی مثل اینستاگرام یا تلگرام اجازه دسترسی به فایل خصوصی ویدیو را ندهد، تحلیل بر اساس اطلاعات عمومی صفحه و یادداشت شما ساخته می‌شود.
            </p>
            <button
              type="submit"
              disabled={isAnalyzing || !url.trim()}
              data-testid="ref-analyze-btn"
              className="inline-flex items-center gap-2 rounded-lg bg-[#D62839] hover:bg-[#BE2030] disabled:opacity-50 px-5 py-2.5 text-xs font-bold text-white cursor-pointer shrink-0"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال بررسی و ساخت پروفایل سبک...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>ثبت و تحلیل سبک لینک</span>
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Filters & Search */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterPlatform("all")}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                filterPlatform === "all"
                  ? "bg-amber-500 text-[#140D08] border-amber-400"
                  : "bg-[#1A1310] text-amber-100/70 border-amber-200/[0.09] hover:text-[#FBF4ED]"
              }`}
            >
              همه ({items.length})
            </button>
            {availablePlatforms.map((pf) => (
              <button
                key={pf}
                type="button"
                onClick={() => setFilterPlatform(pf)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                  filterPlatform === pf
                    ? "bg-amber-500 text-[#140D08] border-amber-400"
                    : "bg-[#1A1310] text-amber-100/70 border-amber-200/[0.09] hover:text-[#FBF4ED]"
                }`}
              >
                {PLATFORM_META[pf].label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-amber-100/40 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در مراجع..."
              className="w-full rounded-lg border border-amber-200/[0.12] bg-[#1A1310] pr-8 pl-3 py-1.5 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Saved Reference Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-amber-200/[0.14] bg-[#140F0D] p-8 text-center space-y-2">
          <Link2 className="w-7 h-7 text-amber-400/60 mx-auto" />
          <p className="text-sm font-semibold text-[#FBF4ED]">
            {items.length === 0 ? "هنوز لینک مرجعی ذخیره نکردی" : "موردی با این فیلتر پیدا نشد"}
          </p>
          <p className="text-xs text-amber-100/55">
            هر لینک ویدیویی که خوشت اومد رو بالا اضافه کن تا هم پروفایل سبکش ساخته بشه و هم مستقیماً برای هوش مصنوعی تدوینگر فعالش کنی.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const pMeta = PLATFORM_META[item.platform];
            const bMeta = basisLabel(item.profile.analysisBasis);
            const isBridgeActive = activeStyleBridge?.id === `bridge-ref-${item.id}`;
            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-[#1A1310] p-4 space-y-3 flex flex-col ${
                  isBridgeActive
                    ? "border-amber-400/65 ring-1 ring-amber-400/30"
                    : "border-amber-200/[0.09]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${pMeta.badgeClass}`}
                      >
                        {item.profile.platformLabel || pMeta.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${bMeta.className}`}
                      >
                        {bMeta.text}
                      </span>
                      {isBridgeActive && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/40 text-[10px] font-bold">
                          <BookmarkCheck className="w-3 h-3" />
                          مرجع فعال AI
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[#FBF4ED] leading-6">
                      {item.profile.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="باز کردن لینک اصلی"
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-amber-100/55 hover:text-amber-200 hover:bg-amber-100/[0.08]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      title="حذف مرجع"
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-amber-100/45 hover:text-red-300 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {item.profile.thumbnailUrl && (
                  <img
                    src={item.profile.thumbnailUrl}
                    alt={item.profile.title}
                    loading="lazy"
                    className="w-full h-36 object-cover rounded-lg border border-amber-200/[0.08]"
                  />
                )}

                <p className="text-xs leading-6 text-amber-50/85">{item.profile.summary}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2">
                    <span className="text-amber-300 font-semibold block mb-0.5">قلاب شروع</span>
                    <span className="text-amber-100/75 leading-5">{item.profile.hookStyle}</span>
                  </div>
                  <div className="rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2">
                    <span className="text-amber-300 font-semibold block mb-0.5">ریتم و کات</span>
                    <span className="text-amber-100/75 leading-5">{item.profile.pacing}</span>
                  </div>
                  <div className="rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2">
                    <span className="text-amber-300 font-semibold block mb-0.5">صدا و افکت</span>
                    <span className="text-amber-100/75 leading-5">{item.profile.audioAndSfx}</span>
                  </div>
                  <div className="rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2">
                    <span className="text-amber-300 font-semibold block mb-0.5">متن و زیرنویس</span>
                    <span className="text-amber-100/75 leading-5">
                      {item.profile.textAndSubtitleStyle}
                    </span>
                  </div>
                </div>

                {item.profile.keyTechniques.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.profile.keyTechniques.slice(0, 5).map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-amber-100/[0.06] text-[10px] text-amber-100/80"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                {item.profile.accessNote && (
                  <p className="text-[10px] text-amber-100/45 leading-4">
                    {item.profile.accessNote}
                  </p>
                )}

                {item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.tags.map((tag, i) => (
                      <span key={i} className="text-[10px] text-amber-300/75">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-2 border-t border-amber-200/[0.08] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSetActiveStyleBridge(bridgeFromReferenceLink(item));
                      onNotify("این لینک به عنوان مرجع سبک فعال هوش مصنوعی تدوینگر ثبت شد.");
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      isBridgeActive
                        ? "bg-amber-500 text-[#140D08]"
                        : "bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/35 text-amber-200"
                    }`}
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    {isBridgeActive ? "مرجع فعال است" : "تنظیم به عنوان مرجع فعال AI"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenProductionGuide({
                        sourceTitle: item.profile.title,
                        sourceUrl: item.url,
                        styleContext: buildStyleContext(item),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-100/[0.07] hover:bg-amber-100/[0.14] text-[#FBF4ED] cursor-pointer"
                  >
                    <BookOpenCheck className="w-3.5 h-3.5 text-amber-300" />
                    راهنمای تولید از صفر تا صد
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSendPromptToEditor(
                        item.profile.replicationPrompt,
                        bridgeFromReferenceLink(item)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#D62839]/20 hover:bg-[#D62839]/35 border border-[#D62839]/40 text-rose-100 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    ارسال به تدوینگر
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
