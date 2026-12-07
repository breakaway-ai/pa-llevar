import Link from "next/link";
import { IconBack } from "@/components/icons";
import { PublicFrame, SiteFooter } from "@/components/ui";

export const metadata = { title: "Aviso de privacidad · Pa' llevar" };

export default function Privacy() {
  return (
    <main className="flex flex-1 flex-col">
      <PublicFrame padBottom={false}>
        <article className="mx-auto flex w-full max-w-2xl flex-col gap-4 text-base leading-relaxed">
          <Link href="/" className="text-link inline-flex min-h-11 w-fit items-center gap-1 text-sm">
            <IconBack className="size-4" />
            Pa&apos; llevar
          </Link>
          <h1 className="font-display text-title font-semibold tracking-tight text-barro-deep">
            Aviso de privacidad
          </h1>
          <p>
            Pa&apos; llevar es un proyecto de demostración construido para el Hackatón México 2026. Permite pedir comida a
            una fonda por WhatsApp y pagarla con CoDi.
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold text-barro-deep">Qué datos guardamos</h2>
          <ul className="list-disc space-y-1 pl-5 marker:text-barro">
            <li>Tu número de WhatsApp y el nombre que tienes en tu perfil.</li>
            <li>Los mensajes que intercambias con el bot.</li>
            <li>Tus pedidos: platillos, total, si es en mesa o para llevar y si se pagó.</li>
          </ul>
          <p>
            No guardamos datos de tu cuenta bancaria ni de tu tarjeta. El pago lo autorizas tú en la app de tu banco; nosotros
            solo recibimos el aviso de que el cobro se pagó.
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold text-barro-deep">Para qué los usamos</h2>
          <p>
            Para tomar tu pedido, enviarte la solicitud de cobro CoDi a tu número y para que la fonda vea qué preparar. Tus
            mensajes se procesan con un modelo de inteligencia artificial para entender lo que pides. No vendemos tus datos
            ni los usamos para publicidad.
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold text-barro-deep">Quién los ve</h2>
          <p>
            La fonda a la que le escribes y el equipo de Pa&apos; llevar. Para funcionar usamos proveedores que procesan los
            datos por nuestra cuenta: WhatsApp (Meta) para los mensajes, pey para generar el cobro CoDi, Anthropic para la
            inteligencia artificial, y Supabase y Vercel para alojar el servicio.
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold text-barro-deep">Sobre los pagos</h2>
          <p>
            La venta es entre tú y la fonda. Ni pey ni los organizadores del hackatón son parte de esa relación comercial ni
            responden por la entrega, devoluciones o facturación. En modo de demostración cada cobro es de un centavo.
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold text-barro-deep">Tus derechos</h2>
          <p>
            Puedes pedir que borremos tus mensajes y pedidos directamente con la fonda a la que le escribiste. Atendemos
            la solicitud a mano mientras el proyecto esté en demostración.
          </p>
          <p className="text-sm text-cacao-suave">Última actualización: 4 de diciembre de 2026.</p>
        </article>
      </PublicFrame>
      <SiteFooter showPrivacy={false} />
    </main>
  );
}
