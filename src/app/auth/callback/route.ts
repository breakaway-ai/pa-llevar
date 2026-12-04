import { NextResponse } from "next/server";
import { restaurantFor } from "@/lib/auth";
import { serverDb } from "@/lib/db/server";

/** Finishes Google sign-in and sends a new owner to create their restaurant. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=google", url.origin));

  const supabase = await serverDb();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=google", url.origin));

  const { data } = await supabase.auth.getUser();
  const restaurant = data.user ? await restaurantFor(data.user.id) : null;
  return NextResponse.redirect(new URL(restaurant ? "/pedidos" : "/onboarding", url.origin));
}
