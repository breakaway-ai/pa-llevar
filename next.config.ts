import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Menu photos are resized in the browser first; this leaves room for the upload.
    serverActions: { bodySizeLimit: "4mb" },
  },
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
