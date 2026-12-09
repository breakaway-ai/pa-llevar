import { IconPhone } from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { missingMetaSignup, requireMetaSignup, whatsAppGraphVersion } from "@/lib/env";
import { requireRestaurant } from "@/lib/auth";
import { isDemoAccount } from "@/lib/demo-account";
import { serverDb } from "@/lib/db/server";
import { formatTime } from "@/lib/domain/time";
import { whatsappStatus } from "@/lib/whatsapp/status";
import { ConnectWhatsApp } from "./connect-button";
import { DisconnectWhatsApp } from "./disconnect-button";
import { RetryWebhook } from "./retry-webhook";

export const metadata = { title: "WhatsApp · Pa' llevar" };

export default async function WhatsAppPage({ searchParams }: PageProps<"/whatsapp">) {
  const params = await searchParams;
  const disconnected = (Array.isArray(params.desconectado) ? params.desconectado[0] : params.desconectado) ?? null;
  const { restaurant } = await requireRestaurant();
  const supabase = await serverDb();
  const { data: userData } = await supabase.auth.getUser();
  const demo = isDemoAccount(userData.user?.email);
  const status = await whatsappStatus(restaurant.id);
  const missing = missingMetaSignup();
  const connected = Boolean(status.phoneNumberId && status.wabaId);
  let config: { appId: string; configId: string; graphVersion: string } | null = null;
  if (missing.length === 0) {
    const ready = requireMetaSignup();
    config = { appId: ready.appId, configId: ready.configId, graphVersion: ready.graphVersion };
  }

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader
        title="WhatsApp"
        lede="Conecta el WhatsApp Business que ya usas en el celular. El número se queda en la app y el bot contesta por la misma línea."
      />

      {disconnected === "1" ? (
        <p role="status" className="notice">
          WhatsApp desconectado. El número sigue en tu celular y lo puedes volver a conectar.
        </p>
      ) : null}
      {disconnected === "parcial" ? (
        <p role="status" className="notice">
          El número ya no está ligado a esta fonda. Meta no confirmó la baja. Si siguen llegando mensajes aquí,
          quita la app también desde el administrador de WhatsApp.
        </p>
      ) : null}

      {connected ? (
        <section className="card flex flex-col gap-1 p-4">
          <p className="text-sm font-bold text-cacao-suave">Número conectado</p>
          <p className="font-display text-figure font-semibold text-barro-deep tabular-nums">{status.displayPhone ?? status.phoneNumberId}</p>
          {status.connectedAt ? (
            <p className="text-sm text-cacao-suave">
              Desde <time dateTime={status.connectedAt}>{formatTime(status.connectedAt)}</time>
            </p>
          ) : null}
          <p className="text-sm text-cacao-suave">Cuenta {status.wabaId}</p>
          {status.webhookAt ? (
            <p className="text-sm font-bold text-cilantro">Webhook de esta cuenta registrado.</p>
          ) : (
            <p className="text-sm font-bold text-maiz-deep">
              Falta registrar el webhook de esta cuenta{status.webhookError ? `: ${status.webhookError}` : "."}
            </p>
          )}
        </section>
      ) : (
        <EmptyState title="Todavía no hay un número conectado" icon={<IconPhone className="size-7" />}>
          Cuando conectes el WhatsApp de la fonda, el número y el estado del webhook aparecen aquí.
        </EmptyState>
      )}

      {config ? (
        <ConnectWhatsApp
          appId={config.appId}
          configId={config.configId}
          graphVersion={config.graphVersion || whatsAppGraphVersion()}
          connected={connected}
        />
      ) : (
        <section className="notice p-4">
          <p className="font-extrabold">Faltan variables para conectar un número:</p>
          <ul className="mt-2 list-disc pl-5">
            {missing.map((name) => (
              <li key={name}>
                <code className="font-bold">{name}</code>
              </li>
            ))}
          </ul>
        </section>
      )}

      {connected && demo ? (
        <p className="text-sm leading-relaxed text-cacao-suave">
          Esta es la cuenta de demostración. El WhatsApp se queda conectado para que cualquiera pueda pedir.
        </p>
      ) : null}
      {connected && !demo ? <DisconnectWhatsApp /> : null}

      {connected && !status.webhookAt ? <RetryWebhook /> : null}

      <p className="text-xs leading-relaxed text-cacao-suave">
        En la app de Meta, el campo <code className="font-bold">smb_message_echoes</code> tiene que estar suscrito. Eso no
        cambia la URL del webhook de la app: cada fonda registra la suya.
      </p>
    </div>
  );
}
