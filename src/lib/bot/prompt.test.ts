import { expect, it } from "vitest";
import { buildSystemPrompt, SYSTEM_NOTICE_PREFIX, type MenuForBot } from "./prompt";

const menu: MenuForBot = {
  menuId: "menu-1",
  imageUrl: null,
  dishes: [{ id: "dish-torta", name: "Torta", description: "", priceCents: 6000, available: true }],
};

const collector = { holderName: "María López", clabeLast4: "5713" };

it("tells the customer the real demo amount, whatever it is configured to", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: true, demoChargeCents: 100, collector });
  expect(prompt).toContain("$1.00");
  expect(prompt).not.toContain("$0.01");
});

it("says nothing about a demonstration outside demo mode", () => {
  expect(buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false })).not.toContain("demostración");
});

it("explains what to do when the menu changed under a quoted order", () => {
  expect(buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false })).toContain('"stale"');
});

it("tells the bot to store dish notes and to repeat them", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false });
  expect(prompt).toContain("notes");
  expect(prompt).toContain("sin cebolla");
});

it("keeps the charging rules when the owner picks a voice", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false, tone: "formal" });
  expect(prompt).toContain("usted");
  expect(prompt).toContain("confirm_and_charge");
  expect(buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false })).not.toContain("de usted");
});

it("asks for a clear yes before sending a QR", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false, collector });
  expect(prompt).toContain("pídele que lo confirme antes de llamarla");
  expect(prompt).toContain("María López, CLABE terminación 5713");
  expect(prompt).toContain("antes de pedir el sí");
});

it("does not offer CoDi or a QR when the CLABE is not active", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: true, demoChargeCents: 1 });
  expect(prompt).toContain("paga en la caja");
  expect(prompt).toContain("No llames a send_qr");
  expect(prompt).not.toContain("CLABE terminación");
  expect(prompt).not.toContain("demostración");
});

it("tells the bot that payment and thank-you texts were sent by the system", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false });
  expect(prompt).toContain(SYSTEM_NOTICE_PREFIX);
  expect(prompt).toContain("No te disculpes");
  expect(prompt).toContain("no le pidas al cliente que los ignore");
});

it("only takes orders to go and does not ask about tables", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false });
  expect(prompt).toContain("Todos los pedidos son para llevar");
  expect(prompt).not.toMatch(/pregunta (si es para comer|el número de mesa)/i);
  expect(prompt).not.toContain("tableError");
});
