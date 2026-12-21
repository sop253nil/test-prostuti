/**
 * Demo build: the real site (same routes, components and styles.css) as one static web page.
 * The backend is swapped for the in-browser demo backend in ./mock; nothing in src/ changes.
 *
 *   npm run build:demo   ->  demo/dist/
 */
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

const demo = __dirname;
const src = path.resolve(demo, "../src");
const mock = (file: string) => path.resolve(demo, "mock", file);

/** Project modules that need a server, mapped to their browser versions. */
const SWAPS: Record<string, string> = {
  "integrations/supabase/client": mock("supabase.ts"),
  "integrations/lovable/index": mock("lovable.ts"),
  "lib/account.functions": mock("account.functions.ts"),
  "lib/account-link": mock("account-link.ts"),
  "lib/admin.functions": mock("admin.functions.ts"),
  "routes/api/tutor": mock("tutor-route.ts"),
};

function swapServerModules(): Plugin {
  return {
    name: "prostuti-demo-swaps",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (source === "@tanstack/react-start") return mock("react-start.ts");
      if (!importer || importer.startsWith(path.resolve(demo, "mock"))) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const rel = path.relative(src, resolved.id.split("?")[0]!).replace(/\\/g, "/").replace(/\.(tsx?|js)$/, "");
      return SWAPS[rel] ?? null;
    },
    transform(code, id) {
      const file = id.split("?")[0]!;
      if (!file.startsWith(src)) return null;
      let out = code;
      // The <html> shell is the server's job; in the browser build the app mounts in #root.
      if (file.endsWith("routes/__root.tsx")) out = out.replace(/shellComponent:\s*RootShell,/, "");
      // Brand files ship beside the page, so they are loaded relative to it.
      out = out.replace(/(["'(]|\\")\/brand\//g, "$1./brand/");
      return out === code ? null : { code: out, map: null };
    },
  };
}

function themeBoot(): Plugin {
  const theme = readFileSync(path.resolve(src, "components/prostuti/theme.ts"), "utf8");
  const script = /THEME_BOOT_SCRIPT\s*=\s*`([\s\S]*?)`/.exec(theme)?.[1] ?? "";
  return {
    name: "prostuti-demo-theme-boot",
    transformIndexHtml: (html) => html.replace("<!--theme-boot-->", `<script>${script.replace(/\/brand\//g, "./brand/")}</script>`),
  };
}

export default defineConfig({
  root: demo,
  base: "./",
  publicDir: path.resolve(demo, "../public"),
  plugins: [swapServerModules(), themeBoot(), react(), tailwindcss()],
  resolve: { alias: { "@": src } },
  build: { outDir: path.resolve(demo, "dist"), emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
