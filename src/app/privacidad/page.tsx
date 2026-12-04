import Link from "next/link";

export const metadata = { title: "Aviso de privacidad · Pa' llevar" };

export default function Privacy() {
  return (
    <main className="flex-1 bg-orange-50 text-stone-900">
      <article className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-10">
        <Link href="/" className="text-sm font-semibold text-orange-800">
          ← Pa&apos; llevar
        </Link>
        <h1 className="text-3xl font-bold text-orange-950">Aviso de privacidad</h1>
        <p>
          Pa&apos; llevar es un proyecto de demostración construido para el Hackatón México 2026. Permite pedir comida a
          una fonda por WhatsApp y pagarla con CoDi.
        </p>

        <h2 className="text-xl font-semibold">Qué datos guardamos</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Tu número de WhatsApp y el nombre que tienes en tu perfil.</li>
          <li>Los mensajes que intercambias con el bot.</li>
          <li>Tus pedidos: platillos, total, si es en mesa o para llevar y si se pagó.</li>
        </ul>
        <p>
          No guardamos datos de tu cuenta bancaria ni de tu tarjeta. El pago lo autorizas tú en la app de tu banco; nosotros
          solo recibimos el aviso de que el cobro se pagó.
        </p>

        <h2 className="text-xl font-semibold">Para qué los usamos</h2>
        <p>
          Para tomar tu pedido, enviarte la solicitud de cobro CoDi a tu número y para que la fonda vea qué preparar. Tus
          mensajes se procesan con un modelo de inteligencia artificial para entender lo que pides. No vendemos tus datos
          ni los usamos para publicidad.
        </p>

        <h2 className="text-xl font-semibold">Quién los ve</h2>
        <p>
          La fonda a la que le escribes y el equipo de Pa&apos; llevar. Para funcionar usamos proveedores que procesan los
          datos por nuestra cuenta: WhatsApp (Meta) para los mensajes, pey para generar el cobro CoDi, Anthropic para la
          inteligencia artificial, y Supabase y Vercel para alojar el servicio.
        </p>

        <h2 className="text-xl font-semibold">Sobre los pagos</h2>
        <p>
          La venta es entre tú y la fonda. Ni pey ni los organizadores del hackatón son parte de esa relación comercial ni
          responden por la entrega, devoluciones o facturación. En modo de demostración cada cobro es de un centavo.
        </p>

        <h2 className="text-xl font-semibold">Tus derechos</h2>
        <p>
          Puedes pedir que borremos tus mensajes y pedidos directamente con la fonda a la que le escribiste. Atendemos
          la solicitud a mano mientras el proyecto esté en demostración.
        </p>
        <p className="text-sm text-stone-500">Última actualización: 4 de diciembre de 2026.</p>
      </article>
    </main>
  );
}
