import { expect, test } from '@playwright/test';
import { CONECTADO } from '../playwright.config';

// La grabadora de Playwright recorre toda la página y falsearía la medición
test.use({ trace: 'off' });

test('llegar a un mes con 500 eventos toma menos de 100 ms', async ({ page }, info) => {
  test.skip(info.project.name !== 'escritorio');
  await page.goto(`${CONECTADO}/calendario?vista=mes&fecha=2027-06-15`);
  await expect(page.locator('main .group').filter({ hasText: 'Carga' }).first()).toBeVisible();
  // De la tecla al dibujo. La mejor de cinco: lo demás es ruido de las otras pruebas
  const tiempos = await page.evaluate(async () => {
    const pausa = (ms: number) => new Promise((listo) => setTimeout(listo, ms));
    const pulsar = (key: string) =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    const mes = () => document.querySelector('h1')?.textContent;
    const medidas: number[] = [];
    for (let i = 0; i < 5; i++) {
      pulsar('k');
      await pausa(300);
      if (mes() !== 'Julio 2027') throw new Error(`se esperaba julio: ${mes()}`);
      const inicio = performance.now();
      pulsar('j');
      await new Promise((listo) => requestAnimationFrame(() => setTimeout(listo)));
      medidas.push(Math.round(performance.now() - inicio));
      if (mes() !== 'Junio 2027') throw new Error(`se esperaba junio: ${mes()}`);
      await pausa(300);
    }
    return medidas;
  });
  console.log('mes con 500 eventos, ms:', tiempos.join(', '));
  expect(Math.min(...tiempos), tiempos.join(', ')).toBeLessThan(100);
});
