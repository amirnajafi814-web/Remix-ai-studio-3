import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  getSceneRanges,
  type MotionBrandPalette,
  type MotionScene,
  type PersianFontChoice,
  type ViralAnimationStyle,
} from "../data/motionStudioData";

export type StudioAspectId = "9:16" | "1:1" | "16:9";

interface ViralStudioPreviewProps {
  scenes: MotionScene[];
  style: ViralAnimationStyle;
  palette: MotionBrandPalette;
  useCustomPalette: boolean;
  fontChoice: PersianFontChoice;
  brandName: string;
  productName: string;
  productImageUrl: string | null;
  harmonizeImage: boolean;
  aspect: StudioAspectId;
  onChangeAspect: (next: StudioAspectId) => void;
  activeSceneIndex: number;
  onChangeActiveScene: (index: number) => void;
  compact?: boolean;
}

const ASPECT_OPTIONS: Array<{ id: StudioAspectId; label: string; ratio: string }> = [
  { id: "9:16", label: "عمودی ریلز", ratio: "9:16" },
  { id: "1:1", label: "مربعی پست", ratio: "1:1" },
  { id: "16:9", label: "افقی یوتیوب", ratio: "16:9" },
];

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * 30);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        current = words.slice(i).join(" ");
        break;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export function ViralStudioPreview({
  scenes,
  style,
  palette,
  useCustomPalette,
  fontChoice,
  brandName,
  productName,
  productImageUrl,
  harmonizeImage,
  aspect,
  onChangeAspect,
  activeSceneIndex,
  onChangeActiveScene,
  compact = false,
}: ViralStudioPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const productImgRef = useRef<HTMLImageElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [playheadSec, setPlayheadSec] = useState(0);

  const ranges = useMemo(() => getSceneRanges(scenes), [scenes]);
  const totalDuration = ranges.length > 0 ? ranges[ranges.length - 1].end : 30;

  // Load uploaded product image safely into an offscreen HTMLImageElement
  useEffect(() => {
    if (!productImageUrl) {
      productImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      productImgRef.current = img;
    };
    img.src = productImageUrl;
  }, [productImageUrl]);

  // Keep playhead in sync when user clicks a specific scene card while paused
  const lastManualSceneRef = useRef<number>(activeSceneIndex);
  useEffect(() => {
    if (lastManualSceneRef.current !== activeSceneIndex && ranges[activeSceneIndex]) {
      lastManualSceneRef.current = activeSceneIndex;
      setPlayheadSec(ranges[activeSceneIndex].start + 0.05);
    }
  }, [activeSceneIndex, ranges]);

  // Advance playhead smoothly
  const playheadRef = useRef(0);
  playheadRef.current = playheadSec;

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let prevTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - prevTs) / 1000);
      prevTs = now;
      setPlayheadSec((cur) => {
        const next = cur + dt;
        return next >= totalDuration ? 0 : next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, totalDuration]);

  // Sync active scene highlight if playhead moves across scene boundary
  useEffect(() => {
    if (!playing) return;
    const found = ranges.findIndex((r) => playheadSec >= r.start && playheadSec < r.end);
    if (found >= 0 && found !== activeSceneIndex) {
      lastManualSceneRef.current = found;
      onChangeActiveScene(found);
    }
  }, [playheadSec, playing, ranges, activeSceneIndex, onChangeActiveScene]);

  // Draw animated scene onto HTML5 canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dims =
      aspect === "9:16"
        ? { w: 450, h: 800 }
        : aspect === "1:1"
        ? { w: 600, h: 600 }
        : { w: 800, h: 450 };

    if (canvas.width !== dims.w || canvas.height !== dims.h) {
      canvas.width = dims.w;
      canvas.height = dims.h;
    }

    const w = dims.w;
    const h = dims.h;
    const isLight = style.canvasMode === "light";

    const primary = useCustomPalette ? palette.primary : style.swatches[0];
    const accent = useCustomPalette ? palette.accent : style.swatches[1];
    const detail = useCustomPalette ? palette.detail : style.swatches[0];
    const bgLight = useCustomPalette ? palette.bgLight : style.bgLight;
    const bgDark = useCustomPalette ? palette.bgDark : style.bgDark;
    const textColor = useCustomPalette ? palette.text : style.textColor;

    const foundIdx = ranges.findIndex((r) => playheadSec >= r.start && playheadSec < r.end);
    const sIdx = foundIdx >= 0 ? foundIdx : Math.min(activeSceneIndex, Math.max(0, scenes.length - 1));
    const scene = scenes[sIdx];
    const range = ranges[sIdx] || { start: 0, end: 5 };
    const localT = Math.max(0, playheadSec - range.start);
    const sceneDur = Math.max(1, range.end - range.start);
    const progress = Math.min(1, localT / sceneDur);
    const introEase = 1 - Math.pow(1 - Math.min(1, localT / 0.55), 3);

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    if (isLight) {
      bgGrad.addColorStop(0, bgLight);
      bgGrad.addColorStop(1, style.id === "crayon_drawing" ? "#FDE68A" : bgDark);
    } else {
      bgGrad.addColorStop(0, bgDark);
      bgGrad.addColorStop(0.55, style.id === "neon_lines" ? "#1E1B4B" : bgLight);
      bgGrad.addColorStop(1, bgDark);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft radial ambient glow
    const glow = ctx.createRadialGradient(
      w * (0.5 + Math.sin(playheadSec * 0.8) * 0.08),
      h * 0.44,
      w * 0.05,
      w * 0.5,
      h * 0.44,
      Math.max(w, h) * 0.56
    );
    glow.addColorStop(0, `${primary}${isLight ? "26" : "40"}`);
    glow.addColorStop(0.55, `${accent}${isLight ? "14" : "1E"}`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Style-specific animated motifs
    ctx.save();
    if (style.id === "neon_lines") {
      ctx.strokeStyle = `${accent}66`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = ((i * h) / 5 + playheadSec * 48) % (h + 80) - 40;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y - 36);
        ctx.stroke();
      }
      ctx.strokeStyle = `${primary}88`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, Math.min(w, h) * (0.28 + Math.sin(playheadSec * 2) * 0.02), 0, Math.PI * 2);
      ctx.stroke();
    } else if (style.id === "crayon_drawing" || style.id === "rubber_hose") {
      ctx.strokeStyle = `${primary}28`;
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const rx = ((i * 113 + playheadSec * 12) % w);
        const ry = ((i * 179 + Math.sin(playheadSec + i) * 18) % h);
        ctx.beginPath();
        ctx.arc(rx, ry, 18 + (i % 3) * 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // Floating bokeh / clay / fairytale particles
      for (let i = 0; i < 12; i++) {
        const px = ((i * 97.3 + Math.sin(playheadSec * 0.7 + i) * 28) % w + w) % w;
        const py = ((i * 73.1 - playheadSec * (18 + (i % 4) * 7)) % h + h) % h;
        const r = 4 + (i % 4) * 4;
        ctx.fillStyle = `${i % 2 === 0 ? primary : accent}${isLight ? "35" : "48"}`;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Subtle film/studio frame border
    ctx.strokeStyle = isLight ? "rgba(24,24,27,0.12)" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 12, 12, w - 24, h - 24, 18);
    ctx.stroke();

    // Top-left style badge + Top-right brand badge
    const badgeFont = Math.round(Math.min(w, h) * 0.032);
    ctx.font = `700 ${Math.max(11, badgeFont)}px "Vazirmatn", sans-serif`;
    ctx.textBaseline = "middle";

    const styleBadgeText = `${style.number} · ${style.nameEn}`;
    const styleBadgeW = Math.min(w * 0.52, ctx.measureText(styleBadgeText).width + 22);
    ctx.fillStyle = isLight ? "rgba(255,255,255,0.82)" : "rgba(0,0,0,0.48)";
    drawRoundedRect(ctx, 22, 22, styleBadgeW, 28, 999);
    ctx.fill();
    ctx.fillStyle = isLight ? "#18181B" : "#F8FAFC";
    ctx.textAlign = "left";
    ctx.fillText(styleBadgeText, 33, 36);

    const brandLabel = (brandName || "تدوینگر").trim().slice(0, 22);
    const brandW = Math.min(w * 0.42, ctx.measureText(brandLabel).width + 24);
    ctx.fillStyle = primary;
    drawRoundedRect(ctx, w - 22 - brandW, 22, brandW, 28, 999);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(brandLabel, w - 22 - brandW / 2, 36);

    // Optional giant background callout number
    if (scene?.calloutNumber?.trim()) {
      ctx.save();
      ctx.globalAlpha = isLight ? 0.16 : 0.22;
      ctx.fillStyle = detail;
      const bigSize = Math.round(Math.min(w, h) * (aspect === "16:9" ? 0.42 : 0.34));
      ctx.font = `900 ${bigSize}px "Lalezar", "Vazirmatn", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const popScale = 0.85 + introEase * 0.15;
      ctx.translate(w * 0.5, h * 0.52);
      ctx.scale(popScale, popScale);
      ctx.fillText(scene.calloutNumber.trim().slice(0, 4), 0, 0);
      ctx.restore();
    }

    // Center uploaded product/subject card (with optional color harmony tint!)
    const imgObj = productImgRef.current;
    const isWide = aspect === "16:9";
    const cardSize = Math.min(w * (isWide ? 0.28 : 0.44), h * (isWide ? 0.46 : 0.3));
    const cardX = isWide ? w * 0.18 - cardSize / 2 : (w - cardSize) / 2;
    const cardY = isWide
      ? h * 0.53 - cardSize / 2
      : h * 0.55 - cardSize / 2 + Math.sin(playheadSec * 2.2) * 5;

    ctx.save();
    ctx.shadowColor = `${primary}55`;
    ctx.shadowBlur = 24;
    ctx.fillStyle = isLight ? "rgba(255,255,255,0.86)" : "rgba(15,15,20,0.62)";
    drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 26);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 26);
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, cardX + 4, cardY + 4, cardSize - 8, cardSize - 8, 22);
    ctx.clip();
    if (imgObj) {
      const ratio = Math.min((cardSize - 8) / imgObj.width, (cardSize - 8) / imgObj.height);
      const dw = imgObj.width * ratio;
      const dh = imgObj.height * ratio;
      const dx = cardX + (cardSize - dw) / 2;
      const dy = cardY + (cardSize - dh) / 2;
      if (harmonizeImage) {
        ctx.filter =
          style.id === "rubber_hose"
            ? "grayscale(92%) contrast(1.18)"
            : style.id === "neon_lines"
            ? "contrast(1.18) saturate(1.32)"
            : style.id === "sand_animation"
            ? "sepia(45%) saturate(1.2) contrast(1.05)"
            : "contrast(1.08) saturate(1.15)";
      }
      ctx.drawImage(imgObj, dx, dy, dw, dh);
      ctx.filter = "none";
      if (harmonizeImage) {
        ctx.fillStyle = `${primary}24`;
        ctx.fillRect(cardX, cardY, cardSize, cardSize);
      }
    } else {
      // Stylized geometric placeholder emblem tied to product/style (high contrast & maxWidth clamped)
      const emblemGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardSize, cardY + cardSize);
      emblemGrad.addColorStop(0, primary);
      emblemGrad.addColorStop(1, accent);
      ctx.fillStyle = emblemGrad;
      ctx.beginPath();
      ctx.arc(cardX + cardSize / 2, cardY + cardSize * 0.42, cardSize * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner camera/star dot
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(cardX + cardSize / 2, cardY + cardSize * 0.42, cardSize * 0.065, 0, Math.PI * 2);
      ctx.fill();

      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const labelText = (productName || style.nameFa).trim();
      const labelFontSize = Math.max(11, Math.round(cardSize * 0.11));
      ctx.font = `800 ${labelFontSize}px ${fontChoice.cssFamily}`;
      ctx.fillStyle = isLight ? "#18181B" : "#F8FAFC";
      ctx.fillText(labelText, cardX + cardSize / 2, cardY + cardSize * 0.76, cardSize - 22);

      if (!productName) {
        const subFontSize = Math.max(9, Math.round(cardSize * 0.075));
        ctx.font = `600 ${subFontSize}px "Vazirmatn", sans-serif`;
        ctx.fillStyle = isLight ? "#52525B" : "rgba(248,250,252,0.72)";
        ctx.fillText("محل عکس کالا", cardX + cardSize / 2, cardY + cardSize * 0.89, cardSize - 22);
      }
    }
    ctx.restore();
    ctx.restore();

    // Text column positioning (RTL friendly)
    const textCenterX = isWide ? w * 0.62 : w * 0.5;
    const textMaxW = isWide ? w * 0.6 : w * 0.84;

    if (scene) {
      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Kicker
      if (scene.kicker.trim()) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, introEase * 1.15);
        const kickerSize = Math.round(Math.min(w, h) * (isWide ? 0.048 : 0.044));
        ctx.font = `700 ${Math.max(13, kickerSize)}px ${fontChoice.cssFamily}`;
        ctx.fillStyle = isLight ? "#334155" : "#E2E8F0";
        const kickerY = isWide ? h * 0.28 : h * 0.19 - (1 - introEase) * 14;
        ctx.fillText(scene.kicker.trim().slice(0, 42), textCenterX, kickerY, textMaxW);
        ctx.restore();
      }

      // Bold Pill Headline
      if (scene.headline.trim()) {
        ctx.save();
        const headSize = Math.round(Math.min(w, h) * (isWide ? 0.068 : 0.058));
        ctx.font = `900 ${Math.max(17, headSize)}px ${fontChoice.cssFamily}`;
        const lines = wrapLines(ctx, scene.headline.trim(), textMaxW - 34, 2);
        const lineH = headSize * 1.28;
        const boxH = lines.length * lineH + 22;
        const boxW = Math.min(
          textMaxW,
          Math.max(...lines.map((l) => ctx.measureText(l).width), 120) + 40
        );
        const boxY = (isWide ? h * 0.46 : h * 0.305) - boxH / 2 + (1 - introEase) * 16;

        ctx.globalAlpha = Math.min(1, introEase * 1.2);
        ctx.fillStyle = primary;
        drawRoundedRect(ctx, textCenterX - boxW / 2, boxY, boxW, boxH, 18);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        lines.forEach((line, i) => {
          ctx.fillText(line, textCenterX, boxY + 11 + lineH * (i + 0.5));
        });
        ctx.restore();
      }

      // Bottom Caption Card
      if (scene.caption.trim()) {
        ctx.save();
        const capSize = Math.round(Math.min(w, h) * (isWide ? 0.042 : 0.036));
        ctx.font = `600 ${Math.max(12, capSize)}px ${fontChoice.cssFamily}`;
        const capLines = wrapLines(ctx, scene.caption.trim(), textMaxW - 28, 2);
        const capLineH = capSize * 1.38;
        const capH = capLines.length * capLineH + 18;
        const capW = Math.min(textMaxW, w * 0.88);
        const capY = isWide ? h * 0.72 - capH / 2 : h * 0.84 - capH / 2;

        ctx.fillStyle = isLight ? "rgba(255,255,255,0.85)" : "rgba(9,11,18,0.7)";
        drawRoundedRect(ctx, textCenterX - capW / 2, capY, capW, capH, 14);
        ctx.fill();

        ctx.fillStyle = isLight ? textColor : textColor;
        capLines.forEach((line, i) => {
          ctx.fillText(line, textCenterX, capY + 9 + capLineH * (i + 0.5));
        });
        ctx.restore();
      }
    }

    // Top thin progress bar inside canvas
    const barW = w - 44;
    ctx.fillStyle = isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.18)";
    drawRoundedRect(ctx, 22, h - 22, barW, 5, 999);
    ctx.fill();
    ctx.fillStyle = accent;
    const totalProgress = Math.min(1, playheadSec / Math.max(1, totalDuration));
    drawRoundedRect(ctx, 22, h - 22, Math.max(6, barW * totalProgress), 5, 999);
    ctx.fill();

    // Subtle scene progress pip
    void progress;
  }, [
    aspect,
    style,
    palette,
    useCustomPalette,
    fontChoice,
    brandName,
    productName,
    harmonizeImage,
    scenes,
    ranges,
    playheadSec,
    activeSceneIndex,
    totalDuration,
  ]);

  const jumpScene = (delta: number) => {
    const nextIdx = (activeSceneIndex + delta + scenes.length) % Math.max(1, scenes.length);
    lastManualSceneRef.current = nextIdx;
    onChangeActiveScene(nextIdx);
    if (ranges[nextIdx]) {
      setPlayheadSec(ranges[nextIdx].start + 0.05);
    }
  };

  return (
    <div className="space-y-2" data-testid="viral-studio-preview">
      {/* Aspect Ratio Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#120D0B] border border-amber-200/12">
        {ASPECT_OPTIONS.map((opt) => {
          const active = aspect === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`mg-aspect-${opt.id.replace(":", "x")}`}
              onClick={() => onChangeAspect(opt.id)}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-amber-500 text-[#140D08]"
                  : "text-amber-100/70 hover:bg-white/[0.06]"
              }`}
            >
              <span className="block truncate">{opt.label}</span>
              <span className="font-mono-num text-[9px] opacity-80">{opt.ratio}</span>
            </button>
          );
        })}
      </div>

      {/* Live Animated Canvas Frame */}
      <div className="relative rounded-2xl overflow-hidden bg-[#0E0A08] border border-amber-400/25 flex items-center justify-center p-2">
        <canvas
          ref={canvasRef}
          data-testid="viral-preview-canvas"
          className={`rounded-xl shadow-2xl object-contain ${
            compact
              ? aspect === "9:16"
                ? "max-h-[260px] w-auto"
                : aspect === "1:1"
                ? "max-h-[230px] w-auto"
                : "w-full max-h-[190px]"
              : aspect === "9:16"
              ? "max-h-[420px] w-auto"
              : aspect === "1:1"
              ? "max-h-[360px] w-auto"
              : "w-full max-h-[320px]"
          }`}
        />
      </div>

      {/* Transport Bar */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#1A120E] border border-amber-200/12">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="سکانس قبلی"
            onClick={() => jumpScene(-1)}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-amber-100 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label={playing ? "توقف پیش‌نمایش" : "پخش پیش‌نمایش"}
            onClick={() => setPlaying((p) => !p)}
            className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#120C08] flex items-center justify-center cursor-pointer"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            aria-label="سکانس بعدی"
            onClick={() => jumpScene(1)}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-amber-100 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="بازگشت به ابتدا"
            onClick={() => {
              setPlayheadSec(0);
              lastManualSceneRef.current = 0;
              onChangeActiveScene(0);
            }}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-amber-100/80 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label={muted ? "فعال کردن نمایش صدا" : "بی‌صدا"}
            onClick={() => setMuted((m) => !m)}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-amber-100/80 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
        <div className="text-[10px] font-mono-num text-amber-200/85 tabular-nums">
          {formatTimecode(playheadSec)} / {formatTimecode(totalDuration)}
        </div>
      </div>

      {/* Scrub Timeline Track */}
      <input
        type="range"
        min={0}
        max={Math.max(1, totalDuration)}
        step={0.1}
        value={Math.min(totalDuration, playheadSec)}
        onChange={(e) => {
          const val = Number(e.target.value);
          setPlayheadSec(val);
          const idx = ranges.findIndex((r) => val >= r.start && val < r.end);
          if (idx >= 0) {
            lastManualSceneRef.current = idx;
            onChangeActiveScene(idx);
          }
        }}
        aria-label="نوار زمان پیش‌نمایش موشن‌گرافیک"
        className="w-full studio-slider"
      />
    </div>
  );
}
