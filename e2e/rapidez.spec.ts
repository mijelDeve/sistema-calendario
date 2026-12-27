import { expect, test, type Page } from '@playwright/test';

/** Etapa 5: menú de comandos, atajos, mes, varios días, filtros y preferencias. */
const evento = (page: Page, titulo: string) =>
  page.locator('main .group').filter({ hasText: titulo }).first();
const vista = (page: Page, nombre: string) =>
  page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: nombre, exact: true });
const comandos = (page: Page) => page.getByRole('dialog', { name: 'Buscar o crear' });
const opcion = (page: Page, texto: string | RegExp) =>
  comandos(page).getByRole('option').filter({ hasText: texto });
const aviso = (page: Page) => page.locator('[data-sonner-toast]');

test.describe('escritorio', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'escritorio');
    await page.goto('/calendario');
    await expect(evento(page, 'Preparar demo')).toBeVisible();
  });

  test('las horas de la izquierda coinciden con los eventos', async ({ page }) => {
    const hora = (await page
      .locator('main')
      .getByText('14:00', { exact: true })
      .first()
      .boundingBox())!;
    const demo = (await evento(page, 'Preparar demo').boundingBox())!;
    expect(Math.abs(hora.y + hora.height / 2 + 60 - demo.y)).toBeLessThan(8);
  });

  test('crear escribiendo: muestra lo interpretado, avisa lo ambiguo y no guarda solo', async ({
    page,
  }) => {
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('combobox')).toBeFocused();
    await page.keyboard.type('Dentista viernes a las 3');
    await expect(opcion(page, 'Crear «Dentista»')).toContainText(
      'Viernes 8 de enero de 2027, 15:00 a 16:00',
    );
    await expect(opcion(page, 'Crear «Dentista»')).toContainText('Se toma 15:00');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Título')).toHaveValue('Dentista');
    await expect(page.getByLabel('Día de inicio')).toHaveValue('2027-01-08');
    await expect(page.getByLabel('Hora de inicio')).toHaveValue('15:00');
    await expect(aviso(page)).toHaveCount(0);
  });

  test('ir a una fecha y buscar un evento lo abre en su fecha', async ({ page }) => {
    await page.keyboard.press('Control+k');
    await page.keyboard.type('15 marzo');
    await expect(comandos(page).getByRole('option').first()).toContainText('15 de marzo de 2027');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/fecha=2027-03-15/);
    await page.keyboard.press('Control+k');
    await page.keyboard.type('viaje areq');
    await expect(comandos(page).getByRole('option').first()).toContainText('Viaje a Arequipa');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/fecha=2027-01-13/);
    await expect(page.getByLabel('Detalle')).toContainText('Viaje a Arequipa');
  });

  test('las flechas eligen, y las órdenes cambian vista y tema', async ({ page }) => {
    await page.keyboard.press('Control+k');
    await page.keyboard.type('tema');
    await page.keyboard.press('ArrowDown');
    await expect(opcion(page, 'Tema oscuro')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
    await page.keyboard.press('Control+k');
    await page.keyboard.type('ver mes');
    await page.keyboard.press('Enter');
    await expect(vista(page, 'Mes')).toHaveAttribute('aria-pressed', 'true');
  });

  test('las teclas cambian vista, periodo y hoy, y no actúan al escribir', async ({ page }) => {
    for (const [tecla, nombre] of [
      ['m', 'Mes'],
      ['d', 'Día'],
      ['a', 'Agenda'],
      ['s', 'Semana'],
    ] as const) {
      await page.keyboard.press(tecla);
      await expect(vista(page, nombre)).toHaveAttribute('aria-pressed', 'true');
    }
    for (const n of ['2', '5', '9']) {
      await page.keyboard.press(n);
      await expect(page.getByLabel('Varios días')).toHaveValue(n);
      await expect(page.locator('main').getByRole('columnheader')).toHaveCount(Number(n));
    }
    await page.keyboard.press('s');
    await page.keyboard.press('k');
    await expect(page).toHaveURL(/fecha=2027-01-13/);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('j');
    await expect(page).toHaveURL(/fecha=2026-12-30/);
    await page.keyboard.press('h');
    await expect(page).not.toHaveURL(/fecha=/);
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'Atajos de teclado' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('c');
    await page.keyboard.type('mes h 5');
    await expect(page.getByLabel('Título')).toHaveValue('mes h 5');
    await expect(vista(page, 'Semana')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Alt y las flechas mueven lo elegido; lo de Proyectos no se mueve', async ({ page }) => {
    await evento(page, 'Preparar demo').click();
    const panel = page.getByLabel('Detalle');
    await page.keyboard.press('Alt+ArrowDown');
    await expect(panel).toContainText('15:15 a 16:45');
    await page.keyboard.press('Alt+ArrowRight');
    await expect(panel).toContainText('Jueves 7 de enero');
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await expect(panel).toContainText('15:00 a 16:30');
    await evento(page, 'Diseño de pantallas').click();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(panel).toContainText('10:00 a 11:00');
  });

  test('clic derecho ofrece las acciones', async ({ page }) => {
    await evento(page, 'Preparar demo').click({ button: 'right' });
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: 'Pasar a hoy' })).toBeDisabled();
    await menu.getByRole('menuitem', { name: 'Pasar a mañana' }).click();
    await expect(aviso(page)).toContainText('jueves 7, 15:00');
    await evento(page, 'Diseño de pantallas').click({ button: 'right' });
    await expect(menu.getByRole('menuitem')).toHaveText(['Abrir', 'Abrir en Proyectos']);
  });

  test('mes: mover conserva la hora y el número abre el día', async ({ page }) => {
    await page.keyboard.press('m');
    const almuerzo = evento(page, 'Almuerzo familiar');
    await expect(almuerzo).toBeVisible();
    const tarea = evento(page, 'Publicar cambios');
    const caja = (await tarea.boundingBox())!;
    await page.mouse.move(caja.x + 60, caja.y + 10);
    await page.mouse.down();
    await page.mouse.move(caja.x + 60, caja.y + 80, { steps: 5 });
    await page.mouse.move(caja.x + 60, caja.y + 140, { steps: 5 });
    await page.mouse.up();
    await expect(aviso(page)).toContainText('viernes 15, 16:00');
    await page.locator('main').getByText('20', { exact: true }).click();
    await expect(page).toHaveURL(/vista=dia.*fecha=2027-01-20|fecha=2027-01-20.*vista=dia/);
  });

  test('los filtros quedan en la dirección y no llenan el historial', async ({ page }) => {
    await page.getByRole('switch', { name: 'Tareas hechas' }).click();
    await expect(evento(page, 'Maquetar portada')).toHaveCount(0);
    await page
      .getByRole('region', { name: 'Mostrar de Proyectos' })
      .getByRole('switch', { name: 'App de reservas' })
      .click();
    await expect(page).toHaveURL(/hechas=no/);
    await page.reload();
    await expect(evento(page, 'Preparar demo')).toBeVisible();
    await expect(evento(page, 'Maquetar portada')).toHaveCount(0);
    await expect(evento(page, 'Diseño de pantallas')).toHaveCount(0);
  });

  test('deslizar con dos dedos cambia un solo periodo', async ({ page }) => {
    const caja = (await page.locator('main').boundingBox())!;
    await page.mouse.move(caja.x + 400, caja.y + 500);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(60, 0);
    await expect(page).toHaveURL(/fecha=2027-01-13/);
  });

  test('las preferencias cambian el calendario y se recuerdan', async ({ page }) => {
    await page.goto('/ajustes');
    await page.getByLabel('Vista inicial en escritorio').selectOption('mes');
    await page.getByLabel('Mostrar sábado y domingo').uncheck();
    await page.getByLabel('Hora de 12 horas').check();
    await page.getByLabel('Desde').selectOption('10');
    await page.goto('/calendario');
    await expect(vista(page, 'Mes')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('main').getByRole('columnheader')).toHaveCount(5);
    await page.keyboard.press('s');
    // Empieza a las 9 porque hay algo a esa hora, aunque se pidió desde las 10
    await expect(page.locator('main').getByText('9:00 am', { exact: true }).first()).toBeVisible();
    await expect(page.locator('main').getByText('8:00 am', { exact: true })).toHaveCount(0);
  });
});

test.describe('celular', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'movil');
  });

  test('el mes muestra la lista del día tocado', async ({ page }) => {
    await page.goto('/calendario?vista=mes');
    const main = page.locator('main');
    await main.getByRole('button', { name: /^sábado 9 de enero/ }).tap();
    await expect(main.getByRole('button', { name: /Almuerzo familiar/ })).toBeVisible();
    await main.getByRole('button', { name: /^domingo 10 de enero/ }).tap();
    await expect(main.getByText('Nada para este día')).toBeVisible();
  });

  test('buscar está en el panel de filtros', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Filtros y tareas sin día' }).tap();
    await page.getByRole('button', { name: 'Buscar o ir a una fecha' }).tap();
    await page.getByRole('combobox').fill('almuerzo familiar');
    await opcion(page, 'Almuerzo familiar').first().tap();
    await expect(page.getByRole('dialog', { name: 'Almuerzo familiar' })).toBeVisible();
  });
});
