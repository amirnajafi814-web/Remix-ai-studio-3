import { useState } from "react";
import { Crosshair, Loader2, RotateCcw, Sparkles } from "lucide-react";
import type {
  CameraTrackingConfig,
  CameraTrackMode,
  ChannelModeId,
  VideoSegment,
} from "../types/editor";
import {
  analyzeVideoCameraTrack,
  createDefaultCameraTrack,
} from "../utils/cameraTracker";

interface CameraTrackPanelProps {
  segment: VideoSegment;
  videoEl: HTMLVideoElement | null;
  isDemoMode: boolean;
  channelMode: ChannelModeId;
  onUpdateSegment: (id: string, patch: Partial<VideoSegment>) => void;
  onSeekTo?: (t: number) => void;
}

const MODE_OPTIONS: Array<{ id: CameraTrackMode; label: string }> = [
  { id: "follow_subject", label: "دنبال کردن سوژه" },
  { id: "auto_reframe", label: "کادربندی خودکار" },
  { id: "lock_zoom", label: "زوم قفل‌شده" },
];

export function CameraTrackPanel({
  segment,
  videoEl,
  isDemoMode,
  channelMode,
  onUpdateSegment,
  onSeekTo,
}: CameraTrackPanelProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);

  const track: CameraTrackingConfig =
    segment.cameraTrack || createDefaultCameraTrack();

  const updateTrack = (patch: Partial<CameraTrackingConfig>) => {
    onUpdateSegment(segment.id, {
      cameraTrack: { ...track, ...patch },
    });
  };

  const handleAnalyze = async () => {
    if (analyzing) return;
    setAnalyzing(true);
    setProgress(5);
    try {
      const kfs = await analyzeVideoCameraTrack({
        segment,
        videoEl,
        isDemoMode,
        channelMode,
        config: { ...track, enabled: true },
        onProgress: setProgress,
      });
      onUpdateSegment(segment.id, {
        cameraTrack: {
          ...track,
          enabled: true,
          keyframes: kfs,
        },
      });
      onSeekTo?.(segment.start + 0.1);
    } finally {
      setAnalyzing(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
          <Crosshair className="w-3.5 h-3.5 text-sky-400" />
          ردیابی دوربین (Camera Track)
        </span>
        <button
          type="button"
          onClick={() => updateTrack({ enabled: !track.enabled })}
          className={`px-2.5 py-1 text-[10px] font-semibold rounded-md border cursor-pointer ${
            track.enabled
              ? "bg-sky-500/20 border-sky-400/50 text-sky-200"
              : "bg-white/[0.06] border-white/[0.1] text-slate-400"
          }`}
        >
          {track.enabled ? "فعال" : "خاموش"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1">
        {MODE_OPTIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => updateTrack({ mode: m.id, enabled: true })}
            className={`py-1.5 px-1 text-[10px] font-medium rounded-md border cursor-pointer text-center ${
              track.mode === m.id
                ? "bg-sky-500/18 border-sky-400/50 text-sky-200"
                : "bg-[#171B24] border-white/[0.08] text-slate-400 hover:text-slate-200"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-[11px]">
        <div className="space-y-1">
          <div className="flex justify-between text-slate-400">
            <span>مرکز افقی</span>
            <span className="font-mono-num text-sky-300">
              {Math.round(track.targetX * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.02}
            value={track.targetX}
            onChange={(e) =>
              updateTrack({ targetX: Number(e.target.value), enabled: true })
            }
            className="w-full studio-slider"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-slate-400">
            <span>مرکز عمودی</span>
            <span className="font-mono-num text-sky-300">
              {Math.round(track.targetY * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.02}
            value={track.targetY}
            onChange={(e) =>
              updateTrack({ targetY: Number(e.target.value), enabled: true })
            }
            className="w-full studio-slider"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-[11px]">
        <div className="space-y-1">
          <div className="flex justify-between text-slate-400">
            <span>زوم دنبال‌کننده</span>
            <span className="font-mono-num text-amber-300">
              {Math.round(track.zoom * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={1.08}
            max={2.1}
            step={0.04}
            value={track.zoom}
            onChange={(e) =>
              updateTrack({ zoom: Number(e.target.value), enabled: true })
            }
            className="w-full studio-slider"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-slate-400">
            <span>نرمی حرکت</span>
            <span className="font-mono-num text-emerald-300">
              {Math.round(track.smoothing * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.05}
            value={track.smoothing}
            onChange={(e) => updateTrack({ smoothing: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={analyzing}
          onClick={() => void handleAnalyze()}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 rounded-lg cursor-pointer disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              تحلیل {progress}%
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              تحلیل و ردیابی خودکار
            </>
          )}
        </button>

        {(track.keyframes.length > 0 || track.enabled) && (
          <button
            type="button"
            onClick={() => onUpdateSegment(segment.id, { cameraTrack: createDefaultCameraTrack() })}
            title="پاک کردن ردیابی"
            className="p-2 text-slate-400 hover:text-slate-100 bg-white/[0.06] rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {track.keyframes.length > 0 && (
        <p className="text-[10px] text-emerald-300/90 leading-5">
          {track.keyframes.length} نقطه ردیابی ثبت شد و هم روی پیش‌نمایش و هم روی خروجی نهایی MP4 اعمال می‌شود.
        </p>
      )}
    </div>
  );
}
