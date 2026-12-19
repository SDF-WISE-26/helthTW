import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter, useRouterState } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SplashScreen } from "./components/layout/splash-screen";
import { startInstallStatus } from "./features/install/install-status";
import { startPushSubscriptionSync } from "./features/push/push-subscriptions";
import "@fontsource-variable/geist";
import "./index.css";
import { routeTree } from "./routeTree.gen";
import { api } from "./api";

// Opening the app creates the account (#92), accountFetch does that on the 401.
// Offline the next request online catches up.
api.api.v1.accounts.me.$get().catch(() => {});

const stopInstallStatus = startInstallStatus();
if (import.meta.hot) import.meta.hot.dispose(stopInstallStatus);

const stopPushSubscriptionSync = startPushSubscriptionSync();
if (import.meta.hot) import.meta.hot.dispose(stopPushSubscriptionSync);

const queryClient = new QueryClient();

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  // Query owns caching, so the router should always call loaders on preload/visit.
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  defaultViewTransition: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

function App() {
  const initialLoad = useRouterState({ router, select: (state) => !state.resolvedLocation });

  return (
    <>
      <RouterProvider router={router} />
      {initialLoad && <SplashScreen />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
