import "dotenv/config";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vite-plus/test";
import { questionnaires, type Answers } from "@helthtw/shared/questionnaires";
import { accountsTable, questionnaireResponsesTable } from "../../db/schema";

const hasDb = !!process.env.DATABASE_URL;
process.env.DATABASE_URL ??= "postgres://unused@localhost/unused";
const { default: app } = await import("../../app");
const { db } = await import("../../db");

const isi = questionnaires.find((q) => q.id === "isi")!;

// The answer at `index` of every question, so 2 gives a score of 14.
const answerAll = (index: number): Answers =>
  Object.fromEntries(
    isi.questions.map((q) => [q.id, q.type === "select-one" ? q.options[index]!.value : ""]),
  );

const post = (id: string, body: unknown, account?: string) =>
  app.request(`/api/v1/questionnaires/${id}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(account ? { "X-Account-Id": account } : {}),
    },
    body: JSON.stringify(body),
  });

const saved = (account: string) =>
  db
    .select()
    .from(questionnaireResponsesTable)
    .where(eq(questionnaireResponsesTable.accountId, account));

it("rejects answers without an account ID", async () => {
  const res = await post("isi", { answers: answerAll(2) });
  expect(res.status).toBe(401);
});

describe.skipIf(!hasDb)("saving answers in the database", () => {
  const account = crypto.randomUUID();

  // Responses go with the account via onDelete: "cascade".
  afterAll(async () => {
    await db.delete(accountsTable).where(eq(accountsTable.id, account));
    await db.$client.end();
  });

  it("saves valid answers with their score", async () => {
    const res = await post("isi", { answers: answerAll(2) }, account);
    expect(res.status).toBe(201);
    const [row] = await saved(account);
    expect(row).toMatchObject({ questionnaireId: "isi", score: 14, answers: answerAll(2) });
    expect(await res.json()).toEqual({ id: row!.id });
  });

  it("does not return the score", async () => {
    const res = await post("isi", { answers: answerAll(1) }, account);
    expect(Object.keys(await res.json())).toEqual(["id"]);
  });

  it("answers an unknown questionnaire with 404", async () => {
    const res = await post("nope", { answers: {} }, account);
    expect(res.status).toBe(404);
  });

  it("rejects a body without answers", async () => {
    const res = await post("isi", { antworten: {} }, account);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_body");
  });

  it("rejects answers that do not fit and saves nothing", async () => {
    const before = (await saved(account)).length;
    const { [isi.questions[0]!.id]: _first, ...incomplete } = answerAll(2);
    const res = await post("isi", { answers: incomplete }, account);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_answers");
    expect(await saved(account)).toHaveLength(before);
  });
});
