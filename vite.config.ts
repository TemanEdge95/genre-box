import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

/** iOS Home Screen can ignore a networked apple-touch-icon and draw a letter tile instead. */
function appleTouchIconDataUri() {
  return {
    name: "apple-touch-icon-data-uri",
    transformIndexHtml(html: string) {
      const png = readFileSync(resolve("public/apple-touch-icon.png"));
      const href = `data:image/png;base64,${png.toString("base64")}`;
      return html.replace(/href="[^"]*apple-touch-icon\.png"/g, `href="${href}"`);
    },
  };
}

export default defineConfig({
  plugins: [
    appleTouchIconDataUri(),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "apple-touch-icon.png"],
      manifest: {
        name: "Genre Box",
        short_name: "Genre Box",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "portrait",
        background_color: "#121212",
        theme_color: "#121212",
        icons: [
          { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  test: { environment: "jsdom", setupFiles: ["./tests/setup.ts"] },
});
