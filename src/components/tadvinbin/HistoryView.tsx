import {
  ArrowLeftRight,
  Clapperboard,
  Download,
  Film,
  FolderPlus,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { useRef, useState } from "react";
import { ANALYSIS_MODE_META, computeCraftScore } from "../../shared/youtube";
import type { ProjectRecord, SavedAnalysis } from "../../shared/youtube";

type DateFilter = "all" | "today" | "7d" | "30d";

interface HistoryViewProps {
  items: SavedAnalysis[];
  projects: ProjectRecord[];
  activeId: string | null;
  onSelect: (item: SavedAnalysis) => void;
  onDelete: (id: string) => void;
  onImport: (imported: SavedAnalysis[]) => void;
  onCreateProject: (name: string, description: string) => void;
  onRenameProject: (projectId: string, name: string) => void;
  onDeleteProject: (projectId: string) => void;
  onAssignProject: (analysisId: string, projectId: string | undefined) => void;
  onUpdateVersionLabel: (analysisId: string, label: string) => void;
  onRerunWithSettings: (item: SavedAnalysis) => void;
  onOpenCompare: (selectedIds?: string[]) => void;
  onStartNew: () => void;
}

function HistoryThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="flex aspect-video w-24 sm:w-32 shrink-0 items-center justify-center rounded bg-[#1A1F29] border border-white/[0.06]">
        <Film className="h-5 w-5 text-[#646E82]" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="aspect-video w-24 sm:w-32 shrink-0 rounded object-cover bg-[#1A1F29] border border-white/[0.06]"
    />
  );
}

export function HistoryView({
  items,
  projects,
  activeId,
  onSelect,
  onDelete,
  onImport,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  onAssignProject,
  onUpdateVersionLabel,
  onRerunWithSettings,
  onOpenCompare,
  onStartNew,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");

  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [confirmDeleteProjId, setConfirmDeleteProjId] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const now = Date.now();
  const normalized = query.trim().toLowerCase();

  const filtered = items.filter((it) => {
    if (projectFilter === "unassigned" && it.projectId) return false;
    if (
      projectFilter !== "all" &&
      projectFilter !== "unassigned" &&
      it.projectId !== projectFilter
    ) {
      return false;
    }

    if (dateFilter !== "all") {
      const createdMs = new Date(it.createdAt).getTime();
      const diffMs = now - createdMs;
      if (dateFilter === "today" && diffMs > 86_400_000) return false;
      if (dateFilter === "7d" && diffMs > 7 * 86_400_000) return false;
      if (dateFilter === "30d" && diffMs > 30 * 86_400_000) return false;
    }

    if (!normalized) return true;
    const genre = it.report.kind === "structured" ? it.report.videoGenre : "";
    return (
      it.metadata.title.toLowerCase().includes(normalized) ||
      it.metadata.authorName.toLowerCase().includes(normalized) ||
      it.metadata.videoId.toLowerCase().includes(normalized) ||
      genre.toLowerCase().includes(normalized) ||
      (it.notes ?? "").toLowerCase().includes(normalized) ||
      (it.versionLabel ?? "").toLowerCase().includes(normalized)
    );
  });

  const activeProjectItems = filtered.filter((i) => i.report.kind === "structured");
  const structuredTotal = items.filter((i) => i.report.kind === "structured").length;

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tadvinbin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBackupMsg("فایل پشتیبان دانلود شد. می‌توانید آن را روی دستگاه دیگر بازیابی کنید.");
  }

  async function handleImportJson(file: File | null) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        setBackupMsg("ساختار فایل پشتیبان معتبر نیست.");
        return;
      }
      const valid = parsed.filter(
        (it): it is SavedAnalysis =>
          typeof it === "object" &&
          it !== null &&
          typeof it.id === "string" &&
          it.metadata &&
          it.report
      );
      if (valid.length === 0) {
        setBackupMsg("گزارش معتبری در این فایل پیدا نشد.");
        return;
      }
      onImport(valid);
      setBackupMsg(`${valid.length} گزارش با موفقیت بازیابی و اضافه شد.`);
    } catch {
      setBackupMsg("خواندن فایل پشتیبان ممکن نشد.");
    } finally {
      if (importInputRef.current) importInputRef.current.value = "";
    }
  }

  function submitNewProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjName.trim()) return;
    onCreateProject(newProjName.trim(), newProjDesc.trim());
    setNewProjName("");
    setNewProjDesc("");
    setCreatingProject(false);
  }

  const activeProject =
    projectFilter !== "all" && projectFilter !== "unassigned"
      ? projects.find((p) => p.id === projectFilter) ?? null
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#FBF4ED]">پروژه‌ها و تاریخچه</h2>
            <p className="mt-1 text-sm text-[#AD9B8B]">
              {items.length} تحلیل در {projects.length} پروژه ذخیره‌شده در این دستگاه
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCreatingProject((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#D62839] px-3 py-2 text-xs font-semibold text-white hover:bg-[#BE2030] cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>پروژه جدید</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => handleImportJson(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            {structuredTotal >= 2 && (
              <button
                type="button"
                onClick={() =>
                  onOpenCompare(
                    activeProjectItems.length >= 2
                      ? activeProjectItems.slice(0, 4).map((i) => i.id)
                      : undefined
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D62839]/40 bg-[#D62839]/10 px-3 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#D62839]/20 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>
                  {activeProjectItems.length >= 2 && activeProject
                    ? "مقایسه نسخه‌های این پروژه"
                    : "مقایسه گزارش‌ها"}
                </span>
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] px-3 py-2 text-xs font-medium text-[#EDE2D6] hover:bg-white/[0.06] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>پشتیبان JSON</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] px-3 py-2 text-xs font-medium text-[#EDE2D6] hover:bg-white/[0.06] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>بازیابی</span>
            </button>
          </div>
        </div>

        {/* Create Project Form */}
        {creatingProject && (
          <form
            onSubmit={submitNewProject}
            className="rounded-lg border border-white/[0.1] bg-[#1A1310] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <input
              type="text"
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              placeholder="نام پروژه (مثلاً: سری کریرمود فصل جدید)"
              className="sm:col-span-5 rounded-md border border-white/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] placeholder-[#736254] focus:border-[#D62839] focus:outline-none"
              autoFocus
            />
            <input
              type="text"
              value={newProjDesc}
              onChange={(e) => setNewProjDesc(e.target.value)}
              placeholder="توضیح کوتاه (اختیاری)"
              className="sm:col-span-5 rounded-md border border-white/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] placeholder-[#736254] focus:border-[#D62839] focus:outline-none"
            />
            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={!newProjName.trim()}
                className="flex-1 rounded-md bg-[#D62839] px-3 py-2 text-xs font-semibold text-white hover:bg-[#BE2030] disabled:opacity-45 cursor-pointer"
              >
                ساخت
              </button>
              <button
                type="button"
                onClick={() => setCreatingProject(false)}
                className="rounded-md border border-white/[0.12] px-2.5 py-2 text-xs text-[#AD9B8B] hover:text-white cursor-pointer"
              >
                لغو
              </button>
            </div>
          </form>
        )}

        {/* Project Pills Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setProjectFilter("all")}
            className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              projectFilter === "all"
                ? "bg-[#33261F] text-white"
                : "text-[#9D8B7B] hover:bg-white/[0.05] hover:text-[#EDE2D6]"
            }`}
          >
            همه ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setProjectFilter("unassigned")}
            className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              projectFilter === "unassigned"
                ? "bg-[#33261F] text-white"
                : "text-[#9D8B7B] hover:bg-white/[0.05] hover:text-[#EDE2D6]"
            }`}
          >
            بدون پروژه ({items.filter((i) => !i.projectId).length})
          </button>
          {projects.map((p) => {
            const count = items.filter((i) => i.projectId === p.id).length;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setProjectFilter(p.id)}
                className={`rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                  projectFilter === p.id
                    ? "bg-[#D62839]/20 text-[#FCA5A5] border border-[#D62839]/40"
                    : "text-[#CEC0B1] border border-white/[0.08] hover:bg-white/[0.05]"
                }`}
              >
                {p.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Active Project Rename / Delete Confirmation */}
        {activeProject && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/[0.08] bg-[#1A1310] px-4 py-3 text-xs">
            {renamingProjectId === activeProject.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!renameText.trim()) return;
                  onRenameProject(activeProject.id, renameText.trim());
                  setRenamingProjectId(null);
                }}
                className="flex flex-wrap items-center gap-2 flex-1"
              >
                <input
                  type="text"
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="rounded border border-white/[0.14] bg-[#0E0B0A] px-2.5 py-1.5 text-xs text-white focus:border-[#D62839] focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded bg-[#D62839] px-3 py-1.5 text-xs text-white cursor-pointer"
                >
                  ذخیره نام
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingProjectId(null)}
                  className="text-[#AD9B8B] hover:text-white cursor-pointer"
                >
                  لغو
                </button>
              </form>
            ) : (
              <div className="space-y-0.5">
                <p className="font-semibold text-[#FBF4ED]">{activeProject.name}</p>
                {activeProject.description && (
                  <p className="text-[#AD9B8B]">{activeProject.description}</p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2">
              {confirmDeleteProjId === activeProject.id ? (
                <>
                  <span className="text-[#FCA5A5]">حذف پروژه؟ (گزارش‌ها پاک نمی‌شوند)</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteProject(activeProject.id);
                      setConfirmDeleteProjId(null);
                      setProjectFilter("all");
                    }}
                    className="rounded bg-[#DC2626] px-2.5 py-1 text-white cursor-pointer"
                  >
                    تأیید حذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProjId(null)}
                    className="text-[#AD9B8B] hover:text-white cursor-pointer"
                  >
                    لغو
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingProjectId(activeProject.id);
                      setRenameText(activeProject.name);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-white/[0.1] px-2.5 py-1 text-[#CEC0B1] hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>تغییر نام</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProjId(activeProject.id)}
                    className="inline-flex items-center gap-1 rounded border border-[#DC2626]/30 px-2.5 py-1 text-[#FCA5A5] hover:bg-[#DC2626]/15 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>حذف پروژه</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {backupMsg && (
          <p className="rounded-md border border-white/[0.1] bg-[#1A1310] px-3.5 py-2 text-xs text-[#E0D4C7]">
            {backupMsg}
          </p>
        )}

        {items.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#847364]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو بر اساس عنوان، کانال، موضوع یا یادداشت..."
                className="w-full rounded-md border border-white/[0.1] bg-[#13171F] pr-9 pl-3 py-2 text-xs sm:text-sm text-[#FBF4ED] placeholder-[#847364] focus:border-[#D62839] focus:outline-none"
              />
            </div>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
              aria-label="فیلتر تاریخ"
              className="rounded-md border border-white/[0.1] bg-[#13171F] px-3 py-2 text-xs text-[#EDE2D6] focus:border-[#D62839] focus:outline-none"
            >
              <option value="all">همه تاریخ‌ها</option>
              <option value="today">امروز</option>
              <option value="7d">۷ روز اخیر</option>
              <option value="30d">۳۰ روز اخیر</option>
            </select>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Film className="h-10 w-10 text-[#615145] mb-4" />
          <h3 className="text-lg font-semibold text-[#FBF4ED]">هنوز گزارشی ذخیره نشده</h3>
          <p className="mt-2 max-w-md text-sm text-[#AD9B8B] leading-7">
            بعد از تحلیل هر ویدیو، گزارش کامل، یادداشت‌ها و پرامپت‌های آن به شکل خودکار ذخیره می‌شوند.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="mt-6 rounded-md bg-[#D62839] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#BE2030] cursor-pointer"
          >
            تحلیل اولین ویدیو
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-[#9D8B7B]">
          موردی مطابق فیلترهای فعلی پیدا نشد.
        </p>
      ) : (
        <div className="divide-y divide-white/[0.08]">
          {filtered.map((item) => {
            const isSelected = item.id === activeId;
            const dateStr = new Intl.DateTimeFormat("fa-IR", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(item.createdAt));
            const score =
              item.report.kind === "structured"
                ? computeCraftScore(item.report).score
                : null;

            return (
              <div
                key={item.id}
                className={`py-4 space-y-3 transition-colors ${
                  isSelected ? "bg-white/[0.02]" : ""
                }`}
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="flex flex-1 min-w-0 items-start sm:items-center gap-3.5 text-right cursor-pointer"
                  >
                    <HistoryThumb
                      src={item.metadata.thumbnailUrl}
                      alt={item.metadata.title}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-semibold text-[#FBF4ED] line-clamp-2 leading-6">
                        {item.metadata.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9D8B7B]">
                        <span>{item.metadata.authorName}</span>
                        <span>· {ANALYSIS_MODE_META[item.mode].shortLabel}</span>
                        {score !== null && (
                          <span
                            className={`tabular-time font-semibold ${
                              score >= 80
                                ? "text-[#4ADE80]"
                                : score >= 60
                                ? "text-[#FBBF24]"
                                : "text-[#F87171]"
                            }`}
                          >
                            · {score}/100
                          </span>
                        )}
                        <span>· {dateStr}</span>
                        {item.blueprint && (
                          <span className="inline-flex items-center gap-1 text-[#86EFAC]">
                            <Clapperboard className="h-3 w-3" /> نقشه
                          </span>
                        )}
                        {item.prompts && (
                          <span className="inline-flex items-center gap-1 text-[#93C5FD]">
                            <Wand2 className="h-3 w-3" /> پرامپت
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {item.metadata.sourceType !== "upload" && (
                      <button
                        type="button"
                        onClick={() => onRerunWithSettings(item)}
                        title="بازآزمایی با تنظیمات متفاوت"
                        className="rounded-md p-2 text-[#9D8B7B] hover:bg-white/[0.06] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      title="حذف از تاریخچه"
                      className="rounded-md p-2 text-[#7A8499] hover:bg-[#DC2626]/15 hover:text-[#F87171] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Project assignment + version label */}
                <div className="flex flex-wrap items-center gap-2 pr-0 sm:pr-[142px] text-[11px]">
                  <select
                    value={item.projectId ?? ""}
                    onChange={(e) =>
                      onAssignProject(item.id, e.target.value || undefined)
                    }
                    aria-label="پروژه گزارش"
                    className="rounded border border-white/[0.1] bg-[#17110E] px-2 py-1 text-[#CEC0B1] focus:border-[#D62839] focus:outline-none"
                  >
                    <option value="">بدون پروژه</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        پروژه: {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={item.versionLabel ?? ""}
                    onChange={(e) => onUpdateVersionLabel(item.id, e.target.value)}
                    placeholder="برچسب نسخه (مثلاً: اولیه / اصلاح‌شده)"
                    className="w-48 rounded border border-white/[0.08] bg-[#17110E] px-2.5 py-1 text-[#EDE2D6] placeholder-[#736254] focus:border-[#D62839] focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
