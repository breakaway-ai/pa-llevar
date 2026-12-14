import Link from "next/link";
import { IconBack, IconPhone } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { requireRestaurant } from "@/lib/auth";
import { adminDb } from "@/lib/db/admin";
import { serverDb } from "@/lib/db/server";
import type { CodiStatus } from "@/lib/db/types";
import { refreshRestaurantClabe, type ClabeView } from "@/lib/pey/clabe";
import { whatsappStatus } from "@/lib/whatsapp/status";
import { SignOutButton } from "../sign-out-button";
import { ClabeForm } from "./clabe-form";
import { RenameForm } from "./rename-form";
import { ThanksForm } from "./thanks-form";
import { ToneForm } from "./tone-form";

export const metadata = { title: "Ajustes · Pa' llevar" };

export default async function SettingsPage() {
  const { restaurant } = await requireRestaurant();
  const [status, { data }, prefs] = await Promise.all([
    whatsappStatus(restaurant.id),
    (await serverDb()).auth.getUser(),
    adminDb()
      .from("restaurants")
      .select(
        "thank_on_delivery, google_review_url, bot_tone, pey_bank_account_id, clabe_last4, account_holder_name, codi_status, codi_error, codi_checked_at",
      )
      .eq("id", restaurant.id)
      .single(),
  ]);
  const connected = Boolean(status.phoneNumberId && status.wabaId);
  const row = prefs.data;
  const clabe = await refreshRestaurantClabe(restaurant.id, {
    peyBankAccountId: row?.pey_bank_account_id ?? null,
    clabeLast4: row?.clabe_last4 ?? null,
    accountHolderName: row?.account_holder_name ?? null,
    codiStatus: row?.codi_status ?? null,
    codiError: row?.codi_error ?? null,
    codiCheckedAt: row?.codi_checked_at ?? null,
  });

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader
        title="Ajustes"
        lede="El nombre de tu fonda, la cuenta para cobrar, cómo habla el bot y tu WhatsApp."
      />

      <section aria-labelledby="fonda" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="fonda" className="font-display text-xl font-semibold text-barro-deep">
          Tu fonda
        </h2>
        <RenameForm name={restaurant.name} />
      </section>

      <section aria-labelledby="clabe" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="clabe" className="font-display text-xl font-semibold text-barro-deep">
          Cuenta para cobrar (CLABE)
        </h2>
        <ClabeNote view={clabe} />
        <ClabeForm holder={clabe.accountHolderName ?? ""} hasAccount={Boolean(clabe.peyBankAccountId)} />
      </section>

      <section aria-labelledby="tono" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="tono" className="font-display text-xl font-semibold text-barro-deep">
          Cómo habla el bot
        </h2>
        <ToneForm tone={prefs.data?.bot_tone ?? null} />
      </section>

      <section aria-labelledby="gracias" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="gracias" className="font-display text-xl font-semibold text-barro-deep">
          Después de entregar
        </h2>
        <ThanksForm
          thank={prefs.data?.thank_on_delivery ?? false}
          reviewUrl={prefs.data?.google_review_url ?? null}
        />
      </section>

      <Link
        href="/whatsapp"
        className="card tap flex min-h-16 items-center gap-3 p-4 transition-colors duration-150 hover:bg-crema sm:p-5"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-maiz text-barro-deep">
          <IconPhone className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold text-cacao">WhatsApp</span>
          <span className={`text-sm font-semibold ${connected ? "text-cilantro" : "text-maiz-deep"}`}>
            {connected ? `Conectado: ${status.displayPhone ?? status.phoneNumberId}` : "Sin conectar. Toca para conectarlo."}
          </span>
        </span>
        <IconBack className="size-5 shrink-0 rotate-180 text-cacao-suave" />
      </Link>

      <section aria-labelledby="cuenta" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="cuenta" className="font-display text-xl font-semibold text-barro-deep">
          Tu cuenta
        </h2>
        {data.user?.email ? (
          <p className="text-cacao">
            Entras con <strong className="font-bold break-all">{data.user.email}</strong>
          </p>
        ) : null}
        <SignOutButton />
      </section>
    </div>
  );
}

function ClabeNote({ view }: { view: ClabeView }) {
  const status = view.codiStatus;
  if (!view.peyBankAccountId || !status) {
    return (
      <p className="text-sm text-cacao-suave">
        Registra la CLABE de la fonda para cobrar con CoDi. Sin ella, los pedidos se pagan en la caja.
      </p>
    );
  }
  if (status === "ACTIVE") {
    return (
      <p role="status" className="text-sm font-semibold text-cilantro">
        Ya puedes cobrar con CoDi. Terminación {view.clabeLast4}
        {view.accountHolderName ? `, a nombre de ${view.accountHolderName}` : ""}.
      </p>
    );
  }
  if (status === "ERROR") {
    return (
      <p role="alert" className="alert">
        {view.codiError || "Banxico no pudo activar esta CLABE."} Puedes cambiarla abajo.
      </p>
    );
  }
  return (
    <p role="status" className="text-sm text-cacao">
      <StatusLabel status={status} /> Banxico la valida en hasta 5 días hábiles. Mientras tanto, los pedidos se pagan en
      la caja.
      {view.clabeLast4 ? ` Terminación ${view.clabeLast4}.` : ""}
    </p>
  );
}

function StatusLabel({ status }: { status: CodiStatus }) {
  if (status === "PROCESSING") return <strong className="font-bold">En proceso.</strong>;
  return <strong className="font-bold">En validación.</strong>;
}
