let created: Promise<boolean> | undefined;

// The session cookie is httpOnly, so the app cannot check for it: on the first 401 it creates
// the account once and retries. Parallel requests share that one creation.
// shortcut: a session lost while the app is open stays lost until reload, fine while only
// "Delete all data" ends sessions (it reloads).
export const accountFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status !== 401) return res;
  created ??= fetch("/api/v1/accounts", { method: "POST" })
    .then(
      (r) => r.ok,
      () => false,
    )
    .then((ok) => {
      if (!ok) created = undefined;
      return ok;
    });
  return (await created) ? fetch(input, init) : res;
};
