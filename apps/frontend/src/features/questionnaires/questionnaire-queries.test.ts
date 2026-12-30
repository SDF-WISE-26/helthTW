import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, it } from "vite-plus/test";
import { previewQuery } from "./questionnaire-queries";

it("keeps the preview disabled without an explicit mode", () => {
  expect(previewQuery(undefined).enabled).toBe(false);
  expect(previewQuery("0").enabled).toBe(false);
});

it("starts pending and accepts an empty schedule", async () => {
  const client = new QueryClient();
  const observer = new QueryObserver(client, previewQuery("empty"));
  expect(observer.getCurrentResult().isPending).toBe(true);
  const result = await observer.refetch();
  expect(result.data).toEqual([]);
  client.clear();
});

it("recovers on manual retry and shares the cached schedule", async () => {
  const client = new QueryClient();
  const options = previewQuery("error");
  const observer = new QueryObserver(client, options);
  expect((await observer.refetch()).isError).toBe(true);
  const retry = await observer.refetch();
  expect(retry.data).toHaveLength(4);
  expect(await client.fetchQuery(options)).toBe(retry.data);
  client.clear();
});
