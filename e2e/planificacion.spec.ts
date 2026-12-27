import { expect, test, type Locator, type Page } from '@playwright/test';
import { CONECTADO } from '../playwright.config';

/** Los cambios se guardan en el Mis Tareas falso: cada prueba usa sus propias tareas. */
test.use({ baseURL: CONECTADO });

const evento = (page: Page, titulo: string) =>
  page.locator('main .group').filter({ hasText: titulo }).first();
const aviso = (page: Page) => page.locator('[data-sonner-toast]');
const centro = async (l: Locator) => {
  const c = (await l.boundingBox())!;
  return { x: c.x + c.width / 2, y: c.y + Math.min(c.height / 2, 14) };
};
async function arrastrar(page: Page, desde: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(desde.x, desde.y);
  await page.mouse.down();
  await page.mouse.move(desde.x + dx / 2, desde.y + dy / 2, { steps: 4 });
  await page.mouse.move(desde.x + dx, desde.y + dy, { steps: 4 });
  await page.mouse.up();
}
/** El cambio llegó a Mis Tareas. */
const guardado = (page: Page) =>
  page.waitForResponse((r) => r.url().endsWith('/planificacion') && r.ok());

test.describe('escritorio', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'escritorio');
    await page.goto('/calendario?fecha=2027-01-20');
    await expect(evento(page, 'Mover con mouse')).toBeVisible();
    // La primera actualización ya terminó: la rejilla no cambia de lugar
    await expect(page.getByText(/^Proyectos: sin conexión/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Actualizar', exact: true })).toBeVisible();
  });

  test('mover se guarda, avisa si pasa la fecha límite, sobrevive a recargar y se deshace', async ({
    page,
  }) => {
    const antes = await centro(evento(page, 'Mover con mouse'));
    let respuesta = guardado(page);
    await arrastrar(page, antes, 0, 60);
    await expect(aviso(page)).toContainText('Quedó para el martes 19, 11:00');
    await expect(aviso(page)).not.toContainText('fecha límite');
    await respuesta;
    respuesta = guardado(page);
    await arrastrar(page, await centro(evento(page, 'Mover con mouse')), 121, 0);
    await expect(aviso(page)).toContainText(
      'Quedó para el miércoles 20, 11:00. Pasa su fecha límite, el martes 19',
    );
    await respuesta;
    // Dos cambios seguidos se deshacen en orden, sin conflicto
    for (const lugar of [
      'martes 19 de enero, 11:00 a 12:00',
      'martes 19 de enero, 10:00 a 11:00',
    ]) {
      respuesta = guardado(page);
      await page.keyboard.press('Control+z');
      await respuesta;
      await expect(evento(page, 'Mover con mouse')).toContainText(new RegExp(lugar, 'i'));
    }
    await page.reload();
    await expect(evento(page, 'Mover con mouse')).toContainText(/martes 19 de enero, 10:00/i);
  });

  test('completar desde la casilla se guarda', async ({ page }) => {
    const respuesta = guardado(page);
    await evento(page, 'Completar en la semana').locator('[data-casilla]').click();
    await expect(aviso(page)).toContainText('Tarea completada');
    await respuesta;
    await page.reload();
    await expect(evento(page, 'Completar en la semana')).toContainText(/hecha/);
  });

  test('una tarea sin día se arrastra a una hora', async ({ page }) => {
    const barra = page.getByRole('region', { name: 'Sin día' });
    const origen = await centro(barra.getByText('Planear con mouse'));
    const destino = await centro(evento(page, 'Siempre rechazada'));
    const respuesta = guardado(page);
    await page.mouse.move(origen.x, origen.y);
    await page.mouse.down();
    await page.mouse.move(destino.x, destino.y + 90, { steps: 5 });
    await page.mouse.move(destino.x, destino.y + 120, { steps: 5 });
    // La hora se ve antes de soltar
    await expect(evento(page, 'Planear con mouse')).toContainText(/12:\d\d/);
    await page.mouse.up();
    await expect(aviso(page)).toContainText(/viernes 22, 12:\d\d/);
    await respuesta;
    await page.reload();
    await expect(evento(page, 'Planear con mouse')).toBeVisible();
    await expect(barra.getByText('Planear con mouse')).toHaveCount(0);
  });

  test('si cambió en Mis Tareas, no se sobrescribe y se ve la versión actual', async ({ page }) => {
    await arrastrar(page, await centro(evento(page, 'Cambió en otro lado')), 0, 60);
    await expect(aviso(page).filter({ hasText: 'la tarea cambió en Mis Tareas' })).toBeVisible();
    await expect(evento(page, 'Cambió en otro lado')).toContainText(/jueves 21 de enero, 15:00/i);
    // Con la versión actual, el siguiente cambio sí se guarda
    const respuesta = guardado(page);
    await arrastrar(page, await centro(evento(page, 'Cambió en otro lado')), 0, 60);
    await respuesta;
    await expect(evento(page, 'Cambió en otro lado')).toContainText(/jueves 21 de enero, 16:00/i);
  });

  test('un rechazo la regresa a su lugar con el motivo y no deja nada que deshacer', async ({
    page,
  }) => {
    await arrastrar(page, await centro(evento(page, 'Siempre rechazada')), 0, 60);
    await expect(
      aviso(page).filter({ hasText: 'No se pudo guardar: Mis Tareas dio una respuesta' }),
    ).toBeVisible();
    await expect(evento(page, 'Siempre rechazada')).toContainText(/viernes 22 de enero, 10:00/i);
    await expect(page.getByRole('button', { name: 'Deshacer' })).toHaveCount(0);
  });

  test('actualizar mientras se guarda no revierte lo que se ve', async ({ page }) => {
    const tarea = evento(page, 'Tarda en guardar');
    const respuesta = guardado(page);
    await arrastrar(page, await centro(tarea), 0, 60);
    const actualizado = page.waitForResponse((r) => r.url().endsWith('/api/actualizar'));
    await page.getByRole('button', { name: 'Actualizar', exact: true }).click();
    // Otro cambio antes de que termine el primero: se guardan en orden
    await tarea.locator('[data-casilla]').click();
    await respuesta;
    await expect(tarea).toContainText(/lunes 18 de enero, 11:00 a 12:00.*hecha/i);
    await guardado(page);
    await actualizado;
    await expect(tarea).toContainText(/lunes 18 de enero, 11:00 a 12:00.*hecha/i);
    await expect(aviso(page).filter({ hasText: 'No se' })).toHaveCount(0);
  });
});

test('celular: día, hora y quitar día desde el panel', async ({ page }, info) => {
  test.skip(info.project.name !== 'movil');
  await page.goto('/?fecha=2027-01-25');
  await page.getByRole('button', { name: /Tarea: Cambiar con el panel/ }).tap();
  const panel = page.getByRole('dialog', { name: 'Cambiar con el panel' });
  let respuesta = guardado(page);
  await panel.getByLabel('Hora').fill('08:30');
  await expect(panel).toContainText('08:30 a 09:30');
  await respuesta;
  respuesta = guardado(page);
  await panel.getByLabel('Duración').selectOption('90');
  await expect(panel).toContainText('08:30 a 10:00');
  await respuesta;
  respuesta = guardado(page);
  await panel.getByRole('button', { name: 'Quitar día' }).tap();
  await expect(panel).toContainText('Sin día');
  await respuesta;
  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByRole('button', { name: 'Filtros y tareas sin día' }).tap();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Cambiar con el panel', exact: true }),
  ).toBeVisible();
});
