import { expect, test } from '@playwright/test';

const RUTAS = [
  '/',
  '/calendario',
  '/calendario?vista=3',
  '/calendario?vista=mes',
  '/calendario?vista=dia',
  '/calendario?vista=agenda',
  '/calendario?fecha=2027-01-13',
  '/ajustes',
];

test('abre directo, sin login', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Agenda|Enero 2027/);
  await expect(page.locator('input[type=password]')).toHaveCount(0);
});

test('navega a Ajustes y recuerda el tema elegido', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Ajustes' }).filter({ visible: true }).click();
  await page.getByText('Oscuro', { exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
});

test('el menú de sistemas marca Calendario', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Cambiar de sistema' }).filter({ visible: true }).click();
  const menu = page.getByRole('dialog', { name: 'Cambiar de sistema' });
  await expect(menu.getByRole('link', { name: 'Calendario' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(menu.getByRole('link', { name: 'Mis Tareas' })).toBeVisible();
});

test('rechaza un Host ajeno y las escrituras de otro origen', async ({ request, baseURL }) => {
  const ajeno = await request.get('/', { headers: { host: 'malo.com' } });
  expect(ajeno.status()).toBe(403);
  const cruzada = await request.post('/', { headers: { origin: 'http://malo.com' } });
  expect(cruzada.status()).toBe(403);
  const propia = await request.post('/', { headers: { origin: baseURL! } });
  expect(propia.status()).not.toBe(403);
});

for (const ancho of [320, 375, 768, 1440]) {
  test(`sin desplazamiento horizontal a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    for (const ruta of RUTAS) {
      await page.goto(ruta);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, ruta).toBeLessThanOrEqual(0);
    }
  });
}
