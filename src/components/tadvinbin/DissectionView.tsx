import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Microscope,
  Printer,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { copyTextSafely } from "../../lib/clipboard";
import {
  extractKeyframesFromVideoUrl,
  extractVideoTechMetadata,
} from "../../lib/frameExtractor";
import {
  buildDissectionHumanMarkdown,
  buildDissectionJsonPackage,
  buildDissectionPromptText,
  fmtSec,
} from "../../shared/dissection";
import type {
  DissectionPayload,
  DissectionTargetOptions,
  SavedDissection,
} from "../../shared/dissection";
import { DEFAULT_SAMPLE_URL, extractYouTubeVideoId } from "../../shared/youtube";
import type { VideoMetadata } from "../../shared/youtube";
import {
  DissectionAiPackagePanel,
  DissectionHumanReportPanel,
} from "./DissectionReportPanels";
import { postAiJson, postRawBinaryJson } from "../../utils/aiClient";
import { YouTubePlayer } from "./YouTubePlayer";

const MAX_UPLOAD_BYTES = 250 * 1024 * 1024;

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface DissectionViewProps {
  items: SavedDissection[];
  onSave: (entry: SavedDissection) => void;
  onUpdatePrompt: (id: string, prompt: string) => void;
  onDelete: (id: string) => void;
  onSendToEditor?: (prompt: string) => void;
}

export function DissectionView({
  items,
  onSave,
  onUpdatePrompt,
  onDelete,
  onSendToEditor,
}: DissectionViewProps) {
  const [source, setSource] = useState<"youtube" | "upload">("youtube");
  const [urlInput, setUrlInput] = useState(DEFAULT_SAMPLE_URL);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [options, setOptions] = useState<DissectionTargetOptions>({
    targetTopic: "",
    targetDuration: "",
    targetAspectRatio: "",
    targetPlatform: "",
    targetAiTool: "",
    startTime: "",
    endTime: "",
  });

  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);
  const [activeReportMode, setActiveReportMode] = useState<"human" | "ai">("human");
  const [isRunning, setIsRunning] = useState(false);
  const [stageText, setStageText] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const [localUrls, setLocalUrls] = useState<Record<string, string>>({});
  const localUrlsRef = useRef<Record<string, string>>({});
  const [keyframesById, setKeyframesById] = useState<Record<string, Record<number, string>>>({});
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const [seekReq, setSeekReq] = useState<{ seconds: number; nonce: number } | null>(null);
  const seekNonce = useRef(0);

  const [copiedHuman, setCopiedHuman] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const validVideoId = useMemo(() => extractYouTubeVideoId(urlInput), [urlInput]);
  const activeEntry = useMemo(
    () => items.find((i) => i.id === activeId) ?? null,
    [items, activeId]
  );

  useEffect(() => {
    localUrlsRef.current = localUrls;
  }, [localUrls]);

  useEffect(() => {
    return () => {
      Object.values(localUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (activeId && !items.some((i) => i.id === activeId)) {
      setActiveId(items[0]?.id ?? null);
    }
  }, [items, activeId]);

  useEffect(() => {
    if (!isRunning) {
      setElapsed(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  function handleSeek(seconds: number) {
    const safe = Math.max(0, Math.floor(seconds));
    if (activeEntry?.sourceType === "upload" && localVideoRef.current) {
      localVideoRef.current.currentTime = safe;
      localVideoRef.current.play().catch(() => {});
      return;
    }
    seekNonce.current += 1;
    setSeekReq({ seconds: safe, nonce: seekNonce.current });
  }

  function handleFilePick(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.type.startsWith("video/")) {
      setError("فقط فایل‌های ویدیویی (MP4، WebM، MOV، MKV) پشتیبانی می‌شوند.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("حجم فایل بیشتر از ۲۵۰ مگابایت است. لطفاً نسخه‌ی سبک‌تر خروجی بگیرید.");
      return;
    }
    setSelectedFile(file);
  }

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (source === "youtube" && !validVideoId) {
      setError("لینک یوتیوب معتبر نیست.");
      return;
    }
    if (source === "upload" && !selectedFile) {
      setError("لطفاً ابتدا یک فایل ویدیویی انتخاب کنید.");
      return;
    }

    setIsRunning(true);
    try {
      if (source === "youtube") {
        setStageText("در حال بررسی کامل ویدیو و تولید دو گزارش انسانی و JSON...");
        const data = await postAiJson<{
          metadata?: VideoMetadata;
          payload?: DissectionPayload;
        }>(
          "/api/dissect/youtube",
          { url: urlInput, ...options },
          { timeoutMs: 130_000, contextLabel: "کالبدشکافی ویدیو" }
        );
        if (!data.metadata || !data.payload) {
          throw new Error("خطا در کالبدشکافی ویدیو.");
        }
        const entry: SavedDissection = {
          id: `dis-${data.metadata.videoId}-${Date.now()}`,
          createdAt: new Date().toISOString(),
          sourceType: "youtube",
          videoId: data.metadata.videoId,
          title: data.metadata.title,
          authorName: data.metadata.authorName,
          canonicalUrl: data.metadata.canonicalUrl,
          thumbnailUrl: data.metadata.thumbnailUrl,
          targetOptions: { ...options },
          payload: data.payload,
        };
        onSave(entry);
        setActiveId(entry.id);
        setActiveReportMode("human");
      } else if (selectedFile) {
        setStageText("در حال آپلود ویدیو و استخراج مشخصات واقعی فایل...");
        const playbackUrl = URL.createObjectURL(selectedFile);
        const techMeta = await extractVideoTechMetadata(playbackUrl);

        setStageText("در حال کالبدشکافی کامل تصویر، صدا، تدوین و تولید بسته اجرایی...");
        let data: { metadata?: VideoMetadata; payload?: DissectionPayload };
        try {
          data = await postRawBinaryJson<{
            metadata?: VideoMetadata;
            payload?: DissectionPayload;
          }>("/api/dissect/upload-raw", selectedFile, {
            timeoutMs: 180_000,
            contextLabel: "کالبدشکافی فایل آپلودشده",
            headers: {
              "Content-Type": selectedFile.type || "video/mp4",
              "X-File-Name": encodeURIComponent(selectedFile.name),
              "X-Target-Topic": encodeURIComponent(options.targetTopic),
              "X-Target-Duration": encodeURIComponent(options.targetDuration),
              "X-Target-Aspect": encodeURIComponent(options.targetAspectRatio),
              "X-Target-Platform": encodeURIComponent(options.targetPlatform),
              "X-Target-Ai-Tool": encodeURIComponent(options.targetAiTool),
              "X-Start-Time": options.startTime,
              "X-End-Time": options.endTime,
            },
          });
        } catch (uploadErr) {
          URL.revokeObjectURL(playbackUrl);
          throw uploadErr;
        }
        if (!data.metadata || !data.payload) {
          URL.revokeObjectURL(playbackUrl);
          throw new Error("خطا در کالبدشکافی فایل آپلودشده.");
        }

        // Overwrite metadata with real measured browser values when available
        if (techMeta) {
          data.payload.ai_package.video_metadata.duration_seconds = techMeta.durationSeconds;
          data.payload.ai_package.video_metadata.duration_label = fmtSec(techMeta.durationSeconds);
          if (techMeta.width > 0 && techMeta.height > 0) {
            data.payload.ai_package.video_metadata.resolution = `${techMeta.width}×${techMeta.height}`;
            data.payload.ai_package.video_metadata.aspect_ratio = techMeta.aspectRatioLabel;
          }
        }

        const entryId = `dis-${data.metadata.videoId}-${Date.now()}`;
        setLocalUrls((prev) => ({ ...prev, [entryId]: playbackUrl }));

        const entry: SavedDissection = {
          id: entryId,
          createdAt: new Date().toISOString(),
          sourceType: "upload",
          videoId: data.metadata.videoId,
          title: data.metadata.title,
          authorName: "ویدیوی مرجع آپلودشده",
          canonicalUrl: "",
          thumbnailUrl: "",
          targetOptions: { ...options },
          payload: data.payload,
        };
        onSave(entry);
        setActiveId(entry.id);
        setActiveReportMode("human");

        const shotTimes = data.payload.ai_package.shots.map((s) => s.start_seconds);
        extractKeyframesFromVideoUrl(playbackUrl, shotTimes, 10).then((frames) => {
          if (Object.keys(frames).length > 0) {
            setKeyframesById((prev) => ({ ...prev, [entryId]: frames }));
          }
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور.");
    } finally {
      setIsRunning(false);
      setStageText("");
    }
  }

  async function copyHuman() {
    if (!activeEntry) return;
    const ok = await copyTextSafely(buildDissectionHumanMarkdown(activeEntry));
    if (ok) {
      setCopiedHuman(true);
      setTimeout(() => setCopiedHuman(false), 1800);
    } else {
      setError("کپی خودکار در این مرورگر مجاز نبود؛ می‌توانید از دکمه دانلود MD استفاده کنید.");
    }
  }

  async function copyPrompt() {
    if (!activeEntry) return;
    const ok = await copyTextSafely(buildDissectionPromptText(activeEntry));
    if (ok) {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } else {
      setError("کپی خودکار در این مرورگر مجاز نبود؛ متن را دستی انتخاب یا JSON را دانلود کنید.");
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2 border-b border-white/[0.08] pb-5">
        <div className="inline-flex items-center gap-2 rounded-md border border-[#D62839]/30 bg-[#D62839]/10 px-2.5 py-1 text-[11px] font-medium text-[#FCA5A5]">
          <Microscope className="h-3.5 w-3.5" />
          <span>مهندسی معکوس و بازسازی خلاقانه</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FBF4ED]">
          کالبدشکافی هوشمند ویدیو
        </h1>
        <p className="text-xs sm:text-sm text-[#AD9B8B] leading-7 max-w-3xl">
          یک ویدیوی مرجع وارد کنید تا از یک تحلیل مشترک و مبتنی بر شواهد واقعی، دو خروجی سازگار تولید شود: «گزارش انسانی کامل» برای درک روش ساخت و «بسته‌ی اجرایی AI + JSON (۲۲ کلید)» برای بازسازی خلاقانه با ایرادهای کمتر.
        </p>
      </div>

      {/* Input form */}
      <form
        onSubmit={handleRun}
        className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-4"
      >
        <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#120D0B] p-1">
          <button
            type="button"
            onClick={() => {
              setSource("youtube");
              setError(null);
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              source === "youtube" ? "bg-[#33261F] text-[#FBF4ED]" : "text-[#9D8B7B]"
            }`}
          >
            لینک عمومی یوتیوب
          </button>
          <button
            type="button"
            onClick={() => {
              setSource("upload");
              setError(null);
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              source === "upload" ? "bg-[#33261F] text-[#FBF4ED]" : "text-[#9D8B7B]"
            }`}
          >
            آپلود فایل ویدیو (تا ۲۵۰ MB)
          </button>
        </div>

        {source === "youtube" ? (
          <input
            type="text"
            dir="ltr"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://youtu.be/..."
            className="w-full rounded-md border border-white/[0.12] bg-[#120D0B] px-4 py-2.5 text-left font-mono text-sm text-[#FBF4ED] focus:border-[#D62839] focus:outline-none"
          />
        ) : (
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/*"
              onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            {selectedFile ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-white/[0.12] bg-[#120D0B] px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Film className="h-4 w-4 text-[#D62839] shrink-0" />
                  <span className="truncate text-[#FBF4ED]">{selectedFile.name}</span>
                  <span className="text-[#9D8B7B] tabular-time shrink-0">
                    ({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="text-[#9D8B7B] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-white/[0.18] bg-[#120D0B] py-6 text-xs text-[#CEC0B1] hover:border-[#D62839]/60 cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#D62839]" />
                <span>انتخاب ویدیوی مرجع (MP4 / WebM / MOV / MKV)</span>
              </button>
            )}
          </div>
        )}

        {/* Target reconstruction specs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          <input
            type="text"
            value={options.targetTopic}
            onChange={(e) => setOptions({ ...options, targetTopic: e.target.value })}
            placeholder="موضوع ویدیوی جدید شما (اختیاری)"
            className="rounded-md border border-white/[0.1] bg-[#120D0B] px-3 py-2 text-[#FBF4ED] placeholder-[#847364] focus:border-[#D62839] focus:outline-none"
          />
          <input
            type="text"
            value={options.targetDuration}
            onChange={(e) => setOptions({ ...options, targetDuration: e.target.value })}
            placeholder="مدت هدف (مثلاً ۶۰ ثانیه یا ۵ دقیقه)"
            className="rounded-md border border-white/[0.1] bg-[#120D0B] px-3 py-2 text-[#FBF4ED] placeholder-[#847364] focus:border-[#D62839] focus:outline-none"
          />
          <input
            type="text"
            value={options.targetAspectRatio}
            onChange={(e) => setOptions({ ...options, targetAspectRatio: e.target.value })}
            placeholder="نسبت تصویر (مثلاً 9:16 یا 16:9)"
            className="rounded-md border border-white/[0.1] bg-[#120D0B] px-3 py-2 text-[#FBF4ED] placeholder-[#847364] focus:border-[#D62839] focus:outline-none"
          />
          <input
            type="text"
            value={options.targetPlatform}
            onChange={(e) => setOptions({ ...options, targetPlatform: e.target.value })}
            placeholder="پلتفرم هدف (یوتیوب / شورتس / ریلز)"
            className="rounded-md border border-white/[0.1] bg-[#120D0B] px-3 py-2 text-[#FBF4ED] placeholder-[#847364] focus:border-[#D62839] focus:outline-none"
          />
          <input
            type="text"
            value={options.targetAiTool}
            onChange={(e) => setOptions({ ...options, targetAiTool: e.target.value })}
            placeholder="ابزار مقصد (خالی = پرامپت عمومی قابل انتقال)"
            className="rounded-md border border-white/[0.1] bg-[#120D0B] px-3 py-2 text-[#FBF4ED] placeholder-[#847364] focus:border-[#D62839] focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              dir="ltr"
              value={options.startTime}
              onChange={(e) => setOptions({ ...options, startTime: e.target.value })}
              placeholder="00:00"
              aria-label="شروع بازه"
              className="w-1/2 rounded-md border border-white/[0.1] bg-[#120D0B] px-2 py-2 text-center font-mono text-[#FBF4ED] placeholder-[#847364]"
            />
            <span className="text-[#847364]">تا</span>
            <input
              type="text"
              dir="rtl"
              value={options.endTime}
              onChange={(e) => setOptions({ ...options, endTime: e.target.value })}
              placeholder="پایان"
              aria-label="پایان بازه"
              className="w-1/2 rounded-md border border-white/[0.1] bg-[#120D0B] px-2 py-2 text-center text-[#FBF4ED] placeholder-[#847364]"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-[#DC2626]/35 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-6">{error}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isRunning || (source === "youtube" ? !validVideoId : !selectedFile)}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#D62839] px-5 text-xs sm:text-sm font-semibold text-white hover:bg-[#BE2030] disabled:opacity-45 cursor-pointer"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال کالبدشکافی ({elapsed}s)...</span>
              </>
            ) : (
              <>
                <Microscope className="h-4 w-4" />
                <span>شروع کالبدشکافی هوشمند</span>
              </>
            )}
          </button>
          {isRunning && stageText && (
            <span className="text-xs text-[#AD9B8B]">{stageText}</span>
          )}
        </div>
      </form>

      {/* Active Result Workspace */}
      {activeEntry && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Player & Exports Column */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-3.5 space-y-3">
              {activeEntry.sourceType === "youtube" ? (
                <YouTubePlayer
                  videoId={activeEntry.videoId}
                  title={activeEntry.title}
                  thumbnailUrl={activeEntry.thumbnailUrl}
                  seekRequest={seekReq}
                />
              ) : localUrls[activeEntry.id] ? (
                <video
                  ref={localVideoRef}
                  src={localUrls[activeEntry.id]}
                  controls
                  className="aspect-video w-full rounded-md bg-black border border-white/[0.08]"
                />
              ) : (
                <div className="flex aspect-video w-full items-center justify-center rounded-md bg-[#120D0B] text-xs text-[#9D8B7B] px-4 text-center">
                  فایل محلی در این نشست بارگذاری نشده؛ گزارش کامل قابل بررسی و خروجی است.
                </div>
              )}

              <div>
                <h2 className="text-sm font-semibold text-[#FBF4ED] leading-6">{activeEntry.title}</h2>
                <p className="text-[11px] text-[#9D8B7B]">
                  {activeEntry.authorName} · {activeEntry.payload.ai_package.video_metadata.duration_label}
                </p>
              </div>

              {/* Action buttons */}
              <div className="no-print grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08] text-[11px]">
                <button
                  type="button"
                  onClick={copyHuman}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.12] bg-[#120D0B] px-2.5 py-2 text-[#EDE2D6] hover:bg-[#2A201B] cursor-pointer"
                >
                  {copiedHuman ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedHuman ? "کپی شد" : "کپی گزارش انسانی"}</span>
                </button>
                <button
                  type="button"
                  onClick={copyPrompt}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.12] bg-[#120D0B] px-2.5 py-2 text-[#EDE2D6] hover:bg-[#2A201B] cursor-pointer"
                >
                  {copiedPrompt ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedPrompt ? "کپی شد" : "کپی پرامپت نهایی"}</span>
                </button>
                {onSendToEditor && (
                  <button
                    type="button"
                    onClick={() => onSendToEditor(buildDissectionPromptText(activeEntry))}
                    className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-600/20 border border-blue-400/35 px-2.5 py-2 font-semibold text-blue-200 hover:bg-blue-600/30 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>ارسال پرامپت کالبدشکافی به هوش مصنوعی تدوینگر</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      buildDissectionJsonPackage(activeEntry),
                      `dissection-${activeEntry.videoId}.json`,
                      "application/json;charset=utf-8"
                    )
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.12] bg-[#120D0B] px-2.5 py-2 text-[#EDE2D6] hover:bg-[#2A201B] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>دانلود JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      buildDissectionHumanMarkdown(activeEntry),
                      `dissection-${activeEntry.videoId}.md`,
                      "text/markdown;charset=utf-8"
                    )
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-white/[0.12] bg-[#120D0B] px-2.5 py-2 text-[#EDE2D6] hover:bg-[#2A201B] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>دانلود MD</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-white/[0.12] bg-[#120D0B] px-2.5 py-2 text-[#EDE2D6] hover:bg-[#2A201B] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>چاپ / ذخیره PDF</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Dual Reports Column */}
          <div className="lg:col-span-8 min-w-0 space-y-5">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.1] bg-[#1A1310] p-1">
              <button
                type="button"
                onClick={() => setActiveReportMode("human")}
                className={`rounded-md py-2.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                  activeReportMode === "human"
                    ? "bg-[#D62839] text-white"
                    : "text-[#AD9B8B] hover:text-white"
                }`}
              >
                گزارش A: کالبدشکافی انسانی
              </button>
              <button
                type="button"
                onClick={() => setActiveReportMode("ai")}
                className={`rounded-md py-2.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                  activeReportMode === "ai"
                    ? "bg-[#D62839] text-white"
                    : "text-[#AD9B8B] hover:text-white"
                }`}
              >
                گزارش B: بسته‌ی اجرایی AI و JSON
              </button>
            </div>

            {activeReportMode === "human" ? (
              <DissectionHumanReportPanel
                entry={activeEntry}
                keyframes={keyframesById[activeEntry.id]}
                onSeek={handleSeek}
              />
            ) : (
              <DissectionAiPackagePanel
                entry={activeEntry}
                onUpdatePrompt={(next) => onUpdatePrompt(activeEntry.id, next)}
                onCopyPrompt={copyPrompt}
                onDownloadJson={() =>
                  triggerDownload(
                    buildDissectionJsonPackage(activeEntry),
                    `dissection-${activeEntry.videoId}.json`,
                    "application/json;charset=utf-8"
                  )
                }
                copiedPrompt={copiedPrompt}
              />
            )}
          </div>
        </div>
      )}

      {/* Saved Dissections History */}
      {items.length > 0 && (
        <section className="no-print border-t border-white/[0.08] pt-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#FBF4ED]">
            تاریخچه‌ی کالبدشکافی‌ها ({items.length})
          </h3>
          <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#1A1310]">
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 text-xs ${
                  activeId === item.id ? "bg-white/[0.03]" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="min-w-0 flex-1 text-right cursor-pointer"
                >
                  <p className="font-semibold text-[#FBF4ED] truncate">{item.title}</p>
                  <p className="text-[#9D8B7B]">
                    {item.sourceType === "youtube" ? "یوتیوب" : "آپلود محلی"} ·{" "}
                    {item.payload.ai_package.shots.length} نما ·{" "}
                    {item.payload.ai_package.identified_issues.length} نقد
                  </p>
                </button>
                {pendingDeleteId === item.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const url = localUrls[item.id];
                        if (url) {
                          URL.revokeObjectURL(url);
                          setLocalUrls((prev) => {
                            const next = { ...prev };
                            delete next[item.id];
                            return next;
                          });
                        }
                        onDelete(item.id);
                        setPendingDeleteId(null);
                        if (activeId === item.id) {
                          const next = items.find((i) => i.id !== item.id);
                          setActiveId(next?.id ?? null);
                        }
                      }}
                      className="rounded bg-[#D62839] px-2 py-1 text-[11px] text-white cursor-pointer"
                    >
                      تأیید حذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="rounded border border-white/[0.12] px-2 py-1 text-[11px] text-[#CEC0B1] cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(item.id)}
                    aria-label="حذف"
                    className="p-1.5 text-[#9D8B7B] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
