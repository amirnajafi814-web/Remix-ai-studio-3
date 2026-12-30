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
        className="min-h-screen bg-[#0E0B0A] text-[#FBF4ED] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-2xl bg-[#19120F] border border-amber-400/35 p-6 space-y-4 text-center shadow-2xl">
          <h1 className="text-lg font-bold text-amber-400">
            خطا در اجرای تدوینگر
          </h1>
          <p className="text-xs text-amber-100/75 leading-6">
            یک مشکل موقت یا حافظه کش قدیمی مانع باز شدن برنامه شد. دکمه پایین را بزن تا بدون از دست رفتن ویدیوهای اصلی، کش پاک و برنامه دوباره باز شود.
          </p>
          {this.state.message && (
            <p className="text-[11px] font-mono text-rose-300/90 bg-black/40 border border-amber-200/12 rounded-lg px-3 py-2 break-words" dir="ltr">
              {this.state.message}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] cursor-pointer"
            >
              تلاش دوباره
            </button>
            <button
              type="button"
              onClick={() => void this.handleClearCacheAndReload()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-100/10 hover:bg-amber-100/18 text-[#FBF4ED] cursor-pointer"
            >
              پاک‌کردن کش و بازگشایی
            </button>
          </div>
        </div>
      </div>
    );
  }
}
