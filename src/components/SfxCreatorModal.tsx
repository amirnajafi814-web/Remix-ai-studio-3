import { useState } from "react";
import { Download, Play, Plus, Save, Sparkles, X } from "lucide-react";
import { renderSynthSfxToWavBlob, sfxEngine } from "../audio/sfxEngine";
import type { CustomSynthSfxSpec } from "../types/editor";

interface SfxCreatorModalProps {
  open: boolean;
  onClose: () => void;
  onSaveSpec: (spec: CustomSynthSfxSpec) => void;
  onAddSpecToTimeline: (spec: CustomSynthSfxSpec) => void;
}

export function SfxCreatorModal({
  open,
  onClose,
  onSaveSpec,
  onAddSpecToTimeline,
}: SfxCreatorModalProps) {
  const [name, setName] = useState("افکت صوتی سفارشی من");
  const [waveform, setWaveform] = useState<CustomSynthSfxSpec["waveform"]>("triangle");
  const [startFreq, setStartFreq] = useState(520);
  const [endFreq, setEndFreq] = useState(140);
  const [duration, setDuration] = useState(0.45);
  const [noiseMix, setNoiseMix] = useState(0.2);
  const [filterFreq, setFilterFreq] = useState(2400);
  const [repeatCount, setRepeatCount] = useState(1);
  const [exporting, setExporting] = useState(false);

  if (!open) return null;

  const makeSpec = (): CustomSynthSfxSpec => ({
    id: `synth-${Date.now()}`,
    name: name.trim() || "صدای سفارشی",
    waveform,
    startFreq,
    endFreq,
    duration,
    noiseMix,
    filterFreq,
    repeatCount,
    createdAt: Date.now(),
  });

  const handleDownloadWav = async () => {
    setExporting(true);
    try {
      const spec = makeSpec();
      const blob = await renderSynthSfxToWavBlob(spec);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${spec.name.replace(/\s+/g, "_")}.wav`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11141B] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100">سازنده افکت صوتی جدید</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="space-y-1">
            <label className="text-xs text-slate-300">نام افکت صوتی</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#171B24] border border-white/[0.08] rounded-lg text-slate-100"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-300">شکل موج (Waveform)</label>
            <div className="grid grid-cols-4 gap-1.5">
              {(["sine", "triangle", "sawtooth", "square"] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWaveform(w)}
                  className={`py-1.5 rounded-lg text-[10px] font-mono-num border cursor-pointer ${
                    waveform === w
                      ? "bg-amber-500/20 border-amber-500/60 text-amber-200"
                      : "bg-[#171B24] border-white/[0.08] text-slate-400"
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Range label="فرکانس شروع" val={startFreq} min={50} max={2000} step={10} unit="Hz" onChange={setStartFreq} />
            <Range label="فرکانس پایان" val={endFreq} min={30} max={2500} step={10} unit="Hz" onChange={setEndFreq} />
            <Range label="مدت زمان" val={duration} min={0.1} max={3.0} step={0.05} unit="s" onChange={setDuration} />
            <Range label="تکرار ضربه" val={repeatCount} min={1} max={4} step={1} unit="×" onChange={setRepeatCount} />
            <Range label="میکس نویز" val={noiseMix} min={0} max={1} step={0.05} unit="" onChange={setNoiseMix} />
            <Range label="فیلتر فرکانس" val={filterFreq} min={250} max={8000} step={50} unit="Hz" onChange={setFilterFreq} />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={() => sfxEngine.play("synth", 0.9, 1, undefined, makeSpec())}
              className="py-2 rounded-lg text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              پیش‌شنیدن
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleDownloadWav()}
              className="py-2 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? "در حال ساخت..." : "دانلود WAV"}
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveSpec(makeSpec());
                onClose();
              }}
              className="py-2 rounded-lg text-xs font-semibold bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              ذخیره در کتابخانه
            </button>
            <button
              type="button"
              onClick={() => {
                const sp = makeSpec();
                onSaveSpec(sp);
                onAddSpecToTimeline(sp);
                onClose();
              }}
              className="py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              افزودن به تایم‌لاین
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Range({
  label,
  val,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  val: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono-num text-amber-300">
          {Number.isInteger(step) ? val : val.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={val}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full studio-slider"
      />
    </div>
  );
}
