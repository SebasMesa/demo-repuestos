import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const A4_DIR = path.resolve(process.cwd(), 'evidencias', 'a4')
const EXPECTED_PORTFOLIO_URL = 'https://sebasmesa.github.io/portafolio/'
const EXPECTED_WHATSAPP_URL =
  'https://wa.me/573127490977?text=Hola%20Sebastian%2C%20prob%C3%A9%20la%20demo%20de%20repuestos%20y%20quiero%20algo%20parecido%20para%20mi%20negocio.'

async function waitForVisualSettle(page: Page) {
  await page.evaluate(async () => {
    const animations = document.getAnimations()
    await Promise.allSettled(animations.map((a) => a.finished))
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(
    dims.scrollWidth,
    `Desborde horizontal en ${label}: scrollWidth=${dims.scrollWidth} > clientWidth=${dims.clientWidth}`
  ).toBeLessThanOrEqual(dims.clientWidth)
}

async function readDemoMetrics(page: Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('demo-repuestos:v1')
    if (!raw) throw new Error('demo-repuestos:v1 ausente')
    const state = JSON.parse(raw)
    const prod01 = state.productos.find((p: { id: string }) => p.id === 'prod_01')
    const cust01 = state.clientes.find((c: { id: string }) => c.id === 'cust_01')
    const fac121 = state.facturas.find((f: { number: string }) => f.number === 'FAC-0121') ?? null
    return {
      prod01Stock: prod01?.currentStock as number,
      cust01Debt: cust01?.usedCredit as number,
      fac121Total: fac121?.total ?? null,
      fac121Paid: fac121?.paidAmount ?? null,
      fac121Balance: fac121?.balance ?? null,
    }
  })
}

async function runOneMinuteGuidedFlow(page: Page, mode: 'mobile' | 'desktop') {
  const isMobile = mode === 'mobile'
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))

  await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1366, height: 900 })
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()

  // 1. Verificar franja discreta y permanente con textos y enlace exactos (sección 7.4)
  const banner = page.getByRole('region', { name: 'Aviso de demostración' })
  await expect(banner).toContainText(
    'Demo con datos inventados. Lo que escribas se queda en tu navegador.'
  )
  const portfolioLink = banner.getByRole('link', { name: 'Volver al portafolio' })
  await expect(portfolioLink).toHaveAttribute('href', EXPECTED_PORTFOLIO_URL)
  if (isMobile) {
    const bannerBox = await banner.boundingBox()
    expect(bannerBox?.height ?? 999, 'Franja móvil compacta sin envolver a 3 líneas').toBeLessThanOrEqual(105)
  }

  // Medir línea base real antes de empezar
  const baseline = await readDemoMetrics(page)
  expect(baseline.prod01Stock).toBe(48)

  // 2. Abrir, cerrar y volver a abrir el panel «Pruébala en un minuto»
  const tourTrigger = banner.getByRole('button', { name: /Pruébala en un minuto/i })
  await expect(tourTrigger).toContainText('(0/4)')
  await tourTrigger.click()

  const panel = page.locator('#guided-tour-panel')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('0 de 4 pasos comprobados en los datos')
  await panel.getByRole('button', { name: 'Cerrar guía' }).click()
  await expect(panel).toBeHidden()
  await tourTrigger.click()
  await expect(panel).toBeVisible()
  await waitForVisualSettle(page)
  await assertNoHorizontalOverflow(page, `${mode} guía 0/4`)

  if (isMobile) {
    await page.screenshot({ path: path.join(A4_DIR, '01-inicio-guia-390.png') })
  }

  // 3. Paso 1: «Llévame ahí» prepara 2 filtros para Taller Los Cedros ($ 79.587) y navega a Vender
  await panel.getByRole('button', { name: /Llévame ahí: Vende 2 filtros/i }).click()
  await expect(page.getByRole('heading', { name: 'Vender', level: 1 })).toBeVisible()
  await expect(page.getByText(/79\.587/).first()).toBeVisible()
  await waitForVisualSettle(page)
  await assertNoHorizontalOverflow(page, `${mode} vender preparado`)

  if (isMobile) {
    await page.screenshot({ path: path.join(A4_DIR, '02-vender-preparado-390.png') })
    await page.getByRole('button', { name: 'Cobrar', exact: true }).click()
  } else {
    await page.getByRole('button', { name: /^Cobrar ·/i }).click()
  }

  // Cobrar a Crédito y confirmar venta
  await page.getByRole('tab', { name: 'Crédito' }).click()
  await expect(page.getByText(/Cupo después de esta venta/i)).toBeVisible()
  await page.getByRole('button', { name: /Confirmar venta/i }).click()
  await expect(page.getByRole('heading', { name: 'Venta registrada' })).toBeVisible()
  await page.keyboard.press('Escape')

  // Verificar en datos reales: prod_01 bajó de 48 a 46 y deuda subió exactamente $ 79.587
  await expect(tourTrigger).toContainText('(1/4)')
  const afterSale = await readDemoMetrics(page)
  expect(afterSale.prod01Stock).toBe(46)
  expect(afterSale.cust01Debt).toBe(baseline.cust01Debt + 79_587)
  expect(afterSale.fac121Total).toBe(79_587)
  expect(afterSale.fac121Balance).toBe(79_587)

  // 4. Paso 2: «Mira cómo bajó el inventario» -> Llévame ahí
  if (isMobile) {
    await tourTrigger.click()
    await expect(panel).toBeVisible()
  }
  await panel.getByRole('button', { name: /Llévame ahí: Mira cómo bajó el inventario/i }).click()
  await expect(page.getByRole('heading', { name: 'Inventario', level: 1 })).toBeVisible()
  await expect(page.getByText('Disponible (46)')).toBeVisible()
  await expect(tourTrigger).toContainText('(2/4)')
  await waitForVisualSettle(page)
  await assertNoHorizontalOverflow(page, `${mode} inventario 46`)

  if (isMobile) {
    await page.screenshot({ path: path.join(A4_DIR, '03-inventario-bajo-46-390.png') })
  }

  // 5. Paso 3: «Encuentra la deuda en Cartera» -> Llévame ahí
  if (isMobile) {
    await tourTrigger.click()
    await expect(panel).toBeVisible()
  }
  await panel.getByRole('button', { name: /Llévame ahí: Encuentra la deuda en Cartera/i }).click()
  await expect(page.getByRole('heading', { name: 'Cartera', level: 1 })).toBeVisible()
  await expect(page.locator('main').getByText('FAC-0121')).toBeVisible()
  await expect(page.locator('main').getByText('$ 79.587').first()).toBeVisible()
  await expect(tourTrigger).toContainText('(3/4)')
  await waitForVisualSettle(page)
  await assertNoHorizontalOverflow(page, `${mode} cartera 79.587`)

  if (isMobile) {
    await page.screenshot({ path: path.join(A4_DIR, '04-cartera-deuda-79587-390.png') })
  }

  // 6. Paso 4: «Registra un abono» de $ 40.000 sobre FAC-0121 -> queda saldo $ 39.587
  // En escritorio el panel flota a la izquierda y nunca tapa el botón Abonar de la derecha
  const fac121Container = isMobile
    ? page.locator('div.p-4', { hasText: 'FAC-0121' }).first()
    : page.locator('tr', { hasText: 'FAC-0121' }).first()
  await fac121Container.getByRole('button', { name: 'Abonar' }).click()

  const paymentDialog = page.getByRole('dialog')
  await expect(paymentDialog).toBeVisible()
  await expect(paymentDialog).toContainText('FAC-0121')
  const amountInput = paymentDialog.getByLabel('Valor a abonar ($)')
  await amountInput.fill('40000')
  await expect(paymentDialog).toContainText('$ 39.587')
  await waitForVisualSettle(page)

  if (isMobile) {
    await page.screenshot({ path: path.join(A4_DIR, '05-abono-40000-saldo-39587-390.png') })
  }

  await paymentDialog.getByRole('button', { name: 'Confirmar abono' }).click()
  await expect(paymentDialog).toBeHidden()

  // Verificar cierre automático con mensaje exacto y botón «Hablar con Sebastian»
  await expect(tourTrigger).toContainText('(4/4)')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText(
    'Eso es todo: una venta movió inventario, factura y cartera a la vez.'
  )
  const waBtn = panel.getByRole('link', { name: 'Hablar con Sebastian' })
  await expect(waBtn).toHaveAttribute('href', EXPECTED_WHATSAPP_URL)
  await waitForVisualSettle(page)
  await assertNoHorizontalOverflow(page, `${mode} completado 4/4`)

  if (isMobile) {
    await page.screenshot({ path: path.join(A4_DIR, '06-completado-whatsapp-390.png') })
  } else {
    // Confirmar geométricamente que el panel en escritorio cabe dentro de la barra lateral sin tapar <main>
    const sidebarBox = await page.locator('aside').first().boundingBox()
    const panelBox = await panel.boundingBox()
    expect(sidebarBox).not.toBeNull()
    expect(panelBox).not.toBeNull()
    if (sidebarBox && panelBox) {
      expect(
        panelBox.x + panelBox.width,
        'El panel guiado en escritorio no debe invadir el área principal'
      ).toBeLessThanOrEqual(sidebarBox.x + sidebarBox.width)
    }
    await page.screenshot({ path: path.join(A4_DIR, '07-completado-1366.png') })
  }

  // Verificar datos exactos antes de recargar
  const afterPayment = await readDemoMetrics(page)
  expect(afterPayment.prod01Stock).toBe(46)
  expect(afterPayment.fac121Paid).toBe(40_000)
  expect(afterPayment.fac121Balance).toBe(39_587)
  expect(afterPayment.cust01Debt).toBe(baseline.cust01Debt + 39_587)

  // 7. Recargar la página y comprobar que TODO persiste exactamente igual
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Cartera', level: 1 })).toBeVisible()
  await expect(page.locator('main').getByText('FAC-0121')).toBeVisible()
  await expect(page.locator('main').getByText('$ 39.587').first()).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Aviso de demostración' }).getByRole('button', {
      name: /Pruébala en un minuto/i,
    })
  ).toContainText('(4/4)')

  const afterReload = await readDemoMetrics(page)
  expect(afterReload).toEqual(afterPayment)

  // Confirmar modo oscuro (con panel abierto) y reinicio limpio en escritorio
  if (!isMobile) {
    await page.getByRole('button', { name: /Cambiar a modo oscuro/i }).click()
    await page
      .getByRole('region', { name: 'Aviso de demostración' })
      .getByRole('button', { name: /Pruébala en un minuto/i })
      .click()
    await expect(page.locator('#guided-tour-panel')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'desktop completado oscuro')
    await page.screenshot({ path: path.join(A4_DIR, '08-completado-oscuro-1366.png') })
    await page.getByRole('button', { name: /Cambiar a modo claro/i }).click()
  }

  // Confirmar también en Inventario que FIL-NOR-001 sigue en 46 unidades tras recargar
  await page.goto('./#/inventario?q=FIL-NOR-001')
  await expect(page.getByText('Disponible (46)')).toBeVisible()

  // Confirmar que «Reiniciar demo» restaura tanto los datos como el progreso (0/4)
  if (!isMobile) {
    await page.getByRole('button', { name: 'Reiniciar demo' }).click()
    const resetDialog = page.getByRole('dialog')
    await expect(resetDialog).toBeVisible()
    await resetDialog.getByRole('button', { name: 'Sí, reiniciar demo' }).click()
    await expect(resetDialog).toBeHidden()
    await expect(
      page.getByRole('region', { name: 'Aviso de demostración' }).getByRole('button', {
        name: /Pruébala en un minuto/i,
      })
    ).toContainText('(0/4)')
    const afterReset = await readDemoMetrics(page)
    expect(afterReset.prod01Stock).toBe(48)
    expect(afterReset.fac121Total).toBeNull()
  }

  expect(consoleErrors, `Errores de consola (${mode}): ${consoleErrors.join('; ')}`).toEqual([])
  expect(pageErrors, `Excepciones de página (${mode}): ${pageErrors.join('; ')}`).toEqual([])
}

test.describe('Puerta A-G4 · Prueba guiada de un minuto completa (390 px y 1366 px)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(A4_DIR, { recursive: true })
  })

  test('completa los 4 pasos en celular 390 px (48->46, +$ 79.587, abono $ 40.000 -> $ 39.587) y persiste al recargar', async ({
    page,
  }) => {
    await runOneMinuteGuidedFlow(page, 'mobile')
  })

  test('completa los 4 pasos en escritorio 1366 px y persiste al recargar', async ({ page }) => {
    await runOneMinuteGuidedFlow(page, 'desktop')
  })
})
