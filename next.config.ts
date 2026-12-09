import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/equipment-images/**",
      },
    ],
  },
  outputFileTracingIncludes: {
    "/farmer/**": ["./demo/*.sql", "./supabase/migrations/*.sql"],
    "/owner/**": ["./demo/*.sql", "./supabase/migrations/*.sql"],
    "/api/farmer/**": ["./demo/*.sql", "./supabase/migrations/*.sql"],
  },
};
export default config;
