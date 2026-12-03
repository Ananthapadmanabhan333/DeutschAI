import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Self-contained server output for Docker images (ADR-017). Opt-in, because `next start`
  // does not serve standalone builds: set NEXT_OUTPUT_STANDALONE=true in the image build.
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  // Workspace packages are shipped as TypeScript source.
  transpilePackages: [
    "@deutschai/api-client",
    "@deutschai/design-tokens",
    "@deutschai/domain",
    "@deutschai/logger",
    "@deutschai/ui",
  ],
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
