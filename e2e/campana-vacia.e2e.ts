// La primera vez: una campaña sin personajes dice cómo empezar, y en un móvil el Cofre avisa de que se ve pequeño.
//   npx playwright test e2e/campana-vacia.e2e.ts

import { expect, test } from '@playwright/test';

test('una campaña recién creada ofrece crear un personaje e invitar, y en el móvil avisa', async ({ page, browser }) => {
  await page.goto('/');
  await page.locator('.camp-carta.nueva').click();
  await page.getByRole('dialog').getByRole('textbox').first().fill('La torre');
  const hecho = page.getByRole('dialog').getByRole('button', { name: 'Hecho' });
  for (let i = 0; i < 6 && !(await hecho.isVisible()); i++) {
    await page.getByRole('dialog').getByRole('button').last().click();
    await page.waitForTimeout(700);
  }
  await hecho.click();
  await expect(page.locator('.aviso-movil')).toHaveCount(0);

  await page.getByRole('button', { name: 'Invitar a los jugadores' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Secciones del cofre' }).click();
  await page.locator('.cajon-item', { hasText: 'Individual' }).click();
  await page.getByRole('button', { name: 'Crear un personaje' }).click();
  await expect(page.getByRole('dialog')).toContainText('Paso a paso');

  const movil = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const j = await movil.newPage();
  await j.goto(page.url().split('#')[0]);
  await j.locator('body').tap();
  await j.getByRole('button', { name: 'Entrar', exact: true }).and(j.locator(':enabled')).last().tap();
  const aviso = j.locator('.aviso-movil');
  await expect(aviso).toContainText('El cofre está pensado para un ordenador');
  await aviso.getByRole('button', { name: 'Cerrar el aviso' }).tap();
  await expect(aviso).toHaveCount(0);
  await movil.close();
});
