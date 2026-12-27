import { expect, test, type Locator, type Page } from '@playwright/test';

/** Reloj de pruebas: miércoles 6 de enero de 2027, 11:20 en Lima (playwright.config.ts). */
const evento = (page: Page, titulo: string) =>
  page.locator('main .group').filter({ hasText: titulo }).first();

const centro = async (l: Locator) => {
  const c = (await l.boundingBox())!;
  return { x: c.x + c.width / 2, y: c.y + Math.min(c.height / 2, 14), alto: c.height, caja: c };
};

async function arrastrar(page: Page, desde: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(desde.x, desde.y);
  await page.mouse.down();
  await page.mouse.move(desde.x + dx / 2, desde.y + dy / 2, { steps: 4 });
  await page.mouse.move(desde.x + dx, desde.y + dy, { steps: 4 });
}

const aviso = (page: Page) => page.locator('[data-sonner-toast]');

test.describe('escritorio', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'escritorio');
    await page.goto('/calendario');
    await expect(evento(page, 'Preparar demo')).toBeVisible();
  });

  test('la raíz abre la semana, con la hora actual a la vista', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/calendario$/);
    await expect(page.getByRole('button', { name: 'Semana', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('11:20', { exact: true })).toBeInViewport();
  });

  test('un evento de todo el día cae en su día y no se corre', async ({ page }) => {
    const columna = await page
      .locator('main')
      .getByText(/^mié\s*6/)
      .last()
      .boundingBox();
    const entrega = await evento(page, 'Entrega de portada').boundingBox();
    expect(Math.abs(entrega!.x - columna!.x)).toBeLessThan(40);
    expect(entrega!.width).toBeLessThan(130);
  });

  test('mueve una tarea con el mouse a otro día y hora, y se deshace', async ({ page }) => {
    const antes = await centro(evento(page, 'Preparar demo'));
    await arrastrar(page, antes, 121, 60);
    await page.mouse.up();
    await expect(aviso(page)).toContainText('Quedó para el jueves 7, 16:00');
    await expect
      .poll(async () => (await centro(evento(page, 'Preparar demo'))).x)
      .toBeGreaterThan(antes.x + 80);
    await page.keyboard.press('Control+z');
    await expect
      .poll(async () => Math.abs((await centro(evento(page, 'Preparar demo'))).x - antes.x))
      .toBeLessThan(3);
  });

  test('se ajusta a 15 minutos', async ({ page }) => {
    await arrastrar(page, await centro(evento(page, 'Preparar demo')), 0, 17);
    await page.mouse.up();
    await expect(aviso(page)).toContainText('miércoles 6, 15:15');
  });

  test('Esc cancela el arrastre', async ({ page }) => {
    const antes = await centro(evento(page, 'Preparar demo'));
    await arrastrar(page, antes, 121, 60);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await page.waitForTimeout(400);
    await expect(aviso(page)).toHaveCount(0);
    const despues = await centro(evento(page, 'Preparar demo'));
    expect(Math.abs(despues.x - antes.x) + Math.abs(despues.y - antes.y)).toBeLessThan(3);
    // El siguiente arrastre funciona con normalidad
    await arrastrar(page, despues, 121, 0);
    await page.mouse.up();
    await expect(aviso(page)).toContainText('jueves 7, 15:00');
  });

  test('estirar el borde inferior cambia la duración', async ({ page }) => {
    const tarea = evento(page, 'Preparar demo');
    await tarea.hover();
    const { caja } = await centro(tarea);
    await arrastrar(page, { x: caja.x + caja.width / 2, y: caja.y + caja.height - 1 }, 0, 30);
    await page.mouse.up();
    await expect.poll(async () => (await centro(tarea)).alto).toBeGreaterThan(caja.height + 20);
    await tarea.click({ position: { x: 60, y: 40 } });
    await expect(page.getByLabel('Detalle')).toContainText('15:00 a 17:00');
  });

  test('una reunión no se arrastra y dice dónde se cambia', async ({ page }) => {
    const reunion = evento(page, 'Diseño de pantallas');
    const antes = await centro(reunion);
    await arrastrar(page, antes, -121, 60);
    await page.mouse.up();
    expect((await centro(reunion)).x).toBe(antes.x);
    await expect(aviso(page)).toHaveCount(0);
    await reunion.click();
    const panel = page.getByLabel('Detalle');
    await expect(panel).toContainText('Se cambia en Proyectos.');
    await expect(panel.getByRole('link', { name: 'Abrir en Proyectos' })).toBeVisible();
    await expect(panel.getByLabel('Hora')).toHaveCount(0);
  });

  test('planifica una tarea sin día: con hora en la rejilla y sin hora en la franja', async ({
    page,
  }) => {
    const barra = page.getByRole('region', { name: 'Sin día' });
    const destino = await centro(evento(page, 'Dentista'));
    const origen = await centro(barra.getByText('Ordenar facturas'));
    await arrastrar(page, origen, destino.x - origen.x, destino.y + 60 - origen.y);
    await page.mouse.up();
    await expect(aviso(page)).toContainText(/martes 5, 16:\d\d/);
    await expect(evento(page, 'Ordenar facturas')).toHaveCount(1);
    await expect(barra.getByText('Ordenar facturas')).toHaveCount(0);

    const franja = await centro(evento(page, 'Cobro: segunda cuota'));
    const otra = await centro(barra.getByText('Elegir tipografías'));
    await arrastrar(page, otra, franja.x - otra.x, franja.y - otra.y);
    await page.mouse.up();
    await expect(aviso(page).filter({ hasText: 'viernes 8' })).toBeVisible();
    await expect(page.locator('main .group').filter({ hasText: 'Elegir tipografías' })).toHaveCount(
      1,
    );
  });

  test('completa una tarea desde su casilla sin abrirla', async ({ page }) => {
    await evento(page, 'Preparar demo').locator('[data-casilla]').click();
    await expect(aviso(page)).toContainText('Tarea completada');
    await expect(page.getByLabel('Detalle')).toContainText('Lo próximo');
  });

  test('solo con teclado: abre, mueve y vuelve al evento', async ({ page }) => {
    await evento(page, 'Preparar demo').focus();
    await page.keyboard.press('Enter');
    const panel = page.getByLabel('Detalle');
    await expect(panel.getByRole('heading', { name: 'Preparar demo' })).toBeFocused();
    await panel.getByRole('button', { name: 'Mañana' }).focus();
    await page.keyboard.press('Enter');
    await expect(panel).toContainText('Jueves 7 de enero');
    await expect(panel).toContainText('15:00 a 16:30');
  });

  test('avisa del cruce en el detalle', async ({ page }) => {
    await evento(page, 'Llamada con soporte').click();
    await expect(page.getByLabel('Detalle')).toContainText(
      'Se cruza con «Revisión de avance con el cliente», de 12:00 a 13:00.',
    );
  });

  test('ocultar un proyecto lo quita de la vista; ocultar la barra se recuerda', async ({
    page,
  }) => {
    await page
      .getByRole('region', { name: 'Mostrar de Proyectos' })
      .getByRole('switch', { name: 'App de reservas' })
      .click();
    await expect(evento(page, 'Diseño de pantallas')).toHaveCount(0);
    await expect(evento(page, 'Preparar demo')).toBeVisible();
    await page.getByRole('button', { name: 'Barra izquierda' }).click();
    await page.reload();
    await expect(evento(page, 'Preparar demo')).toBeVisible();
    await expect(page.getByLabel('Ir a una fecha')).toBeHidden();
  });

  test('la dirección conserva vista y fecha, y Atrás vuelve', async ({ page }) => {
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(page).toHaveURL(/fecha=2027-01-13/);
    await expect(evento(page, 'Viaje a Arequipa')).toBeVisible();
    await page.getByRole('button', { name: 'Día', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Día', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.goBack();
    await page.goBack();
    await expect(evento(page, 'Preparar demo')).toBeVisible();
  });
});

test.describe('celular', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'movil');
  });

  /** Dedo real por CDP: Playwright solo sabe tocar, no mantener y arrastrar. */
  async function dedo(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    const enviar = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: y! }],
      });
    return async (desde: { x: number; y: number }, dx: number, dy: number, espera: number) => {
      await enviar('touchStart', desde.x, desde.y);
      await page.waitForTimeout(espera);
      for (let i = 1; i <= 8; i++) {
        await enviar('touchMove', desde.x + (dx * i) / 8, desde.y + (dy * i) / 8);
        await page.waitForTimeout(16);
      }
      await enviar('touchEnd');
    };
  }

  test('abre en la agenda con atrasadas, hoy y mañana', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    for (const titulo of ['Atrasadas', 'Hoy, miércoles 6', 'Mañana, jueves 7'])
      await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Completar «Revisar contrato»' }).tap();
    await expect(page.getByRole('heading', { name: 'Atrasadas' })).toHaveCount(0);
  });

  test('un día libre lo dice', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'domingo 10 de enero' }).tap();
    await expect(page.getByText('Nada para este día')).toBeVisible();
  });

  test('tocar un evento abre su panel y permite cambiar la fecha', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Tarea: Preparar demo/ }).tap();
    const panel = page.getByRole('dialog', { name: 'Preparar demo' });
    await panel.getByRole('button', { name: 'Próxima semana' }).tap();
    await expect(panel).toContainText('Lunes 11 de enero');
    await panel.getByLabel('Hora').fill('08:30');
    await expect(panel).toContainText('08:30 a 10:00');
  });

  test('mantener presionado arrastra con el dedo', async ({ page }) => {
    await page.goto('/calendario?vista=tres');
    await expect(evento(page, 'Preparar demo')).toBeVisible();
    const mover = await dedo(page);
    await mover(await centro(evento(page, 'Preparar demo')), 110, -60, 500);
    await expect(aviso(page)).toContainText('jueves 7, 14:00');
    await expect(page).not.toHaveURL(/fecha=/);
  });

  test('sin mantener, el dedo desplaza la rejilla y no mueve el evento', async ({ page }) => {
    await page.goto('/calendario?vista=tres');
    await expect(evento(page, 'Preparar demo')).toBeVisible();
    const antes = await centro(evento(page, 'Preparar demo'));
    const mover = await dedo(page);
    await mover(antes, 0, -120, 0);
    await expect
      .poll(async () => (await centro(evento(page, 'Preparar demo'))).y)
      .toBeLessThan(antes.y - 60);
    await expect(aviso(page)).toHaveCount(0);
  });

  test('deslizar en horizontal cambia de periodo', async ({ page }) => {
    await page.goto('/calendario?vista=dia');
    await expect(evento(page, 'Preparar demo')).toBeVisible();
    const mover = await dedo(page);
    await mover({ x: 320, y: 600 }, -200, 5, 0);
    await expect(page).toHaveURL(/fecha=2027-01-07/);
    await expect(evento(page, 'Diseño de pantallas')).toBeVisible();
  });

  test('un mes largo no baja los botones de la cabecera', async ({ page }) => {
    for (const ancho of [320, 375]) {
      await page.setViewportSize({ width: ancho, height: 700 });
      for (const fecha of ['2026-12-30', '2027-09-15']) {
        await page.goto(`/calendario?vista=tres&fecha=${fecha}`);
        const caja = (nombre: string) =>
          page.getByRole('button', { name: nombre, exact: true }).boundingBox();
        expect((await caja('Filtros y tareas sin día'))!.y).toBe((await caja('Anterior'))!.y);
      }
    }
  });

  test('filtros y tareas sin día en un panel', async ({ page }) => {
    await page.goto('/calendario');
    await page.getByRole('button', { name: 'Filtros y tareas sin día' }).tap();
    const panel = page.getByRole('dialog', { name: 'Filtros y tareas sin día' });
    await panel.getByRole('button', { name: 'Ordenar facturas', exact: true }).tap();
    const detalle = page.getByRole('dialog', { name: 'Ordenar facturas' });
    await expect(detalle).toContainText('Sin día');
    await detalle.getByRole('button', { name: 'Hoy' }).tap();
    await expect(detalle).toContainText('Miércoles 6 de enero');
  });
});
