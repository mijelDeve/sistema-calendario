import { expect, test, type Page } from '@playwright/test';
import { CONECTADO } from '../playwright.config';

/** Se guarda en la base de verdad: cada prueba usa su propia semana para no cruzarse con otra. */
test.use({ baseURL: CONECTADO });

const evento = (page: Page, titulo: string) =>
  page.locator('main .group').filter({ hasText: titulo });
const panel = (page: Page) => page.getByRole('complementary', { name: 'Detalle' });
const aviso = (page: Page) => page.locator('[data-sonner-toast]');

async function abrirSemana(page: Page, fecha: string) {
  await page.goto(`/calendario?fecha=${fecha}`);
  // La rejilla se desplaza sola a la hora actual al abrir: se espera a que quede quieta
  const doce = page.locator('main').getByText('12:00', { exact: true }).first();
  await expect(doce).toBeInViewport();
  await expect(page.getByText(/^Proyectos: sin conexión/)).toBeVisible();
  let antes = -1;
  await expect
    .poll(async () => {
      const { y } = (await doce.boundingBox())!;
      const quieta = y === antes;
      antes = y;
      return quieta;
    })
    .toBe(true);
}

/** Punto de la rejilla: columna 0 = lunes, hora como 15.5. Mide con las horas de la izquierda. */
async function punto(page: Page, columna: number, hora: number) {
  const main = (await page.locator('main').boundingBox())!;
  const medida = async (h: number) => {
    const texto = page
      .locator('main')
      .getByText(`${String(h).padStart(2, '0')}:00`, { exact: true });
    return (await texto.first().boundingBox())!;
  };
  const [a, b] = [await medida(12), await medida(13)];
  const izquierda = a.x + a.width + 8;
  const ancho = (main.x + main.width - izquierda) / 7;
  return {
    x: izquierda + ancho * (columna + 0.5),
    y: a.y + a.height / 2 + (hora - 12) * (b.y - a.y) + 2,
  };
}

const guardado = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === 'POST' && !r.url().includes('/api/'));

test.describe('escritorio', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'escritorio');
  });

  test('un clic crea un evento de una hora: escribir y Enter basta', async ({ page }) => {
    await abrirSemana(page, '2027-02-01');
    const lugar = await punto(page, 1, 15);
    await page.mouse.click(lugar.x, lugar.y);
    await expect(page.getByLabel('Título')).toBeFocused();
    await expect(page.getByLabel('Hora de inicio')).toHaveValue('15:00');
    await expect(page.getByLabel('Hora de fin')).toHaveValue('16:00');
    await page.keyboard.type('Reunión con Ana');
    const respuesta = guardado(page);
    await page.keyboard.press('Enter');
    await expect(aviso(page)).toContainText('Evento creado: martes 2, 15:00');
    await respuesta;
    await page.reload();
    await expect(evento(page, 'Reunión con Ana')).toHaveCount(1);

    // Editar: más tarde y con lugar
    await evento(page, 'Reunión con Ana').click();
    await panel(page).getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Hora de inicio').fill('16:30');
    await expect(page.getByLabel('Hora de fin')).toHaveValue('17:30');
    await page.getByLabel('Lugar').fill('Sala 2');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await evento(page, 'Reunión con Ana').click();
    await expect(panel(page)).toContainText('16:30 a 17:30');
    await expect(panel(page)).toContainText('Sala 2');

    // Eliminar y deshacer
    await page.keyboard.press('Delete');
    await expect(evento(page, 'Reunión con Ana')).toHaveCount(0);
    const deshecho = guardado(page);
    await page.keyboard.press('Control+z');
    await deshecho;
    await expect(evento(page, 'Reunión con Ana')).toHaveCount(1);
  });

  test('arrastrar en el espacio libre define la duración', async ({ page }) => {
    await abrirSemana(page, '2027-02-08');
    const [desde, hasta] = [await punto(page, 3, 13), await punto(page, 3, 15.4)];
    await page.mouse.move(desde.x, desde.y);
    await page.mouse.down();
    await page.mouse.move(hasta.x, hasta.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByLabel('Día de inicio')).toHaveValue('2027-02-11');
    await expect(page.getByLabel('Hora de inicio')).toHaveValue('13:00');
    await expect(page.getByLabel('Hora de fin')).toHaveValue('15:30');
  });

  test('serie semanal: varios días, eliminar una fecha, mover y eliminar todo', async ({
    page,
  }) => {
    await abrirSemana(page, '2027-02-15');
    const lugar = await punto(page, 0, 14);
    await page.mouse.click(lugar.x, lugar.y);
    await page.getByLabel('Título').fill('Clase de inglés');
    await page.getByLabel('Repetir').selectOption('semanal');
    await expect(page.getByRole('button', { name: 'lunes', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'miércoles', exact: true }).click();
    await page.getByLabel('Fin de la repetición').selectOption('dia');
    await page.getByLabel('Se repite hasta el día').fill('2027-03-03');
    await expect(
      page.getByText('Cada semana, los lunes y miércoles, hasta el 3 de marzo'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(2);
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(2);

    // Solo esta fecha
    await evento(page, 'Clase de inglés').first().click();
    await panel(page).getByRole('button', { name: 'Eliminar' }).click();
    const respuesta = guardado(page);
    await panel(page).getByRole('button', { name: 'Solo esta fecha' }).click();
    await respuesta;
    await expect(evento(page, 'Clase de inglés')).toHaveCount(1);
    await page.reload();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(1);

    // Mover pregunta. Cancelar la devuelve a su lugar
    const clase = evento(page, 'Clase de inglés');
    const antes = (await clase.boundingBox())!;
    const mover = async () => {
      const caja = (await clase.boundingBox())!;
      await page.mouse.move(caja.x + 30, caja.y + 10);
      await page.mouse.down();
      await page.mouse.move(caja.x + 90, caja.y + 40, { steps: 5 });
      await page.mouse.move(caja.x + 151, caja.y + 71, { steps: 5 });
      await page.mouse.up();
      await expect(panel(page)).toContainText('¿Qué quieres mover?');
    };
    await mover();
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await clase.boundingBox())!.x).toBeCloseTo(antes.x, 0);

    // Solo esa fecha: las demás no cambian, y deshacer la devuelve a la serie
    await mover();
    await panel(page).getByRole('button', { name: 'Solo esta fecha' }).click();
    await expect(aviso(page).filter({ hasText: 'Solo esta fecha: quedó' })).toContainText(
      'jueves 25, 15:00',
    );
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(2);
    await page.getByRole('button', { name: 'Anterior', exact: true }).click();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(1);
    const deshecho = guardado(page);
    await page.keyboard.press('Control+z');
    await deshecho;
    await expect.poll(async () => (await clase.boundingBox())!.x).toBeCloseTo(antes.x, 0);

    // Todas
    await mover();
    await panel(page).getByRole('button', { name: 'Toda la serie' }).click();
    await expect(aviso(page).filter({ hasText: 'Toda la serie se movió' })).toContainText(
      'jueves 25, 15:00',
    );
    await page.getByRole('button', { name: 'Anterior', exact: true }).click();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(2);

    // Editar una sola: el lugar cambia solo en ella
    await clase.first().click();
    await panel(page).getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Lugar').fill('Aula 9');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('¿Qué quieres cambiar?')).toBeVisible();
    await page.getByRole('button', { name: 'Solo esta fecha' }).click();
    await expect(aviso(page).filter({ hasText: 'Cambió solo esta fecha' })).toBeVisible();
    await clase.last().click();
    await expect(panel(page)).not.toContainText('Aula 9');
    const otraVez = guardado(page);
    await page.keyboard.press('Control+z');
    await otraVez;

    // Toda la serie
    await evento(page, 'Clase de inglés').first().click();
    await page.keyboard.press('Delete');
    await panel(page).getByRole('button', { name: 'Toda la serie' }).click();
    await expect(evento(page, 'Clase de inglés')).toHaveCount(0);
  });

  test('anual y de todo el día: aparece el año siguiente', async ({ page }) => {
    await abrirSemana(page, '2027-03-08');
    await page.keyboard.press('c');
    await expect(page.getByLabel('Título')).toBeFocused();
    await page.keyboard.type('Cumpleaños de Rosa');
    await page.getByLabel('Todo el día').check();
    await expect(page.getByLabel('Hora de inicio')).toHaveCount(0);
    await page.getByLabel('Repetir').selectOption('anual');
    await expect(page.getByText('Cada año, el 8 de marzo.')).toBeVisible();
    const respuesta = guardado(page);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await respuesta;
    await abrirSemana(page, '2028-03-08');
    await expect(evento(page, 'Cumpleaños de Rosa')).toHaveCount(1);
  });

  test('cerrar sin guardar se puede recuperar; un error dice qué falta', async ({ page }) => {
    await abrirSemana(page, '2027-03-15');
    await page.getByRole('button', { name: 'Crear evento' }).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Escribe un título.')).toBeVisible();
    await page.getByLabel('Título').fill('A medias');
    await page.getByLabel('Hora de fin').fill('00:00');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('El fin debe ser después del inicio.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Título')).toHaveCount(0);
    await aviso(page).getByRole('button', { name: 'Recuperar' }).click();
    await expect(page.getByLabel('Título')).toHaveValue('A medias');
  });

  test('si el servidor no responde, el evento vuelve al formulario', async ({ page }) => {
    await abrirSemana(page, '2027-03-22');
    await page.keyboard.press('c');
    await page.keyboard.type('Sin red');
    await page.route('**/calendario**', (ruta) =>
      ruta.request().method() === 'POST' ? ruta.abort() : ruta.continue(),
    );
    await page.keyboard.press('Enter');
    await expect(aviso(page).filter({ hasText: 'No se pudo guardar' })).toBeVisible();
    await expect(page.getByLabel('Título')).toHaveValue('Sin red');
  });
});

test.describe('celular', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'movil');
  });

  test('crear, editar y eliminar desde el panel inferior', async ({ page }) => {
    await page.goto('/ajustes');
    await page.getByRole('link', { name: 'Crear' }).tap();
    const hoja = page.getByRole('dialog', { name: 'Nuevo evento' });
    await expect(hoja.getByLabel('Título')).toBeFocused();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('form')).toHaveCount(1);
    await hoja.getByLabel('Título').fill('Almuerzo con Luis');
    await hoja.getByLabel('Día de inicio').fill('2027-03-30');
    await expect(hoja.getByLabel('Día de fin')).toHaveValue('2027-03-30');
    await hoja.getByRole('button', { name: 'Guardar' }).tap();
    await expect(hoja).toHaveCount(0);

    await page.goto('/?fecha=2027-03-30');
    await page.getByRole('button', { name: /Personal: Almuerzo con Luis/ }).tap();
    const detalle = page.getByRole('dialog', { name: 'Almuerzo con Luis' });
    await detalle.getByRole('button', { name: 'Editar' }).tap();
    const edicion = page.getByRole('dialog', { name: 'Editar evento' });
    await edicion.getByLabel('Hora de inicio').fill('13:15');
    await edicion.getByRole('button', { name: 'Guardar' }).tap();
    await page.getByRole('button', { name: /Almuerzo con Luis.*13:15 a 14:15/ }).tap();
    const respuesta = guardado(page);
    await detalle.getByRole('button', { name: 'Eliminar' }).tap();
    await respuesta;
    await expect(page.getByText('Nada para este día')).toBeVisible();
  });

  test('el formulario cabe a 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/?crear=si');
    const hoja = page.getByRole('dialog', { name: 'Nuevo evento' });
    await hoja.getByLabel('Repetir').selectOption('semanal');
    const cuerpo = hoja.locator('form').locator('..');
    expect(await cuerpo.evaluate((c) => c.scrollWidth - c.clientWidth)).toBeLessThanOrEqual(0);
    await expect(hoja.getByRole('button', { name: 'Guardar' })).toBeInViewport();
  });
});
