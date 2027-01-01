import { mapFriendlyAiError, safeParseJsonObject } from "./aiResponse";

export interface PostAiJsonOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  contextLabel?: string;
}

/**
 * Reliable client-side AI request helper:
 * - Supports external AbortSignal (user Cancel button) + automatic timeout
 * - Safely parses response text so HTML 502/504 proxy pages never throw SyntaxError
 * - Returns clear, friendly Persian error messages
 */
export async function postAiJson<T = Record<string, unknown>>(
  url: string,
  payload: unknown,
  options: PostAiJsonOptions = {}
): Promise<T> {
  const { signal: externalSignal, timeoutMs = 95_000, contextLabel = "هوش مصنوعی" } = options;

  const ctrl = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      const abortErr = new Error("درخواست توسط کاربر متوقف شد.");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);

  try {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify(payload),
        });

        const rawText = await res.text();
        const parsed = safeParseJsonObject(rawText);

        if (!res.ok) {
          const isTransientHttp = res.status === 502 || res.status === 503;
          if (isTransientHttp && attempt === 0 && !ctrl.signal.aborted) {
            await new Promise((r) => window.setTimeout(r, 420));
            continue;
          }
          const serverErr =
            parsed && typeof parsed.error === "string" ? parsed.error : "";
          throw new Error(
            serverErr || mapFriendlyAiError(res.status, rawText.slice(0, 120), contextLabel)
          );
        }

        if (!parsed) {
          if (attempt === 0 && !ctrl.signal.aborted) {
            await new Promise((r) => window.setTimeout(r, 320));
            continue;
          }
          throw new Error(`پاسخ نامعتبر از سرور ${contextLabel} دریافت شد. لطفاً دوباره امتحان کنید.`);
        }

        return parsed as T;
      } catch (err: unknown) {
        lastError = err;
        const isNetBlip =
          err instanceof Error &&
          /Failed to fetch|NetworkError|Load failed/i.test(err.message);
        if (isNetBlip && attempt === 0 && !ctrl.signal.aborted && !timedOut) {
          await new Promise((r) => window.setTimeout(r, 420));
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  } catch (err: unknown) {
    if (timedOut) {
      throw new Error(mapFriendlyAiError(504, "timeout", contextLabel));
    }
    if ((err as { name?: string })?.name === "AbortError") {
      throw err;
    }
    if (err instanceof Error) {
      if (/Failed to fetch|NetworkError/i.test(err.message)) {
        throw new Error(`ارتباط با سرور ${contextLabel} قطع شد. اینترنت یا سرور را بررسی کرده و دوباره تلاش کنید.`);
      }
      throw err;
    }
    throw new Error(mapFriendlyAiError(500, "", contextLabel));
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export interface PostRawBinaryOptions extends PostAiJsonOptions {
  headers?: Record<string, string>;
}

/**
 * Reliable binary upload helper (e.g. raw MP4/WebM video analysis):
 * - Automatic AbortController timeout so mobile networks never hang forever
 * - Safe JSON parsing that shields against HTML 502/413 proxy error pages
 */
export async function postRawBinaryJson<T = Record<string, unknown>>(
  url: string,
  body: BodyInit,
  options: PostRawBinaryOptions = {}
): Promise<T> {
  const {
    signal: externalSignal,
    timeoutMs = 180_000,
    contextLabel = "آپلود و تحلیل ویدیو",
    headers = {},
  } = options;

  const ctrl = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      const abortErr = new Error("درخواست توسط کاربر متوقف شد.");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      signal: ctrl.signal,
      body,
    });

    const rawText = await res.text();
    const parsed = safeParseJsonObject(rawText);

    if (!res.ok) {
      const serverErr =
        parsed && typeof parsed.error === "string" ? parsed.error : "";
      throw new Error(
        serverErr || mapFriendlyAiError(res.status, rawText.slice(0, 120), contextLabel)
      );
    }

    if (!parsed) {
      throw new Error(`پاسخ نامعتبر از سرور ${contextLabel} دریافت شد. لطفاً دوباره امتحان کنید.`);
    }

    return parsed as T;
  } catch (err: unknown) {
    if (timedOut) {
      throw new Error(mapFriendlyAiError(504, "timeout", contextLabel));
    }
    if ((err as { name?: string })?.name === "AbortError") {
      throw err;
    }
    if (err instanceof Error) {
      if (/Failed to fetch|NetworkError/i.test(err.message)) {
        throw new Error(`ارتباط با سرور ${contextLabel} قطع شد. اینترنت یا حجم فایل را بررسی کنید.`);
      }
      throw err;
    }
    throw new Error(mapFriendlyAiError(500, "", contextLabel));
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}
