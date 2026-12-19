import type { NextConfig } from "next";

const config: NextConfig = {
  experimental: { proxyClientMaxBodySize: "200mb" },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: { "/**": ["./migrations/**", "./factory/**"] },
};

export default config;
