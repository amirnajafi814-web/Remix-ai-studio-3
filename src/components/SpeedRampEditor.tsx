import { useMemo, useRef, useState } from "react";
import { RotateCcw, TrendingUp } from "lucide-react";
import type {
  SpeedRampConfig,
  SpeedRampCurve,
  SpeedRampPresetId,
  VideoSegment,
} from "../types/editor";
import {
  clampPosition,
  clampSpeed,
  createSpeedRampFromPreset,
  evaluateRampPoints,
  getSegmentEffectiveDuration,
  getSegmentSpeedSummary,
  MAX_RAMP_SPEED,
  MIN_RAMP_SPEED,
  normalizeRampPoints,
  SPEED_RAMP_PRESETS,
} from "../utils/speedRamp";
import { formatCompactClock } from "../utils/time";

interface SpeedRampEditorProps {
  segment: VideoSegment;
  onUpdateSegment: (id: string, patch: Partial<VideoSegment>) => void;
  onApplyToAll?: (ramp: SpeedRampConfig | undefined, speed: number) => void;
  compact?: boolean;
}

const SVG_W = 260;
const SVG_H = 112;
const PAD_X = 12;
const PAD_Y = 12;
const PLOT_W = SVG_W - PAD_X * 2;
const PLOT_H = SVG_H - PAD_Y * 2;

function speedToY(speed: number): number {
  const clamped = clampSpeed(speed);
  // Non-linear scale gives slow-mo (0.25..1.0) generous visual resolution
  const norm =
    clamped <= 1
      ? ((clamped - MIN_RAMP_SPEED) / (1 - MIN_RAMP_SPEED)) * 0.42
      : 0.42 + ((clamped - 1) / (MAX_RAMP_SPEED - 1)) * 0.58;
  return PAD_Y + PLOT_H * (1 - norm);
}

function yToSpeed(y: number): number {
  const norm = Math.max(0, Math.min(1, 1 - (y - PAD_Y) / PLOT_H));
  if (norm <= 0.42) {
    return clampSpeed(
      MIN_RAMP_SPEED + (norm / 0.42) * (1 - MIN_RAMP_SPEED)
    );
  }
  return clampSpeed(1 + ((norm - 0.42) / 0.58) * (MAX_RAMP_SPEED - 1));
}

function posToX(pos: number): number {
  return PAD_X + clampPosition(pos) * PLOT_W;
}

function xToPos(x: number): number {
  return clampPosition((x - PAD_X) / PLOT_W);
}

export function SpeedRampEditor({
  segment,
  onUpdateSegment,
  onApplyToAll,
  compact = false,
}: SpeedRampEditorProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  const ramp: SpeedRampConfig = useMemo(() => {
    if (segment.speedRamp?.enabled) {
      return {
        ...segment.speedRamp,
        points: normalizeRampPoints(segment.speedRamp.points),
      };
    }
    const baseSpeed = clampSpeed(segment.speed || 1);
    return {
      enabled: false,
      preset: "none",
      startSpeed: baseSpeed,
      endSpeed: baseSpeed,
      curve: "smooth",
      points: [
        { position: 0, speed: baseSpeed },
        { position: 0.5, speed: baseSpeed },
        { position: 1, speed: baseSpeed },
      ],
    };
  }, [segment.speed, segment.speedRamp]);

  const effectiveDur = useMemo(
    () => getSegmentEffectiveDuration(segment),
    [segment]
  );
  const srcDur = Math.max(0, segment.end - segment.start);
  const summaryLabel = getSegmentSpeedSummary(segment);

  const pathData = useMemo(() => {
    const samples = 48;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const spd = ramp.enabled
        ? evaluateRampPoints(ramp.points, u, ramp.curve)
        : clampSpeed(segment.speed || 1);
      pts.push([posToX(u), speedToY(spd)]);
    }
    const line = pts
      .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ");
    const baseY = speedToY(MIN_RAMP_SPEED);
    const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} ${baseY.toFixed(1)} L ${pts[0][0].toFixed(1)} ${baseY.toFixed(1)} Z`;
    return { line, area };
  }, [ramp, segment.speed]);

  const setRampConfig = (next: SpeedRampConfig) => {
    onUpdateSegment(segment.id, {
      speedRamp: next,
      speed: next.enabled ? next.points[0].speed : clampSpeed(next.startSpeed || 1),
    });
  };

  const handleSelectPreset = (presetId: Exclude<SpeedRampPresetId, "custom">) => {
    if (presetId === "none") {
      onUpdateSegment(segment.id, {
        speed: 1,
        speedRamp: createSpeedRampFromPreset("none", ramp.curve),
      });
      return;
    }
    const next = createSpeedRampFromPreset(presetId, ramp.curve);
    setRampConfig(next);
  };

  const handleCurveToggle = (curve: SpeedRampCurve) => {
    if (!ramp.enabled) return;
    setRampConfig({ ...ramp, curve });
  };

  const handleStartEndSlider = (which: "start" | "end", value: number) => {
    const clamped = clampSpeed(value);
    const nextPoints = normalizeRampPoints(ramp.points).map((p, idx, arr) => {
      if (which === "start" && idx === 0) return { ...p, speed: clamped };
      if (which === "end" && idx === arr.length - 1) return { ...p, speed: clamped };
      return p;
    });
    setRampConfig({
      enabled: true,
      preset: "custom",
      startSpeed: nextPoints[0].speed,
      endSpeed: nextPoints[nextPoints.length - 1].speed,
      curve: ramp.curve,
      points: nextPoints,
    });
  };

  const handlePointMove = (clientX: number, clientY: number, idx: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = ((clientX - rect.left) / rect.width) * SVG_W;
    const svgY = ((clientY - rect.top) / rect.height) * SVG_H;
    const newSpeed = yToSpeed(svgY);

    const pts = [...normalizeRampPoints(ramp.points)];
    let newPos = pts[idx].position;
    if (idx > 0 && idx < pts.length - 1) {
      const minP = pts[idx - 1].position + 0.05;
      const maxP = pts[idx + 1].position - 0.05;
      newPos = Math.max(minP, Math.min(maxP, xToPos(svgX)));
    }
    pts[idx] = { position: Number(newPos.toFixed(3)), speed: newSpeed };

    setRampConfig({
      enabled: true,
      preset: "custom",
      startSpeed: pts[0].speed,
      endSpeed: pts[pts.length - 1].speed,
      curve: ramp.curve,
      points: pts,
    });
  };

  const line1xY = speedToY(1);

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-200 truncate">
            سرعت تدریجی (Speed Ramp)
          </span>
        </div>
        <span className="font-mono-num text-[11px] font-semibold text-amber-400 shrink-0">
          {summaryLabel}
        </span>
      </div>

      {/* Output duration feedback */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 bg-[#0D1016] border border-white/[0.06] rounded-lg px-2.5 py-1.5">
        <span>
          اصلی:{" "}
          <span className="font-mono-num text-slate-300">
            {formatCompactClock(srcDur)}
          </span>
        </span>
        <span aria-hidden="true">←</span>
        <span>
          خروجی:{" "}
          <span className="font-mono-num text-emerald-400">
            {formatCompactClock(effectiveDur)}
          </span>
        </span>
      </div>

      {/* Interactive SVG Curve */}
      <div className="rounded-lg bg-[#0B0E14] border border-white/[0.08] p-2 space-y-1.5">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto block touch-none select-none"
          aria-label="نمودار تغییر سرعت تدریجی"
        >
          {/* Baseline grid */}
          <line
            x1={PAD_X}
            y1={line1xY}
            x2={SVG_W - PAD_X}
            y2={line1xY}
            stroke="rgba(148,163,184,0.28)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <text
            x={PAD_X + 2}
            y={line1xY - 3}
            fill="rgba(148,163,184,0.65)"
            fontSize="8"
            fontFamily="JetBrains Mono, monospace"
          >
            1x
          </text>
          <text
            x={PAD_X + 2}
            y={PAD_Y + 6}
            fill="rgba(148,163,184,0.5)"
            fontSize="8"
            fontFamily="JetBrains Mono, monospace"
          >
            4x
          </text>
          <text
            x={PAD_X + 2}
            y={SVG_H - 4}
            fill="rgba(148,163,184,0.5)"
            fontSize="8"
            fontFamily="JetBrains Mono, monospace"
          >
            0.25x
          </text>

          {/* Shaded fill under curve */}
          <path
            d={pathData.area}
            fill={ramp.enabled ? "rgba(245,158,11,0.16)" : "rgba(148,163,184,0.08)"}
          />
          {/* Speed curve stroke */}
          <path
            d={pathData.line}
            fill="none"
            stroke={ramp.enabled ? "#F59E0B" : "#64748B"}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Draggable control points */}
          {ramp.points.map((pt, idx) => {
            const cx = posToX(pt.position);
            const cy = speedToY(pt.speed);
            const active = draggingIdx === idx;
            return (
              <g key={`${idx}-${pt.position}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={active ? 8 : 6}
                  fill={ramp.enabled ? "#F59E0B" : "#94A3B8"}
                  stroke="#0B0D11"
                  strokeWidth="2"
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    (e.currentTarget as Element).setPointerCapture(e.pointerId);
                    setDraggingIdx(idx);
                    handlePointMove(e.clientX, e.clientY, idx);
                  }}
                  onPointerMove={(e) => {
                    if (draggingIdx !== idx) return;
                    handlePointMove(e.clientX, e.clientY, idx);
                  }}
                  onPointerUp={(e) => {
                    setDraggingIdx(null);
                    try {
                      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                  }}
                />
              </g>
            );
          })}
        </svg>
        <p className="text-[10px] text-slate-500 text-center">
          نقطه‌های طلایی را بالا/پایین بکش تا سرعت در هر لحظه تنظیم شود
        </p>
      </div>

      {/* Presets grid */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300 font-medium">مدل‌های آماده</span>
          {ramp.enabled && (
            <button
              type="button"
              onClick={() => handleSelectPreset("none")}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-amber-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              بازنشانی 1x
            </button>
          )}
        </div>
        <div className={`grid gap-1.5 ${compact ? "grid-cols-2" : "grid-cols-2"}`}>
          {SPEED_RAMP_PRESETS.map((preset) => {
            const active =
              (preset.id === "none" && !ramp.enabled) ||
              (ramp.enabled && ramp.preset === preset.id);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`px-2 py-1.5 rounded-lg border text-right transition-colors cursor-pointer ${
                  active
                    ? "bg-amber-500/18 border-amber-500/60 text-amber-200"
                    : "bg-[#171B24] border-white/[0.07] text-slate-300 hover:border-white/20"
                }`}
              >
                <div className="text-[11px] font-semibold truncate">{preset.name}</div>
                {!compact && (
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    {preset.shortDesc}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fine sliders: Constant speed OR Ramp curve + start/end */}
      {!ramp.enabled ? (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <label className="text-slate-300">سرعت ثابت پخش</label>
            <span className="font-mono-num text-amber-400">
              {(segment.speed || 1).toFixed(2)}x
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={2.5}
            step={0.25}
            value={Math.min(2.5, Math.max(0.5, segment.speed || 1))}
            onChange={(e) =>
              onUpdateSegment(segment.id, {
                speed: Number(e.target.value),
                speedRamp: createSpeedRampFromPreset("none", ramp.curve),
              })
            }
            className="w-full studio-slider"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono-num">
            <span>0.5x</span>
            <span>1x</span>
            <span>1.5x</span>
            <span>2.5x</span>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 pt-1 border-t border-white/[0.07]">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300">نوع منحنی</span>
            <div className="flex items-center gap-1 bg-[#0D1016] p-0.5 rounded-md border border-white/[0.07]">
              {(
                [
                  { id: "smooth", label: "نرم سینمایی" },
                  { id: "linear", label: "خطی" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCurveToggle(c.id)}
                  className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer ${
                    ramp.curve === c.id
                      ? "bg-amber-500 text-[#0B0D11] font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">سرعت شروع بخش</label>
              <span className="font-mono-num text-amber-300">
                {ramp.points[0].speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={MIN_RAMP_SPEED}
              max={MAX_RAMP_SPEED}
              step={0.05}
              value={ramp.points[0].speed}
              onChange={(e) => handleStartEndSlider("start", Number(e.target.value))}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <label className="text-slate-300">سرعت پایان بخش</label>
              <span className="font-mono-num text-amber-300">
                {ramp.points[ramp.points.length - 1].speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={MIN_RAMP_SPEED}
              max={MAX_RAMP_SPEED}
              step={0.05}
              value={ramp.points[ramp.points.length - 1].speed}
              onChange={(e) => handleStartEndSlider("end", Number(e.target.value))}
              className="w-full studio-slider"
            />
          </div>
        </div>
      )}

      {onApplyToAll && (
        <button
          type="button"
          onClick={() =>
            onApplyToAll(
              ramp.enabled ? ramp : undefined,
              clampSpeed(segment.speed || 1)
            )
          }
          className="w-full py-2 text-[11px] font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/18 border border-amber-500/25 rounded-lg cursor-pointer transition-colors"
        >
          اعمال این تنظیم سرعت به همه بخش‌ها
        </button>
      )}
    </div>
  );
}
