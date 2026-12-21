import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { applyStoredTheme, THEME_BOOT_SCRIPT } from "../components/prostuti/theme";
import { BrandMark } from "../components/BrandMark";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "../integrations/supabase/client";

function NotFoundComponent() {
  useEffect(() => applyStoredTheme(), []);
  return (
    <div className="au nf" role="main">
      <header className="au-top">
        <Link to="/" className="au-home" aria-label="প্রস্তুতি — হোমপেজ">
          <BrandMark />
        </Link>
      </header>
      <div className="nf-card">
        <b className="nf-code">৪০৪</b>
        <h1>পেজটি খুঁজে পাওয়া যায়নি</h1>
        <p>তুমি যে পেজটি খুঁজছো সেটি নেই অথবা সরিয়ে নেওয়া হয়েছে।</p>
        <div className="nf-actions">
          <Link to="/" className="au-btn">হোমপেজে যাও</Link>
          <Link to="/dashboard" className="au-back">ড্যাশবোর্ড</Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    applyStoredTheme();
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="au nf" role="main">
      <header className="au-top">
        <a href="/" className="au-home" aria-label="প্রস্তুতি — হোমপেজ">
          <BrandMark />
        </a>
      </header>
      <div className="nf-card">
        <h1>পেজটি লোড হয়নি</h1>
        <p>কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করো, অথবা হোমপেজে ফিরে যাও।</p>
        <div className="nf-actions">
          <button
            type="button"
            className="au-btn"
            onClick={() => {
              void router.invalidate();
              reset();
            }}
          >
            আবার চেষ্টা করো
          </button>
          <a href="/" className="au-back">হোমপেজ</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "প্রস্তুতি — স্মার্ট উপায়ে পরীক্ষার প্রস্তুতি" },
      { name: "description", content: "নিজের সময়ে অনুশীলন করো, পয়েন্ট জেতো, পরীক্ষার প্রস্তুতি নাও।" },
      { name: "author", content: "প্রস্তুতি" },
      { property: "og:title", content: "প্রস্তুতি" },
      { property: "og:description", content: "পড়াশোনা হোক খেলার মতো, প্রস্তুতি হোক নিজের মতো।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/brand/favicon-light.png", media: "(prefers-color-scheme: light)" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/brand/favicon-dark.png", media: "(prefers-color-scheme: dark)" },
      { rel: "apple-touch-icon", href: "/brand/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        {/* Saved theme and matching favicon before first paint, so the logo never flashes. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
