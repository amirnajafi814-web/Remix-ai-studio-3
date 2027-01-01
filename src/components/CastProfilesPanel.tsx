import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wand2,
} from "lucide-react";
import { copyTextSafely } from "../lib/clipboard";
import { postAiJson } from "../utils/aiClient";
import {
  buildOfflineCastProfile,
  createEmptyPerson,
  enrichPromptWithCast,
  sanitizeCastProfileGroup,
  type CastProfileGroup,
  type CastPromptPurpose,
  type PersonProfile,
} from "../utils/castProfiles";
import { isOfflineOrQuotaError } from "../utils/offlineAiEngine";

interface CastProfilesPanelProps {
  groups: CastProfileGroup[];
  activeGroupId: string | null;
  activePersonIds: string[];
  compact?: boolean;
  onAddOrUpdateGroup: (group: CastProfileGroup, activate?: boolean) => void;
  onDeleteGroup: (groupId: string) => void;
  onSelectActive: (groupId: string | null, personIds: string[]) => void;
  onSendPromptToEditor?: (prompt: string) => void;
  onSendToGuide?: (prompt: string, sourceUrl?: string, title?: string) => void;
  onNotify?: (msg: string) => void;
}

const BASIS_LABELS: Record<CastProfileGroup["analysisBasis"], string> = {
  video_direct: "بررسی مستقیم ویدیو",
  metadata_and_notes: "اطلاعات لینک + توضیحات",
  manual_notes: "توضیحات دستی / آفلاین",
};

export function CastProfilesPanel({
  groups,
  activeGroupId,
  activePersonIds,
  compact = false,
  onAddOrUpdateGroup,
  onDeleteGroup,
  onSelectActive,
  onSendPromptToEditor,
  onSendToGuide,
  onNotify,
}: CastProfilesPanelProps) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [viewingGroupId, setViewingGroupId] = useState<string | null>(
    activeGroupId ?? groups[0]?.id ?? null
  );
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);

  // Prompt enhancer state
  const [rawPrompt, setRawPrompt] = useState("");
  const [purpose, setPurpose] = useState<CastPromptPurpose>("both");
  const [copiedEnhanced, setCopiedEnhanced] = useState(false);

  const currentGroup = useMemo(
    () =>
      groups.find((g) => g.id === viewingGroupId) ??
      groups.find((g) => g.id === activeGroupId) ??
      groups[0] ??
      null,
    [groups, viewingGroupId, activeGroupId]
  );

  const effectiveSelectedIds = useMemo(() => {
    if (!currentGroup) return [];
    if (currentGroup.id === activeGroupId && activePersonIds.length > 0) {
      const valid = activePersonIds.filter((id) =>
        currentGroup.people.some((p) => p.id === id)
      );
      if (valid.length > 0) return valid;
    }
    return currentGroup.activePersonIds.length > 0
      ? currentGroup.activePersonIds
      : currentGroup.people.map((p) => p.id);
  }, [currentGroup, activeGroupId, activePersonIds]);

  const enhancedPrompt = useMemo(
    () =>
      enrichPromptWithCast(rawPrompt, currentGroup, {
        selectedPersonIds: effectiveSelectedIds,
        purpose,
      }),
    [rawPrompt, currentGroup, effectiveSelectedIds, purpose]
  );

  async function handleAnalyzePeople() {
    if (!url.trim() && !notes.trim()) {
      setError("لطفاً لینک ویدیو/کانال (از هر پلتفرمی) یا توضیحی درباره افراد وارد کنید.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await postAiJson<{ castGroup?: CastProfileGroup }>(
        "/api/tadvinbin/analyze-people",
        {
          url: url.trim(),
          title: title.trim(),
          notes: notes.trim(),
        },
        { timeoutMs: 85_000, contextLabel: "شناخت افراد" }
      );
      if (!data.castGroup) throw new Error("پروفایل افراد دریافت نشد.");
      const clean = sanitizeCastProfileGroup(data.castGroup);
      onAddOrUpdateGroup(clean, true);
      setViewingGroupId(clean.id);
      setUrl("");
      setTitle("");
      setNotes("");
      onNotify?.(`شناخت ${clean.people.length} نفر ذخیره و برای استودیو و تدوین‌بین فعال شد.`);
    } catch (err) {
      if (isOfflineOrQuotaError(err)) {
        const fallback = buildOfflineCastProfile({
          sourceUrl: url.trim(),
          title: title.trim(),
          notes: notes.trim(),
        });
        onAddOrUpdateGroup(fallback, true);
        setViewingGroupId(fallback.id);
        setError(null);
        onNotify?.("پروفایل اولیه افراد به‌صورت آفلاین ساخته و فعال شد.");
      } else {
        setError(err instanceof Error ? err.message : "خطا در تحلیل افراد.");
      }
    } finally {
      setLoading(false);
    }
  }

  function togglePersonSelection(group: CastProfileGroup, personId: string) {
    const base =
      group.id === activeGroupId && activePersonIds.length > 0
        ? activePersonIds
        : group.activePersonIds;
    const set = new Set(base);
    if (set.has(personId)) {
      if (set.size === 1) return; // keep at least one person selected
      set.delete(personId);
    } else {
      set.add(personId);
    }
    const nextIds = Array.from(set);
    const updated: CastProfileGroup = {
      ...group,
      activePersonIds: nextIds,
      updatedAt: new Date().toISOString(),
    };
    onAddOrUpdateGroup(updated, true);
    onSelectActive(group.id, nextIds);
  }

  function updatePersonField(
    group: CastProfileGroup,
    personId: string,
    patch: Partial<PersonProfile>
  ) {
    const updated: CastProfileGroup = {
      ...group,
      people: group.people.map((p) => (p.id === personId ? { ...p, ...patch } : p)),
      updatedAt: new Date().toISOString(),
    };
    onAddOrUpdateGroup(updated, group.id === activeGroupId);
  }

  function addManualPerson(group: CastProfileGroup) {
    const newPerson = createEmptyPerson(group.people.length + 1);
    const updated: CastProfileGroup = {
      ...group,
      people: [...group.people, newPerson],
      activePersonIds: [...group.activePersonIds, newPerson.id],
      updatedAt: new Date().toISOString(),
    };
    onAddOrUpdateGroup(updated, group.id === activeGroupId);
    setEditingPersonId(newPerson.id);
    onNotify?.("فرد جدید به این گروه اضافه شد.");
  }

  function deletePerson(group: CastProfileGroup, personId: string) {
    if (group.people.length <= 1) return;
    const nextPeople = group.people.filter((p) => p.id !== personId);
    const nextActive = group.activePersonIds.filter((id) => id !== personId);
    const safeActive = nextActive.length > 0 ? nextActive : [nextPeople[0].id];
    const updated: CastProfileGroup = {
      ...group,
      people: nextPeople,
      activePersonIds: safeActive,
      updatedAt: new Date().toISOString(),
    };
    onAddOrUpdateGroup(updated, group.id === activeGroupId);
    if (group.id === activeGroupId) onSelectActive(group.id, safeActive);
  }

  return (
    <div
      data-testid="cast-profiles-panel"
      className={compact ? "space-y-3" : "space-y-5"}
    >
      {/* Analyzer Form */}
      <section className="rounded-xl border border-amber-400/20 bg-[#1A1310] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#FBF4ED] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-400 shrink-0" />
              شناخت افراد و خصوصیات رفتاری و اخلاقی
            </h3>
            <p className="text-[11px] text-amber-100/60 mt-0.5 leading-5">
              لینک ویدیو یا کانال را از هر پلتفرمی (یوتیوب، اینستاگرام، تیک‌تاک، آپارات و...) بفرست تا تمام افراد حاضر شناخته شوند و پرامپت‌های ضبط و ادیت دقیقاً برای خودشان ساخته شود.
            </p>
          </div>
          {activeGroupId && (
            <button
              type="button"
              onClick={() => onSelectActive(null, [])}
              className="px-2.5 py-1 text-[10px] font-semibold rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-amber-100/75 cursor-pointer"
            >
              غیرفعال کردن پروفایل فعال
            </button>
          )}
        </div>

        <div className={`grid gap-2 ${compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}>
          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-amber-300/70 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              dir="ltr"
              data-testid="cast-url-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... / instagram / tiktok / aparat"
              className="w-full rounded-lg border border-white/[0.12] bg-[#0E0B0A] pr-8 pl-2.5 py-2 text-xs text-white font-mono focus:border-amber-400 focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="نام گروه یا کانال (مثلاً: کانال یوتیوب ما)"
            className="w-full rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <textarea
          rows={compact ? 3 : 4}
          data-testid="cast-notes-input"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="اختیاری: اسم افراد، خصوصیات اخلاقی یا روحیه‌شان را بنویس (مثلاً: نام: امیر — شوخ و پرانرژی، نام: رضا — آرام و منطقی، فضای محترمانه و خانوادگی)..."
          className="w-full rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-2.5 py-2 text-xs leading-5 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none resize-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="cast-analyze-btn"
            disabled={loading}
            onClick={() => void handleAnalyzePeople()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-[#140D08] disabled:opacity-50 cursor-pointer studio-tool-btn"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                در حال شناخت افراد...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                تحلیل افراد از این لینک
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const blank = sanitizeCastProfileGroup({
                title: title.trim() || `گروه دستی ${groups.length + 1}`,
                sourceUrl: url.trim() || undefined,
                summary: "گروه دستی برای مدیریت ویژگی‌های رفتاری و اخلاقی افراد.",
                groupDynamics: "",
                analysisBasis: "manual_notes",
                accessNote: "ثبت‌شده به‌صورت دستی.",
                people: [createEmptyPerson(1), createEmptyPerson(2)],
              });
              onAddOrUpdateGroup(blank, true);
              setViewingGroupId(blank.id);
              setTitle("");
              setUrl("");
              setNotes("");
              onNotify?.("گروه دستی دونفره ساخته شد.");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-amber-100 cursor-pointer studio-tool-btn"
          >
            <UserPlus className="w-3.5 h-3.5" />
            ساخت دستی گروه
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}
      </section>

      {/* Saved Groups Strip */}
      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {groups.map((g) => {
            const isViewing = currentGroup?.id === g.id;
            const isActive = activeGroupId === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setViewingGroupId(g.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer studio-tool-btn ${
                  isViewing
                    ? "bg-amber-500/20 border-amber-400/60 text-amber-100"
                    : "bg-[#1A1310] border-white/[0.09] text-slate-300 hover:border-white/25"
                }`}
              >
                {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                <span className="max-w-[160px] truncate">{g.title}</span>
                <span className="text-[10px] font-mono-num text-amber-200/70">
                  ({g.people.length})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Group Details & Multiple People Cards */}
      {currentGroup && (
        <section className="rounded-xl border border-white/[0.09] bg-[#16100E] p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-white">{currentGroup.title}</h4>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[10px] font-semibold text-amber-200">
                  {currentGroup.platformLabel}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] text-slate-300">
                  {BASIS_LABELS[currentGroup.analysisBasis]}
                </span>
              </div>
              <p className="text-[11px] leading-5 text-slate-300">{currentGroup.summary}</p>
              {currentGroup.groupDynamics && (
                <p className="text-[11px] leading-5 text-amber-200/85">
                  شیمی و تعامل گروه: {currentGroup.groupDynamics}
                </p>
              )}
              {currentGroup.accessNote && (
                <p className="text-[10px] text-slate-400">{currentGroup.accessNote}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="cast-activate-group-btn"
                onClick={() => {
                  onSelectActive(currentGroup.id, effectiveSelectedIds);
                  onNotify?.(`پروفایل «${currentGroup.title}» برای تدوین‌بین و تدوینگر فعال شد.`);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer studio-tool-btn ${
                  activeGroupId === currentGroup.id
                    ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/35 hover:bg-amber-500/30"
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {activeGroupId === currentGroup.id ? "فعال در کل برنامه" : "فعال‌سازی برای پرامپت‌ها"}
              </button>
              <button
                type="button"
                onClick={() => addManualPerson(currentGroup)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/[0.07] hover:bg-white/[0.13] text-slate-100 cursor-pointer studio-tool-btn"
              >
                <Plus className="w-3.5 h-3.5" />
                افزودن فرد
              </button>
              <button
                type="button"
                onClick={() => onDeleteGroup(currentGroup.id)}
                title="حذف این گروه"
                className="p-1.5 rounded-lg bg-red-500/12 hover:bg-red-500/25 text-red-300 cursor-pointer studio-tool-btn"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className={`grid gap-2.5 ${compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}>
            {currentGroup.people.map((person) => {
              const isSelected = effectiveSelectedIds.includes(person.id);
              const isEditing = editingPersonId === person.id;
              return (
                <div
                  key={person.id}
                  data-testid={`cast-person-card-${person.id}`}
                  className={`rounded-xl border p-3 space-y-2 transition-colors ${
                    isSelected
                      ? "bg-[#211713] border-amber-400/45"
                      : "bg-[#120D0B] border-white/[0.07] opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => togglePersonSelection(currentGroup, person.id)}
                      className="flex items-center gap-2 text-right min-w-0 cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "bg-amber-400 border-amber-300 text-[#140D08]"
                            : "border-white/25"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{person.name}</div>
                        <div className="text-[10px] text-amber-300/85 truncate">{person.role}</div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingPersonId(isEditing ? null : person.id)}
                        title="ویرایش ویژگی‌ها"
                        className="p-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {currentGroup.people.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deletePerson(currentGroup, person.id)}
                          title="حذف این فرد"
                          className="p-1 rounded bg-red-500/10 hover:bg-red-500/25 text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {person.personalityTraits.length > 0 && !isEditing && (
                    <div className="flex flex-wrap gap-1">
                      {person.personalityTraits.map((tr) => (
                        <span
                          key={tr}
                          className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-400/20 text-[10px] text-amber-100"
                        >
                          {tr}
                        </span>
                      ))}
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={person.name}
                          onChange={(e) => updatePersonField(currentGroup, person.id, { name: e.target.value })}
                          placeholder="نام"
                          className="rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                        />
                        <input
                          value={person.role}
                          onChange={(e) => updatePersonField(currentGroup, person.id, { role: e.target.value })}
                          placeholder="نقش"
                          className="rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                        />
                      </div>
                      <input
                        value={person.personalityTraits.join("، ")}
                        onChange={(e) =>
                          updatePersonField(currentGroup, person.id, {
                            personalityTraits: e.target.value
                              .split(/[،,]+/)
                              .map((x) => x.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="ویژگی‌ها با ویرگول (شوخ، آرام، ...)"
                        className="w-full rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                      />
                      <textarea
                        rows={2}
                        value={person.behavioralStyle}
                        onChange={(e) => updatePersonField(currentGroup, person.id, { behavioralStyle: e.target.value })}
                        placeholder="خصوصیات رفتاری..."
                        className="w-full rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                      />
                      <textarea
                        rows={2}
                        value={person.moralAndValues}
                        onChange={(e) => updatePersonField(currentGroup, person.id, { moralAndValues: e.target.value })}
                        placeholder="خصوصیات اخلاقی و ارزش‌ها..."
                        className="w-full rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                      />
                      <textarea
                        rows={2}
                        value={person.recordingTips}
                        onChange={(e) => updatePersonField(currentGroup, person.id, { recordingTips: e.target.value })}
                        placeholder="پیشنهاد برای ضبط و اجرا..."
                        className="w-full rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                      />
                      <textarea
                        rows={2}
                        value={person.editingNotes}
                        onChange={(e) => updatePersonField(currentGroup, person.id, { editingNotes: e.target.value })}
                        placeholder="پیشنهاد برای ادیت و تدوین..."
                        className="w-full rounded bg-[#0E0B0A] border border-white/[0.12] px-2 py-1 text-white"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1 text-[10.5px] leading-4 text-slate-300">
                      {person.behavioralStyle && (
                        <p><strong className="text-amber-200/90">رفتار:</strong> {person.behavioralStyle}</p>
                      )}
                      {person.moralAndValues && (
                        <p><strong className="text-emerald-300/90">اخلاق و ارزش‌ها:</strong> {person.moralAndValues}</p>
                      )}
                      {person.speakingStyle && (
                        <p><strong className="text-sky-300/90">بیان:</strong> {person.speakingStyle}</p>
                      )}
                      {person.humorAndTriggers && (
                        <p><strong className="text-pink-300/90">شوخی و واکنش:</strong> {person.humorAndTriggers}</p>
                      )}
                      {person.recordingTips && (
                        <p><strong className="text-amber-300/90">توصیه ضبط:</strong> {person.recordingTips}</p>
                      )}
                      {person.editingNotes && (
                        <p><strong className="text-indigo-300/90">توصیه ادیت:</strong> {person.editingNotes}</p>
                      )}
                      {person.avoidNotes && (
                        <p className="text-rose-200/80"><strong>پرهیز از:</strong> {person.avoidNotes}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Prompt Enhancer based on Selected People */}
      {currentGroup && (
        <section className="rounded-xl border border-indigo-400/25 bg-[#151320] p-3 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-indigo-100 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-indigo-300" />
              ساخت پرامپت شخصی‌سازی‌شده با شناخت افراد ({effectiveSelectedIds.length} نفر انتخاب‌شده)
            </h4>
            <div className="inline-flex rounded-lg bg-[#0E0B0A] p-0.5 border border-white/[0.08] text-[10px]">
              {(
                [
                  { id: "filming", label: "ضبط و اجرا" },
                  { id: "editing", label: "ادیت و تدوین" },
                  { id: "both", label: "هر دو" },
                ] as Array<{ id: CastPromptPurpose; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPurpose(opt.id)}
                  className={`px-2 py-1 rounded font-semibold cursor-pointer ${
                    purpose === opt.id ? "bg-indigo-500 text-white" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            data-testid="cast-raw-prompt-input"
            value={rawPrompt}
            onChange={(e) => setRawPrompt(e.target.value)}
            placeholder="مثلاً: یک چالش دونفره پرهیجان درباره تست غذا بسازیم و تدوینش تند و شاد باشه..."
            className="w-full rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-2.5 py-2 text-xs leading-5 text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none resize-none"
          />

          {rawPrompt.trim() && (
            <div className="space-y-2">
              <div className="rounded-lg border border-indigo-400/25 bg-[#0E0B0A] p-2.5 text-[11px] leading-5 text-slate-200 whitespace-pre-wrap max-h-44 overflow-y-auto">
                {enhancedPrompt}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafely(enhancedPrompt).then(() => {
                      setCopiedEnhanced(true);
                      window.setTimeout(() => setCopiedEnhanced(false), 1800);
                      onNotify?.("پرامپت شخصی‌سازی‌شده کپی شد.");
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white cursor-pointer"
                >
                  {copiedEnhanced ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedEnhanced ? "کپی شد" : "کپی پرامپت"}
                </button>
                {onSendPromptToEditor && (
                  <button
                    type="button"
                    data-testid="cast-send-editor-btn"
                    onClick={() => onSendPromptToEditor(enhancedPrompt)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-[#140D08] cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    ارسال به هوش مصنوعی تدوینگر
                  </button>
                )}
                {onSendToGuide && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToGuide(enhancedPrompt, currentGroup.sourceUrl, currentGroup.title)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    ساخت راهنمای ضبط در تدوین‌بین
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
