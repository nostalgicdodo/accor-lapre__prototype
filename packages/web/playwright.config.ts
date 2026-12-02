import { defineConfig } from "@playwright/test"

const API_PORT = 8799

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:5199" },
  webServer: [
    {
      command: "pnpm --filter @accor-lapre/server start",
      url: `http://localhost:${API_PORT}/api/designs`,
      env: { PORT: String(API_PORT), DATABASE_PATH: ":memory:" },
      reuseExistingServer: false,
    },
    {
      command: "pnpm exec react-router dev --port 5199 --strictPort",
      url: "http://localhost:5199",
      env: { API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
    },
  ],
})
