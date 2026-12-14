import { afterEach, describe, expect, it } from "vitest";
import { GET, POST } from "./route";

const url = "http://localhost/api/dev/pey/confirm";

afterEach(() => {
  delete process.env.PEY_MODE;
});

describe("POST /api/dev/pey/confirm", () => {
  it("does not exist unless PEY_MODE=mock", async () => {
    const res = await POST(new Request(url, { method: "POST", body: "{}" }));
    expect(res.status).toBe(404);
  });

  it("hides a GET, which used to answer 405", async () => {
    const live = await GET();
    expect(live.status).toBe(404);
    process.env.PEY_MODE = "mock";
    const mock = await GET();
    expect(mock.status).toBe(404);
  });

  it("refuses a mock call that does not show the webhook secret", async () => {
    process.env.PEY_MODE = "mock";
    const res = await POST(new Request(url, { method: "POST", body: "{}" }));
    expect(res.status).toBe(401);
  });

  it("asks for a charge when the secret matches", async () => {
    process.env.PEY_MODE = "mock";
    const res = await POST(
      new Request(url, {
        method: "POST",
        headers: { "x-pey-mock-secret": process.env.PEY_WEBHOOK_SECRET! },
        body: "{}",
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "chargeId or orderId required" });
  });
});
