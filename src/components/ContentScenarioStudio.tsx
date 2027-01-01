import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  ListChecks,
  Loader2,
  Send,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  WifiOff,
} from "lucide-react";
import type { MotionScene, ViralScenarioTechniqueId } from "../data/motionStudioData";
import { postAiJson } from "../utils/aiClient";
import {
  CONTENT_STUDIO_CATEGORIES,
  CONTENT_STUDIO_TECHNIQUES,
  buildOfflineContentScenario,
  getTechniqueById,
  parseScriptToMotionScenes,
  type ContentStudioCategoryId,
  type ContentStudioResponse,
  type SavedBrandProfile,
  type SavedContentItem,
} from "../utils/contentStudio";
import { isOfflineOrQuotaError } from "../utils/offlineAiEngine";

const LS_FAVS_KEY = "tadvingar_content_favs_v1";
const LS_PROFILES_KEY = "tadvingar_content_profiles_v1";
const LS_LIBRARY_KEY = "tadvingar_content_library_v1";

interface ContentScenarioStudioProps {
  offlineMode?: boolean;
  defaultBrandName?: string;
  defaultProductName?: string;
  expanded?: boolean;
  onSendToMotionScenes: (payload: {
    scenes: MotionScene[];
    topic: string;
    productName: string;
    brandName: string;
    linkedTechnique: ViralScenarioTechniqueId;
  }) => void;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ContentScenarioStudio({
  offlineMode = false,
  defaultBrandName = "",
  defaultProductName = "",
  expanded = false,
  onSendToMotionScenes,
}: ContentScenarioStudioProps) {
  const [category, setCategory] = useState<ContentStudioCategoryId>("all");
  const [selectedTechId, setSelectedTechId] = useState<string>("reels_sc");
  const [favorites, setFavorites] = useState<string[]>(() =>
    readJsonStorage<string[]>(LS_FAVS_KEY, ["reels_sc", "reels_top5"])
  );
  const [profiles, setProfiles] = useState<SavedBrandProfile[]>(() =>
    readJsonStorage<SavedBrandProfile[]>(LS_PROFILES_KEY, [])
  );
  const [library, setLibrary] = useState<SavedContentItem[]>(() =>
    readJsonStorage<SavedContentItem[]>(LS_LIBRARY_KEY, [])
  );
  const [showLibrary, setShowLibrary] = useState(false);

  const [useProfile, setUseProfile] = useState(false);
  const [activeProfileId, setActiveProfileId] = useState<string>("");
  const [brandName, setBrandName] = useState(defaultBrandName);
  const [productName, setProductName] = useState(defaultProductName);
  const [audience, setAudience] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [creativity, setCreativity] = useState(0.7);
  const [bulkCount, setBulkCount] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [resultScript, setResultScript] = useState("");
  const [resultScenes, setResultScenes] = useState<MotionScene[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(LS_FAVS_KEY, JSON.stringify(favorites));
    } catch {
      /* ignore quota errors */
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(profiles));
    } catch {
      /* ignore quota errors */
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_LIBRARY_KEY, JSON.stringify(library.slice(0, 24)));
    } catch {
      /* ignore quota errors */
    }
  }, [library]);

  const activeTech = useMemo(() => getTechniqueById(selectedTechId), [selectedTechId]);

  const visibleTechniques = useMemo(() => {
    if (category === "all") return CONTENT_STUDIO_TECHNIQUES;
    if (category === "favorites") {
      return CONTENT_STUDIO_TECHNIQUES.filter((t) => favorites.includes(t.id));
    }
    return CONTENT_STUDIO_TECHNIQUES.filter((t) => t.category === category);
  }, [category, favorites]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveProfile = () => {
    const page = brandName.trim() || "پیج من";
    const prod = productName.trim() || "محصول اصلی";
    const next: SavedBrandProfile = {
      id: `pf-${Date.now()}`,
      pageName: page,
      productName: prod,
      audience: audience.trim(),
      tone: "صمیمی و حرفه‌ای",
    };
    setProfiles((prev) => [next, ...prev.filter((p) => p.pageName !== page)].slice(0, 8));
    setActiveProfileId(next.id);
    setStatusNote(`پروفایل پیج «${page}» ذخیره شد.`);
  };

  const applyProfile = (id: string) => {
    setActiveProfileId(id);
    const pf = profiles.find((p) => p.id === id);
    if (!pf) return;
    setBrandName(pf.pageName);
    setProductName(pf.productName);
    setAudience(pf.audience);
  };

  const handleGenerate = async () => {
    if (loading) return;
    if (!topic.trim() && !productName.trim() && !description.trim()) {
      setError("لطفاً موضوع، نام محصول یا توضیحات دلخواه را وارد کنید.");
      return;
    }

    setLoading(true);
    setError(null);
    setStatusNote(null);

    const payload = {
      techniqueId: selectedTechId,
      topic: topic.trim() || productName.trim(),
      description: description.trim(),
      productName: productName.trim(),
      brandName: brandName.trim(),
      audience: audience.trim(),
      language,
      creativity,
      bulkCount,
      durationSec: 30,
    };

    if (offlineMode) {
      const local = buildOfflineContentScenario(payload);
      setResultScript(local.formattedScript);
      setResultScenes(local.scenes);
      setStatusNote(local.summary);
      setLoading(false);
      return;
    }

    try {
      const data = await postAiJson<ContentStudioResponse>(
        "/api/ai-content-studio",
        payload,
        { timeoutMs: 65_000, contextLabel: "تولید سناریو و محتوا" }
      );
      setResultScript(data.formattedScript || "");
      setResultScenes(data.scenes || []);
      setStatusNote(data.summary);
    } catch (err: unknown) {
      if (isOfflineOrQuotaError(err)) {
        const local = buildOfflineContentScenario(payload);
        setResultScript(local.formattedScript);
        setResultScenes(local.scenes);
        setStatusNote("اتصال ابری در دسترس نبود — سناریو با موتور محلی آفلاین ساخته شد.");
      } else {
        setError(err instanceof Error ? err.message : "خطا در تولید سناریو.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToLibrary = () => {
    if (!resultScript.trim()) return;
    const item: SavedContentItem = {
      id: `cnt-${Date.now()}`,
      techniqueId: activeTech.id,
      techniqueTitle: activeTech.title,
      topic: topic.trim() || productName.trim() || "سناریو بدون عنوان",
      formattedScript: resultScript,
      scenes:
        resultScenes.length > 0
          ? resultScenes
          : parseScriptToMotionScenes(resultScript, {
              topic,
              productName,
              technique: activeTech,
            }),
      language,
      createdAt: Date.now(),
    };
    setLibrary((prev) => [item, ...prev].slice(0, 24));
    setStatusNote("در «محتواهای من» ذخیره شد!");
  };

  const handleCopy = () => {
    if (!resultScript.trim()) return;
    void navigator.clipboard?.writeText(resultScript).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSendToMotion = () => {
    const scenes =
      resultScenes.length > 0
        ? resultScenes
        : parseScriptToMotionScenes(resultScript, {
            topic,
            productName,
            technique: activeTech,
            durationSec: 30,
          });
    onSendToMotionScenes({
      scenes,
      topic: topic.trim() || productName.trim() || activeTech.shortCode,
      productName: productName.trim(),
      brandName: brandName.trim(),
      linkedTechnique: activeTech.linkedMotionTechnique,
    });
  };

  const applyFormatBullet = () => {
    if (!resultScript.trim()) return;
    const next = resultScript
      .split(/\r?\n/)
      .map((l) => (l.trim() && !l.trim().startsWith("•") && !l.trim().startsWith("===") ? `• ${l.trim()}` : l))
      .join("\n");
    setResultScript(next);
  };

  return (
    <div className="space-y-3" data-testid="content-scenario-studio">
      {/* Header + Saved Library Switch */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs font-extrabold text-[#FBF4ED] truncate">
            تولید محتوا و سناریوی وایرال
          </h4>
          <p className="text-[10px] text-amber-100/65 truncate">
            تکنیک‌های ریلز، وارم‌آپ ۶ روزه و استوری با انتقال مستقیم به ۶ سکانس انیمیشن
          </p>
        </div>
        <button
          type="button"
          data-testid="cs-library-toggle"
          onClick={() => setShowLibrary((v) => !v)}
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
            showLibrary
              ? "bg-amber-500 text-[#120C08] border-amber-400"
              : "bg-[#1B130F] border-amber-200/20 text-amber-200 hover:bg-[#2A1D16]"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          محتواهای من ({library.length})
        </button>
      </div>

      {showLibrary ? (
        <div className="space-y-2 rounded-xl p-2.5 bg-[#19120E] border border-amber-200/15">
          {library.length === 0 ? (
            <p className="text-[11px] text-amber-100/60 text-center py-6">
              هنوز سناریویی ذخیره نکرده‌اید. بعد از تولید، دکمه «ذخیره» را بزنید.
            </p>
          ) : (
            library.map((item) => (
              <div
                key={item.id}
                className="p-2 rounded-lg bg-[#120D0B] border border-white/[0.08] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-200 truncate">
                    {item.topic}
                  </span>
                  <button
                    type="button"
                    aria-label={`حذف ${item.topic}`}
                    onClick={() => setLibrary((prev) => prev.filter((x) => x.id !== item.id))}
                    className="p-1 text-red-300/80 hover:text-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[10px] text-amber-100/60 line-clamp-2 whitespace-pre-line">
                  {item.formattedScript}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTechId(item.techniqueId);
                      setTopic(item.topic);
                      setResultScript(item.formattedScript);
                      setResultScenes(item.scenes);
                      setShowLibrary(false);
                    }}
                    className="px-2 py-1 rounded bg-white/[0.08] text-[10px] font-semibold text-amber-100 cursor-pointer"
                  >
                    باز کردن در ویرایشگر
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tech = getTechniqueById(item.techniqueId);
                      onSendToMotionScenes({
                        scenes: item.scenes,
                        topic: item.topic,
                        productName: productName.trim(),
                        brandName: brandName.trim(),
                        linkedTechnique: tech.linkedMotionTechnique,
                      });
                    }}
                    className="px-2 py-1 rounded bg-amber-500 text-[#120C08] text-[10px] font-bold cursor-pointer"
                  >
                    ارسال به سکانس‌ها
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {CONTENT_STUDIO_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`cs-cat-${cat.id}`}
                  onClick={() => setCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-amber-500 text-[#140D08] border-amber-400"
                      : "bg-[#1A120E] text-amber-100/75 border-amber-200/15 hover:border-amber-300/40"
                  }`}
                >
                  {cat.id === "favorites" ? `★ ${cat.label}` : cat.label}
                </button>
              );
            })}
          </div>

          {/* Technique Cards Grid */}
          {visibleTechniques.length === 0 ? (
            <div className="rounded-xl p-4 bg-[#19120E] border border-white/10 text-center text-[11px] text-amber-100/60">
              موردی در «مورد علاقه» نیست؛ ستاره روی کارت‌ها را بزنید.
            </div>
          ) : (
            <div
              className={`grid gap-1.5 max-h-40 overflow-y-auto timeline-scroll pl-0.5 ${
                expanded ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2"
              }`}
            >
              {visibleTechniques.map((tech) => {
                const active = selectedTechId === tech.id;
                const isFav = favorites.includes(tech.id);
                return (
                  <div
                    key={tech.id}
                    className={`rounded-xl p-2 border transition-colors flex flex-col justify-between gap-1.5 ${
                      active
                        ? "bg-amber-500/18 border-amber-400 text-[#FBF4ED]"
                        : "bg-[#1A130F] border-white/[0.08] text-amber-100/80 hover:border-amber-200/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <button
                        type="button"
                        data-testid={`cs-tech-${tech.id}`}
                        onClick={() => setSelectedTechId(tech.id)}
                        className="text-right min-w-0 flex-1 cursor-pointer"
                      >
                        <span
                          className="inline-block px-1.5 py-0.5 rounded text-[9px] font-black text-[#0F0B08] mb-1"
                          style={{ backgroundColor: tech.accentHex }}
                        >
                          {tech.shortCode}
                        </span>
                        <div className="text-[10.5px] font-extrabold leading-4 line-clamp-2">
                          {tech.title}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`علاقه‌مندی ${tech.shortCode}`}
                        onClick={() => toggleFavorite(tech.id)}
                        className="p-0.5 shrink-0 cursor-pointer text-amber-300/70 hover:text-amber-300"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${isFav ? "fill-amber-400 text-amber-400" : ""}`}
                        />
                      </button>
                    </div>
                    <p className="text-[9.5px] text-amber-100/55 line-clamp-2 leading-3.5">
                      {tech.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Generator Form */}
          <div className="rounded-xl p-2.5 bg-[#1A120E] border border-amber-200/12 space-y-2.5">
            {/* Toggle Page/Business Profile */}
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-[11px] font-bold text-amber-100/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useProfile}
                  onChange={(e) => setUseProfile(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
                <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                انتخاب پیج / کسب‌وکار
              </label>
              {useProfile && (
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="text-[10px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  + ذخیره پیج فعلی
                </button>
              )}
            </div>

            {useProfile && (
              <div className="space-y-2 p-2 rounded-lg bg-[#120D0B] border border-amber-200/10">
                {profiles.length > 0 && (
                  <select
                    value={activeProfileId}
                    onChange={(e) => applyProfile(e.target.value)}
                    aria-label="انتخاب پروفایل ذخیره‌شده"
                    className="w-full h-8 px-2 rounded-lg bg-[#1B130F] border border-amber-200/20 text-[11px] text-[#FBF4ED]"
                  >
                    <option value="">انتخاب از پیج‌های ذخیره‌شده...</option>
                    {profiles.map((pf) => (
                      <option key={pf.id} value={pf.id}>
                        {pf.pageName} — {pf.productName}
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="نام پیج / برند"
                    className="h-8 px-2 rounded-lg bg-[#1B130F] border border-white/15 text-[11px] text-[#FBF4ED]"
                  />
                  <input
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="نام محصول / خدمت"
                    className="h-8 px-2 rounded-lg bg-[#1B130F] border border-white/15 text-[11px] text-[#FBF4ED]"
                  />
                </div>
                <input
                  type="text"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="مخاطب هدف (مثلاً: والدین، ادیتورها، علاقه‌مندان سفر)"
                  className="w-full h-8 px-2 rounded-lg bg-[#1B130F] border border-white/15 text-[11px] text-[#FBF4ED]"
                />
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-amber-200">
                موضوع سناریو ({activeTech.shortCode})
              </span>
              <input
                type="text"
                data-testid="cs-topic-input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="مثلاً: کالسکه مسافرتی یا ۳ ترفند ادیت موبایل"
                className="w-full h-9 px-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400/70"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-amber-100/80">توضیحات دلخواه</span>
              <textarea
                rows={2}
                data-testid="cs-desc-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="توضیحات دلخواه (نکات کلیدی، قیمت، لحن، ویژگی خاص...)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400/70 resize-none"
              />
            </label>

            <div className="grid grid-cols-3 gap-2 items-end">
              <label className="space-y-1">
                <span className="text-[10px] font-bold text-amber-100/75 block">زبان</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value === "en" ? "en" : "fa")}
                  aria-label="زبان خروجی سناریو"
                  className="w-full h-8 px-2 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[11px] text-[#FBF4ED]"
                >
                  <option value="fa">فارسی</option>
                  <option value="en">English</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold text-amber-100/75 block">تولید چندتایی</span>
                <select
                  value={bulkCount}
                  onChange={(e) => setBulkCount(Number(e.target.value))}
                  aria-label="تعداد سناریوی خروجی"
                  className="w-full h-8 px-2 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[11px] text-[#FBF4ED]"
                >
                  <option value={1}>۱ سناریو</option>
                  <option value={2}>۲ سناریو</option>
                  <option value={3}>۳ سناریو</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold text-amber-100/75 flex justify-between">
                  <span>خلاقیت</span>
                  <span className="font-mono-num text-amber-300">
                    {Math.round(creativity * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.1}
                  value={creativity}
                  onChange={(e) => setCreativity(Number(e.target.value))}
                  aria-label="سطح خلاقیت سناریو"
                  className="w-full studio-slider h-8"
                />
              </label>
            </div>

            <button
              type="button"
              data-testid="cs-generate-btn"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#120C08] text-xs font-extrabold cursor-pointer min-h-[42px]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  در حال نوشتن سناریو...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {offlineMode ? "تولید سناریو با هوش محلی" : `تولید سناریو (${activeTech.shortCode})`}
                </>
              )}
            </button>
          </div>

          {statusNote && (
            <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-500/12 border border-amber-400/30 text-[10px] text-amber-100">
              {offlineMode ? (
                <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              )}
              <span>{statusNote}</span>
            </div>
          )}

          {error && (
            <div className="p-2 rounded-lg bg-red-500/15 border border-red-400/35 text-[11px] text-red-100">
              {error}
            </div>
          )}

          {/* Rich Editable Output Block + Direct Bridge to Motion Scenes */}
          {resultScript && (
            <div
              data-testid="cs-output-card"
              className="rounded-xl p-2.5 bg-[#1B130F] border border-amber-400/30 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold text-amber-200">
                  سناریوی قابل‌ویرایش
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="نشانه‌گذاری نقطه‌ای"
                    onClick={applyFormatBullet}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-amber-100 cursor-pointer"
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="کپی متن"
                    onClick={handleCopy}
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-amber-100 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    title="ذخیره در محتواهای من"
                    onClick={handleSaveToLibrary}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[10px] font-bold text-amber-100 cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" />
                    ذخیره
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={resultScript}
                onChange={(e) => setResultScript(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[11px] leading-5 text-[#FBF4ED] focus:outline-none focus:border-amber-400/70 resize-y"
              />

              <button
                type="button"
                data-testid="cs-send-to-motion-btn"
                onClick={handleSendToMotion}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#07150F] text-xs font-extrabold cursor-pointer min-h-[42px]"
              >
                <Send className="w-4 h-4" />
                ارسال به سکانس‌های وایرال استودیو
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
