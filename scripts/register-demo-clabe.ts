/**
 * One-off: register pey's public test CLABE for the demo fonda.
 *
 * The CLABE and the holder name are the ones pey publishes so a test account
 * becomes ACTIVE immediately. This script does not hardcode a pey account id:
 * it calls POST /bank-account and stores whatever id pey returns, plus the
 * last 4 digits and the holder name. It never prints the API key or the full CLABE.
 *
 * Do not run it from CI or on Vercel. It writes to the Supabase project in
 * the environment you pass, and it calls pey for real.
 *
 *   npx tsx --env-file=.env.local scripts/register-demo-clabe.ts --yes
 */
import { DEMO_ACCOUNT_EMAIL } from "../src/lib/demo-account";
import { adminDb } from "../src/lib/db/admin";
import { peyMode } from "../src/lib/env";
import { createBankAccount } from "../src/lib/pey/client";

const DEMO_FONDA = "Fonda Hackaton México";
/** Public test account from https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/ */
const TEST_CLABE = "012180015826225713";
const TEST_HOLDER = "Ramón Orraca Lascurain";

async function findUserId(email: string): Promise<string> {
  const db = adminDb();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error("No se pudo leer la lista de usuarios.");
    const found = data.users.find((user) => user.email?.toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < 200) break;
  }
  throw new Error(`No hay un usuario con el correo de la fonda demo.`);
}

async function main() {
  if (process.env.VERCEL) {
    console.error("Este script no corre en Vercel.");
    process.exit(1);
  }
  if (!process.argv.includes("--yes")) {
    console.error("No se registró nada. Agrega --yes para escribir la CLABE de prueba de la fonda demo.");
    process.exit(1);
  }
  if (peyMode() !== "live") {
    console.error("Este script solo corre con PEY_MODE=live.");
    process.exit(1);
  }

  const userId = await findUserId(DEMO_ACCOUNT_EMAIL);
  const db = adminDb();
  const memberships = await db.from("memberships").select("restaurant_id").eq("user_id", userId);
  if (memberships.error || memberships.data.length !== 1) {
    console.error("La cuenta demo debe tener una sola fonda.");
    process.exit(1);
  }
  const restaurantId = memberships.data[0].restaurant_id;
  const restaurant = await db.from("restaurants").select("id, name").eq("id", restaurantId).single();
  if (restaurant.error || !restaurant.data) {
    console.error("No encontré la fonda de la cuenta demo.");
    process.exit(1);
  }
  if (restaurant.data.name.trim() !== DEMO_FONDA) {
    console.error(`La fonda de ${DEMO_ACCOUNT_EMAIL} se llama "${restaurant.data.name}", no "${DEMO_FONDA}". No se cambió nada.`);
    process.exit(1);
  }

  const registered = await createBankAccount({
    alias: DEMO_FONDA,
    name: TEST_HOLDER,
    clabe: TEST_CLABE,
  });
  const { error } = await db
    .from("restaurants")
    .update({
      pey_bank_account_id: registered.id,
      clabe_last4: TEST_CLABE.slice(-4),
      account_holder_name: TEST_HOLDER,
      codi_status: registered.codiStatus,
      codi_error: registered.codiStatus === "ERROR" ? "Banxico no pudo activar esta CLABE." : null,
      codi_checked_at: new Date().toISOString(),
    })
    .eq("id", restaurantId);
  if (error) {
    console.error("pey registró la cuenta, pero no se pudo guardar en la fonda.");
    process.exit(1);
  }
  console.log(`Listo. ${DEMO_FONDA}: estado ${registered.codiStatus}, terminación ${TEST_CLABE.slice(-4)}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "No se pudo registrar la CLABE.");
  process.exit(1);
});
