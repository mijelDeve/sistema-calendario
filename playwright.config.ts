import { defineConfig, devices } from '@playwright/test';

const PUERTO = 3901;
/** El mismo build, conectado a un Mis Tareas falso y a un Proyectos caído. */
export const CONECTADO = `http://127.0.0.1:${PUERTO + 1}`;
const PUERTO_DE_MIS_TAREAS = PUERTO + 2;

const servidor = process.env.E2E_SERVIDOR ?? 'postgresql://calendario:calendario@localhost:5512';
const base = (nombre: string) => `${servidor}/calendario_${nombre}`;

const comun = {
  APP_TIMEZONE: 'America/Lima',
  TZ: 'America/Lima',
  // Miércoles 6 de enero de 2027, 11:20 en Lima
  APP_AHORA_DE_PRUEBA: '2027-01-06T16:20:00Z',
};

export default defineConfig({
  testDir: './e2e',
  // Cada prueba tiene su página y todavía nada se guarda en el servidor (revisar en la etapa 3)
  fullyParallel: true,
  workers: 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    trace: 'retain-on-failure',
    locale: 'es-PE',
    timezoneId: 'America/Lima',
  },
  projects: [
    // Tamaño, densidad y agente de un iPhone 14 sobre Chromium
    { name: 'movil', use: { ...devices['iPhone 14'], browserName: 'chromium' } },
    {
      name: 'escritorio',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'pnpm exec tsx scripts/e2e-server.ts',
      url: `http://127.0.0.1:${PUERTO}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...comun,
        PORT: String(PUERTO),
        DATABASE_URL: base('e2e'),
        APP_DATOS_DE_EJEMPLO: 'si',
      },
    },
    {
      // Hace de Mis Tareas. Proyectos apunta a un puerto donde no hay nadie
      command: 'pnpm exec tsx e2e/mis-tareas-falso.ts',
      url: `http://127.0.0.1:${PUERTO_DE_MIS_TAREAS}/listo`,
      reuseExistingServer: false,
      env: { PORT: String(PUERTO_DE_MIS_TAREAS) },
    },
    {
      command: 'pnpm exec tsx scripts/e2e-server.ts',
      url: `${CONECTADO}/robots.txt`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...comun,
        PORT: String(PUERTO + 1),
        DATABASE_URL: base('conectado_e2e'),
        MIS_TAREAS_URL: `http://127.0.0.1:${PUERTO_DE_MIS_TAREAS}`,
        MIS_TAREAS_CLAVE: 'k'.repeat(64),
        MIS_TAREAS_URL_PUBLICA: 'http://mis-tareas.prueba:3300',
        PROYECTOS_URL: 'http://127.0.0.1:9',
        PROYECTOS_CLAVE: 'k'.repeat(64),
      },
    },
  ],
});
