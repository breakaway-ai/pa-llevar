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
        <div className="flex flex-col gap-14 md:gap-20">
          <header className="sticky top-0 z-10 -mx-5 -mt-6 flex items-center justify-between gap-4 border-b border-line bg-crema/95 px-5 py-3 md:-mx-8 md:-mt-10 md:px-8">
            <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-full">
              <BrandMark size={40} />
              <Wordmark className="text-xl text-barro-deep" />
              <span className="hidden border-l border-line pl-3 text-sm font-semibold text-cacao-suave sm:inline">
                Para fonditas de México
              </span>
            </Link>
            <Link href="/login" className="btn btn-ghost">
              Entrar
            </Link>
          </header>

          <section
            aria-labelledby="titulo"
            className="grid items-center gap-12 lg:min-h-[calc(100svh-12rem)] lg:grid-cols-12 lg:gap-8"
          >
            <div className="flex flex-col gap-5 lg:col-span-7">
              <h1 id="titulo" className="max-w-[14ch] font-display text-hero font-semibold tracking-tight text-barro-deep">
                Tu fonda toma pedidos y cobra sola por WhatsApp.
              </h1>
              <p className="max-w-[46ch] text-lg leading-relaxed text-cacao-suave md:text-xl">
                Un bot con inteligencia artificial atiende a tus clientes, les cobra con CoDi y te avisa cuando el pedido ya
                está pagado. Tú solo cocinas.
              </p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                {waLink ? (
                  <a href={waLink} className="btn btn-cilantro btn-lg">
                    Pedir por WhatsApp
                  </a>
                ) : null}
                <Link href="/login" className={`btn btn-lg ${waLink ? "btn-secondary" : "btn-primary"}`}>
                  Entrar al panel de la fonda
                </Link>
              </div>
            </div>
            <div className="lg:col-span-5">
              <KitchenCard />
            </div>
          </section>

          <section aria-labelledby="como" className="flex flex-col gap-8">
            <h2 id="como" className="font-display text-section font-semibold tracking-tight text-barro-deep">
              Cómo funciona
            </h2>
            <ol className="grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 border-line lg:grid-cols-1 lg:border-t-2 lg:pt-5"
                >
                  <span aria-hidden className="font-display text-5xl leading-[0.9] font-semibold text-barro tabular-nums">
                    {i + 1}
                  </span>
                  <div className="lg:mt-4">
                    <h3 className="font-display text-xl leading-snug font-semibold text-barro-deep">{step.title}</h3>
                    <p className="mt-1.5 leading-relaxed text-cacao-suave">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section
            aria-labelledby="probar"
            className="on-barro grid gap-8 rounded-[2rem] bg-barro-deep p-6 text-papel md:p-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-12"
          >
            <div className="flex flex-col gap-5">
              <h2 id="probar" className="font-display text-section font-semibold tracking-tight">
                Pruébalo
              </h2>
              <ol className="list-decimal space-y-3 pl-5 text-lg leading-relaxed marker:font-display marker:font-semibold marker:text-maiz">
                <li>
                  {waLink ? (
                    <>
                      Escríbele al bot por WhatsApp al{" "}
                      <a href={waLink} className="text-link tabular-nums">
                        +{whatsapp}
                      </a>{" "}
                      y pide algo del menú de hoy.
                    </>
                  ) : (
                    "Escríbele al bot por WhatsApp y pide algo del menú de hoy."
                  )}
                </li>
                <li>
                  Confirma el pedido. Te llega un cobro CoDi de <strong className="text-maiz">un centavo</strong> a la app de
                  tu banco (es una demostración: cualquier pedido cuesta $0.01).
                </li>
                <li>Autoriza el cobro. El bot te confirma el pago en segundos.</li>
                <li>Entra al panel y mira tu pedido como “Pagado”.</li>
              </ol>
            </div>
            <div className="flex flex-col justify-end gap-4">
              {demoEmail && demoPassword ? (
                <div className="rounded-2xl bg-maiz p-5 text-cacao">
                  <p className="font-display text-lg font-semibold text-barro-deep">Datos de prueba del panel</p>
                  <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
                    <dt className="text-cacao-suave">Usuario</dt>
                    <dd className="font-bold break-all">{demoEmail}</dd>
                    <dt className="text-cacao-suave">Contraseña</dt>
                    <dd className="font-bold break-all">{demoPassword}</dd>
                  </dl>
                </div>
              ) : null}
              <p className="text-sm leading-relaxed text-papel/85">
                Tu número debe estar dado de alta en CoDi en la app de tu banco para recibir la notificación. Si no, pídele al
                bot el código QR.
              </p>
            </div>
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
    <div aria-hidden className="relative mx-auto w-full max-w-md py-4">
      <div className="absolute inset-0 rotate-3 rounded-[2rem] bg-maiz" />
      <div className="card relative -rotate-1 overflow-hidden shadow-lift">
        <div className="flex items-center justify-between bg-barro-deep px-5 py-4 text-papel">
          <p className="font-display text-xl font-semibold">En la cocina</p>
          <span className="badge bg-maiz text-barro-deep">Hoy</span>
        </div>
        <div className="flex flex-col gap-4 p-5 md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-4xl leading-none font-semibold text-cacao tabular-nums">#18</p>
              <p className="mt-1.5 font-bold text-barro">Mesa 4</p>
            </div>
            <span className="badge bg-cilantro text-papel">Pagado</span>
          </div>
          <ul className="flex flex-col gap-1.5 text-lg text-cacao">
            <li>
              <span className="font-bold tabular-nums">2 ×</span> Chilaquiles verdes
            </li>
            <li>
              <span className="font-bold tabular-nums">1 ×</span> Agua de jamaica
            </li>
          </ul>
          <p className="border-t-2 border-dashed border-line pt-4 font-display text-4xl font-semibold tabular-nums">$195.00</p>
          <p className="text-sm text-cacao-suave">Suena en cuanto el cliente autoriza el CoDi.</p>
        </div>
      </div>
    </div>
  );
}
