import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "firebase-admin"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
