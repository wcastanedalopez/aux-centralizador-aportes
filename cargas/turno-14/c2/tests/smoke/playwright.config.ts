/**
 * Configuración de los smoke tests de AUDITORÍA (no forman parte del build).
 * - Usa el Chrome del sistema (channel: "chrome"): no descarga navegadores.
 * - BASE_URL por defecto: la app del usuario en Modo Demo (:5173).
 *   Para Supabase local: BASE_URL=http://localhost:5174
 */
import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: "./specs",
  outputDir: "./test-results",
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "./test-results/resultado.json" }]],
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    locale: "es-CO",
    timezoneId: "America/Bogota",
    trace: "off",
    screenshot: "off",
    video: "off",
    serviceWorkers: "allow",
  },
  projects: [
    {
      name: "movil",
      use: { ...devices["Pixel 5"], viewport: { width: 375, height: 812 }, channel: "chrome", isMobile: true, hasTouch: true },
    },
    {
      name: "escritorio",
      use: { viewport: { width: 1366, height: 768 }, channel: "chrome" },
    },
  ],
});
