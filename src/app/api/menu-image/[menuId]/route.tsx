import { renderMenuPng } from "@/lib/menu/image";
import { supabaseMenuRepo } from "@/lib/menu/supabase-repo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Live preview of a draft or published menu image. Public: it only shows what customers will see. */
export async function GET(_req: Request, ctx: RouteContext<"/api/menu-image/[menuId]">) {
  const { menuId } = await ctx.params;
  if (!UUID.test(menuId)) return new Response("Not found", { status: 404 });
  const data = await supabaseMenuRepo().imageData(menuId);
  if (!data) return new Response("Not found", { status: 404 });
  const png = await renderMenuPng(data);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
  });
}
