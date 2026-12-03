import type { AccountProfile } from "@helthtw/shared/accounts";
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";

export async function getAccount() {
  const res = await api.api.v1.accounts.me.$get();
  if (!res.ok) throw new Error(`Loading account failed: ${res.status}`);
  return res.json();
}

export const accountQuery = queryOptions({
  queryKey: ["account"],
  staleTime: Infinity,
  queryFn: getAccount,
});

export async function updateAccount(profile: AccountProfile) {
  const res = await api.api.v1.accounts.me.$patch({ json: profile });
  if (!res.ok) throw new Error(`Saving account failed: ${res.status}`);
  return res.json();
}

export function useUpdateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAccount,
    onMutate: () => queryClient.cancelQueries({ queryKey: accountQuery.queryKey }),
    onSuccess: (account) => {
      queryClient.setQueryData(accountQuery.queryKey, account);
    },
  });
}

// Server first, so a failed request keeps the device ID and the user can retry.
export async function deleteAllData() {
  const res = await api.api.v1.accounts.me.$delete();
  if (!res.ok) throw new Error(`Delete failed: ${res.status}`);

  localStorage.clear();
  await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
  const workers = await navigator.serviceWorker?.getRegistrations();
  await Promise.all((workers ?? []).map((w) => w.unregister()));
  // The reload also empties the query cache.
  location.assign("/");
}
