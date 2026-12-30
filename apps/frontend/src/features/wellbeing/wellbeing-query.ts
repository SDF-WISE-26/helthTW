import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";

export const views = ["own", "ok", "watch", "reach"] as const;
// "own" is the person's own data, the others are examples while sources are placeholders.
export type View = (typeof views)[number];

async function fetchWellbeing(view: View) {
  const res = await api.api.v1.wellbeing.$get({ query: view === "own" ? {} : { example: view } });
  if (!res.ok) throw new Error(`Loading the wellbeing level failed: ${res.status}`);
  return res.json();
}

export type Wellbeing = Awaited<ReturnType<typeof fetchWellbeing>>;
export type WellbeingInput = Wellbeing["inputs"][number];

// The chosen view, shared by the page and the home card until the app is reloaded.
const viewQuery = queryOptions({
  queryKey: ["wellbeing-view"],
  queryFn: (): View => "own",
  initialData: (): View => "own",
  staleTime: Infinity,
  gcTime: Infinity,
});

export function useView() {
  const queryClient = useQueryClient();
  const { data } = useQuery(viewQuery);
  return [data, (view: View) => queryClient.setQueryData(viewQuery.queryKey, view)] as const;
}

export function useWellbeing() {
  const [view] = useView();
  return useQuery({ queryKey: ["wellbeing", view], queryFn: () => fetchWellbeing(view) });
}
