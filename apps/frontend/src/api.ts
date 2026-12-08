import type { AppType } from "backend";
import { hc } from "hono/client";
import { accountFetch } from "@/features/account/account-fetch";

// Typed client for the backend.
export const api = hc<AppType>("/", { fetch: accountFetch });
