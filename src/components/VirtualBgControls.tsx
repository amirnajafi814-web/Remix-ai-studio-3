import { useRef, useState } from "react";
import { Eraser, ImagePlus, Trash2 } from "lucide-react";
import { VIRTUAL_BACKGROUNDS } from "../data/presets";
import type { BackgroundRemovalConfig } from "../types/editor";
import { BgMaskModal } from "./BgMaskModal";

interface VirtualBgControlsProps {
  config: BackgroundRemovalConfig;
  onChange: (patch: Partial<BackgroundRemovalConfig>) => void;
}

export function VirtualBgControls({ config, onChange }: VirtualBgControlsProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [maskModalOpen, setMaskModalOpen] = useState(false);
  const [frameSnapshot, setFrameSnapshot] = useState<string | null>(null);

  const handleOpenMask = () => {
    try {
      // Grab the largest visible preview canvas so the user paints directly on the live frame
      const canvases = Array.from(document.querySelectorAll("canvas"));
      let best: HTMLCanvasElement | null = null;
      let bestArea = 0;
      for (const c of canvases) {
        const rect = c.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area > bestArea && c.width > 64 && c.height > 64) {
          bestArea = area;
          best = c;
        }
      }
      setFrameSnapshot(best ? best.toDataURL("image/jpeg", 0.72) : null);
    } catch {
      setFrameSnapshot(null);
    }
    setMaskModalOpen(true);
  };

  const handleCustomBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange({ replaceMode: "image", bgImageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-2">
      {/* Manual Eraser / Keep Mask Brush */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="open-bg-mask-btn"
          onClick={handleOpenMask}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 cursor-pointer transition-colors"
        >
          <Eraser className="w-3.5 h-3.5" />
          پاک‌کن و قلم هوشمند
        </button>
        {config.manualMaskDataUrl && (
          <button
            type="button"
            title="پاک‌کردن ماسک دستی"
            onClick={() => onChange({ manualMaskDataUrl: undefined })}
            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-semibold bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            حذف ماسک
          </button>
        )}
      </div>

      {/* Virtual Background Studio Scenes */}
      {config.replaceMode === "image" && (
        <div className="space-y-1.5" data-testid="virtual-bg-picker">
          <div className="flex items-center justify-between text-[10px] text-slate-300">
            <span className="font-semibold">صحنه‌های استودیویی آماده</span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <ImagePlus className="w-3 h-3" />
              آپلود عکس دلخواه
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleCustomBgUpload}
              className="hidden"
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {VIRTUAL_BACKGROUNDS.map((bg) => {
              const active = config.bgImageUrl === bg.imageUrl;
              return (
                <button
                  key={bg.id}
                  type="button"
                  data-testid={`virtual-bg-${bg.id}`}
                  onClick={() => onChange({ replaceMode: "image", bgImageUrl: bg.imageUrl })}
                  className={`group relative aspect-video rounded-lg overflow-hidden border text-right cursor-pointer transition-all ${
                    active
                      ? "border-cyan-400 ring-1 ring-cyan-400/60"
                      : "border-white/10 hover:border-white/30"
                  }`}
                >
                  <img
                    src={bg.imageUrl}
                    alt={bg.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 px-1 py-0.5 text-[9px] font-semibold text-white bg-black/65 truncate">
                    {bg.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <BgMaskModal
        open={maskModalOpen}
        initialMaskDataUrl={config.manualMaskDataUrl}
        previewImageUrl={frameSnapshot}
        onClose={() => setMaskModalOpen(false)}
        onSave={(manualMaskDataUrl) => onChange({ manualMaskDataUrl })}
      />
    </div>
  );
}
