import Link from "next/link";
import { IconBack, IconPhone } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { requireRestaurant } from "@/lib/auth";
import { serverDb } from "@/lib/db/server";
import { whatsappStatus } from "@/lib/whatsapp/status";
import { SignOutButton } from "../sign-out-button";
import { RenameForm } from "./rename-form";

export const metadata = { title: "Ajustes · Pa' llevar" };

export default async function SettingsPage() {
  const { restaurant } = await requireRestaurant();
  const [status, { data }] = await Promise.all([whatsappStatus(restaurant.id), (await serverDb()).auth.getUser()]);
  const connected = Boolean(status.phoneNumberId && status.wabaId);

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader title="Ajustes" lede="El nombre de tu fonda, el WhatsApp y tu cuenta." />

      <section aria-labelledby="fonda" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="fonda" className="font-display text-xl font-semibold text-barro-deep">
          Tu fonda
        </h2>
        <RenameForm name={restaurant.name} />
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
