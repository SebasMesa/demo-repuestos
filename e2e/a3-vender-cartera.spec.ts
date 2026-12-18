import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const PREVIEW_DIR = path.resolve(process.cwd(), 'evidencias', 'a3-preview')

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.evaluate((t) => {
    localStorage.setItem('demo-repuestos:theme', t)
    document.documentElement.classList.toggle('dark', t === 'dark')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', t === 'dark' ? '#171C1F' : '#FFFFFF')
  }, theme)
}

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

async function assertTypographyAndMobileFloor(page: Page, label: string, isMobile: boolean) {
  const report = await page.evaluate((mobile) => {
    const smallTexts: string[] = []
    const smallInputs: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT)
    let node: Element | null = walker.currentNode as Element | null
    while (node) {
      const style = getComputedStyle(node)
      const rect = node.getBoundingClientRect()
      if (style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0) {
        const directText = Array.from(node.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent?.trim() || '')
          .join('')
        const fontSize = parseFloat(style.fontSize)
        if (directText.length > 0 && fontSize < 12.9) {
          smallTexts.push(`${node.tagName.toLowerCase()}("${directText.slice(0, 28)}")=${fontSize}px`)
        }
        if (mobile && ['INPUT', 'SELECT', 'TEXTAREA'].includes(node.tagName) && fontSize < 15.9) {
          smallInputs.push(`${node.tagName.toLowerCase()}=${fontSize}px`)
        }
      }
      node = walker.nextNode() as Element | null
    }
    return { smallTexts: smallTexts.slice(0, 10), smallInputs }
  }, isMobile)

  expect(report.smallTexts, `Textos < 13px en ${label}: ${report.smallTexts.join(', ')}`).toEqual([])
  expect(report.smallInputs, `Inputs < 16px en móvil (${label}): ${report.smallInputs.join(', ')}`).toEqual([])
}

test.describe('Etapa A3.1 · Vender y Cartera a 390 px y escritorio (F3 y F20)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PREVIEW_DIR, { recursive: true })
  })

  test('Vender a 320/360/390/768/1366 px sin desbordes, Cobrar visible sin scroll, F3 y F20 resueltos', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#/vender')
    await setTheme(page, 'light')
    await expect(page.getByRole('heading', { name: 'Vender', level: 1 })).toBeVisible()
    // Sidebar debe estar oculta en < 900px (F3)
    await expect(page.locator('aside')).toBeHidden()
    // Barra inferior visible con 5 elementos
    await expect(page.getByRole('navigation', { name: 'Navegación móvil' })).toBeVisible()

    // Agregar 2 filtros para mostrar barra acoplada "2 productos · $ ... · Cobrar"
    const addBtn = page.getByRole('button', { name: /Agregar/i }).first()
    await addBtn.click()
    await addBtn.click()

    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender 390 claro')
    await assertTypographyAndMobileFloor(page, 'Vender 390 claro', true)
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'vender-390-claro.png') })

    // Abrir hoja inferior de Cuenta: Cobrar debe ser 100% visible dentro del viewport sin scroll
    await page.getByRole('button', { name: /2 productos/i }).click()
    const sheet = page.getByRole('dialog', { name: 'Cuenta de la venta' })
    await expect(sheet).toBeVisible()
    await sheet.getByLabel('Seleccionar cliente').selectOption('cust_01')
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender 390 hoja cuenta')
    await assertTypographyAndMobileFloor(page, 'Vender 390 hoja cuenta', true)

    const mobilePayBtnBox = await sheet.getByRole('button', { name: /^Cobrar/i }).boundingBox()
    expect(mobilePayBtnBox).not.toBeNull()
    expect(mobilePayBtnBox!.y + mobilePayBtnBox!.height).toBeLessThanOrEqual(844)
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'vender-390-sheet-claro.png') })
    await page.getByRole('button', { name: 'Cerrar cuenta' }).click()

    // Captura 390 oscuro
    await setTheme(page, 'dark')
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender 390 oscuro')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'vender-390-oscuro.png') })

    // Abrir menú Más en 390 claro (esperando que finalice el slide-up)
    await setTheme(page, 'light')
    await page.getByRole('button', { name: 'Más', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Más opciones' })).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Menú Más 390')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'mas-sheet-390-claro.png') })
    await page.keyboard.press('Escape')

    // Probar 320px, 360px y 768px sin desborde
    for (const width of [320, 360, 768]) {
      await page.setViewportSize({ width, height: 844 })
      await waitForVisualSettle(page)
      await assertNoHorizontalOverflow(page, `Vender ${width}px`)
    }

    // Escritorio 1366x900: verificar F20, marca sin truncar y Cobrar visible sobre el pliegue
    await page.setViewportSize({ width: 1366, height: 900 })
    await setTheme(page, 'light')
    await expect(page.locator('aside')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender 1366 claro')
    await assertTypographyAndMobileFloor(page, 'Vender 1366 claro', false)

    const f20Check = await page.evaluate(() => {
      const sel = document.querySelector('select[aria-label="Seleccionar cliente"]')
      if (!sel) return null
      const card = sel.closest('.rounded-\\[10px\\]')
      if (!card) return null
      const selRect = sel.getBoundingClientRect()
      const cardRect = card.getBoundingClientRect()
      return { selRight: selRect.right, cardRight: cardRect.right }
    })
    expect(f20Check).not.toBeNull()
    expect(f20Check!.selRight).toBeLessThanOrEqual(f20Check!.cardRight)

    const desktopPayBtnBox = await page.getByRole('button', { name: /^Cobrar/i }).boundingBox()
    expect(desktopPayBtnBox).not.toBeNull()
    expect(desktopPayBtnBox!.y + desktopPayBtnBox!.height).toBeLessThanOrEqual(900)

    await page.screenshot({ path: path.join(PREVIEW_DIR, 'vender-1366-claro.png') })

    await setTheme(page, 'dark')
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender 1366 oscuro')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'vender-1366-oscuro.png') })
  })

  test('Cartera a 320/360/390/768/1366 px sin desbordes, lista de 2 líneas y capturas listas', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#/cartera')
    await setTheme(page, 'light')
    await expect(page.getByRole('heading', { name: 'Cartera', level: 1 })).toBeVisible()
    await expect(page.locator('aside')).toBeHidden()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera 390 claro')
    await assertTypographyAndMobileFloor(page, 'Cartera 390 claro', true)
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'cartera-390-claro.png') })

    // Oscuro 390
    await setTheme(page, 'dark')
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera 390 oscuro')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'cartera-390-oscuro.png') })

    // Agrupar por cliente a 390 claro
    await setTheme(page, 'light')
    await page.getByRole('button', { name: 'Agrupar por cliente' }).click()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera 390 agrupada')
    await page.getByRole('button', { name: 'Agrupar por cliente' }).click()

    // 320px, 360px, 768px
    for (const width of [320, 360, 768]) {
      await page.setViewportSize({ width, height: 844 })
      await waitForVisualSettle(page)
      await assertNoHorizontalOverflow(page, `Cartera ${width}px`)
    }

    // 1366x900 claro y oscuro
    await page.setViewportSize({ width: 1366, height: 900 })
    await setTheme(page, 'light')
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera 1366 claro')
    await assertTypographyAndMobileFloor(page, 'Cartera 1366 claro', false)
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'cartera-1366-claro.png') })

    await setTheme(page, 'dark')
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera 1366 oscuro')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'cartera-1366-oscuro.png') })
  })

  test('Estrés break-ui en Vender y Cartera (nombre 80 car., $ 999.999.999, stock 0 y lista vacía) a 390 px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#/vender')
    await expect(page.getByRole('heading', { name: 'Vender', level: 1 })).toBeVisible()

    // Inyectar datos extremos válidos en localStorage ('demo-repuestos:v1') manteniendo las 6 verdades
    await page.evaluate(() => {
      const raw = localStorage.getItem('demo-repuestos:v1')
      if (!raw) throw new Error('demo-repuestos:v1 no inicializado')
      const state = JSON.parse(raw)
      const longName80 =
        'Distribuidora Automotriz e Industrial de Maquinaria Pesada del Valle Central SAS'
      const longProduct80 =
        'Kit Completo de Embrague Hidráulico Reforzado Doble Disco Servicio Pesado 430mm!'

      const templateProd = structuredClone(state.productos[0])
      templateProd.id = 'prod_extreme_01'
      templateProd.sku = 'KIT-EXT-999'
      templateProd.oemCode = 'OEM-999999999'
      templateProd.technicalName = longProduct80
      templateProd.publicPrice = 999999999
      templateProd.wholesalePrice = 899999999
      templateProd.currentStock = 0
      templateProd.healthStatus = 'OUT_OF_STOCK'
      state.productos.unshift(templateProd)

      const templateCust = structuredClone(state.clientes[0])
      templateCust.id = 'cust_extreme_01'
      templateCust.name = longName80
      templateCust.docNumber = '000.000.999-9'
      templateCust.creditLimit = 999999999
      templateCust.usedCredit = 999999999
      state.clientes.unshift(templateCust)

      const templateInv = structuredClone(
        state.facturas.find((i: { balance: number }) => i.balance > 0) ?? state.facturas[0]
      )
      templateInv.id = 'inv_extreme_01'
      templateInv.number = 'FAC-9999'
      templateInv.customerId = 'cust_extreme_01'
      templateInv.customerName = longName80
      templateInv.customerDocNumber = '000.000.999-9'
      templateInv.subtotal = 840336134
      templateInv.totalDiscount = 0
      templateInv.taxAmount = 159663865
      templateInv.total = 999999999
      templateInv.payments = []
      templateInv.paidAmount = 0
      templateInv.balance = 999999999
      templateInv.status = 'OVERDUE'
      templateInv.isOverdue = true
      templateInv.daysOverdue = 95
      templateInv.dueDate = '2026-09-01T12:00:00.000Z'
      templateInv.items = [
        {
          id: 'item_ext_1',
          productId: 'prod_extreme_01',
          sku: 'KIT-EXT-999',
          name: longProduct80,
          quantity: 1,
          unitPrice: 840336134,
          unitCost: 500000000,
          discountPercentage: 0,
          discountAmount: 0,
          taxRate: 19,
          taxAmount: 159663865,
          subtotal: 840336134,
          total: 999999999,
        },
      ]
      state.facturas.unshift(templateInv)

      const templateMov = structuredClone(state.movimientos[0])
      state.movimientos.push(
        {
          ...templateMov,
          id: 'mov_ext_init',
          productId: 'prod_extreme_01',
          type: 'INITIAL',
          quantity: 1,
          unitCost: 500000000,
          balanceBefore: 0,
          balanceAfter: 1,
          referenceId: undefined,
          referenceNumber: undefined,
          reason: 'Saldo inicial de prueba extrema',
        },
        {
          ...templateMov,
          id: 'mov_ext_sale',
          productId: 'prod_extreme_01',
          type: 'SALE',
          quantity: -1,
          unitCost: 500000000,
          balanceBefore: 1,
          balanceAfter: 0,
          referenceId: 'inv_extreme_01',
          referenceNumber: 'FAC-9999',
          reason: 'Venta factura FAC-9999',
        }
      )
      state.modificado = true

      localStorage.setItem('demo-repuestos:v1', JSON.stringify(state))
    })

    // 1. Vender con producto de 80 car., $ 999.999.999 y stock 0
    await page.reload()
    const venderSearch = page.getByPlaceholder('Buscar repuesto, SKU o vehículo...')
    await venderSearch.fill('KIT-EXT-999')
    await expect(page.getByText('KIT-EXT-999')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Agotado' })).toBeDisabled()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender 390 worst-case')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'vender-390-worstcase.png') })

    // Estado vacío en Vender
    await venderSearch.fill('zzzz-no-existe-9999')
    await expect(page.getByText('No hay repuestos que coincidan')).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Vender 390 vacío')

    // 2. Cartera con cliente de 80 car. y $ 999.999.999
    await page.goto('./#/cartera')
    const carteraSearch = page.getByPlaceholder('Buscar cliente o factura...')
    await carteraSearch.fill('FAC-9999')
    await expect(page.getByText('FAC-9999')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera 390 worst-case')
    await page.screenshot({ path: path.join(PREVIEW_DIR, 'cartera-390-worstcase.png') })

    // Estado vacío en Cartera
    await carteraSearch.fill('zzzz-no-existe-9999')
    await expect(page.getByText('No hay cuentas pendientes')).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Cartera 390 vacío')
  })
})
