import { missingMetaSignup, requireMetaSignup, whatsAppGraphVersion } from "@/lib/env";
import { requireRestaurant } from "@/lib/auth";
import { formatTime } from "@/lib/domain/time";
import { whatsappStatus } from "@/lib/whatsapp/status";
import { ConnectWhatsApp } from "./connect-button";
import { RetryWebhook } from "./retry-webhook";

export const metadata = { title: "WhatsApp · Pa' llevar" };

export default async function WhatsAppPage() {
  const { restaurant } = await requireRestaurant();
  const status = await whatsappStatus(restaurant.id);
  const missing = missingMetaSignup();
  const connected = Boolean(status.phoneNumberId && status.wabaId);
  let config: { appId: string; configId: string; graphVersion: string } | null = null;
  if (missing.length === 0) {
    const ready = requireMetaSignup();
    config = { appId: ready.appId, configId: ready.configId, graphVersion: ready.graphVersion };
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-orange-950">WhatsApp</h1>
      <p className="text-stone-600">
        Conecta el WhatsApp Business que ya usas en el celular. El número se queda en la app y el bot contesta por la
        misma línea.
      </p>

      {connected ? (
        <section className="flex flex-col gap-1 rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-stone-500">Número conectado</p>
          <p className="text-xl font-bold text-orange-950">{status.displayPhone ?? status.phoneNumberId}</p>
          {status.connectedAt ? (
            <p className="text-sm text-stone-500">Desde {formatTime(status.connectedAt)}</p>
          ) : null}
          <p className="text-sm text-stone-500">Cuenta {status.wabaId}</p>
          {status.webhookAt ? (
            <p className="text-sm font-medium text-green-800">Webhook de esta cuenta registrado.</p>
          ) : (
            <p className="text-sm font-medium text-amber-800">
              Falta registrar el webhook de esta cuenta{status.webhookError ? `: ${status.webhookError}` : "."}
            </p>
          )}
        </section>
      ) : (
        <p className="rounded-2xl bg-white p-4 text-stone-600">Todavía no hay un número conectado.</p>
      )}

      {config ? (
        <ConnectWhatsApp
          appId={config.appId}
          configId={config.configId}
          graphVersion={config.graphVersion || whatsAppGraphVersion()}
          connected={connected}
        />
      ) : (
        <section className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Faltan variables para conectar un número:</p>
          <ul className="mt-2 list-disc pl-5">
            {missing.map((name) => (
              <li key={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </section>
      )}

      {connected && !status.webhookAt ? <RetryWebhook /> : null}

      <p className="text-xs text-stone-500">
        En la app de Meta, el campo <code>smb_message_echoes</code> tiene que estar suscrito. Eso no cambia la URL del
        webhook de la app: cada fonda registra la suya.
      </p>
    </div>
  );
}
