import { Loader2, Send } from "lucide-react";
import { useState } from "react";
import type { ChatMessage } from "../../shared/youtube";
import { RichTextWithTimestamps } from "./RichTextWithTimestamps";

interface FollowUpChatProps {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  onSend: (question: string) => void;
  onSeek: (seconds: number) => void;
  compact?: boolean;
}

const SUGGESTED_QUESTIONS = [
  "ثانیه‌های شروع را دقیق‌تر نقد کن",
  "میکس صدای گوینده و موزیک چطور است؟",
  "کدام ترنزیشن‌ها اضافی یا ضعیف هستند؟",
];

export function FollowUpChat({
  messages,
  isLoading,
  error,
  onSend,
  onSeek,
  compact = false,
}: FollowUpChatProps) {
  const [input, setInput] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed);
    setInput("");
  }

  return (
    <div className="flex flex-col">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-[#F1F3F6]">پرسش مستقیم از ویدیو</h3>
        <p className="mt-1 text-xs text-[#9BA3B4]">
          درباره هر صحنه، افکت یا تایم‌کد مشخص سؤال بپرسید تا مستقیم روی همین ویدیو بررسی شود.
        </p>
      </div>

      {messages.length === 0 ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSend(q)}
              disabled={isLoading}
              className="rounded-md border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-xs text-[#C6CCD8] transition-colors hover:border-white/[0.2] hover:bg-white/[0.06] hover:text-white cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      ) : (
        <div
          className={`mb-3 space-y-3 overflow-y-auto pl-1 ${
            compact ? "max-h-72" : "max-h-[480px]"
          }`}
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg px-3.5 py-2.5 text-sm ${
                msg.role === "user"
                  ? "bg-[#1E2430] text-[#F1F3F6] border border-white/[0.08]"
                  : "bg-[#141820] text-[#D3D8E2] border border-white/[0.06]"
              }`}
            >
              <div className="mb-1 text-[11px] font-medium text-[#8C95A8]">
                {msg.role === "user" ? "پرسش شما" : "پاسخ بر اساس ویدیو"}
              </div>
              {msg.role === "user" ? (
                <p className="leading-6 whitespace-pre-wrap">{msg.content}</p>
              ) : (
                <RichTextWithTimestamps text={msg.content} onSeek={onSeek} className="text-sm leading-6" />
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-[#141820] px-3.5 py-3 text-xs text-[#9BA3B4]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D62839]" />
              <span>در حال بررسی مستقیم ویدیو برای پاسخ...</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mb-3 rounded-md border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          rows={1}
          placeholder="مثلاً: بین 01:00 تا 01:30 چه ضعفی در کات‌ها هست؟"
          className="flex-1 min-w-0 resize-none rounded-md border border-white/[0.12] bg-[#0B0D11] px-3 py-2.5 text-sm text-[#F1F3F6] placeholder-[#6B7487] focus:border-[#D62839] focus:outline-none focus:ring-1 focus:ring-[#D62839]"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-md bg-[#D62839] px-4 text-sm font-medium text-white transition-colors hover:bg-[#BE2030] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>ارسال</span>
        </button>
      </form>
    </div>
  );
}
