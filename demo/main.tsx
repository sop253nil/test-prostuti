import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { routeTree } from "@/routeTree.gen";
import "@/styles.css";
import { installTutor } from "./mock/tutor";

installTutor();

// Sandboxed frames ignore window.open; a real link opens the WhatsApp chat instead.
window.open = ((url?: string | URL) => {
  if (!url) return null;
  const link = document.createElement("a");
  link.href = String(url);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.append(link);
  link.click();
  link.remove();
  return null;
}) as typeof window.open;

/** The page keeps its place across reloads (and republishes) in this tab. */
const PLACE = "prostuti-demo-path";
let start = "/";
try {
  // A direct visit to /admin or /admin/login (static hosting rewrites it to this page).
  if (/^\/admin(\/|$)/.test(location.pathname)) start = location.pathname.replace(/\/+$/, "") || "/";
  const saved = /^\/admin/.test(start) ? null : sessionStorage.getItem(PLACE);
  if (saved && saved.startsWith("/")) start = saved;
} catch {
  /* Start on the homepage. */
}

const queryClient = new QueryClient();
const router = createRouter({
  routeTree,
  history: createMemoryHistory({ initialEntries: [start] }),
  context: { queryClient },
  scrollRestoration: true,
  defaultPreloadStaleTime: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

router.subscribe("onResolved", ({ toLocation }) => {
  try {
    sessionStorage.setItem(PLACE, toLocation.href);
  } catch {
    /* Optional. */
  }
  // Each route's head() title, as the server-rendered site would set it.
  const titled = [...router.state.matches]
    .reverse()
    .map((match) => match.meta?.find((tag) => tag && "title" in tag)?.title)
    .find(Boolean);
  if (titled) document.title = titled;
  if (!toLocation.hash) window.scrollTo({ top: 0 });
});

// Plain links inside the supplied page markup (for example the logo's href="/") stay in the app.
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const link = (event.target as Element | null)?.closest?.("a[href]");
  const href = link?.getAttribute("href");
  if (!link || !href || !href.startsWith("/") || href.startsWith("//") || link.getAttribute("target")) return;
  event.preventDefault();
  void router.navigate({ to: href });
});

createRoot(document.getElementById("root")!).render(
  <RouterProvider router={router} />,
);
