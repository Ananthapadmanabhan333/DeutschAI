import type { NextConfig } from "next";

/**
 * Security headers and Content-Security-Policy (docs/SECURITY.md, OWASP ASVS V14). Scripts
 * may come only from this site (and Razorpay Checkout); data goes only to the API and Supabase. Next.js
 * needs inline scripts ('unsafe-inline'); a nonce-based policy is a follow-up. Development
 * adds 'unsafe-eval' and websockets for hot reload.
 */
function securityHeaders() {
  const dev = process.env.NODE_ENV !== "production";
  const origin = (url: string | undefined) => {
    try {
      return url ? new URL(url).origin : "";
    } catch {
      return "";
    }
  };
  const api = origin(process.env.NEXT_PUBLIC_API_URL);
  const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  // Error reports go to Sentry's ingest host, allowed only when a DSN is set (docs/LAUNCH.md).
  const errors = origin(process.env.NEXT_PUBLIC_SENTRY_DSN);
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `media-src 'self' blob: ${api}`,
    `connect-src 'self' ${api} ${supabase}${errors ? ` ${errors}` : ""} https://api.razorpay.com https://lumberjack.razorpay.com${dev ? " ws: http://localhost:* http://127.0.0.1:*" : ""}`,
    "frame-src https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ];
  return [
    { key: "Content-Security-Policy", value: csp.join("; ").replace(/\s+/g, " ") },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), geolocation=(), microphone=(self), payment=(self)",
    },
    ...(dev
      ? []
      : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Self-contained server output for Docker images (ADR-017). Opt-in, because `next start`
  // does not serve standalone builds: set NEXT_OUTPUT_STANDALONE=true in the image build.
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  // Browser source maps only for the image build that uploads them to Sentry and then deletes
  // them (scripts/upload-sourcemaps.sh); never served.
  productionBrowserSourceMaps: process.env.SOURCE_MAPS === "true",
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
  // Workspace packages are shipped as TypeScript source.
  transpilePackages: [
    "@deutschai/api-client",
    "@deutschai/design-tokens",
    "@deutschai/domain",
    "@deutschai/logger",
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
