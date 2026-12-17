import type { NextConfig } from "next";
import { createBolmsoNextConfig } from "@bolmso/auth/config";

const nextConfig: NextConfig = createBolmsoNextConfig({
  reactStrictMode: true,
});

export default nextConfig;
