/**
 * Real 1 centavo CoDi charge, to check the pey key and that a phone receives the push.
 *
 *   npx tsx --env-file=.env.local scripts/smoke-charge.ts 5512345678 <bankAccountId>
 */
import { createPush, getTransaction, PeyError } from "../src/lib/pey/client";
import { buildConcept, buildNumRef } from "../src/lib/domain/concept";

async function main() {
  const phone10 = process.argv[2];
  const bankAccountId = process.argv[3];
  if (!phone10 || !/^\d{10}$/.test(phone10) || !bankAccountId) {
    console.error("Uso: smoke-charge.ts <teléfono de 10 dígitos> <bankAccountId>");
    console.error("El cobro siempre lleva la cuenta de quien recibe.");
    process.exit(1);
  }
  const { transactionId, codiId } = await createPush({
    amountCents: 1,
    phone10,
    concept: buildConcept(1, "Prueba", true),
    numRef: buildNumRef(1),
    metadata: { source: "smoke-charge" },
    bankAccountId,
  });
  console.log(`Cobro enviado. transactionId=${transactionId} codiId=${codiId}`);
  const tx = await getTransaction(transactionId);
  console.log(`Estado actual: ${tx.status} por ${tx.amountCents} centavos`);
}

main().catch((err) => {
  if (err instanceof PeyError) console.error(`pey rechazó el cobro (${err.status} ${err.type}): ${err.message}`);
  else console.error(err);
  process.exit(1);
});
