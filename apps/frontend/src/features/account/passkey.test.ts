import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const startAuthentication = vi.fn();
vi.mock("@simplewebauthn/browser", () => ({ startAuthentication, startRegistration: vi.fn() }));

const { connectPasskey, deviceName } = await import("./passkey");

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const credential = { id: "c1", response: {} };

describe("connectPasskey", () => {
  let signIns: unknown[];

  beforeEach(() => {
    signIns = [];
    startAuthentication.mockReset().mockResolvedValue(credential);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/authentication/options")) return json({ challenge: "x" });
        const body = JSON.parse(init?.body as string);
        signIns.push(body);
        return body.confirmDeleteCurrent ? json({ switched: true }) : json({}, 409);
      }),
    );
  });

  it("treats a cancelled or missing passkey as no passkey", async () => {
    startAuthentication.mockRejectedValue(
      Object.assign(new Error("x"), { name: "NotAllowedError" }),
    );
    expect(await connectPasskey()).toEqual({ kind: "no-passkey" });
  });

  it("asks before deleting data and resends the same passkey response", async () => {
    const result = await connectPasskey();
    expect(result.kind).toBe("confirm");
    if (result.kind !== "confirm") return;
    expect(await result.confirm()).toEqual({ kind: "signed-in", switched: true });
    expect(signIns).toEqual([
      { response: credential, confirmDeleteCurrent: false },
      { response: credential, confirmDeleteCurrent: true },
    ]);
    expect(startAuthentication).toHaveBeenCalledTimes(1);
  });
});

describe("deviceName", () => {
  it.each([
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "iPhone · Safari",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Edg/130.0",
      "Windows · Edge",
    ],
    [
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
      "Android · Chrome",
    ],
    [null, "Unbekanntes Gerät"],
  ])("names %s", (ua, name) => {
    expect(deviceName(ua)).toBe(name);
  });
});
