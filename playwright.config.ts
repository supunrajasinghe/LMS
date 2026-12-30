import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (plan 0001 D-36). A second dev server on port 4510 with
 * its own build folder, database (lms_e2e) and file storage, so a run never
 * touches dev data. The database is emptied before the server starts.
 * Needs the dev database running (`npm run db:dev`). Run: `npm run e2e`.
 */
export const E2E_PORT = 4510;
export const E2E_URL = `http://localhost:${E2E_PORT}`;
export const E2E_MONGODB_URI = process.env.E2E_MONGODB_URI ?? "mongodb://127.0.0.1:27128/lms_e2e?replicaSet=rs0";

const serverEnv = {
  MONGODB_URI: E2E_MONGODB_URI,
  BETTER_AUTH_URL: E2E_URL,
  NEXT_PUBLIC_APP_URL: E2E_URL,
  NEXT_DIST_DIR: ".next-e2e",
  LOCAL_STORAGE_DIR: ".data/e2e-storage",
  STORAGE_DRIVER: "local",
  SMS_PROVIDER: "console",
  SMS_TEST_OUTBOX: "1",
  PUSH_PROVIDER: "console",
  PUSH_TEST_OUTBOX: "1",
  JOBS_SECRET: "e2e-jobs-secret",
  STUDENT_APP_APK_URL: "https://files.example.test/polilab-1.2.0.apk",
  STUDENT_APP_VERSION: "1.2.0",
  PAYHERE_MERCHANT_ID: "",
  NEXT_TELEMETRY_DISABLED: "1",
};

export default defineConfig({
  testDir: "e2e",
  // The flows build on each other (a slip, then its approval, then the month's exams).
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: E2E_URL,
    ...devices["Pixel 7"],
    locale: "en-LK",
    timezoneId: "Asia/Colombo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /setup\.ts$/ },
    { name: "flows", testMatch: /\.spec\.ts$/, dependencies: ["setup"] },
  ],
  webServer: {
    command: `node e2e/reset.mjs && npx next dev -p ${E2E_PORT}`,
    url: `${E2E_URL}/api/health`,
    env: serverEnv,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
