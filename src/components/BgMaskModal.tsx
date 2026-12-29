import { useEffect, useRef, useState } from "react";
import { Check, Eraser, PaintBucket, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";

type BrushMode = "erase" | "keep" | "clear_brush";

interface BgMaskModalProps {
  open: boolean;
  initialMaskDataUrl?: string;
  previewImageUrl?: string | null;
  onClose: () => void;
  onSave: (maskDataUrl: string | undefined) => void;
}

const MASK_W = 240;
const MASK_H = 135;

export function BgMaskModal({
  open,
  initialMaskDataUrl,
  previewImageUrl,
  onClose,
  onSave,
}: BgMaskModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<ImageData[]>([]);
  const [brushMode, setBrushMode] = useState<BrushMode>("erase");
  const [brushSize, setBrushSize] = useState(18);
  const [hasStrokes, setHasStrokes] = useState(false);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, MASK_W, MASK_H);
    historyRef.current = [];
    if (initialMaskDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, MASK_W, MASK_H);
        ctx.drawImage(img, 0, 0, MASK_W, MASK_H);
        setHasStrokes(true);
      };
      img.src = initialMaskDataUrl;
    } else {
      setHasStrokes(false);
    }
  }, [open, initialMaskDataUrl]);

  if (!open) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * MASK_W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * MASK_H,
    };
  };

  const stamp = (x: number, y: number) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.save();
    if (brushMode === "clear_brush") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,1)";
    } else if (brushMode === "erase") {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(239, 68, 68, 0.85)"; // Red = Erase (پاک‌کن)
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(34, 197, 94, 0.85)"; // Green = Keep (دست نزن)
    }
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, brushSize * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    setHasStrokes(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, MASK_W, MASK_H));
      if (historyRef.current.length > 20) historyRef.current.shift();
    }
    drawingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pt = getCanvasPoint(e);
    stamp(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getCanvasPoint(e);
    stamp(pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleUndo = () => {
    const ctx = canvasRef.current?.getContext("2d");
    const prev = historyRef.current.pop();
    if (ctx && prev) {
      ctx.putImageData(prev, 0, 0);
    }
  };

  const handleClear = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, MASK_W, MASK_H));
    ctx.clearRect(0, 0, MASK_W, MASK_H);
    setHasStrokes(false);
  };

  const handleApply = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokes) {
      onSave(undefined);
    } else {
      onSave(canvas.toDataURL("image/png"));
    }
    onClose();
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#11151E] border border-cyan-500/30 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        data-testid="bg-mask-modal"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
          <div>
            <h2 className="text-sm font-bold text-white">
              پاک‌کن و قلم هوشمند حذف بک‌گراند
            </h2>
            <p className="text-[11px] text-slate-400">
              قرمز = حذف شود (پاک‌کن) · سبز = دست نخورد (نگه‌داشتن سوژه)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Interactive Painting Stage */}
          <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-white/15 bg-[repeating-conic-gradient(#1a2232_0%_25%,#111622_0%_50%)] bg-[length:16px_16px]">
            {previewImageUrl && (
              <img
                src={previewImageUrl}
                alt="پیش‌نمایش قاب"
                className="w-full h-full object-contain pointer-events-none select-none"
              />
            )}
            <canvas
              ref={canvasRef}
              width={MASK_W}
              height={MASK_H}
              data-testid="bg-mask-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
            />
          </div>

          {/* Mode Selector */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setBrushMode("erase")}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
                brushMode === "erase"
                  ? "bg-red-500 text-white"
                  : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]"
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              پاک‌کن (حذف)
            </button>
            <button
              type="button"
              onClick={() => setBrushMode("keep")}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
                brushMode === "keep"
                  ? "bg-emerald-500 text-[#0B0D11]"
                  : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              نگه‌دار (دست نزن)
            </button>
            <button
              type="button"
              onClick={() => setBrushMode("clear_brush")}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
                brushMode === "clear_brush"
                  ? "bg-sky-500 text-[#0B0D11]"
                  : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]"
              }`}
            >
              <PaintBucket className="w-3.5 h-3.5" />
              اصلاح خط
            </button>
          </div>

          {/* Brush Size + Undo/Clear */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-[11px] text-slate-300 flex-1 min-w-[160px]">
              <span>اندازه قلم:</span>
              <input
                type="range"
                min={6}
                max={48}
                step={2}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="flex-1 studio-slider"
              />
              <span className="font-mono-num w-6 text-left">{brushSize}</span>
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-slate-300 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                برگشت
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-red-300 bg-red-500/15 hover:bg-red-500/25 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                پاک‌کردن همه
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-slate-300 bg-white/[0.06] hover:bg-white/[0.12] rounded-xl cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="button"
              data-testid="bg-mask-apply"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0D11] bg-cyan-400 hover:bg-cyan-300 rounded-xl cursor-pointer"
            >
              <Check className="w-4 h-4" />
              اعمال ماسک روی ویدیو
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
