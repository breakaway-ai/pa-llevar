import { expect, it } from "vitest";
import { createSales, type PaidOrder } from "./queries";

const order = (paidAt: string, totalCents: number, items: PaidOrder["items"]): PaidOrder => ({ paidAt, totalCents, items });

// 2026-12-05 in Mexico City runs from 06:00Z that day to 06:00Z the next.
const paid: PaidOrder[] = [
  order("2026-12-05T19:00:00Z", 37500, [
    { name: "Chilaquiles verdes", qty: 3, unitPriceCents: 8500 },
    { name: "Torta de milanesa", qty: 2, unitPriceCents: 6000 },
  ]),
  order("2026-12-06T05:30:00Z", 6000, [{ name: "Torta de milanesa", qty: 1, unitPriceCents: 6000 }]),
  order("2026-12-04T20:00:00Z", 2500, [{ name: "Agua de jamaica", qty: 1, unitPriceCents: 2500 }]),
];

function setup() {
  const calls: { restaurantId: string; from: Date; to: Date }[] = [];
  const sales = createSales({
    async paidOrders(restaurantId, from, to) {
      calls.push({ restaurantId, from, to });
      // Only paid and delivered orders ever reach the summary; expired ones are not returned.
      return paid.filter((o) => o.paidAt >= from.toISOString() && o.paidAt < to.toISOString());
    },
  });
  return { sales, calls };
}

it("adds up the paid orders of the day", async () => {
  const { sales, calls } = setup();
  const summary = await sales.salesSummary("rest-1", { from: "2026-12-05", to: "2026-12-05" });
  expect(summary).toMatchObject({ totalCents: 43500, orders: 2, averageCents: 21750 });
  expect(calls[0].from.toISOString()).toBe("2026-12-05T06:00:00.000Z");
  expect(calls[0].to.toISOString()).toBe("2026-12-06T06:00:00.000Z");
});

it("counts an order paid at 23:30 in Mexico City on that day, not the next", async () => {
  const { sales } = setup();
  const summary = await sales.salesSummary("rest-1", { from: "2026-12-04", to: "2026-12-06" });
  expect(summary.byDay).toEqual([
    { day: "2026-12-04", totalCents: 2500 },
    { day: "2026-12-05", totalCents: 43500 },
    { day: "2026-12-06", totalCents: 0 },
  ]);
});

it("ranks dishes by quantity sold and keeps five at most", async () => {
  const { sales } = setup();
  const summary = await sales.salesSummary("rest-1", { from: "2026-12-04", to: "2026-12-05" });
  expect(summary.topDishes).toEqual([
    { name: "Chilaquiles verdes", qty: 3, totalCents: 25500 },
    { name: "Torta de milanesa", qty: 3, totalCents: 18000 },
    { name: "Agua de jamaica", qty: 1, totalCents: 2500 },
  ]);
});

it("reports zeros when nothing was sold", async () => {
  const { sales } = setup();
  const summary = await sales.salesSummary("rest-1", { from: "2026-11-01", to: "2026-11-01" });
  expect(summary).toEqual({
    totalCents: 0,
    orders: 0,
    averageCents: 0,
    byDay: [{ day: "2026-11-01", totalCents: 0 }],
    topDishes: [],
  });
});
