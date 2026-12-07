import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { BrandMark, PapelPicado, Wordmark } from "@/components/brand";
import {
  IconBank,
  IconBell,
  IconCamera,
  IconCard,
  IconChart,
  IconChat,
  IconCheck,
  IconMenu,
  IconPeople,
  IconPercent,
  IconPhone,
  IconReceipt,
} from "@/components/icons";
import { PublicFrame, SiteFooter } from "@/components/ui";
import { ContactForm } from "./_contacto/form";
import { LandingMotion, LiftCard, LogoHover } from "./_landing/animations";
import { MOTION_BOOT } from "./_landing/boot";

export const metadata = {
  title: "Pa' llevar · Pedidos por WhatsApp para fonditas",
  description:
    "Tus clientes piden por WhatsApp, pagan con CoDi desde la app de su banco y tú ves el pedido pagado en la cocina.",
};

// Read at request time, so changing them in Vercel does not need a new build.
export const dynamic = "force-dynamic";

const STEPS = [
  {
    time: "8:30",
    title: "Subes la foto del menú",
    text: "Del pizarrón o de la hoja del día. La IA saca platillos y precios; tú los revisas y publicas.",
  },
  {
    time: "13:02",
    title: "El cliente pide por WhatsApp",
    text: "Escribe como siempre: “dos de chilaquiles y un agua, para llevar”. El bot arma el pedido y confirma el total.",
  },
  {
    time: "13:03",
    title: "Paga con CoDi en su banco",
    text: "Le llega el cobro a la app de su banco y lo autoriza. Si no le llega, el bot le manda un QR.",
  },
  {
    time: "13:03",
    title: "La cocina ve el pedido pagado",
    text: "El pedido cambia a “Pagado” y suena el panel, sin recargar. Nadie revisa comprobantes.",
  },
];

const BEFORE_AFTER = [
  {
    topic: "Cobrar",
    Icon: IconReceipt,
    before: "Pides captura de la transferencia, la buscas en tu banco y a veces ni llegó.",
    after: "El pedido entra marcado como pagado en cuanto el cliente autoriza el CoDi.",
  },
  {
    topic: "Contestar WhatsApp",
    Icon: IconChat,
    before: "El teléfono vibra con las manos en el comal y a la hora de la comida se juntan los mensajes.",
    after: "El bot contesta, arma el pedido y cobra. Si tú respondes en un chat, el bot se hace a un lado ahí.",
  },
  {
    topic: "Menú del día",
    Icon: IconCamera,
    before: "Lo reescribes, le tomas foto y se lo mandas a cada cliente que pregunta qué hay.",
    after: "Subes una foto, revisas lo que leyó la IA y publicas. También te arma la imagen para compartir.",
  },
];

type Feature = {
  title: string;
  text: string;
  Icon: ComponentType<{ className?: string }>;
};

const FEATURES: Feature[] = [
  {
    title: "Clientes que regresan",
    text: "Teléfono, pedidos anteriores y cuánto han gastado, para reconocer a los de confianza.",
    Icon: IconPeople,
  },
  {
    title: "Chats en un lugar",
    text: "La conversación con cada cliente y un switch para pausar o reanudar el bot en ese chat.",
    Icon: IconChat,
  },
  {
    title: "Ventas del periodo",
    text: "Total cobrado, ticket promedio, los días con más movimiento y los platillos que más piden.",
    Icon: IconChart,
  },
  {
    title: "Tu mismo número",
    text: "Conectas el WhatsApp de la fonda y sigues usando la app de WhatsApp Business como siempre.",
    Icon: IconPhone,
  },
];

const PAYMENTS = [
  {
    name: "Terminal de tarjeta",
    Icon: IconCard,
    fee: "Un porcentaje de cada venta, más la terminal",
    confirm: "Al pasar la tarjeta, si el cliente está ahí",
    needs: "Tarjeta y venir a la fonda",
  },
  {
    name: "Transferencia",
    Icon: IconBank,
    fee: "Normalmente ninguna",
    confirm: "Cuando revisas la captura o tu banco",
    needs: "Tu CLABE, transferir y mandarte captura",
  },
  {
    name: "CoDi con Pa' llevar",
    Icon: IconPhone,
    fee: "Sin comisión",
    confirm: "Al instante: el pedido cambia a “Pagado” y suena el panel",
    needs: "WhatsApp y CoDi activo en la app de su banco",
    ours: true,
  },
];

const TECH = [
  { name: "pey", src: "/logos/pey.svg", className: "h-9 w-20" },
  // El PNG oficial es el logo blanco en un cuadro negro: la máscara de luminancia deja solo las letras.
  {
    name: "CoDi",
    src: "/logos/codi.png",
    className: "size-20 -my-4 [mask-mode:luminance]",
  },
  { name: "Claude", src: "/logos/claude.svg", className: "h-7 w-32" },
];

const FAQ = [
  {
    q: "¿Y si se me acaba un platillo?",
    a: "Lo marcas como agotado en el panel. El bot deja de ofrecerlo y, si alguien lo pide, le sugiere algo parecido del menú.",
  },
  {
    q: "¿Mis clientes tienen que instalar otra aplicación?",
    a: "No. Escríbenle a tu número por WhatsApp como siempre. Para pagar usan CoDi en la app del banco que ya tienen en el celular.",
  },
  {
    q: "¿Qué pasa si al cliente no le llega la notificación de CoDi?",
    a: "El bot puede mandarle un código QR para pagar desde la misma conversación. Solo necesita tener CoDi activo en su banco.",
  },
  {
    q: "¿Puedo contestar yo si el bot no entiende?",
    a: "Sí. Si respondes desde WhatsApp Business en ese chat, el bot se pausa ahí y vuelves a tomar la conversación tú. Cuando quieras, lo reanudas desde el panel.",
  },
  {
    q: "¿Cuánto cuesta Pa' llevar?",
    a: "En esta demostración del Hackatón México 2026 el cobro de prueba es de un centavo por pedido para que pruebes el flujo completo sin riesgo. Los precios de producción los definiremos después del evento.",
  },
  {
    q: "¿Necesito saber de tecnología?",
    a: "Si sabes tomar una foto del menú y revisar un pedido en el celular, puedes usarlo. El onboarding te guía para crear la fonda y conectar WhatsApp paso a paso.",
  },
];

export default function Landing() {
  const whatsapp = process.env.BOT_WHATSAPP?.replace(/\D/g, "");
  const waLink = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent("Hola, ¿qué hay de comer hoy?")}`
    : null;

  return (
    <main className="flex flex-1 flex-col">
      <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      <LandingMotion>
        <header className="sticky top-0 z-10 w-full border-b border-line bg-crema/95">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-5 py-3 sm:gap-4 md:px-8">
            <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 rounded-full sm:gap-2.5">
              <BrandMark size={40} />
              <Wordmark className="text-lg whitespace-nowrap text-barro-deep sm:text-xl" />
              <span className="hidden border-l border-line pl-3 text-sm font-semibold text-cacao-suave sm:inline">
                Para fonditas de México
              </span>
            </Link>
            <div className="flex items-center gap-1 sm:gap-2">
              <Link href="/login" className="btn btn-ghost px-3 sm:px-5">
                Entrar
              </Link>
              <a href="#contacto" className="btn btn-primary px-4 sm:px-5">
                Contáctanos
              </a>
            </div>
          </div>
        </header>
        <div data-papel>
          <PapelPicado />
        </div>
        <PublicFrame padBottom={false}>
          <div className="flex flex-col gap-14 md:gap-20">
            <section
              aria-labelledby="titulo"
              className="grid items-center gap-12 lg:min-h-[calc(100svh-12rem)] lg:grid-cols-12 lg:gap-8"
            >
              <div className="flex flex-col gap-5 lg:col-span-7">
                <h1
                  data-hero
                  id="titulo"
                  className="max-w-[14ch] font-display text-hero font-semibold tracking-tight text-barro-deep"
                >
                  Tu fonda toma pedidos y{" "}
                  <span className="bg-[linear-gradient(transparent_62%,var(--color-maiz)_62%)] box-decoration-clone">
                    cobra sola
                  </span>{" "}
                  por WhatsApp.
                </h1>
                <p data-hero className="max-w-[46ch] text-lg leading-relaxed text-cacao-suave md:text-xl">
                  Un bot con inteligencia artificial atiende a tus clientes, les cobra con CoDi y te avisa cuando el
                  pedido ya está pagado. Tú solo cocinas.
                </p>
                <div data-hero className="mt-2 flex flex-col gap-3 sm:flex-row">
                  {waLink ? (
                    <a href={waLink} className="btn btn-cilantro btn-lg">
                      Pedir por WhatsApp
                    </a>
                  ) : null}
                  <a href="#contacto" className={`btn btn-lg ${waLink ? "btn-secondary" : "btn-primary"}`}>
                    Pedir cuenta para mi fonda
                  </a>
                </div>
              </div>
              <div data-hero-card className="lg:col-span-5">
                <KitchenCard />
              </div>
            </section>

            <section aria-labelledby="tecnologia" className="flex flex-col items-center gap-6 text-center">
              <div aria-hidden className="serape w-full max-w-xs" />
              <h2 id="tecnologia" className="font-bold text-cacao-suave">
                Con tecnología de
              </h2>
              <ul className="flex flex-wrap items-center justify-center gap-x-14 gap-y-6 text-cacao-suave">
                {TECH.map((logo) => (
                  <LogoHover key={logo.name}>
                    <span
                      role="img"
                      aria-label={logo.name}
                      className={`logo-mono ${logo.className}`}
                      style={{ "--logo": `url(${logo.src})` } as React.CSSProperties}
                    />
                  </LogoHover>
                ))}
              </ul>
            </section>

            <section aria-labelledby="como" className="flex flex-col gap-10">
              <SectionHead id="como" kicker="Cómo funciona" title="Del pizarrón al pedido pagado, sin soltar el comal">
                El bot atiende a cualquier hora. Tú decides cuándo publicar el menú y cuándo pausarlo.
              </SectionHead>
              <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
                <div className="lg:col-span-5">
                  <ChatCard />
                </div>
                <ol className="flex flex-col lg:col-span-7 lg:pt-4">
                  {STEPS.map((step, i) => (
                    <li
                      data-step
                      key={step.title}
                      className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 pb-8 last:pb-0"
                    >
                      {i < STEPS.length - 1 ? (
                        <span
                          data-step-line
                          aria-hidden
                          className="absolute top-14 bottom-2 left-7 w-0.5 -translate-x-1/2 bg-line"
                        />
                      ) : null}
                      <span
                        aria-hidden
                        className="flex size-14 items-center justify-center rounded-full bg-barro font-display text-2xl font-semibold text-papel"
                      >
                        {i + 1}
                      </span>
                      <div className="pt-1">
                        <p className="text-sm font-bold text-barro tabular-nums">{step.time}</p>
                        <h3 className="font-display text-xl leading-snug font-semibold text-barro-deep">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 max-w-[52ch] leading-relaxed text-cacao-suave">{step.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section aria-labelledby="ritmo" className="flex flex-col gap-10">
              <SectionHead
                id="ritmo"
                kicker="Hecho para el ritmo de la fonda"
                title="La hora de la comida, sin el relajo de siempre"
              >
                Lo que hoy te quita tiempo en la cocina y en la caja, y cómo queda con Pa&apos; llevar.
              </SectionHead>
              <ul className="grid gap-5 md:grid-cols-3">
                {BEFORE_AFTER.map(({ Icon, ...item }) => (
                  <LiftCard
                    data-reveal
                    key={item.topic}
                    className="card flex flex-col overflow-hidden md:row-span-3 md:grid md:grid-rows-subgrid md:gap-0"
                  >
                    <h3 className="flex items-center gap-3 px-6 pt-6 font-display text-xl font-semibold text-barro-deep">
                      <span
                        aria-hidden
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-maiz text-barro-deep"
                      >
                        <Icon className="size-5" />
                      </span>
                      {item.topic}
                    </h3>
                    <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
                      <span className="badge w-fit bg-line text-cacao-suave">Antes</span>
                      <p className="leading-relaxed text-cacao-suave">{item.before}</p>
                    </div>
                    <div className="flex flex-col gap-2 border-t-2 border-dashed border-line bg-maiz/60 px-6 py-6">
                      <span className="badge w-fit bg-cilantro text-papel">Con Pa&apos; llevar</span>
                      <p className="leading-relaxed font-semibold text-cacao">{item.after}</p>
                    </div>
                  </LiftCard>
                ))}
              </ul>
            </section>

            <section aria-labelledby="panel" className="flex flex-col gap-10">
              <SectionHead id="panel" kicker="El panel" title="Tu cocina digital, en el celular o en la caja">
                Lo abres en el teléfono entre pedido y pedido, o en la computadora de la caja con todo a la vista.
              </SectionHead>
              <div className="grid gap-5 lg:grid-cols-3">
                <article data-reveal className="card flex flex-col gap-5 p-6 lg:col-span-2">
                  <FeatureHead Icon={IconReceipt} title="Tablero de pedidos">
                    Qué está pagado, qué espera cobro y qué ya entregaste. Suena cuando entra un pago nuevo.
                  </FeatureHead>
                  <BoardPreview />
                </article>
                <article data-reveal className="card flex flex-col gap-5 p-6">
                  <FeatureHead Icon={IconMenu} title="Menú con foto">
                    Publica el menú de hoy y marca lo que se acabó. El bot deja de ofrecerlo.
                  </FeatureHead>
                  <MenuPreview />
                </article>
              </div>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {FEATURES.map(({ title, text, Icon }) => (
                  <LiftCard data-reveal key={title} className="card p-5">
                    <FeatureHead Icon={Icon} title={title} stacked>
                      {text}
                    </FeatureHead>
                  </LiftCard>
                ))}
              </ul>
            </section>

            <section aria-labelledby="codi" className="flex flex-col gap-10">
              <SectionHead id="codi" kicker="Por qué CoDi" title="Cobra sin comisión y sin pedir capturas">
                CoDi es el cobro digital del Banco de México. Tu cliente lo autoriza en la app de su banco y el dinero
                llega a tu cuenta.
              </SectionHead>
              <ul className="grid gap-5 lg:grid-cols-3">
                {PAYMENTS.map(({ Icon, ...pay }) => (
                  <LiftCard
                    data-reveal
                    key={pay.name}
                    className={`card flex flex-col gap-4 p-6 lg:row-span-4 lg:grid lg:grid-rows-subgrid ${pay.ours ? "border-2 border-cilantro shadow-lift lg:-translate-y-2" : ""}`}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${pay.ours ? "bg-cilantro text-papel" : "bg-maiz text-barro-deep"}`}
                        >
                          <Icon className="size-5" />
                        </span>
                        <h3 className="font-display text-xl font-semibold text-barro-deep">{pay.name}</h3>
                      </div>
                      {pay.ours ? <span className="badge w-fit bg-cilantro text-papel">Así cobras aquí</span> : null}
                    </div>
                    <dl className="contents">
                      {[
                        { label: "Comisión", value: pay.fee, RowIcon: IconPercent },
                        { label: "Sabes que pagó", value: pay.confirm, RowIcon: IconBell },
                        { label: "Tu cliente necesita", value: pay.needs, RowIcon: IconPeople },
                      ].map(({ label, value, RowIcon }) => (
                        <div key={label} className="border-t border-dashed border-line pt-3">
                          <dt className="flex items-center gap-1.5 text-sm text-cacao-suave">
                            <RowIcon className="size-4" />
                            {label}
                          </dt>
                          <dd className="mt-1 flex items-start gap-1.5 font-semibold text-cacao">
                            {pay.ours ? <IconCheck className="mt-0.5 size-5 shrink-0 text-cilantro" /> : null}
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </LiftCard>
                ))}
              </ul>
            </section>

            <section aria-labelledby="faq" className="flex flex-col gap-8">
              <SectionHead
                id="faq"
                kicker="Preguntas frecuentes"
                title="Lo que preguntan las fonditas antes de empezar"
              >
                Si te queda otra duda, escríbele al bot por WhatsApp y pruébalo tú.
              </SectionHead>
              <ul data-reveal className="card divide-y divide-line">
                {FAQ.map((item) => (
                  <li key={item.q}>
                    <details className="group">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-barro-deep marker:content-none [&::-webkit-details-marker]:hidden">
                        {item.q}
                        <span
                          aria-hidden
                          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-lg leading-none text-cacao-suave transition-colors group-open:bg-maiz group-open:text-barro-deep"
                        >
                          +
                        </span>
                      </summary>
                      <p className="px-5 pb-5 leading-relaxed text-cacao-suave">{item.a}</p>
                    </details>
                  </li>
                ))}
              </ul>
            </section>

            <section
              id="contacto"
              aria-labelledby="empezar"
              className="grid scroll-mt-24 gap-8 rounded-[2rem] bg-maiz p-6 md:p-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12"
            >
              <div data-reveal className="flex flex-col gap-5">
                <p className="font-bold text-rosa">Pide tu cuenta</p>
                <h2 id="empezar" className="font-display text-section font-semibold tracking-tight text-barro-deep">
                  Pon tu fonda en línea
                </h2>
                <p className="text-lg leading-relaxed text-cacao-suave">
                  Déjanos tus datos y te creamos la cuenta. Nosotros te acompañamos a conectar tu WhatsApp.
                </p>
                <ol className="flex flex-col gap-3">
                  {[
                    "Nos dejas tus datos aquí.",
                    "Te escribimos y creamos tu cuenta.",
                    "Subes el menú, conectas WhatsApp y a vender.",
                  ].map((text, i) => (
                    <li key={text} className="flex items-center gap-3 font-semibold text-cacao">
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cilantro font-display text-papel"
                      >
                        {i + 1}
                      </span>
                      {text}
                    </li>
                  ))}
                </ol>
                {waLink ? (
                  <p className="text-cacao-suave">
                    ¿Quieres verlo antes?{" "}
                    <a href={waLink} className="text-link">
                      Prueba el bot como cliente
                    </a>
                    .
                  </p>
                ) : null}
              </div>
              <ContactForm />
            </section>
          </div>
        </PublicFrame>
        <PapelPicado id="papel-picado-pie" className="mt-14 md:mt-20" />
        <SiteFooter />
      </LandingMotion>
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
          <p className="border-t-2 border-dashed border-line pt-4 font-display text-4xl font-semibold tabular-nums">
            $195.00
          </p>
          <p className="text-sm text-cacao-suave">Suena en cuanto el cliente autoriza el CoDi.</p>
        </div>
      </div>
    </div>
  );
}

function SectionHead({
  id,
  kicker,
  title,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div data-reveal className="flex max-w-2xl flex-col gap-3">
      <p className="font-bold text-rosa">{kicker}</p>
      <h2 id={id} className="font-display text-section font-semibold tracking-tight text-barro-deep">
        {title}
      </h2>
      <p className="text-lg leading-relaxed text-cacao-suave">{children}</p>
    </div>
  );
}

function FeatureHead({
  Icon,
  title,
  children,
  stacked = false,
}: {
  Icon: Feature["Icon"];
  title: string;
  children: ReactNode;
  stacked?: boolean;
}) {
  return (
    <div className={`flex gap-4 ${stacked ? "lg:flex-col lg:gap-3" : ""}`}>
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-maiz text-barro-deep"
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <h3 className="font-display text-lg font-semibold text-barro-deep">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-cacao-suave">{children}</p>
      </div>
    </div>
  );
}

const CHAT: { from: "cliente" | "bot"; text: string; time: string }[] = [
  { from: "cliente", text: "Hola, ¿qué hay de comer hoy?", time: "13:02" },
  {
    from: "bot",
    text: "¡Hola! Hoy hay chilaquiles verdes a $85, enchiladas suizas a $90 y agua de jamaica a $25. ¿Qué te preparo?",
    time: "13:02",
  },
  {
    from: "cliente",
    text: "Dos de chilaquiles y un agua, para llevar",
    time: "13:02",
  },
  {
    from: "bot",
    text: "Listo: 2 chilaquiles verdes y 1 agua de jamaica. Son $195. Te mandé el cobro CoDi a la app de tu banco.",
    time: "13:03",
  },
  {
    from: "bot",
    text: "¡Pago recibido! Tu pedido #18 ya está en la cocina.",
    time: "13:03",
  },
];

/** Ilustra una conversación con el bot. No es un chat real. */
function ChatCard() {
  return (
    <figure className="card mx-auto w-full max-w-md overflow-hidden shadow-lift">
      <div className="flex items-center gap-3 bg-barro-deep px-5 py-4 text-papel">
        <BrandMark size={36} className="rounded-full ring-2 ring-maiz" />
        <div>
          <p className="font-bold">Fonda Doña Lupe</p>
          <p className="text-sm text-maiz">Atiende el bot de Pa&apos; llevar</p>
        </div>
      </div>
      <ol className="flex flex-col gap-2.5 bg-crema p-4">
        {CHAT.map((m, i) => (
          <li
            data-bubble
            key={i}
            className={`max-w-[85%] rounded-2xl px-4 py-2.5 leading-snug text-cacao ${
              m.from === "cliente"
                ? "self-end rounded-br-sm border border-line bg-papel"
                : "self-start rounded-bl-sm bg-maiz"
            }`}
          >
            <span className="sr-only">{m.from === "cliente" ? "Cliente: " : "Bot: "}</span>
            {m.text}
            <span className="mt-1 block text-right text-xs text-cacao-suave tabular-nums">{m.time}</span>
          </li>
        ))}
      </ol>
      <figcaption className="sr-only">Ejemplo de un pedido por WhatsApp atendido por el bot.</figcaption>
    </figure>
  );
}

const BOARD = [
  {
    label: "Por cobrar",
    badge: "bg-maiz text-maiz-deep",
    orders: [{ n: 21, total: "$110.00" }],
  },
  {
    label: "Pagado",
    badge: "bg-cilantro text-papel",
    orders: [
      { n: 18, total: "$195.00" },
      { n: 20, total: "$85.00" },
    ],
  },
  {
    label: "Entregado",
    badge: "bg-line text-cacao-suave",
    orders: [{ n: 17, total: "$140.00" }],
  },
];

/** Ilustra el tablero. No son pedidos reales. */
function BoardPreview() {
  return (
    <div aria-hidden className="grid grid-cols-3 gap-2 rounded-2xl bg-crema p-3 sm:gap-3 sm:p-4">
      {BOARD.map((col) => (
        <div key={col.label} className="flex min-w-0 flex-col gap-2">
          <span className={`badge w-fit max-w-full truncate ${col.badge}`}>{col.label}</span>
          {col.orders.map((o) => (
            <div key={o.n} className="flex flex-col gap-1.5 rounded-xl border border-line bg-papel p-2.5 sm:p-3">
              <p className="font-display text-lg leading-none font-semibold text-cacao tabular-nums">#{o.n}</p>
              <p className="text-sm font-semibold text-cacao tabular-nums">{o.total}</p>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const MENU = [
  { name: "Chilaquiles verdes", price: "$85", out: false },
  { name: "Enchiladas suizas", price: "$90", out: false },
  { name: "Mole con arroz", price: "$95", out: true },
  { name: "Agua de jamaica", price: "$25", out: false },
];

/** Ilustra el menú del día. No es un menú real. */
function MenuPreview() {
  return (
    <ul aria-hidden className="flex flex-col divide-y divide-dashed divide-line rounded-2xl bg-crema px-4 py-2">
      {MENU.map((d) => (
        <li key={d.name} className="flex items-center justify-between gap-3 py-2.5">
          <span className={d.out ? "text-cacao-suave" : "text-cacao"}>{d.name}</span>
          {d.out ? (
            <span className="badge bg-chile-soft text-chile">Agotado</span>
          ) : (
            <span className="font-display font-semibold text-barro-deep tabular-nums">{d.price}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
