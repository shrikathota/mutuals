import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "3mb" } },
  // Development logs must not include credentials or email-link tokens.
  logging: { serverFunctions: false, incomingRequests: false },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    }];
  },
  poweredByHeader: false,
};

export default nextConfig;
