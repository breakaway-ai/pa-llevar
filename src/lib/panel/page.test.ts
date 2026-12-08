import { expect, it } from "vitest";
import { CUSTOMER_PAGE_SIZE, clampPage, pageCount, pageRange, parseInstant, parsePage } from "./page";

it("reads a page number and ignores anything else", () => {
  expect(parsePage(undefined)).toBe(1);
  expect(parsePage("3")).toBe(3);
  expect(parsePage(["4", "9"])).toBe(4);
  expect(parsePage("0")).toBe(1);
  expect(parsePage("2.5")).toBe(1);
  expect(parsePage("no")).toBe(1);
});

it("pages customers by tens, so the controls appear past the first page", () => {
  expect(CUSTOMER_PAGE_SIZE).toBe(10);
  expect(pageCount(10, CUSTOMER_PAGE_SIZE)).toBe(1);
  expect(pageCount(11, CUSTOMER_PAGE_SIZE)).toBe(2);
});

it("counts pages and clamps a request past the end", () => {
  expect(pageCount(0, 20)).toBe(1);
  expect(pageCount(20, 20)).toBe(1);
  expect(pageCount(21, 20)).toBe(2);
  expect(clampPage(5, 21, 20)).toBe(2);
  expect(clampPage(1, 0, 20)).toBe(1);
  expect(pageRange(2, 20)).toEqual({ from: 20, to: 39 });
});

it("accepts an instant cursor and rejects junk", () => {
  expect(parseInstant("2026-12-05T19:00:00.000Z")).toBe("2026-12-05T19:00:00.000Z");
  expect(parseInstant("no-es-fecha")).toBeUndefined();
  expect(parseInstant(undefined)).toBeUndefined();
});
