import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "خطای غیرمنتظره در بارگذاری برنامه",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[Tadvingar ErrorBoundary]", error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearCacheAndReload = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cleanup failures
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0B0D11] text-slate-100 flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-2xl bg-[#131720] border border-amber-500/35 p-6 space-y-4 text-center shadow-2xl">
          <h1 className="text-lg font-bold text-amber-400">
            خطا در اجرای تدوینگر
          </h1>
          <p className="text-xs text-slate-300 leading-6">
            یک مشکل موقت یا حافظه کش قدیمی مانع باز شدن برنامه شد. دکمه پایین را بزن تا بدون از دست رفتن ویدیوهای اصلی، کش پاک و برنامه دوباره باز شود.
          </p>
          {this.state.message && (
            <p className="text-[11px] font-mono text-red-300/90 bg-black/40 border border-white/10 rounded-lg px-3 py-2 break-words" dir="ltr">
              {this.state.message}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer"
            >
              تلاش دوباره
            </button>
            <button
              type="button"
              onClick={() => void this.handleClearCacheAndReload()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-slate-100 cursor-pointer"
            >
              پاک‌کردن کش و بازگشایی
            </button>
          </div>
        </div>
      </div>
    );
  }
}
