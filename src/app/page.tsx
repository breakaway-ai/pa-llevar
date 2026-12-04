import Link from "next/link";

export const metadata = {
  title: "Pa' llevar · Pedidos por WhatsApp para fonditas",
  description:
    "Tus clientes piden por WhatsApp, pagan con CoDi desde la app de su banco y tú ves el pedido pagado en la cocina.",
};

// Read at request time, so changing them in Vercel does not need a new build.
export const dynamic = "force-dynamic";

const STEPS = [
  {
    icon: "📷",
    title: "La fonda sube la foto del menú",
    text: "Una foto del pizarrón o de la hoja del día. La IA saca platillos y precios, la dueña los revisa y publica.",
  },
  {
    icon: "💬",
    title: "El cliente pide por WhatsApp",
    text: "Escribe como le escribiría a la fonda: “dos de chilaquiles y un agua, para llevar”. El bot arma el pedido y confirma el total.",
  },
  {
    icon: "📲",
    title: "Paga con CoDi en su banco",
    text: "Le llega la solicitud de cobro a la app de su banco y la autoriza. Si no le llega, el bot le manda un QR. Sin comisión y al instante.",
  },
  {
    icon: "🔔",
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
    <main className="flex-1 bg-orange-50 text-stone-900">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-10">
        <header className="flex flex-col gap-3">
          <p className="text-5xl" aria-hidden>
            🥡
          </p>
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-700">Pa&apos; llevar</p>
          <h1 className="text-4xl font-bold leading-tight text-orange-950">
            Tu fonda toma pedidos y cobra sola por WhatsApp.
          </h1>
          <p className="text-lg text-stone-700">
            Un bot con inteligencia artificial atiende a tus clientes, les cobra con CoDi y te avisa cuando el pedido ya
            está pagado. Tú solo cocinas.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            {waLink ? (
              <a
                href={waLink}
                className="flex h-14 items-center justify-center rounded-2xl bg-green-700 px-6 text-lg font-semibold text-white shadow-sm"
              >
                Pedir por WhatsApp
              </a>
            ) : null}
            <Link
              href="/login"
              className="flex h-14 items-center justify-center rounded-2xl border-2 border-orange-300 bg-white px-6 text-lg font-semibold text-orange-800"
            >
              Entrar al panel de la fonda
            </Link>
          </div>
        </header>

        <section aria-labelledby="como" className="flex flex-col gap-3">
          <h2 id="como" className="text-2xl font-bold text-orange-950">
            Cómo funciona
          </h2>
          <ol className="flex flex-col gap-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm">
                <span className="text-3xl" aria-hidden>
                  {step.icon}
                </span>
                <div>
                  <h3 className="font-semibold">
                    {i + 1}. {step.title}
                  </h3>
                  <p className="text-stone-600">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="probar" className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 id="probar" className="text-2xl font-bold text-orange-950">
            Pruébalo
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-stone-700">
            <li>
              {waLink ? (
                <>
                  Escríbele al bot por WhatsApp al{" "}
                  <a href={waLink} className="font-semibold text-green-800 underline">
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
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-orange-50 p-3 text-sm">
              <dt className="text-stone-500">Usuario de prueba</dt>
              <dd className="font-mono font-semibold">{demoEmail}</dd>
              <dt className="text-stone-500">Contraseña</dt>
              <dd className="font-mono font-semibold">{demoPassword}</dd>
            </dl>
          ) : null}
          <p className="text-sm text-stone-500">
            Tu número debe estar dado de alta en CoDi en la app de tu banco para recibir la notificación. Si no, pídele al
            bot el código QR.
          </p>
        </section>

        <footer className="flex flex-col gap-1 text-sm text-stone-500">
          <p>Hecho en México para el Hackatón México 2026.</p>
          <p>
            <Link href="/privacidad" className="underline">
              Aviso de privacidad
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
