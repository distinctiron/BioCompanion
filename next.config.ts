import type { NextConfig } from "next";

const config: NextConfig = {
  // Only check mode sends files through the app (to its stand-in media store); on Vercel they go straight to Blob.
  experimental: { proxyClientMaxBodySize: "200mb" },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: { "/**": ["./migrations/**", "./factory/**"] },
};

export default config;
