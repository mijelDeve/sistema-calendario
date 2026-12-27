import { expect, test, type Page } from '@playwright/test';
import { CONECTADO } from '../playwright.config';

/** Mis Tareas responde y Proyectos está caído (playwright.config.ts). */
test.use({ baseURL: CONECTADO });

const evento = (page: Page, titulo: string) =>
  page.locator('main .group').filter({ hasText: titulo }).first();

test('una fuente funciona aunque la otra esté caída, y el aviso lo dice', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Tarea real de hoy').first()).toBeVisible();
  await expect(page.getByText('Proyectos: sin conexión, todavía sin datos.')).toBeVisible();
  await expect(page.getByText(/^Mis Tareas:/)).toHaveCount(0);
});

test('un título con HTML se ve como texto', async ({ page }) => {
  await page.goto('/calendario?vista=dia&fecha=2027-01-07');
  await expect(evento(page, '<img src=x onerror=alert(1)>')).toBeVisible();
  await expect(page.locator('img[src=x]')).toHaveCount(0);
});

test('Ajustes muestra cada conexión y lo omitido', async ({ page }) => {
  await page.goto('/ajustes');
  await page.getByRole('button', { name: 'Actualizar ahora' }).click();
  const lista = page.getByRole('region', { name: 'Sistemas conectados' });
  await expect(lista).toContainText('1 evento omitido por tener datos inválidos.');
  await expect(lista).toContainText('Sin conexión, todavía sin datos.');
  await expect(page.getByRole('button', { name: 'Actualizar ahora' })).toBeEnabled();
});

test('un mes lejano se descarga al llegar', async ({ page }) => {
  await page.goto('/calendario?vista=dia&fecha=2027-09-14');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(evento(page, 'Tarea lejana')).toBeVisible();
  await expect(page.getByText('Descargando estos días…')).toHaveCount(0);
});

test('en el celular el detalle permite cambiar la tarea y abrirla', async ({ page }, info) => {
  test.skip(info.project.name !== 'movil');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Atrasadas' })).toBeVisible();
  await page.getByRole('button', { name: /Tarea: Tarea real de hoy/ }).tap();
  const panel = page.getByRole('dialog', { name: 'Tarea real de hoy' });
  await expect(panel).toContainText('Viernes 8 de enero');
  await expect(panel.getByLabel('Hora')).toHaveValue('15:00');
  // Quitar el día borraría la fecha que le puso su proyecto
  await expect(panel.getByRole('button', { name: 'Quitar día' })).toHaveCount(0);
  await expect(panel.getByRole('link', { name: 'Abrir en Mis Tareas' })).toHaveAttribute(
    'href',
    'http://mis-tareas.prueba:3300/?tarea=1',
  );
});
