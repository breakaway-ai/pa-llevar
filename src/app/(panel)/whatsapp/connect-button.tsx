"use client";

import { useEffect, useRef, useState } from "react";
import { completeEmbeddedSignup } from "./actions";

type SessionInfo = { wabaId?: string; phoneNumberId?: string };

type FacebookAuth = { authResponse?: { code?: string } | null; status?: string };

type FacebookSdk = {
  init: (opts: { appId: string; cookie: boolean; xfbml: boolean; version: string }) => void;
  login: (callback: (response: FacebookAuth) => void, opts: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

function parseMessage(data: unknown): { event?: string; wabaId?: string; phoneNumberId?: string } | null {
  const payload = typeof data === "string" ? safeJson(data) : data;
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { type?: unknown; event?: unknown; data?: { waba_id?: unknown; phone_number_id?: unknown } };
  if (record.type !== "WA_EMBEDDED_SIGNUP") return null;
  return {
    event: typeof record.event === "string" ? record.event : undefined,
    wabaId: typeof record.data?.waba_id === "string" ? record.data.waba_id : undefined,
    phoneNumberId: typeof record.data?.phone_number_id === "string" ? record.data.phone_number_id : undefined,
  };
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * Embedded Signup v4 with coexistence. The configuration id is a Login for
 * Business v4 config; `featureType` is what shows the WhatsApp Business app path.
 * v2/v3 `extras.version` is intentionally not sent.
 */
export function ConnectWhatsApp(props: {
  appId: string;
  configId: string;
  graphVersion: string;
  connected: boolean;
}) {
  const session = useRef<SessionInfo>({});
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== "https://www.facebook.com" && event.origin !== "https://web.facebook.com") return;
      const info = parseMessage(event.data);
      if (!info) return;
      if (info.wabaId) session.current.wabaId = info.wabaId;
      if (info.phoneNumberId) session.current.phoneNumberId = info.phoneNumberId;
      if (info.event === "CANCEL") setError("Se canceló la conexión.");
      if (info.event === "ERROR") setError("Meta no pudo abrir la conexión. Intenta de nuevo.");
    }
    window.addEventListener("message", onMessage);

    function init() {
      window.FB?.init({ appId: props.appId, cookie: true, xfbml: false, version: props.graphVersion });
      setReady(true);
    }
    if (window.FB) init();
    else {
      window.fbAsyncInit = init;
      const script = document.createElement("script");
      script.src = "https://connect.facebook.net/es_LA/sdk.js";
      script.async = true;
      script.crossOrigin = "anonymous";
      document.body.appendChild(script);
    }
    return () => window.removeEventListener("message", onMessage);
  }, [props.appId, props.graphVersion]);

  async function waitForSession(): Promise<SessionInfo> {
    const started = Date.now();
    while (!session.current.wabaId && Date.now() - started < 1500) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return session.current;
  }

  function connect() {
    const FB = window.FB;
    if (!FB) {
      setError("No se cargó el inicio de sesión de Meta.");
      return;
    }
    setError(null);
    setWarning(null);
    setBusy(true);
    // Must run in the click, before any await, or the browser blocks the popup.
    FB.login(
      (response) => {
        const code = response.authResponse?.code;
        if (!code) {
          setBusy(false);
          setError("No se autorizó la conexión.");
          return;
        }
        void waitForSession().then(async (info) => {
          const result = await completeEmbeddedSignup({
            code,
            wabaId: info.wabaId,
            phoneNumberId: info.phoneNumberId,
          });
          setBusy(false);
          if (!result.ok) setError(result.error);
          else if (result.warning) setWarning(result.warning);
        });
      },
      {
        config_id: props.configId,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: "whatsapp_business_app_onboarding",
          sessionInfoVersion: "3",
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={connect}
        disabled={!ready || busy}
        aria-busy={busy}
        className="btn btn-cilantro h-12 w-full"
      >
        {busy ? "Conectando…" : props.connected ? "Reconectar WhatsApp" : "Conectar WhatsApp"}
      </button>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : null}
      {warning ? (
        <p role="status" className="rounded-2xl bg-maiz px-4 py-3 text-sm font-semibold text-maiz-deep">
          {warning}
        </p>
      ) : null}
    </div>
  );
}
