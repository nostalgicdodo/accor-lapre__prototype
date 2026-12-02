import { reactRouter } from "@react-router/dev/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [reactRouter()],
  server: {
    proxy: { "/api": process.env["API_URL"] ?? "http://localhost:8787" },
  },
})
