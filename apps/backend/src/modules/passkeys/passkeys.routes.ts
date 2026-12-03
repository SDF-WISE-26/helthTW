import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { validate } from "../../lib/validate";
import { requireAccount, SESSION_COOKIE, sessionCookie } from "../../middleware/require-account";
import { findSession } from "../accounts/accounts.service";
import {
  authenticate,
  authenticationOptions,
  register,
  registrationOptions,
} from "./passkeys.service";

// Only the shape we read ourselves, the WebAuthn library checks the rest.
const credential = z.looseObject({ id: z.string().min(1), response: z.looseObject({}) });

export const passkeysRoutes = new Hono()
  .post("/registration/options", requireAccount, async (c) =>
    c.json(await registrationOptions(c.get("accountId")), 200),
  )
  .post(
    "/registration",
    requireAccount,
    validate("json", z.object({ response: credential })),
    async (c) => {
      const { response } = c.req.valid("json");
      await register(c.get("accountId"), response as unknown as RegistrationResponseJSON);
      return c.body(null, 201);
    },
  )
  .post("/authentication/options", async (c) => c.json(await authenticationOptions(), 200))
  // No requireAccount: a new device signs in here. Its own session, if any, decides
  // which account gets replaced.
  .post(
    "/authentication",
    validate(
      "json",
      z.object({ response: credential, confirmDeleteCurrent: z.boolean().default(false) }),
    ),
    async (c) => {
      const { response, confirmDeleteCurrent } = c.req.valid("json");
      const token = getCookie(c, SESSION_COOKIE, "host");
      const current = token ? await findSession(token) : undefined;
      const newToken = await authenticate(
        response as unknown as AuthenticationResponseJSON,
        current,
        confirmDeleteCurrent,
        c.req.header("user-agent"),
      );
      if (newToken) setCookie(c, SESSION_COOKIE, newToken, sessionCookie);
      return c.json({ switched: !!newToken }, 200);
    },
  );
