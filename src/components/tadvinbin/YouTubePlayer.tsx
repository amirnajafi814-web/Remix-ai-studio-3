import { Film, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface YouTubePlayerProps {
  videoId: string;
  title: string;
  thumbnailUrl?: string;
  seekRequest?: { seconds: number; nonce: number } | null;
  previewOnly?: boolean;
}

export function YouTubePlayer({
  videoId,
  title,
  thumbnailUrl,
  seekRequest,
  previewOnly = false,
}: YouTubePlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [activated, setActivated] = useState(!previewOnly);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [embedStart, setEmbedStart] = useState<number>(0);

  useEffect(() => {
    setThumbFailed(false);
    setEmbedStart(0);
    setActivated(!previewOnly);
  }, [videoId, previewOnly]);

  useEffect(() => {
    if (!seekRequest) return;
    const targetSec = Math.max(0, Math.floor(seekRequest.seconds));

    if (!activated) {
      setEmbedStart(targetSec);
      setActivated(true);
      return;
    }

    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: "seekTo",
          args: [targetSec, true],
        }),
        "*"
      );
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: "playVideo",
          args: [],
        }),
        "*"
      );
    } else {
      setEmbedStart(targetSec);
    }
  }, [seekRequest, activated]);

  const effectiveThumb = thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const iframeSrc = `https://www.youtube.com/embed/${videoId}?enablejsapi=1&rel=0&modestbranding=1${
    embedStart > 0 ? `&start=${embedStart}&autoplay=1` : previewOnly ? "&autoplay=1" : ""
  }`;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#0A0C0F] border border-white/[0.08]">
      {activated ? (
        <iframe
          ref={iframeRef}
          key={videoId}
          src={iframeSrc}
          title={title}
          loading="lazy"
          className="h-full w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setActivated(true)}
          className="group relative flex h-full w-full items-center justify-center overflow-hidden text-right cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D62839]"
          aria-label={`پخش پیش‌نمایش ${title}`}
        >
          {!thumbFailed ? (
            <img
              src={effectiveThumb}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#1A1F29] via-[#12161E] to-[#0A0C0F] px-6 text-center">
              <Film className="h-10 w-10 text-[#646E82]" />
              <span className="text-sm text-[#AD9B8B] line-clamp-2">{title}</span>
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10 transition-opacity duration-200 group-hover:from-black/65"
            aria-hidden="true"
          />

          <div className="absolute flex h-14 w-14 items-center justify-center rounded-full bg-[#D62839] text-white shadow-lg transition-transform duration-200 group-hover:scale-105">
            <Play className="h-6 w-6 fill-current mr-0.5" />
          </div>

          <span className="absolute bottom-3 right-3.5 text-xs font-medium text-white/90">
            پخش پیش‌نمایش ویدیو
          </span>
        </button>
      )}
    </div>
  );
}
