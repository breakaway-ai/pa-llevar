import { NextResponse } from "next/server";
import { restaurantFor } from "@/lib/auth";
import { serverDb } from "@/lib/db/server";
import { requestPublicOrigin } from "@/lib/site-url";

/** Exchanges the code from the confirmation email and sends a new owner to create their fonda. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = requestPublicOrigin(request);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=confirmacion", origin));

  const supabase = await serverDb();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=confirmacion", origin));

  const { data } = await supabase.auth.getUser();
  const restaurant = data.user ? await restaurantFor(data.user.id) : null;
  return NextResponse.redirect(new URL(restaurant ? "/pedidos" : "/onboarding", origin));
}
