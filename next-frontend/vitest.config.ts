import path from "node:path";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const env = loadEnv("test", process.cwd(), "");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    env: {
      API_BASE_URL: env.API_BASE_URL ?? "http://host.docker.internal:3000",
      NEXT_PUBLIC_APP_URL: env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001",
    },
    setupFiles: ["./vitest.setup.ts"],
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: [
            "__tests__/**/*.spec.ts",
            "app/api/**/*.spec.ts",
            "app/api/**/*.integration.spec.ts",
            "lib/**/*.spec.ts",
            "lib/**/*.integration.spec.ts",
            "mocks/**/*.spec.ts",
            "mocks/**/*.integration.spec.ts",
          ],
        },
      },
      {
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: [
            "components/**/*.spec.{ts,tsx}",
            "components/**/*.integration.spec.{ts,tsx}",
          ],
        },
      },
    ],
  },
});
