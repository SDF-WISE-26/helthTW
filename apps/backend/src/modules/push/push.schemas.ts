import { ECDH } from "node:crypto";
import { z } from "zod";

const p256dh = z
  .base64url()
  .length(87)
  .refine((value) => {
    try {
      const key = Buffer.from(value, "base64url");
      if (key.length !== 65 || key[0] !== 4) return false;
      ECDH.convertKey(key, "prime256v1");
      return true;
    } catch {
      return false;
    }
  }, "Invalid P-256 public key");

// The browser's PushSubscription.toJSON() format; no caller-supplied owner IDs.
export const pushSubscriptionSchema = z.strictObject({
  endpoint: z
    .url({ protocol: /^https$/ })
    .max(4096)
    .refine((value) => {
      try {
        const url = new URL(value);
        return !url.username && !url.password && !url.hash;
      } catch {
        return false;
      }
    }, "Invalid push endpoint"),
  expirationTime: z.number().int().nonnegative().nullable().optional(),
  keys: z.strictObject({ p256dh, auth: z.base64url().length(22) }),
});
