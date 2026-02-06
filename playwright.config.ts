import { defineConfig } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:4200";

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1280, height: 720 }
  }
});
