import {
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/api";

const passkeys = api.api.v1.passkeys;

// Same JSON on both ends, but the server and browser packages declare it with different types.
type Json = { id: string; response: Record<string, unknown> };

export type ConnectResult =
  // switched is false when the device already belonged to the passkey's account.
  | { kind: "signed-in"; switched: boolean }
  // The device's current account has data: deleting it needs the person's OK.
  | { kind: "confirm"; confirm: () => Promise<ConnectResult> }
  | { kind: "no-passkey" };

// The browser reports "no passkey" and "cancelled" both as NotAllowedError.
const isNotAllowed = (e: unknown) => e instanceof Error && e.name === "NotAllowedError";

export async function connectPasskey(): Promise<ConnectResult> {
  const options = await passkeys.authentication.options.$post();
  if (!options.ok) throw new Error(`Passkey options failed: ${options.status}`);
  let response;
  try {
    const optionsJSON = (await options.json()) as PublicKeyCredentialRequestOptionsJSON;
    response = (await startAuthentication({ optionsJSON })) as unknown as Json;
  } catch (e) {
    if (isNotAllowed(e)) return { kind: "no-passkey" };
    throw e;
  }

  const send = async (confirmDeleteCurrent: boolean): Promise<ConnectResult> => {
    const res = await passkeys.authentication.$post({ json: { response, confirmDeleteCurrent } });
    // Thrown as ApiError on the server, so the RPC types do not list them.
    const status = res.status as number;
    if (status === 409) return { kind: "confirm", confirm: () => send(true) };
    // The passkey's account was deleted, so it counts as no passkey.
    if (status === 404) return { kind: "no-passkey" };
    if (!res.ok) throw new Error(`Passkey sign-in failed: ${res.status}`);
    return { kind: "signed-in", switched: (await res.json()).switched };
  };
  return send(false);
}

// False if the person cancelled.
export async function createPasskey() {
  const options = await passkeys.registration.options.$post();
  if (!options.ok) throw new Error(`Passkey options failed: ${options.status}`);
  let response;
  try {
    const optionsJSON = (await options.json()) as PublicKeyCredentialCreationOptionsJSON;
    response = (await startRegistration({ optionsJSON })) as unknown as Json;
  } catch (e) {
    if (isNotAllowed(e)) return false;
    throw e;
  }
  const res = await passkeys.registration.$post({ json: { response } });
  if (!res.ok) throw new Error(`Passkey registration failed: ${res.status}`);
  return true;
}

export const devicesQuery = queryOptions({
  queryKey: ["devices"],
  queryFn: async () => {
    const res = await api.api.v1.accounts.me.devices.$get();
    if (!res.ok) throw new Error(`Loading devices failed: ${res.status}`);
    return (await res.json()).items;
  },
});

export async function removeDevice(id: string) {
  const res = await api.api.v1.accounts.me.devices[":id"].$delete({ param: { id } });
  if (!res.ok) throw new Error(`Removing device failed: ${res.status}`);
}

const systems: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "Mac"],
  [/Linux/, "Linux"],
];
// Order matters: Edge and Chrome also name Safari, Edge also names Chrome.
const browsers: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
];
const match = (ua: string, list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1];

export function deviceName(userAgent: string | null) {
  const parts = [match(userAgent ?? "", systems), match(userAgent ?? "", browsers)];
  return parts.filter(Boolean).join(" · ") || "Unbekanntes Gerät";
}
