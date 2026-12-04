import Link from "next/link";
import { BrandMark, Wordmark } from "@/components/brand";
import { PublicFrame, SiteFooter } from "@/components/ui";

export const metadata = {
  title: "Pa' llevar · Pedidos por WhatsApp para fonditas",
  description:
    "Tus clientes piden por WhatsApp, pagan con CoDi desde la app de su banco y tú ves el pedido pagado en la cocina.",
};

// Read at request time, so changing them in Vercel does not need a new build.
export const dynamic = "force-dynamic";

const STEPS = [
  {
    title: "La fonda sube la foto del menú",
    text: "Una foto del pizarrón o de la hoja del día. La IA saca platillos y precios, la dueña los revisa y publica.",
  },
  {
    title: "El cliente pide por WhatsApp",
    text: "Escribe como le escribiría a la fonda: “dos de chilaquiles y un agua, para llevar”. El bot arma el pedido y confirma el total.",
  },
  {
    title: "Paga con CoDi en su banco",
    text: "Le llega la solicitud de cobro a la app de su banco y la autoriza. Si no le llega, el bot le manda un QR. Sin comisión y al instante.",
  },
  {
    title: "La cocina ve el pedido pagado",
    text: "El pedido cambia a “Pagado” y suena en el panel, sin recargar. Nadie revisa comprobantes ni transferencias.",
  },
];

export default function Landing() {
  const whatsapp = process.env.BOT_WHATSAPP?.replace(/\D/g, "");
  const demoEmail = process.env.DEMO_PANEL_EMAIL;
  const demoPassword = process.env.DEMO_PANEL_PASSWORD;
  const waLink = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent("Hola, ¿qué hay de comer hoy?")}` : null;

  return (
    <main className="flex flex-1 flex-col">
      <PublicFrame>
        <div className="flex flex-col gap-10 md:gap-14">
          <header className="sticky top-0 z-10 -mx-5 flex items-center justify-between border-b border-line bg-crema px-5 py-3 md:-mx-8 md:px-8">
            <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-full">
              <BrandMark size={40} />
              <Wordmark className="text-xl text-barro-deep" />
            </Link>
            <Link href="/login" className="btn btn-ghost px-3">
              Entrar
            </Link>
          </header>

          <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:gap-12">
            <div className="flex flex-col gap-4">
              <p className="eyebrow">Para fonditas de México</p>
              <h1 className="font-display text-[2.45rem] font-semibold leading-[1.05] tracking-tight text-barro-deep md:text-6xl">
                Tu fonda toma pedidos y cobra sola por WhatsApp.
              </h1>
              <p className="max-w-prose text-lg leading-relaxed text-cacao-suave">
                Un bot con inteligencia artificial atiende a tus clientes, les cobra con CoDi y te avisa cuando el pedido ya
                está pagado. Tú solo cocinas.
              </p>
              <div className="mt-1 flex flex-col gap-3 sm:flex-row">
                {waLink ? (
                  <a href={waLink} className="btn btn-cilantro h-14 px-6 text-lg">
                    Pedir por WhatsApp
                  </a>
                ) : null}
                <Link href="/login" className={`btn h-14 px-6 text-lg ${waLink ? "btn-secondary" : "btn-primary"}`}>
                  Entrar al panel de la fonda
                </Link>
              </div>
            </div>
            <KitchenCard />
          </div>

          <section aria-labelledby="como" className="flex flex-col gap-4">
            <h2 id="como" className="font-display text-3xl font-semibold tracking-tight text-barro-deep">
              Cómo funciona
            </h2>
            <ol className="grid gap-3 md:grid-cols-2">
              {STEPS.map((step, i) => (
                <li key={step.title} className="card flex gap-4 p-4">
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-barro font-display text-lg font-semibold text-papel"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold leading-snug text-barro-deep">{step.title}</h3>
                    <p className="mt-1 leading-relaxed text-cacao-suave">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="probar" className="card flex flex-col gap-4 p-5 md:p-6">
            <h2 id="probar" className="font-display text-3xl font-semibold tracking-tight text-barro-deep">
              Pruébalo
            </h2>
            <ol className="list-decimal space-y-2 pl-5 leading-relaxed text-cacao marker:font-bold marker:text-barro">
              <li>
                {waLink ? (
                  <>
                    Escríbele al bot por WhatsApp al{" "}
                    <a href={waLink} className="text-link inline-flex min-h-11 items-center">
                      +{whatsapp}
                    </a>{" "}
                    y pide algo del menú de hoy.
                  </>
                ) : (
                  "Escríbele al bot por WhatsApp y pide algo del menú de hoy."
                )}
              </li>
              <li>
                Confirma el pedido. Te llega un cobro CoDi de <strong>un centavo</strong> a la app de tu banco (es una
                demostración: cualquier pedido cuesta $0.01).
              </li>
              <li>Autoriza el cobro. El bot te confirma el pago en segundos.</li>
              <li>Entra al panel y mira tu pedido como “Pagado”.</li>
            </ol>
            {demoEmail && demoPassword ? (
              <div className="rounded-2xl bg-maiz/70 p-4">
                <p className="text-sm font-bold text-barro-deep">Datos de prueba del panel</p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-cacao-suave">Usuario</dt>
                  <dd className="font-semibold break-all">{demoEmail}</dd>
                  <dt className="text-cacao-suave">Contraseña</dt>
                  <dd className="font-semibold break-all">{demoPassword}</dd>
                </dl>
              </div>
            ) : null}
            <p className="text-sm leading-relaxed text-cacao-suave">
              Tu número debe estar dado de alta en CoDi en la app de tu banco para recibir la notificación. Si no, pídele al
              bot el código QR.
            </p>
          </section>

          <SiteFooter />
        </div>
      </PublicFrame>
    </main>
  );
}

/** Ilustra el panel. No es un pedido real. */
function KitchenCard() {
  return (
    <aside aria-hidden className="card overflow-hidden">
      <div className="flex items-center justify-between bg-barro-deep px-4 py-3 text-papel">
        <p className="font-display text-lg font-semibold">En la cocina</p>
        <span className="badge bg-maiz text-barro-deep">Hoy</span>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-2xl font-semibold leading-none text-cacao">#18</p>
            <p className="mt-1 text-sm font-semibold text-barro">Mesa 4</p>
          </div>
          <span className="badge bg-cilantro text-papel">Pagado</span>
        </div>
        <ul className="flex flex-col gap-1 text-cacao">
          <li>
            <span className="font-bold tabular-nums">2 ×</span> Chilaquiles verdes
          </li>
          <li>
            <span className="font-bold tabular-nums">1 ×</span> Agua de jamaica
          </li>
        </ul>
        <p className="border-t border-line pt-3 font-display text-2xl font-semibold tabular-nums">$195.00</p>
        <p className="text-sm text-cacao-suave">Suena en cuanto el cliente autoriza el CoDi.</p>
      </div>
    </aside>
  );
}
