import "dotenv/config";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { TokenVerifier } from "livekit-server-sdk";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vite-plus/test";
import { accountsTable } from "../../db/schema";
import { VOICE_AGENT_NAME } from "./voice.constants";

// Only run database tests against an explicitly configured test database.
const hasDb = !!process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://unused@localhost/unused";
// Tokens are signed locally, so dummy credentials are enough when no real ones are set.
process.env.LIVEKIT_URL ??= "wss://livekit.invalid";
process.env.LIVEKIT_API_KEY ??= "test-key";
process.env.LIVEKIT_API_SECRET ??= "test-secret-at-least-32-characters-long";
const { default: app } = await import("../../app");
const { db } = await import("../../db");
const { env } = await import("../../lib/env");
const { createAccount, findAccountId } = await import("../accounts/accounts.service");
const { createVoiceSession } = await import("./voice.service");

const post = (token?: string) =>
  app.request("/api/v1/voice/sessions", {
    method: "POST",
    headers: token ? { Cookie: `__Host-session=${token}` } : {},
  });

describe("POST /api/v1/voice/sessions", () => {
  it("rejects requests without a session", async () => {
    const res = await post();
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("account_required");
  });
});

describe.skipIf(!hasDb)("POST /api/v1/voice/sessions with a session", () => {
  let token = "";

  beforeAll(async () => {
    token = await createAccount();
  });

  afterAll(async () => {
    try {
      const id = await findAccountId(token);
      if (id) await db.delete(accountsTable).where(eq(accountsTable.id, id));
    } finally {
      await db.$client.end();
    }
  });

  it("creates a session", async () => {
    const res = await post(token);
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      serverUrl: env.LIVEKIT_URL,
      roomName: expect.any(String),
    });
  });
});

describe("createVoiceSession", () => {
  const livekitUrl = env.LIVEKIT_URL;
  afterEach(() => {
    env.LIVEKIT_URL = livekitUrl;
  });

  it("answers 503 when LiveKit is not configured", async () => {
    env.LIVEKIT_URL = undefined;
    await expect(createVoiceSession(randomUUID())).rejects.toMatchObject({
      status: 503,
      code: "voice_unavailable",
    });
  });

  it("issues a token for one fresh room that dispatches the voice agent", async () => {
    const session = await createVoiceSession(randomUUID());

    const claims = await new TokenVerifier(env.LIVEKIT_API_KEY!, env.LIVEKIT_API_SECRET!).verify(
      session.participantToken,
    );
    expect(claims.video).toMatchObject({ room: session.roomName, roomJoin: true });
    expect(claims.video?.roomAdmin).toBeFalsy();

    const dispatch = claims.roomConfig?.agents?.[0];
    expect(dispatch?.agentName).toBe(VOICE_AGENT_NAME);
  });
});
