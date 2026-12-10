import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The public demo is read-only; the browser needs to know too (see src/lib/demoMode.ts).
  env: { DEMO_MODE: process.env.DEMO_MODE ?? "" },
  // Dev only: open the dev server from a phone on the same Wi-Fi (http://<your Mac's LAN IP>:3000).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
