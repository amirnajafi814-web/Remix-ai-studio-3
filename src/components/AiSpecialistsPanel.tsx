import { useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Loader2,
  Music2,
  Search,
  Send,
  Sparkles,
  Type,
  Volume2,
} from "lucide-react";
import { copyTextSafely } from "../lib/clipboard";
import { postAiJson } from "../utils/aiClient";
import {
  SPECIALIST_AGENTS,
  buildOfflineSpecialistResult,
  getSpecialistAgentMeta,
  type SpecialistAgentId,
  type SpecialistResult,
  type SpecialistSoundCue,
} from "../utils/aiSpecialists";
import { isOfflineOrQuotaError } from "../utils/offlineAiEngine";
import type { ChannelModeId, VideoSegment } from "../types/editor";

interface AiSpecialistsPanelProps {
  projectName: string;
  duration: number;
  channelMode: ChannelModeId;
  segments?: VideoSegment[];
  castContext?: string;
  onUsePrompt?: (prompt: string) => void;
  onApplySoundCues?: (cues: SpecialistSoundCue[]) => void;
}

const AGENT_ICONS: Record<SpecialistAgentId, typeof Sparkles> = {
  title_thumbnail: Type,
  script_caption: FileText,
  seo_chapters: Search,
  sound_pacing: Music2,
};

export function AiSpecialistsPanel({
  projectName,
  duration,
  channelMode,
  segments = [],
  castContext = "",
  onUsePrompt,
  onApplySoundCues,
}: AiSpecialistsPanelProps) {
  const [agent, setAgent] = useState<SpecialistAgentId>("title_thumbnail");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Partial<Record<SpecialistAgentId, SpecialistResult>>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const meta = getSpecialistAgentMeta(agent);
  const currentResult = results[agent] ?? null;

  async function runAgent() {
    if (loading) return;
    setLoading(true);
    try {
      const data = await postAiJson<{ result?: SpecialistResult }>(
        "/api/ai-specialist",
        {
          agent,
          projectName,
          duration,
          channelMode,
          prompt: prompt.trim(),
          castContext,
          segments: segments.slice(0, 24).map((s) => ({
            start: s.start,
            end: s.end,
            label: s.label,
            keep: s.keep,
          })),
        },
        { timeoutMs: 65_000, contextLabel: meta.title }
      );
      if (!data.result) throw new Error("پاسخ معتبری دریافت نشد.");
      setResults((prev) => ({ ...prev, [agent]: data.result }));
    } catch (err) {
      if (isOfflineOrQuotaError(err)) {
        const offline = buildOfflineSpecialistResult({
          agent,
          projectName,
          duration,
          userPrompt: prompt.trim(),
          hasCastContext: Boolean(castContext),
        });
        setResults((prev) => ({ ...prev, [agent]: offline }));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      data-testid="ai-specialists-panel"
      className="p-3 rounded-xl bg-[#18120F] border border-amber-400/25 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>تیم ۴ دستیار تخصصی هوش مصنوعی</span>
        </div>
        {castContext && (
          <span className="text-[10px] text-emerald-300 font-semibold">
            متصل به شناخت افراد ✓
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {SPECIALIST_AGENTS.map((a) => {
          const Icon = AGENT_ICONS[a.id];
          const active = a.id === agent;
          return (
            <button
              key={a.id}
              type="button"
              data-testid={`specialist-tab-${a.id}`}
              onClick={() => setAgent(a.id)}
              className={`inline-flex items-center justify-center gap-1 min-h-[34px] px-1.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer studio-tool-btn whitespace-nowrap ${
                active
                  ? a.accentClass
                  : "bg-[#231A15] border-white/[0.08] text-slate-300 hover:border-white/25"
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span className="truncate">{a.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[10.5px] leading-4 text-slate-400">{meta.subtitle}</p>

      <textarea
        rows={2}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder={meta.placeholder}
        className="w-full rounded-lg border border-white/[0.1] bg-[#0E0B0A] px-2.5 py-1.5 text-[11px] leading-5 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none resize-none"
      />

      <button
        type="button"
        data-testid="specialist-run-btn"
        disabled={loading}
        onClick={() => void runAgent()}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-bold rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 disabled:opacity-50 cursor-pointer studio-tool-btn"
      >
        {loading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            در حال اجرای {meta.shortLabel}...
          </>
        ) : (
          <>
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            اجرای {meta.title}
          </>
        )}
      </button>

      {currentResult && (
        <div className="space-y-2 pt-2 border-t border-white/[0.08] studio-panel-enter">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-white">{currentResult.title}</span>
            {currentResult.generatedOffline && (
              <span className="text-[10px] text-amber-300">محلی / آفلاین</span>
            )}
          </div>
          <p className="text-[10.5px] leading-4 text-slate-300">{currentResult.summary}</p>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pl-0.5">
            {currentResult.items.map((item, idx) => (
              <div
                key={`${item.heading}-${idx}`}
                className="rounded-lg bg-[#120D0B] border border-white/[0.08] p-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10.5px] font-bold text-amber-200">{item.heading}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void copyTextSafely(`${item.heading}\n${item.body}`).then(() => {
                        setCopiedIdx(idx);
                        window.setTimeout(() => setCopiedIdx(null), 1400);
                      });
                    }}
                    className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                    title="کپی"
                  >
                    {copiedIdx === idx ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
                <p className="text-[10.5px] leading-4 text-slate-200 whitespace-pre-wrap">
                  {item.body}
                </p>
              </div>
            ))}
          </div>

          {currentResult.soundCues && currentResult.soundCues.length > 0 && onApplySoundCues && (
            <button
              type="button"
              data-testid="specialist-apply-sfx-btn"
              onClick={() => onApplySoundCues(currentResult.soundCues!)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-bold rounded-lg bg-fuchsia-600/25 hover:bg-fuchsia-600/35 border border-fuchsia-400/40 text-fuchsia-100 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              اعمال {currentResult.soundCues.length} افکت صوتی روی تایم‌لاین
            </button>
          )}

          {currentResult.readyPrompt && onUsePrompt && (
            <button
              type="button"
              onClick={() => onUsePrompt(currentResult.readyPrompt!)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              انتقال پرامپت پیشنهادی به کادر دستور تدوین
            </button>
          )}
        </div>
      )}
    </div>
  );
}
