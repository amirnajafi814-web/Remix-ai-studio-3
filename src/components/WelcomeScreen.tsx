import { useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  Cloud,
  Film,
  FolderArchive,
  FolderOpen,
  FolderPlus,
  Gauge,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Music2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ScanSearch,
  Scissors,
  Search,
  Smartphone,
  Smile,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  UserCheck,
  Video,
  Wand2,
  X,
} from "lucide-react";
import type { AppUser } from "../hooks/useAuth";
import type { AspectRatio, ProjectRecord } from "../types/editor";
import { formatBytes } from "../utils/exportPlanner";
import { computeVaultTotalBytes } from "../utils/mediaVault";
import {
  filterVaultItems,
  formatRelativePersianDate,
  getVaultKindLabel,
  MULTI_MEDIA_ACCEPT,
  partitionProjectsByTrash,
  type VaultMediaItem,
  type VaultMediaKind,
} from "../utils/projectOps";
import type { StorageEstimateInfo } from "../utils/projectStorage";
import { formatCompactClock } from "../utils/time";
import type { SidebarTab, ToolSubTab } from "./LibrarySidebar";
import { PWAInstallButton } from "./PWAInstallButton";

export type HomeTab = "edit" | "projects" | "vault" | "trash";

interface WelcomeScreenProps {
  user: AppUser | null;
  signingIn: boolean;
  projects: ProjectRecord[];
  activeProjectId: string | null;
  vaultItems: VaultMediaItem[];
  storageInfo: StorageEstimateInfo | null;
  proxyDiskBytes: number;
  importingVault?: boolean;
  initialTab?: HomeTab;
  onStartEditing: (dontShowAgain: boolean) => void;
  onOpenEditorTool?: (tab: "segments" | SidebarTab, subTool?: ToolSubTab) => void;
  onOpenTadvinBin?: (tab?: "analyze" | "dissect" | "prompts") => void;
  onSignIn: () => void;
  onCreateProject: (opts: { name: string; aspectRatio: AspectRatio; isDemoMode?: boolean }) => void;
  onCreateProjectWithFiles: (files: File[], aspectRatio?: AspectRatio) => void;
  onOpenProject: (projectId: string) => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onMoveProjectToTrash: (projectId: string) => void;
  onRestoreProject: (projectId: string) => void;
  onDeleteProjectPermanently: (projectId: string) => void;
  onEmptyTrash: () => void;
  onUploadFilesToVault: (files: File[]) => void;
  onDeleteVaultItem: (id: string) => void;
  onUseVaultItemInNewProject: (item: VaultMediaItem) => void;
  onAddVaultItemToActiveProject?: (item: VaultMediaItem) => void;
  onClearProxyCache: () => void;
  onRequestPersistentStorage?: () => void;
}

const CARD_GRADIENTS = [
  "from-[#1E3A8A] via-[#2563EB] to-[#0EA5E9]",
  "from-[#4C1D95] via-[#6D28D9] to-[#8B5CF6]",
  "from-[#831843] via-[#BE185D] to-[#F472B6]",
  "from-[#065F46] via-[#059669] to-[#34D399]",
  "from-[#92400E] via-[#D97706] to-[#FBBF24]",
];

function getProjectGradient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return CARD_GRADIENTS[Math.abs(hash) % CARD_GRADIENTS.length];
}

export function WelcomeScreen({
  user,
  signingIn,
  projects,
  activeProjectId,
  vaultItems,
  storageInfo,
  proxyDiskBytes,
  importingVault = false,
  initialTab = "edit",
  onStartEditing,
  onOpenEditorTool,
  onOpenTadvinBin,
  onSignIn,
  onCreateProject,
  onCreateProjectWithFiles,
  onOpenProject,
  onRenameProject,
  onMoveProjectToTrash,
  onRestoreProject,
  onDeleteProjectPermanently,
  onEmptyTrash,
  onUploadFilesToVault,
  onDeleteVaultItem,
  onUseVaultItemInNewProject,
  onAddVaultItemToActiveProject,
  onClearProxyCache,
  onRequestPersistentStorage,
}: WelcomeScreenProps) {
  const [activeTab, setActiveTab] = useState<HomeTab>(initialTab);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [vaultFilter, setVaultFilter] = useState<VaultMediaKind | "all">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjRatio, setNewProjRatio] = useState<AspectRatio>("16:9");

  const multiCreateInputRef = useRef<HTMLInputElement>(null);
  const vaultUploadInputRef = useRef<HTMLInputElement>(null);

  const { active: activeProjects, trashed: trashedProjects } = useMemo(
    () => partitionProjectsByTrash(projects),
    [projects]
  );

  const visibleProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeProjects;
    return activeProjects.filter((p) => p.name.toLowerCase().includes(q));
  }, [activeProjects, searchQuery]);

  const visibleVault = useMemo(
    () => filterVaultItems(vaultItems, vaultFilter, searchQuery),
    [vaultItems, vaultFilter, searchQuery]
  );

  const vaultTotalBytes = useMemo(() => computeVaultTotalBytes(vaultItems), [vaultItems]);

  const usagePct = useMemo(() => {
    if (!storageInfo?.quotaBytes || !storageInfo?.usageBytes) return 0;
    return Math.min(100, Math.round((storageInfo.usageBytes / storageInfo.quotaBytes) * 1000) / 10);
  }, [storageInfo]);

  const handleOpenTool = (tab: "segments" | SidebarTab, subTool?: ToolSubTab) => {
    if (onOpenEditorTool) {
      onOpenEditorTool(tab, subTool);
    } else {
      onStartEditing(false);
    }
  };

  const handleCreateBlankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateProject({
      name: newProjName.trim() || `پروژه جدید ${activeProjects.length + 1}`,
      aspectRatio: newProjRatio,
      isDemoMode: false,
    });
    setNewProjName("");
    setShowNewForm(false);
  };

  const commitRename = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) onRenameProject(id, trimmed);
    setEditingId(null);
  };

  const studioTools = [
    {
      id: "autocut",
      label: "برش هوشمند",
      icon: Scissors,
      tint: "text-blue-600",
      badge: "AI",
      onClick: () => handleOpenTool("ai"),
    },
    ...(onOpenTadvinBin
      ? [
          {
            id: "tadvinbin",
            label: "تدوین‌بین",
            icon: ScanSearch,
            tint: "text-rose-600",
            badge: "تحلیل",
            onClick: () => onOpenTadvinBin("analyze"),
          },
        ]
      : []),
    {
      id: "shorts",
      label: "شورتز ۹:۱۶",
      icon: Smartphone,
      tint: "text-rose-600",
      onClick: () => {
        setNewProjRatio("9:16");
        setShowNewForm(true);
      },
    },
    {
      id: "long",
      label: "ویدیوی ۱۶:۹",
      icon: Film,
      tint: "text-emerald-600",
      onClick: () => {
        setNewProjRatio("16:9");
        setShowNewForm(true);
      },
    },
    {
      id: "captions",
      label: "زیرنویس خودکار",
      icon: Subtitles,
      tint: "text-indigo-600",
      onClick: () => handleOpenTool("subtitles"),
    },
    {
      id: "audio",
      label: "ابزار صوتی",
      icon: Music2,
      tint: "text-amber-600",
      onClick: () => handleOpenTool("tools", "sfx"),
    },
    {
      id: "removebg",
      label: "حذف بک‌گراند",
      icon: UserCheck,
      tint: "text-cyan-600",
      onClick: () => handleOpenTool("facecam"),
    },
    {
      id: "enhance",
      label: "افکت و رنگ",
      icon: Wand2,
      tint: "text-violet-600",
      onClick: () => handleOpenTool("tools", "fx"),
    },
    {
      id: "meme",
      label: "میم و گیف",
      icon: Smile,
      tint: "text-orange-500",
      onClick: () => handleOpenTool("tools", "meme"),
    },
    {
      id: "speed",
      label: "سرعت و رمپ",
      icon: Gauge,
      tint: "text-sky-600",
      onClick: () => handleOpenTool("tools", "speed"),
    },
    {
      id: "multi",
      label: "انتخاب چند فایل",
      icon: Upload,
      tint: "text-teal-600",
      onClick: () => multiCreateInputRef.current?.click(),
    },
    {
      id: "vault",
      label: "خزانه بک‌آپ",
      icon: FolderArchive,
      tint: "text-blue-700",
      count: vaultItems.length > 0 ? vaultItems.length : undefined,
      onClick: () => setActiveTab("vault"),
    },
  ];

  const desktopTabs: { id: HomeTab; label: string; count?: number; testId: string }[] = [
    { id: "edit", label: "تدوین", testId: "home-tab-edit" },
    { id: "projects", label: "پروژه‌ها", count: activeProjects.length, testId: "home-tab-projects" },
    { id: "vault", label: "خزانه رسانه‌ها", count: vaultItems.length, testId: "home-tab-vault" },
    { id: "trash", label: "سطل زباله", count: trashedProjects.length, testId: "home-tab-trash" },
  ];

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col bg-white text-slate-900 overflow-hidden select-none"
    >
      {/* Hidden multi-file inputs supporting photos, videos, GIFs, and audio */}
      <input
        ref={multiCreateInputRef}
        type="file"
        multiple
        accept={MULTI_MEDIA_ACCEPT}
        className="hidden"
        data-testid="home-multi-create-input"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length > 0) onCreateProjectWithFiles(files, newProjRatio);
        }}
      />
      <input
        ref={vaultUploadInputRef}
        type="file"
        multiple
        accept={MULTI_MEDIA_ACCEPT}
        className="hidden"
        data-testid="home-vault-upload-input"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          if (files.length > 0) onUploadFilesToVault(files);
        }}
      />

      {/* Scrollable Main Area with CapCut Atmospheric Gradient Top fading cleanly into crisp white */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden pb-28 md:pb-8 bg-white">
        {/* Top Luminous Atmospheric Gradient Section — Aurora Royal Indigo + Turquoise + Soft Orchid */}
        <div
          className="relative"
          style={{
            background:
              "radial-gradient(60% 80% at 12% 0%, rgba(232, 121, 249, 0.42), transparent 64%), radial-gradient(58% 82% at 88% 4%, rgba(45, 212, 191, 0.48), transparent 62%), radial-gradient(50% 60% at 50% 18%, rgba(251, 146, 60, 0.16), transparent 70%), linear-gradient(180deg, #312E81 0%, #3B5BDB 30%, #38BDF8 64%, #E6F4FE 88%, #FFFFFF 100%)",
          }}
        >
          {/* Header Row */}
          <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-3.5 sm:pt-4 pb-2 flex items-center justify-between gap-2">
            {/* Brand */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-8 h-8 rounded-xl bg-white/95 shadow-sm flex items-center justify-center text-[#1E6BE6]">
                <Scissors className="w-4 h-4 -rotate-45" />
              </div>
              <span className="text-[15px] font-black tracking-tight text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.28)]">
                تدوینگر
              </span>
            </div>

            {/* Desktop Segmented Navigation */}
            <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/25 border border-white/40 backdrop-blur-md">
              {desktopTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={tab.testId}
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-8 px-4 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-all flex items-center gap-1.5 ${
                      active
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-white hover:bg-white/20"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full ${
                          active
                            ? "bg-blue-50 text-blue-700"
                            : "bg-white/20 text-white"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
              {onOpenTadvinBin && (
                <button
                  type="button"
                  data-testid="home-open-tadvinbin-btn"
                  onClick={() => onOpenTadvinBin("analyze")}
                  className="h-8 px-3.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-all flex items-center gap-1.5 bg-[#D62839] hover:bg-[#BE2030] text-white shadow-sm"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  <span>تدوین‌بین</span>
                </button>
              )}
            </nav>

            {/* Right Actions: Search + PWA + Cloud */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="جستجو"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  if (activeTab === "edit") setActiveTab("projects");
                }}
                className="w-9 h-9 rounded-full bg-white/25 hover:bg-white/35 border border-white/35 backdrop-blur-md flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
              <PWAInstallButton compact showGuideWhenUnavailable variant="glass" />
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/25 hover:bg-white/35 border border-white/35 backdrop-blur-md text-xs font-semibold text-white whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user ? user.displayName || user.email?.split("@")[0] : "ورود ابری"}
                </span>
              </button>
            </div>
          </header>

          {/* Hero Section + Dual Glass Cards + Recent Projects Strip */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-5 pb-4 space-y-4">
            {/* Hero Title */}
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-white/90 drop-shadow-[0_1px_2px_rgba(15,23,42,0.22)]">
                  ساخت ویدیو
                </p>
                <button
                  type="button"
                  data-testid="home-demo-btn"
                  onClick={() => onStartEditing(false)}
                  className="group inline-flex items-center gap-1.5 text-2xl sm:text-4xl font-black text-white tracking-tight cursor-pointer drop-shadow-[0_2px_8px_rgba(15,23,42,0.22)]"
                >
                  <span>شروع تدوین</span>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/25 group-hover:bg-white/40 backdrop-blur-md inline-flex items-center justify-center transition-colors">
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                </button>
              </div>

              {activeProjectId && (
                <button
                  type="button"
                  onClick={() => onStartEditing(false)}
                  className="hidden sm:inline-flex items-center gap-2 h-9 px-4 rounded-full bg-white/90 hover:bg-white text-slate-900 text-xs font-bold shadow-sm cursor-pointer transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-blue-600" />
                  <span>ادامه استودیو</span>
                </button>
              )}
            </div>

            {/* Dual CapCut Glassmorphic Action Cards */}
            <div className="grid grid-cols-12 gap-3">
              {/* Primary Card: New Video / Multi-file Picker */}
              <button
                type="button"
                data-testid="home-new-project-btn"
                onClick={() => multiCreateInputRef.current?.click()}
                className="col-span-7 sm:col-span-8 group h-[98px] sm:h-[112px] rounded-2xl bg-white/72 hover:bg-white/90 border border-white/85 backdrop-blur-xl shadow-[0_8px_28px_rgba(30,64,175,0.12)] flex flex-col items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.985]"
              >
                <span className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </span>
                <span className="text-sm sm:text-[15px] font-bold text-slate-900">
                  ویدیوی جدید
                </span>
              </button>

              {/* Secondary Card: Photo / GIF / Audio Vault */}
              <button
                type="button"
                data-testid="home-photo-vault-btn"
                onClick={() => setActiveTab("vault")}
                className="col-span-5 sm:col-span-4 group h-[98px] sm:h-[112px] rounded-2xl bg-white/68 hover:bg-white/88 border border-white/80 backdrop-blur-xl shadow-[0_8px_28px_rgba(30,64,175,0.10)] flex flex-col items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.985]"
              >
                <span className="w-9 h-9 rounded-xl bg-slate-900/92 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <ImageIcon className="w-5 h-5" />
                </span>
                <span className="text-sm sm:text-[15px] font-bold text-slate-900">
                  عکس و خزانه
                </span>
              </button>
            </div>

            {/* Horizontal Recent Projects Strip (CapCut signature rounded squares over the fade seam) */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
              {/* + Blank Project Quick Slot */}
              <button
                type="button"
                data-testid="home-blank-project-btn"
                onClick={() => {
                  setNewProjRatio("16:9");
                  setShowNewForm((v) => !v);
                }}
                className="shrink-0 w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-2xl bg-white/75 hover:bg-white border-2 border-dashed border-blue-400/70 flex flex-col items-center justify-center gap-1 text-blue-700 cursor-pointer transition-all shadow-sm"
              >
                <FolderPlus className="w-5 h-5" />
                <span className="text-[10px] sm:text-[11px] font-bold leading-tight text-center px-1">
                  پروژه خالی
                </span>
              </button>

              {activeProjects.slice(0, 8).map((proj) => {
                const isCurrent = proj.id === activeProjectId;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    data-testid={`recent-project-${proj.id}`}
                    onClick={() => onOpenProject(proj.id)}
                    title={proj.name}
                    className={`group shrink-0 relative w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-2xl overflow-hidden cursor-pointer shadow-md transition-transform active:scale-95 ${
                      isCurrent ? "ring-2 ring-blue-600 ring-offset-2 ring-offset-white/60" : ""
                    }`}
                  >
                    {proj.thumbnailDataUrl ? (
                      <img
                        src={proj.thumbnailDataUrl}
                        alt={proj.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${getProjectGradient(
                          proj.id
                        )} flex items-center justify-center`}
                      >
                        <Film className="w-6 h-6 text-white/80" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/75 to-transparent" />
                    <div className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-between text-[9px] text-white font-semibold">
                      <Scissors className="w-2.5 h-2.5 opacity-90 shrink-0" />
                      <span className="font-mono-num truncate">
                        {formatCompactClock(proj.duration || 0)}
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* Empty placeholder subtle frosted squares matching CapCut rhythm */}
              {activeProjects.length < 3 &&
                Array.from({ length: 3 - activeProjects.length }).map((_, i) => (
                  <button
                    key={`slot-${i}`}
                    type="button"
                    onClick={() => multiCreateInputRef.current?.click()}
                    aria-label="ساخت پروژه جدید"
                    className="shrink-0 w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-2xl bg-white/45 hover:bg-white/65 border border-white/70 backdrop-blur-sm flex items-center justify-center text-slate-400 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4 opacity-50" />
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Main White Content Canvas */}
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-6 space-y-6">
          {/* Inline Create Blank Project Form (appears smoothly on click) */}
          {showNewForm && (
            <form
              onSubmit={handleCreateBlankSubmit}
              className="p-4 rounded-2xl bg-slate-50 border border-blue-200 shadow-sm flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <label className="flex-1 space-y-1">
                <span className="text-[11px] font-bold text-slate-700">نام پروژه جدید</span>
                <input
                  type="text"
                  autoFocus
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="مثلاً: هایلایت فوتبال شب جمعه..."
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-700 block">نسبت تصویر</span>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200">
                  {(["16:9", "9:16", "1:1"] as AspectRatio[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNewProjRatio(r)}
                      className={`px-3 py-1.5 text-[11px] font-mono-num font-bold rounded-lg cursor-pointer transition-colors ${
                        newProjRatio === r
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-sm"
                >
                  ساخت و ورود
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="h-10 px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </form>
          )}

          {/* Optional Search Input */}
          {(searchOpen || activeTab === "projects" || activeTab === "vault") &&
            activeTab !== "trash" && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {activeTab === "edit" ? (
                  <h2 className="text-sm font-extrabold text-slate-800">ابزارهای سریع استودیو</h2>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {activeTab === "projects" ? "پروژه‌های من" : "خزانه بک‌آپ رسانه‌ها"}
                    </h2>
                    <span className="text-xs text-slate-500 flex items-center gap-1.5">
                      {activeTab === "projects" ? (
                        <>
                          <span className="font-mono-num">{activeProjects.length}</span>
                          <span>پروژه</span>
                        </>
                      ) : (
                        <>
                          <span className="font-mono-num">{vaultItems.length}</span>
                          <span>فایل</span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num">{formatBytes(vaultTotalBytes)}</span>
                        </>
                      )}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {(searchOpen || activeTab !== "edit") && (
                    <div className="relative flex-1 sm:w-60">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeTab === "vault" ? "جستجوی فایل در خزانه..." : "جستجوی پروژه..."
                        }
                        className="w-full h-9 pr-9 pl-3 rounded-xl bg-slate-100 border border-slate-200/80 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-400"
                      />
                    </div>
                  )}

                  {activeTab === "vault" && (
                    <button
                      type="button"
                      onClick={() => vaultUploadInputRef.current?.click()}
                      disabled={importingVault}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer shadow-sm disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{importingVault ? "در حال ذخیره..." : "افزودن از گوشی"}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* TAB 1: EDIT HUB — CapCut Signature 3-Column Icon Grid (6 cols on desktop!) */}
          {activeTab === "edit" && (
            <section className="space-y-6">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-y-5 gap-x-2 pt-1">
                {studioTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      data-testid={`home-tool-${tool.id}`}
                      onClick={tool.onClick}
                      className="group flex flex-col items-center justify-start gap-2.5 py-2.5 px-1 rounded-2xl hover:bg-slate-50 active:bg-slate-100 cursor-pointer transition-colors"
                    >
                      <div className="relative w-12 h-12 rounded-2xl flex items-center justify-center text-slate-800 group-hover:scale-105 transition-transform">
                        <Icon className={`w-6 h-6 stroke-[1.75] ${tool.tint}`} />
                        {tool.badge && (
                          <span className="absolute -top-0.5 -left-1 px-1.5 py-0.5 text-[9px] font-black rounded-full bg-blue-600 text-white leading-none shadow-sm">
                            {tool.badge}
                          </span>
                        )}
                        {typeof tool.count === "number" && (
                          <span className="font-mono-num absolute -top-0.5 -left-1 min-w-[18px] h-[18px] px-1 text-[9px] font-bold rounded-full bg-slate-900 text-white flex items-center justify-center leading-none">
                            {tool.count}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] sm:text-[13px] font-semibold text-slate-800 text-center leading-snug">
                        {tool.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Clean Subtle Divider + Quick Links for Projects & Trash */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Layers className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    {activeProjects.length > 0 ? (
                      <>
                        <span className="font-mono-num font-bold text-slate-900">
                          {activeProjects.length}
                        </span>{" "}
                        پروژه آماده روی دستگاه ذخیره شده است
                      </>
                    ) : (
                      "پروژه‌ها و خزانه به‌صورت آفلاین روی همین دستگاه ذخیره می‌شوند"
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    data-testid="home-tool-trash"
                    onClick={() => setActiveTab("trash")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>سطل زباله</span>
                    {trashedProjects.length > 0 && (
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">
                        {trashedProjects.length}
                      </span>
                    )}
                  </button>
                  {activeProjects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("projects")}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      <span>مدیریت همه</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: PROJECTS GRID */}
          {activeTab === "projects" && (
            <section className="space-y-4">
              {visibleProjects.length === 0 ? (
                <div className="py-14 px-6 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-3">
                  <FolderOpen className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">
                    {searchQuery ? "پروژه‌ای با این نام پیدا نشد." : "هنوز پروژه‌ای نساخته‌ای"}
                  </p>
                  <p className="text-xs text-slate-500">
                    روی «ویدیوی جدید» بزن تا چند فایل از گوشی انتخاب کنی، یا یک پروژه خالی بساز.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => multiCreateInputRef.current?.click()}
                      className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                    >
                      انتخاب فایل‌ها
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewForm(true)}
                      className="h-9 px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      پروژه خالی
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleProjects.map((proj) => {
                    const isCurrent = proj.id === activeProjectId;
                    const isRenaming = editingId === proj.id;
                    return (
                      <article
                        key={proj.id}
                        data-testid={`project-card-${proj.id}`}
                        className={`group rounded-2xl overflow-hidden bg-white border transition-all shadow-sm hover:shadow-md flex flex-col ${
                          isCurrent
                            ? "border-blue-400 ring-2 ring-blue-100"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj.id)}
                          className="relative aspect-video w-full overflow-hidden cursor-pointer text-right"
                        >
                          {proj.thumbnailDataUrl ? (
                            <img
                              src={proj.thumbnailDataUrl}
                              alt={proj.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div
                              className={`w-full h-full bg-gradient-to-br ${getProjectGradient(
                                proj.id
                              )} flex items-center justify-center`}
                            >
                              <Film className="w-10 h-10 text-white/45" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/15" />
                          <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between">
                            {isCurrent ? (
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-600 text-white shadow">
                                پروژه فعال
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 text-white backdrop-blur-sm">
                              {proj.aspectRatio || "16:9"}
                            </span>
                          </div>
                          <div className="absolute bottom-2.5 right-3 left-3 flex items-center justify-between gap-2 text-[11px] text-white/95 font-mono-num">
                            <span>{formatCompactClock(proj.duration || 0)}</span>
                            <span className="w-7 h-7 rounded-full bg-white/90 text-slate-900 flex items-center justify-center group-hover:scale-110 transition-transform shadow">
                              <Play className="w-3.5 h-3.5 fill-current mr-0.5" />
                            </span>
                          </div>
                        </button>

                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                          {isRenaming ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") commitRename(proj.id);
                                  if (e.key === "Escape") setEditingId(null);
                                }}
                                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-50 border border-blue-400 text-xs text-slate-900 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => commitRename(proj.id)}
                                className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-slate-900 truncate">
                                {proj.name}
                              </h3>
                              <div className="flex items-center justify-between text-[11px] text-slate-500">
                                <span>{formatRelativePersianDate(proj.updatedAt)}</span>
                                <span className="font-mono-num">
                                  {formatBytes(proj.estimatedBytes || 0)}
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => onOpenProject(proj.id)}
                              className="flex-1 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white cursor-pointer transition-colors"
                            >
                              {isCurrent ? "ادامه تدوین" : "باز کردن"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(proj.id);
                                setEditingName(proj.name);
                              }}
                              title="تغییر نام پروژه"
                              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              data-testid={`trash-project-${proj.id}`}
                              onClick={() => onMoveProjectToTrash(proj.id)}
                              title="انتقال به سطل زباله"
                              className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: SHARED MEDIA VAULT */}
          {activeTab === "vault" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: "all", label: "همه" },
                      { id: "video", label: "ویدیو" },
                      { id: "image", label: "عکس" },
                      { id: "gif", label: "گیف" },
                      { id: "audio", label: "صدا" },
                    ] as { id: VaultMediaKind | "all"; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVaultFilter(f.id)}
                      className={`h-8 px-3.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        vaultFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  فایل‌های این خزانه در همه پروژه‌های بعدی بدون آپلود دوباره آماده هستند.
                </p>
              </div>

              {visibleVault.length === 0 ? (
                <div className="py-14 px-6 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-3">
                  <FolderArchive className="w-10 h-10 text-blue-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">
                    خزانه رسانه‌ها خالی است — همین الان چند فایل از گوشی اضافه کن
                  </p>
                  <p className="text-xs text-slate-500">
                    می‌توانی همزمان چند فیلم، عکس، گیف (GIF) و فایل صوتی (MP3 / WAV / M4A) انتخاب کنی.
                  </p>
                  <button
                    type="button"
                    onClick={() => vaultUploadInputRef.current?.click()}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-sm"
                  >
                    <Upload className="w-4 h-4" />
                    <span>انتخاب چند فایل از گوشی</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {visibleVault.map((item) => (
                    <div
                      key={item.id}
                      data-testid={`vault-item-${item.id}`}
                      className="rounded-2xl bg-white border border-slate-200 hover:border-blue-300 shadow-sm overflow-hidden flex flex-col transition-all"
                    >
                      <div className="relative aspect-square sm:aspect-[4/3] bg-slate-100 flex items-center justify-center overflow-hidden">
                        {item.thumbnailDataUrl ? (
                          <img
                            src={item.thumbnailDataUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : item.kind === "audio" ? (
                          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Music2 className="w-6 h-6" />
                          </div>
                        ) : item.kind === "video" ? (
                          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Video className="w-6 h-6" />
                          </div>
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                        {item.durationSec ? (
                          <span className="absolute bottom-1.5 left-1.5 text-[10px] font-mono-num font-bold text-white bg-black/70 px-1.5 py-0.5 rounded-md">
                            {formatCompactClock(item.durationSec)}
                          </span>
                        ) : null}
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                        <div className="space-y-0.5">
                          <p
                            className="text-xs font-bold text-slate-900 truncate"
                            title={item.name}
                          >
                            {item.name}
                          </p>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1">
                            <span>{getVaultKindLabel(item.kind)}</span>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono-num">{formatBytes(item.sizeBytes)}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onAddVaultItemToActiveProject && activeProjectId
                                ? onAddVaultItemToActiveProject(item)
                                : onUseVaultItemInNewProject(item)
                            }
                            className="flex-1 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-bold text-blue-700 cursor-pointer transition-colors"
                          >
                            {onAddVaultItemToActiveProject && activeProjectId
                              ? "افزودن به پروژه"
                              : "پروژه جدید"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteVaultItem(item.id)}
                            aria-label={`حذف ${item.name} از خزانه`}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: TRASH & RESTORE */}
          {activeTab === "trash" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    سطل زباله پروژه‌ها
                  </h2>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <span className="font-mono-num">{trashedProjects.length}</span>
                    <span>مورد قابل بازگردانی</span>
                  </span>
                </div>
                {trashedProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={onEmptyTrash}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>خالی کردن سطل زباله</span>
                  </button>
                )}
              </div>

              {trashedProjects.length === 0 ? (
                <div className="py-14 px-6 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
                  <Trash2 className="w-9 h-9 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">سطل زباله خالی است</p>
                  <p className="text-xs text-slate-500">
                    پروژه‌های حذف‌شده ابتدا اینجا می‌آیند تا هر وقت خواستی برگردانی.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
                  {trashedProjects.map((proj) => (
                    <div
                      key={proj.id}
                      data-testid={`trash-row-${proj.id}`}
                      className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{proj.name}</h3>
                        <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span>
                            حذف‌شده {proj.deletedAt ? formatRelativePersianDate(proj.deletedAt) : ""}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num">
                            {formatBytes(proj.estimatedBytes || 0)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono-num">{proj.aspectRatio}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid={`restore-project-${proj.id}`}
                          onClick={() => onRestoreProject(proj.id)}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-emerald-700 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>بازگردانی</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-forever-${proj.id}`}
                          onClick={() => onDeleteProjectPermanently(proj.id)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف دائم</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Real Device Storage Footer Bar */}
          <footer className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                  <HardDrive className="w-3.5 h-3.5 text-blue-600" />
                  <span>حافظه دستگاه</span>
                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-100/80 px-1.5 py-0.5 rounded-md">
                    سقف هدف:{" "}
                    <span dir="ltr" className="font-mono-num inline-block">
                      30 GB
                    </span>
                  </span>
                </span>
                <span className="text-[11px] text-slate-600 flex items-center gap-1.5 shrink-0">
                  {storageInfo?.usageBytes != null && storageInfo?.quotaBytes != null ? (
                    <>
                      <span className="font-mono-num font-semibold text-slate-800">
                        {formatBytes(storageInfo.usageBytes)}
                      </span>
                      <span className="text-slate-400">از</span>
                      <span className="font-mono-num">
                        {formatBytes(storageInfo.quotaBytes)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-500">خزانه:</span>
                      <span className="font-mono-num font-semibold text-slate-800">
                        {formatBytes(vaultTotalBytes)}
                      </span>
                    </>
                  )}
                </span>
              </div>
              {storageInfo?.quotaBytes ? (
                <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    style={{ width: `${Math.max(1.5, usagePct)}%` }}
                    className={`h-full rounded-full transition-all ${
                      usagePct > 85
                        ? "bg-rose-500"
                        : usagePct > 65
                        ? "bg-amber-500"
                        : "bg-gradient-to-l from-blue-600 to-cyan-400"
                    }`}
                  />
                </div>
              ) : null}
              <p className="text-[10px] text-slate-500 leading-4">
                {storageInfo?.isPersisted
                  ? "حافظه پایدار مرورگر فعال است (ذخیره تا سقف واقعی دیسک آزاد دستگاه و هدف ۳۰ گیگابایت)."
                  : "سقف واقعی توسط مرورگر و فضای خالی دیسک تعیین می‌شود؛ برای پروژه‌های سنگین، حافظه پایدار را فعال کنید."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onRequestPersistentStorage && !storageInfo?.isPersisted && (
                <button
                  type="button"
                  data-testid="request-persist-storage-btn"
                  onClick={onRequestPersistentStorage}
                  className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer shadow-sm transition-colors"
                >
                  افزایش و تثبیت حافظه
                </button>
              )}
              {proxyDiskBytes > 0 && (
                <button
                  type="button"
                  onClick={onClearProxyCache}
                  className="h-9 px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 shadow-sm"
                >
                  <span>آزادسازی کش موقت</span>
                  <span className="font-mono-num text-blue-600">
                    ({formatBytes(proxyDiskBytes)})
                  </span>
                </button>
              )}
            </div>
          </footer>
        </main>
      </div>

      {/* CapCut-Style Mobile 5-Tab Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-10 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] flex items-center justify-around px-1 pt-1.5"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("edit")}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "edit" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <Scissors className="w-5 h-5" />
          <span>تدوین</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("vault")}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "vault" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <FolderArchive className="w-5 h-5" />
          <span>خزانه</span>
          {vaultItems.length > 0 && (
            <span className="font-mono-num absolute top-1 left-[26%] min-w-[15px] h-[15px] px-1 text-[9px] rounded-full bg-blue-600 text-white flex items-center justify-center leading-none">
              {vaultItems.length}
            </span>
          )}
        </button>

        {/* Center Highlight: Resume Studio */}
        <button
          type="button"
          onClick={() => onStartEditing(false)}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 py-1 min-h-[48px] text-[10px] font-bold text-blue-700 cursor-pointer"
        >
          <span className="w-9 h-7 rounded-xl bg-gradient-to-l from-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4" />
          </span>
          <span>استودیو</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("projects")}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "projects" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <FolderOpen className="w-5 h-5" />
          <span>پروژه‌ها</span>
          {activeProjects.length > 0 && (
            <span className="font-mono-num absolute top-1 left-[24%] min-w-[15px] h-[15px] px-1 text-[9px] rounded-full bg-slate-800 text-white flex items-center justify-center leading-none">
              {activeProjects.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("trash")}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "trash" ? "text-blue-600" : "text-slate-500"
          }`}
        >
          <Trash2 className="w-5 h-5" />
          <span>زباله</span>
          {trashedProjects.length > 0 && (
            <span className="font-mono-num absolute top-1 left-[26%] min-w-[15px] h-[15px] px-1 text-[9px] rounded-full bg-rose-500 text-white flex items-center justify-center leading-none">
              {trashedProjects.length}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
}
