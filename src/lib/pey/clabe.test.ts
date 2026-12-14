import { afterEach, describe, expect, it, vi } from "vitest";
import { clabeCheckDue, CLABE_REFRESH_MS, publicCodiError, syncClabeStatuses, type ClabeStore } from "./clabe";

afterEach(() => {
  delete process.env.PEY_MODE;
  vi.unstubAllGlobals();
});

describe("clabeCheckDue", () => {
  it("asks pey only for a live CLABE that is not active and was not checked just now", () => {
    const now = Date.parse("2026-12-14T18:00:00Z");
    process.env.PEY_MODE = "live";
    expect(clabeCheckDue({ peyBankAccountId: "ba_1", codiStatus: "PENDING", codiCheckedAt: null }, now)).toBe(true);
    expect(
      clabeCheckDue(
        { peyBankAccountId: "ba_1", codiStatus: "PROCESSING", codiCheckedAt: new Date(now - CLABE_REFRESH_MS).toISOString() },
        now,
      ),
    ).toBe(true);
    expect(
      clabeCheckDue(
        {
          peyBankAccountId: "ba_1",
          codiStatus: "PENDING",
          codiCheckedAt: new Date(now - CLABE_REFRESH_MS + 1000).toISOString(),
        },
        now,
      ),
    ).toBe(false);
    expect(clabeCheckDue({ peyBankAccountId: "ba_1", codiStatus: "ACTIVE", codiCheckedAt: null }, now)).toBe(false);
    expect(clabeCheckDue({ peyBankAccountId: "mock_ba_1", codiStatus: "PENDING", codiCheckedAt: null }, now)).toBe(false);
    expect(clabeCheckDue({ peyBankAccountId: null, codiStatus: null, codiCheckedAt: null }, now)).toBe(false);
    process.env.PEY_MODE = "mock";
    expect(clabeCheckDue({ peyBankAccountId: "ba_1", codiStatus: "PENDING", codiCheckedAt: null }, now)).toBe(false);
  });
});

describe("syncClabeStatuses", () => {
  it("en live activa o marca error según GET /bank-account/{id}", async () => {
    process.env.PEY_MODE = "live";
    const saved: { id: string; codiStatus: string; codiError: string | null }[] = [];
    const store: ClabeStore = {
      listAwaiting: async () => [
        { id: "rest-ana", peyBankAccountId: "ba_ana" },
        { id: "rest-luis", peyBankAccountId: "ba_luis" },
        { id: "rest-demo", peyBankAccountId: "mock_ba_old" },
      ],
      save: async (id, patch) => {
        saved.push({ id, codiStatus: patch.codiStatus, codiError: patch.codiError });
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        if (String(input).endsWith("/bank-account/ba_ana")) {
          return new Response(JSON.stringify({ id: "ba_ana", codiStatus: "ACTIVE", clabe: "012180015826225713" }), {
            status: 200,
          });
        }
        if (String(input).endsWith("/bank-account/ba_luis")) {
          return new Response(
            JSON.stringify({ id: "ba_luis", codiStatus: "ERROR", errorMessage: "clabe rejected" }),
            { status: 200 },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );
    const counts = await syncClabeStatuses(store);
    expect(counts).toEqual({ checked: 2, activated: 1, errored: 1 });
    expect(saved).toEqual([
      { id: "rest-ana", codiStatus: "ACTIVE", codiError: null },
      { id: "rest-luis", codiStatus: "ERROR", codiError: "clabe rejected" },
    ]);
    expect(JSON.stringify(saved)).not.toContain("012180015826225713");
  });
});

describe("publicCodiError", () => {
  it("drops a long run of digits", () => {
    expect(publicCodiError("cuenta 012180015826225713")).toBe("cuenta …");
    expect(publicCodiError(undefined)).toMatch(/Banxico/);
  });
});
