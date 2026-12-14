import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const status = (s: number) => new Response(null, { status: s });

describe("accountFetch", () => {
  let signedIn: boolean;
  let creates: number;

  beforeEach(() => {
    vi.resetModules();
    signedIn = false;
    creates = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/accounts" && init?.method === "POST") {
          creates++;
          signedIn = true;
          return status(201);
        }
        return status(signedIn ? 200 : 401);
      }),
    );
  });

  it("creates the account once for parallel 401s and retries them", async () => {
    const { accountFetch } = await import("./account-fetch");
    const res = await Promise.all([accountFetch("/api/a"), accountFetch("/api/b")]);
    expect(res.map((r) => r.status)).toEqual([200, 200]);
    expect(creates).toBe(1);
  });

  it("passes the 401 on when creating fails, and tries again next time", async () => {
    const { accountFetch } = await import("./account-fetch");
    vi.mocked(fetch).mockResolvedValueOnce(status(401)).mockResolvedValueOnce(status(500));
    expect((await accountFetch("/api/a")).status).toBe(401);
    expect((await accountFetch("/api/a")).status).toBe(200);
    expect(creates).toBe(1);
  });

  it("tries again after a network error while creating", async () => {
    const { accountFetch } = await import("./account-fetch");
    vi.mocked(fetch)
      .mockResolvedValueOnce(status(401))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect((await accountFetch("/api/a")).status).toBe(401);
    expect((await accountFetch("/api/a")).status).toBe(200);
  });
});
