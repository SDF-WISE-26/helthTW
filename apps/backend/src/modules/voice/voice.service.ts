import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { db } from "../../db";
import { voiceRoomsTable } from "../../db/schema";
import { env } from "../../lib/env";
import { ApiError } from "../../lib/errors";
import { VOICE_AGENT_NAME } from "./voice.constants";

const VOICE_TOKEN_TTL = "10m";

// Field names match LiveKit's client TokenSource, so the frontend can pass the result on as-is.
export async function createVoiceSession() {
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    throw new ApiError(503, "voice_unavailable", "Voice is not configured");
  }

  const roomName = `voice-${randomUUID()}`;
  // Random identity: nothing about the caller reaches LiveKit.
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: `user-${randomUUID()}`,
    ttl: VOICE_TOKEN_TTL,
  });
  token.addGrant({ room: roomName, roomJoin: true, canPublish: true, canSubscribe: true });

  token.roomConfig = new RoomConfiguration({
    agents: [new RoomAgentDispatch({ agentName: VOICE_AGENT_NAME })],
  });

  return { serverUrl: LIVEKIT_URL, participantToken: await token.toJwt(), roomName };
}

export async function saveVoiceRoom(roomName: string, accountId: string) {
  await db.insert(voiceRoomsTable).values({ name: roomName, accountId });
}

export async function findVoiceRoomAccount(roomName: string) {
  const [room] = await db
    .select({ accountId: voiceRoomsTable.accountId })
    .from(voiceRoomsTable)
    .where(eq(voiceRoomsTable.name, roomName));
  return room?.accountId;
}
