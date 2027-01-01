import { useEffect, useRef, useState } from "react";
import { Check, Moon, Palette, Sun } from "lucide-react";
import { APP_THEMES, type AppThemeId } from "../data/appThemes";

interface ThemePickerButtonProps {
  themeId: AppThemeId;
  onChangeTheme: (id: AppThemeId) => void;
  compact?: boolean;
  align?: "left" | "right";
  variant?: "topbar" | "welcome";
}

export function ThemePickerButton({
  themeId,
  onChangeTheme,
  compact = false,
  align = "left",
  variant = "topbar",
}: ThemePickerButtonProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentTheme = APP_THEMES.find((t) => t.id === themeId) ?? APP_THEMES[0];

  const triggerClass =
    variant === "welcome"
      ? "inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-amber-200/[0.18] backdrop-blur-md text-xs font-bold text-amber-50 whitespace-nowrap cursor-pointer transition-colors"
      : compact
      ? "inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-amber-200/[0.16] text-amber-100 cursor-pointer transition-colors shrink-0"
      : "inline-flex items-center gap-1.5 h-7 px-2 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-amber-200/[0.16] text-[11px] font-bold text-amber-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors";

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        data-testid={variant === "welcome" ? "welcome-theme-btn" : compact ? "mobile-theme-btn" : "topbar-theme-btn"}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={`تغییر تم رنگی (فعلی: ${currentTheme.name})`}
        aria-label="تغییر تم رنگی برنامه"
        onClick={() => setOpen((v) => !v)}
        className={triggerClass}
      >
        <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: currentTheme.vars.accent }} />
        {!compact && (
          <span className="hidden xl:inline">{currentTheme.tone === "light" ? "تم روشن" : "تم"}</span>
        )}
      </button>

      {open && (
        <div
          dir="rtl"
          role="listbox"
          data-testid="theme-picker-menu"
          aria-label="انتخاب تم رنگی کل برنامه"
          className={`fixed sm:absolute top-14 sm:top-[calc(100%+8px)] ${
            align === "left" ? "left-2 sm:left-0" : "right-2 sm:right-0"
          } z-[90] w-[280px] sm:w-[300px] rounded-2xl border p-3 shadow-2xl space-y-2.5`}
          style={{
            backgroundColor: "var(--studio-surface)",
            borderColor: "var(--studio-border)",
            color: "var(--studio-text)",
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: "var(--studio-border)" }}>
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <Palette className="w-3.5 h-3.5" style={{ color: "var(--studio-accent)" }} />
              <span>تم رنگی کل برنامه</span>
            </div>
            <span className="text-[10px]" style={{ color: "var(--studio-text-muted)" }}>
              از روشن تا تاریک
            </span>
          </div>

          <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-0.5">
            {APP_THEMES.map((theme) => {
              const active = theme.id === themeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-testid={`theme-option-${theme.id}`}
                  onClick={() => {
                    onChangeTheme(theme.id);
                    setOpen(false);
                  }}
                  className="w-full text-right flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border transition-all cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--studio-surface-elevated)"
                      : "transparent",
                    borderColor: active
                      ? theme.vars.accent
                      : "var(--studio-border)",
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex items-center -space-x-1 space-x-reverse shrink-0">
                      {theme.swatches.map((hex, i) => (
                        <span
                          key={`${theme.id}-${i}`}
                          className="w-4 h-4 rounded-full ring-1 ring-black/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[11.5px] font-bold truncate">
                        {theme.tone === "light" ? (
                          <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                        ) : (
                          <Moon className="w-3 h-3 text-sky-400 shrink-0" />
                        )}
                        <span className="truncate">{theme.name}</span>
                      </div>
                      <div className="text-[10px] truncate" style={{ color: "var(--studio-text-muted)" }}>
                        {theme.description}
                      </div>
                    </div>
                  </div>
                  {active && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: theme.vars.accent }}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
