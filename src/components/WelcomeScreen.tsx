import { useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  Cloud,
  Film,
  Flame,
  FolderArchive,
  FolderOpen,
  FolderPlus,
  Gamepad2,
  Gauge,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Mic,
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
  "from-[#4A1D12] via-[#9A3412] to-[#F59E0B]",
  "from-[#3B1522] via-[#881337] to-[#EA580C]",
  "from-[#2E1E10] via-[#78350F] to-[#D97706]",
  "from-[#26181A] via-[#6B214A] to-[#C2410C]",
  "from-[#1F1A14] via-[#573A1E] to-[#B45309]",
];

const QUICK_TEMPLATES: {
  id: string;
  title: string;
  subtitle: string;
  ratio: AspectRatio;
  projectName: string;
  icon: typeof Flame;
  gradient: string;
  accent: string;
}[] = [
  {
    id: "shorts",
    title: "شورتز هیجانی",
    subtitle: "ریلز و یوتیوب عمودی",
    ratio: "9:16",
    projectName: "شورتز هیجانی جدید",
    icon: Flame,
    gradient: "from-[#4A1614] via-[#6E1E16] to-[#26140F]",
    accent: "text-amber-300",
  },
  {
    id: "gaming",
    title: "گیمینگ حرفه‌ای",
    subtitle: "فیس‌کم + افکت و زوم",
    ratio: "16:9",
    projectName: "هایلایت گیمینگ جدید",
    icon: Gamepad2,
    gradient: "from-[#2D1A12] via-[#542815] to-[#1E1410]",
    accent: "text-orange-300",
  },
  {
    id: "vlog",
    title: "ولاگ و پادکست",
    subtitle: "صدای تمیز و ریتم نرم",
    ratio: "16:9",
    projectName: "ولاگ و پادکست جدید",
    icon: Mic,
    gradient: "from-[#2C1E14] via-[#4D3018] to-[#1C1410]",
    accent: "text-yellow-300",
  },
  {
    id: "edu",
    title: "آموزشی تمیز",
    subtitle: "زیرنویس خوانا و منظم",
    ratio: "16:9",
    projectName: "ویدیوی آموزشی جدید",
    icon: BookOpen,
    gradient: "from-[#26181A] via-[#462124] to-[#1B1310]",
    accent: "text-rose-200",
  },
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
      tint: "text-amber-300",
      badge: "AI",
      onClick: () => handleOpenTool("ai"),
    },
    ...(onOpenTadvinBin
      ? [
          {
            id: "tadvinbin",
            label: "تدوین‌بین",
            icon: ScanSearch,
            tint: "text-rose-300",
            badge: "تحلیل",
            onClick: () => onOpenTadvinBin("analyze"),
          },
        ]
      : []),
    {
      id: "shorts",
      label: "شورتز ۹:۱۶",
      icon: Smartphone,
      tint: "text-orange-300",
      onClick: () => {
        setNewProjRatio("9:16");
        setShowNewForm(true);
      },
    },
    {
      id: "long",
      label: "ویدیوی ۱۶:۹",
      icon: Film,
      tint: "text-emerald-300",
      onClick: () => {
        setNewProjRatio("16:9");
        setShowNewForm(true);
      },
    },
    {
      id: "captions",
      label: "زیرنویس خودکار",
      icon: Subtitles,
      tint: "text-amber-200",
      onClick: () => handleOpenTool("subtitles"),
    },
    {
      id: "audio",
      label: "ابزار صوتی",
      icon: Music2,
      tint: "text-yellow-300",
      onClick: () => handleOpenTool("tools", "sfx"),
    },
    {
      id: "removebg",
      label: "حذف بک‌گراند",
      icon: UserCheck,
      tint: "text-teal-300",
      onClick: () => handleOpenTool("facecam"),
    },
    {
      id: "enhance",
      label: "افکت و رنگ",
      icon: Wand2,
      tint: "text-rose-200",
      onClick: () => handleOpenTool("tools", "fx"),
    },
    {
      id: "meme",
      label: "میم و گیف",
      icon: Smile,
      tint: "text-orange-400",
      onClick: () => handleOpenTool("tools", "meme"),
    },
    {
      id: "speed",
      label: "سرعت و رمپ",
      icon: Gauge,
      tint: "text-amber-300",
      onClick: () => handleOpenTool("tools", "speed"),
    },
    {
      id: "multi",
      label: "انتخاب چند فایل",
      icon: Upload,
      tint: "text-emerald-300",
      onClick: () => multiCreateInputRef.current?.click(),
    },
    {
      id: "vault",
      label: "خزانه بک‌آپ",
      icon: FolderArchive,
      tint: "text-amber-400",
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
      className="fixed inset-0 z-50 flex flex-col bg-[#0E0B0A] text-[#FBF4ED] overflow-hidden select-none"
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

      {/* Scrollable Main Area — Warm Espresso-Amber Dark Cinema Canvas */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden pb-28 md:pb-8 bg-[#0E0B0A]">
        {/* Top Warm Atmospheric Gradient Hero fading smoothly into espresso obsidian */}
        <div
          className="relative"
          style={{
            background:
              "radial-gradient(62% 85% at 14% 0%, rgba(234, 88, 12, 0.34), transparent 64%), radial-gradient(56% 80% at 88% 6%, rgba(190, 24, 93, 0.24), transparent 62%), radial-gradient(48% 58% at 50% 18%, rgba(245, 158, 11, 0.22), transparent 68%), linear-gradient(180deg, #2B1710 0%, #1F120E 42%, #130E0C 82%, #0E0B0A 100%)",
          }}
        >
          {/* Header Row */}
          <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-3.5 sm:pt-4 pb-2 flex items-center justify-between gap-2">
            {/* Brand with new warm aperture-play icon */}
            <div className="flex items-center gap-2.5 shrink-0">
              <img
                src="/icon.svg"
                alt="تدوینگر"
                className="w-8 h-8 rounded-xl shadow-[0_4px_16px_rgba(245,158,11,0.3)] ring-1 ring-amber-300/35 shrink-0"
              />
              <span className="text-[15px] font-black tracking-tight text-[#FBF4ED]">
                تدوینگر
              </span>
            </div>

            {/* Desktop Segmented Navigation */}
            <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/[0.07] border border-amber-200/[0.15] backdrop-blur-md">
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
                        ? "bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] shadow-sm"
                        : "text-amber-50/85 hover:bg-white/[0.1]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full ${
                          active
                            ? "bg-black/20 text-[#140D08]"
                            : "bg-white/[0.12] text-amber-100"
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
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-amber-200/[0.18] backdrop-blur-md flex items-center justify-center text-amber-50 cursor-pointer transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
              <PWAInstallButton compact showGuideWhenUnavailable variant="glass" />
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-amber-200/[0.18] backdrop-blur-md text-xs font-semibold text-amber-50 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user ? user.displayName || user.email?.split("@")[0] : "ورود ابری"}
                </span>
              </button>
            </div>
          </header>

          {/* Hero Section + Dual Warm Glass Cards + Recent Projects Strip */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-2.5 sm:pt-3 pb-3 space-y-3">
            {/* Hero Title */}
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-amber-200/80">
                  استودیو ساخت ویدیو
                </p>
                <button
                  type="button"
                  data-testid="home-demo-btn"
                  onClick={() => onStartEditing(false)}
                  className="group inline-flex items-center gap-1.5 text-2xl sm:text-4xl font-black text-[#FBF4ED] tracking-tight cursor-pointer"
                >
                  <span>شروع تدوین</span>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-400/20 group-hover:bg-amber-400/35 border border-amber-300/35 backdrop-blur-md inline-flex items-center justify-center text-amber-200 transition-colors">
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                </button>
              </div>

              {activeProjectId && (
                <button
                  type="button"
                  onClick={() => onStartEditing(false)}
                  className="hidden sm:inline-flex items-center gap-2 h-9 px-4 rounded-full bg-[#241A15] hover:bg-[#31231C] border border-amber-300/30 text-[#FBF4ED] text-xs font-bold shadow-sm cursor-pointer transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-amber-400" />
                  <span>ادامه استودیو</span>
                </button>
              )}
            </div>

            {/* Dual Warm Glassmorphic Action Cards */}
            <div className="grid grid-cols-12 gap-3">
              {/* Primary Card: New Video / Multi-file Picker */}
              <button
                type="button"
                data-testid="home-new-project-btn"
                onClick={() => multiCreateInputRef.current?.click()}
                className="col-span-7 sm:col-span-8 group h-[86px] sm:h-[94px] rounded-2xl bg-gradient-to-br from-amber-500/22 via-orange-600/14 to-[#1E1511]/90 hover:from-amber-500/32 hover:via-orange-600/22 border border-amber-300/35 backdrop-blur-xl shadow-[0_10px_32px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.985]"
              >
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#140D08] flex items-center justify-center shadow-[0_4px_14px_rgba(245,158,11,0.35)] group-hover:scale-105 transition-transform">
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </span>
                <span className="text-sm sm:text-[15px] font-bold text-[#FBF4ED]">
                  ویدیوی جدید
                </span>
              </button>

              {/* Secondary Card: Photo / GIF / Audio Vault */}
              <button
                type="button"
                data-testid="home-photo-vault-btn"
                onClick={() => setActiveTab("vault")}
                className="col-span-5 sm:col-span-4 group h-[86px] sm:h-[94px] rounded-2xl bg-[#1D1512]/88 hover:bg-[#271C17] border border-amber-200/[0.16] backdrop-blur-xl shadow-[0_10px_28px_rgba(0,0,0,0.38)] flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.985]"
              >
                <span className="w-8 h-8 rounded-xl bg-amber-200/[0.14] text-amber-200 border border-amber-200/20 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ImageIcon className="w-4.5 h-4.5" />
                </span>
                <span className="text-sm sm:text-[15px] font-bold text-[#FBF4ED]">
                  عکس و خزانه
                </span>
              </button>
            </div>

            {/* Horizontal Recent Projects Strip */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
              {/* + Blank Project Quick Slot */}
              <button
                type="button"
                data-testid="home-blank-project-btn"
                onClick={() => {
                  setNewProjRatio("16:9");
                  setShowNewForm((v) => !v);
                }}
                className="shrink-0 w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-2xl bg-[#1A1310] hover:bg-[#241A15] border-2 border-dashed border-amber-400/45 flex flex-col items-center justify-center gap-1 text-amber-300 cursor-pointer transition-all shadow-sm"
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
                      isCurrent
                        ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-[#130E0C]"
                        : "ring-1 ring-amber-200/[0.12]"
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
                        <Film className="w-6 h-6 text-amber-100/80" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/80 to-transparent" />
                    <div className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-between text-[9px] text-amber-50 font-semibold">
                      <Scissors className="w-2.5 h-2.5 opacity-90 shrink-0" />
                      <span className="font-mono-num truncate">
                        {formatCompactClock(proj.duration || 0)}
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* Empty placeholder warm frosted squares */}
              {activeProjects.length < 3 &&
                Array.from({ length: 3 - activeProjects.length }).map((_, i) => (
                  <button
                    key={`slot-${i}`}
                    type="button"
                    onClick={() => multiCreateInputRef.current?.click()}
                    aria-label="ساخت پروژه جدید"
                    className="shrink-0 w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-amber-200/[0.1] flex items-center justify-center text-amber-200/35 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4 opacity-70" />
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Main Espresso Dark Content Canvas */}
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-4 space-y-4">
          {/* Inline Create Blank Project Form */}
          {showNewForm && (
            <form
              onSubmit={handleCreateBlankSubmit}
              className="p-4 rounded-2xl bg-[#1A1310] border border-amber-400/30 shadow-lg flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <label className="flex-1 space-y-1">
                <span className="text-[11px] font-bold text-amber-200">نام پروژه جدید</span>
                <input
                  type="text"
                  autoFocus
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="مثلاً: هایلایت فوتبال شب جمعه..."
                  className="w-full h-10 px-3 rounded-xl bg-[#120D0B] border border-amber-200/[0.15] text-sm text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                />
              </label>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-amber-200 block">نسبت تصویر</span>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#120D0B] border border-amber-200/[0.15]">
                  {(["16:9", "9:16", "1:1"] as AspectRatio[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNewProjRatio(r)}
                      className={`px-3 py-1.5 text-[11px] font-mono-num font-bold rounded-lg cursor-pointer transition-colors ${
                        newProjRatio === r
                          ? "bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] shadow-sm"
                          : "text-amber-100/65 hover:bg-white/[0.06]"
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
                  className="h-10 px-5 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  ساخت و ورود
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="h-10 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-amber-200/[0.12] text-xs font-semibold text-amber-100/80 cursor-pointer"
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
                  <h2 className="text-sm font-extrabold text-[#FBF4ED]">ابزارهای سریع استودیو</h2>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#FBF4ED]">
                      {activeTab === "projects" ? "پروژه‌های من" : "خزانه بک‌آپ رسانه‌ها"}
                    </h2>
                    <span className="text-xs text-amber-100/55 flex items-center gap-1.5">
                      {activeTab === "projects" ? (
                        <>
                          <span className="font-mono-num text-amber-300">{activeProjects.length}</span>
                          <span>پروژه</span>
                        </>
                      ) : (
                        <>
                          <span className="font-mono-num text-amber-300">{vaultItems.length}</span>
                          <span>فایل</span>
                          <span className="text-amber-100/25">·</span>
                          <span className="font-mono-num">{formatBytes(vaultTotalBytes)}</span>
                        </>
                      )}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {(searchOpen || activeTab !== "edit") && (
                    <div className="relative flex-1 sm:w-60">
                      <Search className="w-3.5 h-3.5 text-amber-200/45 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeTab === "vault" ? "جستجوی فایل در خزانه..." : "جستجوی پروژه..."
                        }
                        className="w-full h-9 pr-9 pl-3 rounded-xl bg-[#1A1310] border border-amber-200/[0.12] text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  )}

                  {activeTab === "vault" && (
                    <button
                      type="button"
                      onClick={() => vaultUploadInputRef.current?.click()}
                      disabled={importingVault}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] text-xs font-extrabold whitespace-nowrap cursor-pointer shadow-sm disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{importingVault ? "در حال ذخیره..." : "افزودن از گوشی"}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* TAB 1: EDIT HUB — Tools Grid + One-Click Preset Templates */}
          {activeTab === "edit" && (
            <section className="space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-y-2.5 gap-x-2 pt-0.5">
                {studioTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      data-testid={`home-tool-${tool.id}`}
                      onClick={tool.onClick}
                      className="group flex flex-col items-center justify-start gap-2.5 py-2.5 px-1 rounded-2xl hover:bg-[#1B1410] active:bg-[#241A15] cursor-pointer transition-colors"
                    >
                      <div className="relative w-12 h-12 rounded-2xl bg-[#17110E] border border-amber-200/[0.1] flex items-center justify-center group-hover:border-amber-300/30 group-hover:scale-105 transition-all">
                        <Icon className={`w-6 h-6 stroke-[1.75] ${tool.tint}`} />
                        {tool.badge && (
                          <span className="absolute -top-1 -left-1 px-1.5 py-0.5 text-[9px] font-black rounded-full bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] leading-none shadow-sm">
                            {tool.badge}
                          </span>
                        )}
                        {typeof tool.count === "number" && (
                          <span className="font-mono-num absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 text-[9px] font-bold rounded-full bg-[#FBF4ED] text-[#140D08] flex items-center justify-center leading-none">
                            {tool.count}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] sm:text-[13px] font-semibold text-amber-50/90 text-center leading-snug">
                        {tool.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Phase 1 Smart Upgrade: One-Click Preset Templates Strip */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-[#FBF4ED] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>قالب‌های آماده یک‌کلیکی</span>
                  </h2>
                  <span className="text-[11px] text-amber-100/45">
                    شروع سریع با نسبت تصویر مناسب
                  </span>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {QUICK_TEMPLATES.map((tpl) => {
                    const TIcon = tpl.icon;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        data-testid={`home-template-${tpl.id}`}
                        onClick={() =>
                          onCreateProject({
                            name: tpl.projectName,
                            aspectRatio: tpl.ratio,
                            isDemoMode: true,
                          })
                        }
                        className={`group p-3.5 rounded-2xl bg-gradient-to-br ${tpl.gradient} border border-amber-200/[0.14] hover:border-amber-300/40 text-right flex flex-col gap-2 cursor-pointer transition-all active:scale-[0.98] shadow-sm`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-8 h-8 rounded-xl bg-black/25 border border-white/10 flex items-center justify-center ${tpl.accent} group-hover:scale-105 transition-transform`}
                          >
                            <TIcon className="w-4 h-4" />
                          </span>
                          <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/30 text-amber-100/80 border border-white/10">
                            {tpl.ratio}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-xs sm:text-[13px] font-extrabold text-[#FBF4ED]">
                            {tpl.title}
                          </p>
                          <p className="text-[11px] text-amber-100/60 leading-snug">
                            {tpl.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean Subtle Divider + Quick Links for Projects & Trash */}
              <div className="pt-3 border-t border-amber-200/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-amber-100/65">
                  <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {activeProjects.length > 0 ? (
                      <>
                        <span className="font-mono-num font-bold text-[#FBF4ED]">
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
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-100/65 hover:text-[#FBF4ED] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>سطل زباله</span>
                    {trashedProjects.length > 0 && (
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.08] text-amber-200 font-bold">
                        {trashedProjects.length}
                      </span>
                    )}
                  </button>
                  {activeProjects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("projects")}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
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
                <div className="py-14 px-6 rounded-3xl bg-[#16100E] border border-dashed border-amber-200/[0.16] text-center space-y-3">
                  <FolderOpen className="w-10 h-10 text-amber-300/60 mx-auto" />
                  <p className="text-sm font-bold text-[#FBF4ED]">
                    {searchQuery ? "پروژه‌ای با این نام پیدا نشد." : "هنوز پروژه‌ای نساخته‌ای"}
                  </p>
                  <p className="text-xs text-amber-100/55">
                    روی «ویدیوی جدید» بزن تا چند فایل از گوشی انتخاب کنی، یا یک پروژه خالی بساز.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => multiCreateInputRef.current?.click()}
                      className="h-9 px-4 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] text-xs font-extrabold cursor-pointer"
                    >
                      انتخاب فایل‌ها
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewForm(true)}
                      className="h-9 px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-amber-200/[0.15] text-[#FBF4ED] text-xs font-bold cursor-pointer"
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
                        className={`group rounded-2xl overflow-hidden bg-[#18120F] border transition-all shadow-md hover:shadow-xl flex flex-col ${
                          isCurrent
                            ? "border-amber-400/70 ring-1 ring-amber-400/30"
                            : "border-amber-200/[0.1] hover:border-amber-300/30"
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
                              <Film className="w-10 h-10 text-amber-100/45" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                          <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between">
                            {isCurrent ? (
                              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-400 text-[#140D08] shadow">
                                پروژه فعال
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 text-amber-50 backdrop-blur-sm">
                              {proj.aspectRatio || "16:9"}
                            </span>
                          </div>
                          <div className="absolute bottom-2.5 right-3 left-3 flex items-center justify-between gap-2 text-[11px] text-amber-50/95 font-mono-num">
                            <span>{formatCompactClock(proj.duration || 0)}</span>
                            <span className="w-7 h-7 rounded-full bg-[#FBF4ED] text-[#140D08] flex items-center justify-center group-hover:scale-110 transition-transform shadow">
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
                                className="flex-1 h-8 px-2.5 rounded-lg bg-[#110C0A] border border-amber-400/60 text-xs text-[#FBF4ED] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => commitRename(proj.id)}
                                className="w-8 h-8 rounded-lg bg-amber-400 text-[#140D08] flex items-center justify-center cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="w-8 h-8 rounded-lg bg-white/[0.08] text-amber-100/80 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-[#FBF4ED] truncate">
                                {proj.name}
                              </h3>
                              <div className="flex items-center justify-between text-[11px] text-amber-100/50">
                                <span>{formatRelativePersianDate(proj.updatedAt)}</span>
                                <span className="font-mono-num">
                                  {formatBytes(proj.estimatedBytes || 0)}
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200/[0.08]">
                            <button
                              type="button"
                              onClick={() => onOpenProject(proj.id)}
                              className="flex-1 h-9 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-xs font-extrabold text-[#140D08] cursor-pointer transition-colors"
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
                              className="w-9 h-9 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-amber-100/80 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              data-testid={`trash-project-${proj.id}`}
                              onClick={() => onMoveProjectToTrash(proj.id)}
                              title="انتقال به سطل زباله"
                              className="w-9 h-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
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
                          ? "bg-amber-400 text-[#140D08]"
                          : "bg-[#1A1310] border border-amber-200/[0.1] text-amber-100/75 hover:bg-[#241A15]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-amber-100/50">
                  فایل‌های این خزانه در همه پروژه‌های بعدی بدون آپلود دوباره آماده هستند.
                </p>
              </div>

              {visibleVault.length === 0 ? (
                <div className="py-14 px-6 rounded-3xl bg-[#16100E] border border-dashed border-amber-200/[0.16] text-center space-y-3">
                  <FolderArchive className="w-10 h-10 text-amber-400 mx-auto" />
                  <p className="text-sm font-bold text-[#FBF4ED]">
                    خزانه رسانه‌ها خالی است — همین الان چند فایل از گوشی اضافه کن
                  </p>
                  <p className="text-xs text-amber-100/55">
                    می‌توانی همزمان چند فیلم، عکس، گیف (GIF) و فایل صوتی (MP3 / WAV / M4A) انتخاب کنی.
                  </p>
                  <button
                    type="button"
                    onClick={() => vaultUploadInputRef.current?.click()}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] text-xs font-extrabold cursor-pointer shadow-sm"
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
                      className="rounded-2xl bg-[#18120F] border border-amber-200/[0.1] hover:border-amber-300/35 shadow-sm overflow-hidden flex flex-col transition-all"
                    >
                      <div className="relative aspect-square sm:aspect-[4/3] bg-[#120D0B] flex items-center justify-center overflow-hidden">
                        {item.thumbnailDataUrl ? (
                          <img
                            src={item.thumbnailDataUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : item.kind === "audio" ? (
                          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                            <Music2 className="w-6 h-6" />
                          </div>
                        ) : item.kind === "video" ? (
                          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
                            <Video className="w-6 h-6" />
                          </div>
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-orange-500/15 text-orange-300 flex items-center justify-center">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                        {item.durationSec ? (
                          <span className="absolute bottom-1.5 left-1.5 text-[10px] font-mono-num font-bold text-amber-50 bg-black/75 px-1.5 py-0.5 rounded-md">
                            {formatCompactClock(item.durationSec)}
                          </span>
                        ) : null}
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                        <div className="space-y-0.5">
                          <p
                            className="text-xs font-bold text-[#FBF4ED] truncate"
                            title={item.name}
                          >
                            {item.name}
                          </p>
                          <p className="text-[10px] text-amber-100/50 flex items-center gap-1">
                            <span>{getVaultKindLabel(item.kind)}</span>
                            <span className="text-amber-100/25">·</span>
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
                            className="flex-1 h-8 rounded-lg bg-amber-500/18 hover:bg-amber-500/30 text-[11px] font-bold text-amber-200 cursor-pointer transition-colors"
                          >
                            {onAddVaultItemToActiveProject && activeProjectId
                              ? "افزودن به پروژه"
                              : "پروژه جدید"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteVaultItem(item.id)}
                            aria-label={`حذف ${item.name} از خزانه`}
                            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 text-amber-100/55 hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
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
                  <h2 className="text-base sm:text-lg font-extrabold text-[#FBF4ED]">
                    سطل زباله پروژه‌ها
                  </h2>
                  <span className="text-xs text-amber-100/55 flex items-center gap-1">
                    <span className="font-mono-num text-amber-300">{trashedProjects.length}</span>
                    <span>مورد قابل بازگردانی</span>
                  </span>
                </div>
                {trashedProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={onEmptyTrash}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-bold text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>خالی کردن سطل زباله</span>
                  </button>
                )}
              </div>

              {trashedProjects.length === 0 ? (
                <div className="py-14 px-6 rounded-3xl bg-[#16100E] border border-dashed border-amber-200/[0.16] text-center space-y-2">
                  <Trash2 className="w-9 h-9 text-amber-200/40 mx-auto" />
                  <p className="text-sm font-bold text-[#FBF4ED]">سطل زباله خالی است</p>
                  <p className="text-xs text-amber-100/55">
                    پروژه‌های حذف‌شده ابتدا اینجا می‌آیند تا هر وقت خواستی برگردانی.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#18120F] border border-amber-200/[0.1] divide-y divide-amber-200/[0.08] overflow-hidden shadow-sm">
                  {trashedProjects.map((proj) => (
                    <div
                      key={proj.id}
                      data-testid={`trash-row-${proj.id}`}
                      className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="text-sm font-bold text-[#FBF4ED] truncate">{proj.name}</h3>
                        <p className="text-[11px] text-amber-100/50 flex flex-wrap items-center gap-1.5">
                          <span>
                            حذف‌شده {proj.deletedAt ? formatRelativePersianDate(proj.deletedAt) : ""}
                          </span>
                          <span className="text-amber-100/25">·</span>
                          <span className="font-mono-num">
                            {formatBytes(proj.estimatedBytes || 0)}
                          </span>
                          <span className="text-amber-100/25">·</span>
                          <span className="font-mono-num">{proj.aspectRatio}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid={`restore-project-${proj.id}`}
                          onClick={() => onRestoreProject(proj.id)}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-bold text-emerald-200 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>بازگردانی</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-forever-${proj.id}`}
                          onClick={() => onDeleteProjectPermanently(proj.id)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-semibold text-rose-200 cursor-pointer"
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
          <footer className="p-4 rounded-2xl bg-[#16100E] border border-amber-200/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#FBF4ED]">
                  <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                  <span>حافظه دستگاه</span>
                  <span className="text-[10px] font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/25 px-1.5 py-0.5 rounded-md">
                    سقف هدف:{" "}
                    <span dir="ltr" className="font-mono-num inline-block">
                      30 GB
                    </span>
                  </span>
                </span>
                <span className="text-[11px] text-amber-100/60 flex items-center gap-1.5 shrink-0">
                  {storageInfo?.usageBytes != null && storageInfo?.quotaBytes != null ? (
                    <>
                      <span className="font-mono-num font-semibold text-[#FBF4ED]">
                        {formatBytes(storageInfo.usageBytes)}
                      </span>
                      <span className="text-amber-100/35">از</span>
                      <span className="font-mono-num">
                        {formatBytes(storageInfo.quotaBytes)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-amber-100/50">خزانه:</span>
                      <span className="font-mono-num font-semibold text-[#FBF4ED]">
                        {formatBytes(vaultTotalBytes)}
                      </span>
                    </>
                  )}
                </span>
              </div>
              {storageInfo?.quotaBytes ? (
                <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    style={{ width: `${Math.max(1.5, usagePct)}%` }}
                    className={`h-full rounded-full transition-all ${
                      usagePct > 85
                        ? "bg-rose-500"
                        : usagePct > 65
                        ? "bg-orange-500"
                        : "bg-gradient-to-l from-amber-400 to-orange-600"
                    }`}
                  />
                </div>
              ) : null}
              <p className="text-[10px] text-amber-100/45 leading-4">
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
                  className="h-9 px-3 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] text-[11px] font-extrabold whitespace-nowrap cursor-pointer shadow-sm transition-colors"
                >
                  افزایش و تثبیت حافظه
                </button>
              )}
              {proxyDiskBytes > 0 && (
                <button
                  type="button"
                  onClick={onClearProxyCache}
                  className="h-9 px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-amber-200/[0.14] text-[11px] font-bold text-[#FBF4ED] whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 shadow-sm"
                >
                  <span>آزادسازی کش موقت</span>
                  <span className="font-mono-num text-amber-300">
                    ({formatBytes(proxyDiskBytes)})
                  </span>
                </button>
              )}
            </div>
          </footer>
        </main>
      </div>

      {/* Mobile 5-Tab Bottom Navigation Bar — Warm Espresso Glass */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-10 bg-[#140F0D]/95 backdrop-blur-xl border-t border-amber-200/[0.1] shadow-[0_-6px_24px_rgba(0,0,0,0.45)] flex items-center justify-around px-1 pt-1.5"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("edit")}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "edit" ? "text-amber-300" : "text-amber-100/45"
          }`}
        >
          <Scissors className="w-5 h-5" />
          <span>تدوین</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("vault")}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "vault" ? "text-amber-300" : "text-amber-100/45"
          }`}
        >
          <FolderArchive className="w-5 h-5" />
          <span>خزانه</span>
          {vaultItems.length > 0 && (
            <span className="font-mono-num absolute top-1 left-[26%] min-w-[15px] h-[15px] px-1 text-[9px] rounded-full bg-amber-400 text-[#140D08] font-bold flex items-center justify-center leading-none">
              {vaultItems.length}
            </span>
          )}
        </button>

        {/* Center Highlight: Resume Studio */}
        <button
          type="button"
          onClick={() => onStartEditing(false)}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 py-1 min-h-[48px] text-[10px] font-bold text-amber-200 cursor-pointer"
        >
          <span className="w-9 h-7 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] flex items-center justify-center shadow-[0_2px_10px_rgba(245,158,11,0.35)]">
            <Sparkles className="w-4 h-4" />
          </span>
          <span>استودیو</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("projects")}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "projects" ? "text-amber-300" : "text-amber-100/45"
          }`}
        >
          <FolderOpen className="w-5 h-5" />
          <span>پروژه‌ها</span>
          {activeProjects.length > 0 && (
            <span className="font-mono-num absolute top-1 left-[24%] min-w-[15px] h-[15px] px-1 text-[9px] rounded-full bg-[#FBF4ED] text-[#140D08] font-bold flex items-center justify-center leading-none">
              {activeProjects.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("trash")}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === "trash" ? "text-amber-300" : "text-amber-100/45"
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
