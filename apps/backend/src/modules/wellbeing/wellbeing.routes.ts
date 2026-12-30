import { Hono } from "hono";
import { z } from "zod";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";
import { rate } from "./wellbeing.rules";
import { sources } from "./wellbeing.sources";

// `example` answers with made-up inputs instead of the person's own.
const query = z.object({ example: z.enum(["ok", "watch", "reach"]).optional() });

// Worked out on every request, nothing is stored.
export const wellbeingRoutes = new Hono().get(
  "/",
  requireAccount,
  validate("query", query),
  async (c) => {
    const { example } = c.req.valid("query");
    const accountId = c.get("accountId");
    const now = new Date();
    const inputs = example
      ? sources.flatMap((source) => source.example(example, now))
      : (await Promise.all(sources.map((source) => source.own(accountId, now)))).flat();
    return c.json({ ...rate(inputs, now), example: example !== undefined, inputs }, 200);
  },
);
