import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
const external = process.env.PLAYWRIGHT_BASE_URL;
const port = Number(process.env.PLAYWRIGHT_PORT || 3100);
const baseURL = external || "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "tests/browser",
  workers: 2,
  timeout: 45000,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  webServer: external
    ? undefined
    : {
        command:
          "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p " + port,
        url: baseURL,
        timeout: 90000,
        reuseExistingServer: false,
        env: {
          DEMO_SESSION_SECRET: randomBytes(32).toString("hex"),
          FARMEQUIP_DEMO_DIR: ".farm-demo-test-" + port,
        },
      },
});
