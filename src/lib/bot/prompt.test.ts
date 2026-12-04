import { expect, it } from "vitest";
import { buildSystemPrompt, type MenuForBot } from "./prompt";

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
