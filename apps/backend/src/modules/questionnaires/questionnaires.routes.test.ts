import "dotenv/config";
import { questionnaires, type Answers } from "@helthtw/shared/questionnaires";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { accountsTable, questionnaireResponsesTable } from "../../db/schema";

// Only run database tests against an explicitly configured test database.
const hasDb = !!process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://unused@localhost/unused";
const { default: app } = await import("../../app");
const { db } = await import("../../db");

const isi = questionnaires.find((q) => q.id === "isi")!;

// The answer at `index` of every question, so 2 gives a score of 14.
const answerAll = (index: number): Answers =>
  Object.fromEntries(
    isi.questions.map((q) => [q.id, q.type === "select-one" ? q.options[index]!.value : ""]),
  );

// Only the first question answered, like a draft that is not finished.
const answerFirst = (index: number): Answers => {
  const id = isi.questions[0]!.id;
  return { [id]: answerAll(index)[id]! };
};

const withToken = (token: string) => ({ Cookie: `__Host-session=${token}` });

const post = (id: string, body: unknown, token?: string) =>
  app.request(`/api/v1/questionnaires/${id}/responses`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? withToken(token) : {}) },
    body: JSON.stringify(body),
  });

const putDraft = (id: string, body: unknown, token?: string) =>
  app.request(`/api/v1/questionnaires/${id}/draft`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(token ? withToken(token) : {}) },
    body: JSON.stringify(body),
  });

const getDraft = (id: string, token?: string) =>
  app.request(`/api/v1/questionnaires/${id}/draft`, {
    headers: token ? withToken(token) : {},
  });

describe("questionnaires", () => {
  it("lists the questionnaires", async () => {
    const res = await app.request("/api/v1/questionnaires");
    expect(res.status).toBe(200);
    const list = await res.json();
    expect(list.map((q: { id: string }) => q.id)).toContain("isi");
  });

  it("returns one questionnaire by its id", async () => {
    const res = await app.request("/api/v1/questionnaires/isi");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: "isi" });
  });

  it("answers an unknown id in the error format", async () => {
    const res = await app.request("/api/v1/questionnaires/nope");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("not_found");
  });

  it("rejects answers without a session", async () => {
    const res = await post("isi", { answers: answerAll(2) });
    expect(res.status).toBe(401);
  });

  it("rejects saving a draft without a session", async () => {
    const res = await putDraft("isi", { answers: answerFirst(1) });
    expect(res.status).toBe(401);
  });

  it("rejects reading a draft without a session", async () => {
    const res = await getDraft("isi");
    expect(res.status).toBe(401);
  });
});

describe.skipIf(!hasDb)("saving answers in the database", () => {
  let token = "";
  let account = "";

  const saved = () =>
    db
      .select()
      .from(questionnaireResponsesTable)
      .where(eq(questionnaireResponsesTable.accountId, account));

  beforeAll(async () => {
    const created = await app.request("/api/v1/accounts", { method: "POST" });
    token = (created.headers.get("set-cookie") ?? "").split(/[=;]/)[1]!;
    const me = await app.request("/api/v1/accounts/me", { headers: withToken(token) });
    account = (await me.json()).id;
  });

  // Responses and drafts go with the account via onDelete: "cascade".
  afterAll(async () => {
    try {
      await db.delete(accountsTable).where(eq(accountsTable.id, account));
    } finally {
      await db.$client.end();
    }
  });

  it("saves valid answers with their score", async () => {
    const res = await post("isi", { answers: answerAll(2) }, token);
    expect(res.status).toBe(201);
    const [row] = await saved();
    expect(row).toMatchObject({ questionnaireId: "isi", score: 14, answers: answerAll(2) });
    expect(await res.json()).toEqual({ id: row!.id });
  });

  it("does not return the score", async () => {
    const res = await post("isi", { answers: answerAll(1) }, token);
    expect(Object.keys(await res.json())).toEqual(["id"]);
  });

  it("answers an unknown questionnaire with 404", async () => {
    const res = await post("nope", { answers: {} }, token);
    expect(res.status).toBe(404);
  });

  it("rejects a body without answers", async () => {
    const res = await post("isi", { antworten: {} }, token);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_request");
  });

  it("rejects answers that do not fit and saves nothing", async () => {
    const before = (await saved()).length;
    const { [isi.questions[0]!.id]: _first, ...incomplete } = answerAll(2);
    const res = await post("isi", { answers: incomplete }, token);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_answers");
    expect(await saved()).toHaveLength(before);
  });

  it("returns empty answers while there is no draft", async () => {
    const res = await getDraft("isi", token);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ answers: {} });
  });

  it("saves an unfinished draft and returns it", async () => {
    const res = await putDraft("isi", { answers: answerFirst(1) }, token);
    expect(res.status).toBe(204);
    const read = await getDraft("isi", token);
    expect(await read.json()).toEqual({ answers: answerFirst(1) });
  });

  it("replaces the draft on every save", async () => {
    await putDraft("isi", { answers: answerFirst(3) }, token);
    const read = await getDraft("isi", token);
    expect(await read.json()).toEqual({ answers: answerFirst(3) });
  });

  it("rejects a draft with an unknown answer and keeps the old one", async () => {
    const res = await putDraft("isi", { answers: { nope: "x" } }, token);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_answers");
    const read = await getDraft("isi", token);
    expect(await read.json()).toEqual({ answers: answerFirst(3) });
  });

  it("deletes the draft once the answers are sent", async () => {
    const res = await post("isi", { answers: answerAll(2) }, token);
    expect(res.status).toBe(201);
    const read = await getDraft("isi", token);
    expect(await read.json()).toEqual({ answers: {} });
  });
});
