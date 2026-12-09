import { expect, it } from "vitest";
import { buildSystemPrompt, SYSTEM_NOTICE_PREFIX, type MenuForBot } from "./prompt";

const menu: MenuForBot = {
  menuId: "menu-1",
  imageUrl: null,
  dishes: [{ id: "dish-torta", name: "Torta", description: "", priceCents: 6000, available: true }],
};

it("tells the customer the real demo amount, whatever it is configured to", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: true, demoChargeCents: 100 });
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
  expect(prompt).toContain("tab true");
  expect(buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false })).not.toContain("de usted");
});

it("tells the bot that payment and thank-you texts were sent by the system", () => {
  const prompt = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false });
  expect(prompt).toContain(SYSTEM_NOTICE_PREFIX);
  expect(prompt).toContain("No te disculpes");
  expect(prompt).toContain("no le pidas al cliente que los ignore");
});

it("tells the bot the table range only when the fonda set one", () => {
  const open = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false });
  expect(open).toContain("pregunta el número de mesa");
  expect(open).not.toContain("del 1 al");
  const limited = buildSystemPrompt({ restaurantName: "Fonda", menu, demo: false, tableCount: 8 });
  expect(limited).toContain("del 1 al 8");
  expect(limited).toContain("tableError");
});
