import { Hono } from "hono";
import { z } from "zod";
import {
  createIncidentSchema,
  incidentStepType,
  updateIncidentSchema,
  updateIncidentStepSchema,
} from "@helthtw/shared/incidents";
import {
  completeStep,
  createIncident,
  deleteIncident,
  getIncident,
  listIncidents,
  updateIncident,
} from "./incidents.service";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";

const idParam = z.object({
  id: z.coerce
    .number()
    .int()
    .positive()
    .max(2 ** 31 - 1),
});
const stepParam = idParam.extend({ type: incidentStepType });

// Every query is scoped to the account: someone else's incident is a 404, as if it did not exist.
export const incidentsRoutes = new Hono()
  .use(requireAccount)
  .get("/", async (c) => c.json({ items: await listIncidents(c.get("accountId")) }, 200))
  .post("/", validate("json", createIncidentSchema), async (c) =>
    c.json(await createIncident(c.get("accountId"), c.req.valid("json")), 201),
  )
  .get("/:id", validate("param", idParam), async (c) =>
    c.json(await getIncident(c.get("accountId"), c.req.valid("param").id), 200),
  )
  .patch("/:id", validate("param", idParam), validate("json", updateIncidentSchema), async (c) =>
    c.json(
      await updateIncident(c.get("accountId"), c.req.valid("param").id, c.req.valid("json")),
      200,
    ),
  )
  .delete("/:id", validate("param", idParam), async (c) => {
    await deleteIncident(c.get("accountId"), c.req.valid("param").id);
    return c.body(null, 204);
  })
  // Like closing an incident: `{ done: true }` checks the step off, `done: false` is a 400.
  .patch(
    "/:id/steps/:type",
    validate("param", stepParam),
    validate("json", updateIncidentStepSchema),
    async (c) => {
      const { id, type } = c.req.valid("param");
      return c.json(await completeStep(c.get("accountId"), id, type), 200);
    },
  );
