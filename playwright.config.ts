import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3100",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      GOOGLE_DRIVE_FOLDER_ID: "folder-test",
      GOOGLE_DRIVE_REFRESH_TOKEN: "fake-test",
      APP_URL: "http://127.0.0.1:3100",
      AUTH_GOOGLE_ID: "test",
      AUTH_GOOGLE_SECRET: "test",
    },
  },
});
