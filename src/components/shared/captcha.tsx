"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Cloudflare Turnstile for Supabase Auth bot protection.
 * Inactive until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. Then the widget renders and its token is sent as
 * `captchaToken` on sign-up, sign-in, resend and password-reset calls. Turn on CAPTCHA in Supabase only
 * AFTER the site key is deployed, otherwise those calls fail.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
export const captchaEnabled = Boolean(SITE_KEY);

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve();
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Couldn't load the security check"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

function Widget({
  onToken,
  widgetId,
}: {
  onToken: (t: string | null) => void;
  widgetId: React.RefObject<string | null>;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !el.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(el.current, {
          sitekey: SITE_KEY,
          theme: "auto",
          size: "flexible",
          callback: (t: string) => onToken(t),
          "expired-callback": () => onToken(null),
          "error-callback": () => onToken(null),
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [onToken, widgetId]);
  return (
    <div>
      <div ref={el} className="min-h-[65px]" />
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          The security check couldn&apos;t load. Check your connection or disable blockers, then reload.
        </p>
      )}
    </div>
  );
}

/** `{ element, token, ready, reset }`. Tokens are single-use: call `reset()` after every auth attempt. */
export function useCaptcha() {
  const [token, setToken] = useState<string | null>(null);
  const widgetId = useRef<string | null>(null);
  const reset = useCallback(() => {
    setToken(null);
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, []);
  return {
    enabled: captchaEnabled,
    token: token ?? undefined,
    ready: !captchaEnabled || !!token,
    reset,
    element: captchaEnabled ? <Widget onToken={setToken} widgetId={widgetId} /> : null,
  };
}
