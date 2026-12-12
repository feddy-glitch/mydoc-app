import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Панель — клиентское приложение поверх REST API MyDoc; данные не кэшируются на сервере Next.js
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  poweredByHeader: false,
};

export default nextConfig;
