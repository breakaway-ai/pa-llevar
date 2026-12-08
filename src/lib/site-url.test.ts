import { expect, it } from "vitest";
import { authCallbackUrl, isLocalHost, publicSiteUrl, requestPublicOrigin } from "./site-url";

it("prefers an explicit public origin over a localhost APP_URL on Vercel", () => {
  const source = {
    VERCEL: "1",
    VERCEL_ENV: "production",
    APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    VERCEL_PROJECT_PRODUCTION_URL: "pallevar.mx",
    VERCEL_URL: "pallevar-git-preview.vercel.app",
  };
  expect(publicSiteUrl(source)).toBe("https://pallevar.mx");
  expect(authCallbackUrl(source)).toBe("https://pallevar.mx/auth/callback");
});

it("uses NEXT_PUBLIC_SITE_URL when it is a real origin", () => {
  expect(
    publicSiteUrl({
      NEXT_PUBLIC_SITE_URL: "https://fonda.example/",
      APP_URL: "https://other.example",
      VERCEL_PROJECT_PRODUCTION_URL: "ignored.vercel.app",
    }),
  ).toBe("https://fonda.example");
});

it("keeps localhost for local development", () => {
  expect(publicSiteUrl({ APP_URL: "http://localhost:3000/" })).toBe("http://localhost:3000");
  expect(isLocalHost("http://127.0.0.1:3000/auth/callback")).toBe(true);
});

it("does not invent localhost on Vercel when every configured URL is local", () => {
  expect(publicSiteUrl({ VERCEL: "1", VERCEL_ENV: "production", APP_URL: "http://localhost:3000" })).toBeNull();
});

it("falls back to the deployment host when there is no production domain", () => {
  expect(publicSiteUrl({ VERCEL_URL: "pallevar-abc.vercel.app" })).toBe("https://pallevar-abc.vercel.app");
});

it("redirects a localhost request URL to the public site", () => {
  const request = new Request("http://localhost:3000/auth/callback?code=abc", {
    headers: { "x-forwarded-host": "pallevar.mx", "x-forwarded-proto": "https" },
  });
  expect(requestPublicOrigin(request, { APP_URL: "https://pallevar.mx" })).toBe("https://pallevar.mx");
  expect(requestPublicOrigin(request, {})).toBe("https://pallevar.mx");
});

it("trusts a request that is already on a public origin", () => {
  const request = new Request("https://pallevar.mx/auth/callback?code=abc");
  expect(requestPublicOrigin(request, {})).toBe("https://pallevar.mx");
});
