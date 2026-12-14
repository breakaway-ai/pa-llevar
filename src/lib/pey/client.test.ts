import { afterEach, describe, expect, it, vi } from "vitest";
import { createBankAccount, createPush, createQr, getBankAccount, getTransaction, MOCK_QR_PNG_BASE64, PeyError } from "./client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

function lastCall(fn: ReturnType<typeof mockFetch>) {
  const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
  return { url, init, body: init.body ? JSON.parse(String(init.body)) : undefined };
}

afterEach(() => vi.unstubAllGlobals());

describe("createPush", () => {
  it("posts the charge in pesos with the bearer key", async () => {
    const fn = mockFetch(200, { transactionId: "T1", codiId: "12345678901234567890" });
    const result = await createPush({
      amountCents: 1,
      phone10: "5512345678",
      concept: "Pa llevar 7 Fonda",
      numRef: "7",
      metadata: { orderId: "o1" },
      bankAccountId: "ba_test",
    });
    expect(result).toEqual({ transactionId: "T1", codiId: "12345678901234567890" });
    const { url, init, body } = lastCall(fn);
    expect(url).toBe("https://api.pey.mx/codi/pn");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-pey-key");
    expect(body).toEqual({
      amount: 0.01,
      phoneNumber: "5512345678",
      concept: "Pa llevar 7 Fonda",
      expiration: 360,
      numRef: "7",
      metadata: { orderId: "o1" },
      bankAccountId: "ba_test",
    });
  });

  it("always sends bankAccountId", async () => {
    const fn = mockFetch(200, { transactionId: "T1", codiId: "1" });
    await createPush({
      amountCents: 100,
      phone10: "5512345678",
      concept: "c",
      numRef: "1",
      metadata: {},
      bankAccountId: "BANK1",
    });
    expect(lastCall(fn).body.bankAccountId).toBe("BANK1");
  });

  it("refuses a charge with an empty bank account and does not call pey", async () => {
    const fn = mockFetch(200, {});
    const err = await createPush({
      amountCents: 100,
      phone10: "5512345678",
      concept: "c",
      numRef: "1",
      metadata: {},
      bankAccountId: "  ",
    }).catch((e) => e);
    expect(err).toBeInstanceOf(PeyError);
    expect(err.type).toBe("MISSING_BANK_ACCOUNT");
    expect(fn).not.toHaveBeenCalled();
  });

  it("invents a charge and does not call pey in mock mode", async () => {
    process.env.PEY_MODE = "mock";
    try {
      const fn = mockFetch(500, {});
      const result = await createPush({
        amountCents: 100,
        phone10: "5512345678",
        concept: "c",
        numRef: "1",
      metadata: {},
      bankAccountId: "ba_test",
    });
      expect(fn).not.toHaveBeenCalled();
      expect(result.transactionId).toMatch(/^mock_pn_/);
      expect(result.codiId).toBe(result.transactionId);
    } finally {
      delete process.env.PEY_MODE;
    }
  });

  it("throws PeyError with the API error type and logs it without the phone", async () => {
    mockFetch(400, { error: { type: "INVALID_AMOUNT", message: "Amount must be a number greater than 0" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = await createPush({
      amountCents: 0,
      phone10: "5512345678",
      concept: "c",
      numRef: "1",
      metadata: {},
      bankAccountId: "ba_test",
    }).catch((e) => e);
    expect(err).toBeInstanceOf(PeyError);
    expect(err.status).toBe(400);
    expect(err.type).toBe("INVALID_AMOUNT");
    expect(err.message).toContain("Amount must be");
    expect(spy).toHaveBeenCalledWith(
      "[pey] POST /codi/pn falló 400 INVALID_AMOUNT: Amount must be a number greater than 0",
      expect.objectContaining({ phoneNumber: "***5678", amount: 0 }),
    );
    spy.mockRestore();
  });

  it("throws PeyError even when the error body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Bad Gateway", { status: 502 })));
    const err = await createPush({
      amountCents: 100,
      phone10: "5512345678",
      concept: "c",
      numRef: "1",
      metadata: {},
      bankAccountId: "ba_test",
    }).catch((e) => e);
    expect(err).toBeInstanceOf(PeyError);
    expect(err.status).toBe(502);
    expect(err.type).toBe("UNKNOWN");
  });
});

describe("createQr", () => {
  it("asks for a 6 minute QR with image", async () => {
    const fn = mockFetch(201, { id: "Q1", qrString: "{}", qrImage: "aGVsbG8=" });
    const result = await createQr({ amountCents: 8500, concept: "c", numRef: "9", metadata: { orderId: "o1" }, bankAccountId: "ba_test" });
    expect(result).toEqual({ qrId: "Q1", qrImageBase64: "aGVsbG8=", qrString: "{}" });
    const { url, body } = lastCall(fn);
    expect(url).toBe("https://api.pey.mx/codi/qr");
    expect(body).toEqual({
      amount: 85,
      concept: "c",
      expiration: 360,
      numRef: "9",
      generateImage: true,
      metadata: { orderId: "o1" },
      bankAccountId: "ba_test",
    });
  });

  it("returns a null image when pey could not render it", async () => {
    mockFetch(201, { id: "Q1", qrString: "{}", qrImage: null });
    const result = await createQr({ amountCents: 100, concept: "c", numRef: "9", metadata: {}, bankAccountId: "ba_test" });
    expect(result.qrImageBase64).toBeNull();
  });
});

describe("createQr mock", () => {
  it("returns a tiny PNG without calling pey", async () => {
    process.env.PEY_MODE = "mock";
    try {
      const fn = mockFetch(500, {});
      const result = await createQr({ amountCents: 100, concept: "c", numRef: "1", metadata: {}, bankAccountId: "ba_test" });
      expect(fn).not.toHaveBeenCalled();
      expect(result.qrId).toMatch(/^mock_qr_/);
      expect(result.qrImageBase64).toBe(MOCK_QR_PNG_BASE64);
    } finally {
      delete process.env.PEY_MODE;
    }
  });
});

describe("getTransaction", () => {
  it("converts the peso amount to centavos", async () => {
    const fn = mockFetch(200, { id: "T1", status: "PAID", amount: 102.5 });
    expect(await getTransaction("T1")).toEqual({ status: "PAID", amountCents: 10250 });
    const { url, init } = lastCall(fn);
    expect(url).toBe("https://api.pey.mx/transaction/T1");
    expect(init.method).toBe("GET");
  });
});

it("gives up on a request that hangs instead of holding the function open", async () => {
  const fn = mockFetch(200, { status: "PENDING", amount: 1 });
  await getTransaction("01TX");
  expect(lastCallSignal(fn)).toBeInstanceOf(AbortSignal);
});

function lastCallSignal(fn: ReturnType<typeof mockFetch>) {
  return (fn.mock.calls[0] as unknown as [string, RequestInit])[1].signal;
}

describe("bank accounts", () => {
  it("registers a CLABE and does not log the full number", async () => {
    const fn = mockFetch(200, { id: "ba_new", codiStatus: "PENDING" });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const account = await createBankAccount({
      alias: "Fonda",
      name: "María López",
      clabe: "012180015826225713",
    });
    expect(account).toEqual({ id: "ba_new", codiStatus: "PENDING" });
    const { url, body } = lastCall(fn);
    expect(url).toBe("https://api.pey.mx/bank-account");
    expect(body).toMatchObject({ clabe: "012180015826225713", entity: "PERSON", name: "María López" });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("reads the status and drops the CLABE from the response", async () => {
    const fn = mockFetch(200, {
      id: "ba_new",
      codiStatus: "ACTIVE",
      clabe: "012180015826225713",
      name: "María López",
    });
    const account = await getBankAccount("ba_new");
    expect(account).toEqual({ id: "ba_new", codiStatus: "ACTIVE" });
    expect(JSON.stringify(account)).not.toContain("012180015826225713");
    expect(lastCall(fn).url).toBe("https://api.pey.mx/bank-account/ba_new");
  });

  it("redacts the CLABE when pey rejects the registration", async () => {
    mockFetch(400, { error: { type: "INVALID_CLABE", message: "clabe is not valid" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = await createBankAccount({ alias: "Fonda", name: "María López", clabe: "012180015826225713" }).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(PeyError);
    expect(err.type).toBe("INVALID_CLABE");
    const logged = spy.mock.calls.map((call) => JSON.stringify(call)).join("\n");
    expect(logged).toContain("[redactada]");
    expect(logged).not.toContain("012180015826225713");
    spy.mockRestore();
  });
});
