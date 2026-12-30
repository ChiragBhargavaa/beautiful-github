import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  redirects() {
    return [
      // The forest's first name. Keeps links made before the rename working.
      { source: "/api/contribution-graph/:username", destination: "/api/github-forest/:username", permanent: true },
    ];
  },
};

export default nextConfig;
