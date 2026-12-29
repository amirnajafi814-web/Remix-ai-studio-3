import { Play } from "lucide-react";
import type { ReactNode } from "react";
import { formatSeconds, parseTimestampToSeconds } from "../../shared/youtube";

interface TimestampButtonProps {
  timestamp: string;
  seconds: number;
  onSeek: (seconds: number) => void;
  active?: boolean;
}

export function TimestampButton({
  timestamp,
  seconds,
  onSeek,
  active = false,
}: TimestampButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onSeek(seconds)}
      title={`پرش به ${timestamp}`}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium transition-colors tabular-time cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D62839] ${
        active
          ? "bg-[#D62839] text-white"
          : "bg-white/[0.06] text-[#F1F3F6] hover:bg-[#D62839]/25 hover:text-white"
      }`}
    >
      <Play className="w-2.5 h-2.5 fill-current shrink-0" />
      <span>{timestamp}</span>
    </button>
  );
}

interface RichTextProps {
  text: string;
  onSeek?: (seconds: number) => void;
  className?: string;
}

function renderInlineSegments(
  line: string,
  lineKey: number,
  onSeek?: (seconds: number) => void
): ReactNode[] {
  // Split on **bold** first, then parse timestamps safely without HTML injection.
  const boldParts = line.split(/(\*\*[^*]+\*\*)/g);
  const nodes: ReactNode[] = [];
  const tsRegex = /(\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b)/g;

  boldParts.forEach((part, bIdx) => {
    const isBold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
    const innerText = isBold ? part.slice(2, -2) : part;

    const pieces = innerText.split(tsRegex);
    const pieceNodes = pieces.map((piece, pIdx) => {
      if (onSeek && /^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(piece)) {
        const sec = parseTimestampToSeconds(piece);
        return (
          <TimestampButton
            key={`ts-${lineKey}-${bIdx}-${pIdx}`}
            timestamp={formatSeconds(sec)}
            seconds={sec}
            onSeek={onSeek}
          />
        );
      }
      return piece;
    });

    if (isBold) {
      nodes.push(
        <strong key={`b-${lineKey}-${bIdx}`} className="font-semibold text-[#F1F3F6]">
          {pieceNodes}
        </strong>
      );
    } else {
      nodes.push(...pieceNodes);
    }
  });

  return nodes;
}

export function RichTextWithTimestamps({ text, onSeek, className = "" }: RichTextProps) {
  const lines = text.split("\n");

  return (
    <div className={`space-y-2.5 leading-7 text-[#D3D8E2] ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={`sp-${idx}`} className="h-1" aria-hidden="true" />;
        }

        if (line.startsWith("### ")) {
          return (
            <h4 key={`h4-${idx}`} className="text-sm font-semibold text-[#F1F3F6] pt-2">
              {renderInlineSegments(line.slice(4), idx, onSeek)}
            </h4>
          );
        }

        if (line.startsWith("## ")) {
          return (
            <h3 key={`h3-${idx}`} className="text-base font-semibold text-[#F1F3F6] pt-3">
              {renderInlineSegments(line.slice(3), idx, onSeek)}
            </h3>
          );
        }

        if (line.startsWith("# ")) {
          return (
            <h2 key={`h2-${idx}`} className="text-lg font-bold text-[#F1F3F6] pt-2">
              {renderInlineSegments(line.slice(2), idx, onSeek)}
            </h2>
          );
        }

        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={`li-${idx}`} className="flex items-start gap-2.5 pr-1">
              <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-[#646E82] shrink-0" aria-hidden="true" />
              <p className="flex-1 min-w-0">
                {renderInlineSegments(line.replace(/^[-*]\s+/, ""), idx, onSeek)}
              </p>
            </div>
          );
        }

        return (
          <p key={`p-${idx}`} className="whitespace-pre-wrap break-words">
            {renderInlineSegments(rawLine, idx, onSeek)}
          </p>
        );
      })}
    </div>
  );
}
