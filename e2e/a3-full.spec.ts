import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const A3_DIR = path.resolve(process.cwd(), 'evidencias', 'a3')
const WORSTCASE_DIR = path.join(A3_DIR, 'worstcase')

const SCREENS = [
  { slug: 'inicio', hash: './#/', heading: 'Inicio' },
  { slug: 'inventario', hash: './#/inventario', heading: 'Inventario' },
  { slug: 'vender', hash: './#/vender', heading: 'Vender' },
  { slug: 'facturas', hash: './#/facturas', heading: 'Facturas' },
  { slug: 'cartera', hash: './#/cartera', heading: 'Cartera' },
  { slug: 'clientes', hash: './#/clientes', heading: 'Clientes' },
] as const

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
      // Omitimos texto interno de SVG escalado proporcionalmente por viewBox
      if (node.namespaceURI === 'http://www.w3.org/2000/svg') {
        node = walker.nextNode() as Element | null
        continue
      }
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

test.describe('Puerta A-G3 · 36 capturas (6 pantallas), cero desbordes, diferenciadores y break-ui', () => {
  test.beforeAll(() => {
    fs.mkdirSync(A3_DIR, { recursive: true })
    fs.mkdirSync(WORSTCASE_DIR, { recursive: true })
  })

  test('captura las 6 pantallas en 360/390/768/1366 claro y 390/1366 oscuro sin desbordes ni errores', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    let captureCount = 0

    for (const screen of SCREENS) {
      // Claro en 320 (solo verificación), 360, 390, 768 y 1366 px
      for (const width of [320, 360, 390, 768, 1366] as const) {
        const height = width >= 1024 ? 900 : 844
        await page.setViewportSize({ width, height })
        await page.goto(screen.hash)
        await setTheme(page, 'light')
        await expect(page.getByRole('heading', { name: screen.heading, level: 1 })).toBeVisible()

        // Verificar F3: < 900px sin sidebar y con barra inferior
        if (width < 900) {
          await expect(page.locator('aside')).toBeHidden()
          await expect(page.getByRole('navigation', { name: 'Navegación móvil' })).toBeVisible()
        } else {
          await expect(page.locator('aside')).toBeVisible()
        }

        await waitForVisualSettle(page)
        await assertNoHorizontalOverflow(page, `${screen.slug} ${width}px claro`)
        await assertTypographyAndMobileFloor(page, `${screen.slug} ${width}px claro`, width < 900)

        // En 1366 px ninguna tabla de escritorio debe recortar columnas en scroll interno
        if (width === 1366) {
          const tableOverflow = await page.evaluate(() => {
            const tbl = document.querySelector('table')
            if (!tbl || !tbl.parentElement) return null
            return {
              tableScroll: tbl.scrollWidth,
              containerClient: tbl.parentElement.clientWidth,
            }
          })
          if (tableOverflow) {
            expect(
              tableOverflow.tableScroll,
              `Tabla recortada a 1366px en ${screen.slug}: table=${tableOverflow.tableScroll} > container=${tableOverflow.containerClient}`
            ).toBeLessThanOrEqual(tableOverflow.containerClient + 1)
          }
        }

        if (width !== 320) {
          await page.screenshot({
            path: path.join(A3_DIR, `${screen.slug}-${width}-claro.png`),
          })
          captureCount++
        }
      }

      // Oscuro en 390 y 1366 px
      for (const width of [390, 1366] as const) {
        const height = width >= 1024 ? 900 : 844
        await page.setViewportSize({ width, height })
        await page.goto(screen.hash)
        await setTheme(page, 'dark')
        await expect(page.getByRole('heading', { name: screen.heading, level: 1 })).toBeVisible()
        await waitForVisualSettle(page)
        await assertNoHorizontalOverflow(page, `${screen.slug} ${width}px oscuro`)
        await page.screenshot({
          path: path.join(A3_DIR, `${screen.slug}-${width}-oscuro.png`),
        })
        captureCount++
      }
    }

    expect(captureCount).toBe(36)
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('; ')}`).toEqual([])
    expect(pageErrors, `Excepciones de página: ${pageErrors.join('; ')}`).toEqual([])
  })

  test('diferenciadores de bodega: filtro por vehículo de flota, equivalente en mostrador y copiar cobro', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 900 })
    await page.goto('./#/vender')
    await setTheme(page, 'light')
    await expect(page.getByRole('heading', { name: 'Vender', level: 1 })).toBeVisible()

    // 1. Seleccionar Taller Los Cedros y su Chevrolet D-Max -> aparece pill de compatibilidad y filtra
    await page.getByLabel('Seleccionar cliente').selectOption('cust_01')
    await page.getByLabel('Vehículo del cliente').selectOption('DEM-001')
    const vehiclePill = page.getByRole('button', { name: /Para Chevrolet D-Max/i })
    await expect(vehiclePill).toBeVisible()
    await vehiclePill.click()
    await expect(vehiclePill).toHaveAttribute('aria-pressed', 'true')
    // Debe filtrar a menos de 65 repuestos y mantener FIL-NOR-001 (Chevrolet D-Max 2.5/3.0)
    await expect(page.getByText('FIL-NOR-001')).toBeVisible()
    await expect(page.getByText('65 repuestos')).toHaveCount(0)
    await vehiclePill.click()

    // 2. En Cartera, copiar mensaje de cobro listo para WhatsApp
    await page.goto('./#/cartera')
    await expect(page.getByRole('heading', { name: 'Cartera', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: /^Copiar mensaje de cobro / }).first().click()
    await expect(page.getByText('Mensaje de cobro copiado')).toBeVisible()
  })

  test('estrés break-ui en las 6 pantallas: nombre 80 car., $ 999.999.999, stock 0 con sustituto y listas vacías', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#/')
    await setTheme(page, 'light')
    await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()

    // Inyectar estado extremo válido que satisface las 6 verdades de dominio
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
      templateProd.substituteIds = ['prod_01']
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

    // Verificar las 6 pantallas con datos extremos a 390 px y 320 px
    await page.reload()
    await expect(page.getByText('$ 1.004.700.206')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Inicio worst-case 390')
    await page.screenshot({ path: path.join(WORSTCASE_DIR, 'inicio-390-worstcase.png') })

    // Vender: agotado + barra de equivalente disponible + clic en Usar
    await page.goto('./#/vender')
    const venderSearch = page.getByPlaceholder('Buscar repuesto, SKU o vehículo...')
    await venderSearch.fill('KIT-EXT-999')
    await expect(page.getByText('Equivalente en bodega')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Vender worst-case 390')
    await page.screenshot({ path: path.join(WORSTCASE_DIR, 'vender-390-worstcase.png') })
    await page.getByRole('button', { name: 'Agregar equivalente FIL-NOR-001' }).click()
    await expect(page.getByText(/1 producto ·/)).toBeVisible()
    await venderSearch.fill('zzzz-vacio-999')
    await expect(page.getByText('No hay repuestos que coincidan')).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Vender vacío 390')

    // Inventario: extremo + vacío
    await page.goto('./#/inventario')
    const invSearch = page.getByPlaceholder('Buscar SKU, repuesto o vehículo...')
    await invSearch.fill('KIT-EXT-999')
    await expect(page.getByText(/KIT-EXT-999/)).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Inventario worst-case 390')
    await page.screenshot({ path: path.join(WORSTCASE_DIR, 'inventario-390-worstcase.png') })
    await invSearch.fill('zzzz-vacio-999')
    await expect(page.getByText('No hay repuestos con estos filtros')).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Inventario vacío 390')

    // Facturas: extremo + vacío
    await page.goto('./#/facturas')
    const facSearch = page.getByPlaceholder('Buscar factura, cliente o NIT...')
    await facSearch.fill('FAC-9999')
    await expect(page.getByText(/FAC-9999/)).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Facturas worst-case 390')
    await page.screenshot({ path: path.join(WORSTCASE_DIR, 'facturas-390-worstcase.png') })
    await facSearch.fill('zzzz-vacio-999')
    await expect(page.getByText('No hay facturas con este filtro')).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Facturas vacío 390')

    // Cartera: extremo (390 y 320 px) + vacío
    await page.goto('./#/cartera')
    const carSearch = page.getByPlaceholder('Buscar cliente o factura...')
    await carSearch.fill('FAC-9999')
    await expect(page.getByText('FAC-9999')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Cartera worst-case 390')
    await page.screenshot({ path: path.join(WORSTCASE_DIR, 'cartera-390-worstcase.png') })
    await page.setViewportSize({ width: 320, height: 844 })
    await assertNoHorizontalOverflow(page, 'Cartera worst-case 320')
    await page.setViewportSize({ width: 390, height: 844 })
    await carSearch.fill('zzzz-vacio-999')
    await expect(page.getByText('No hay cuentas pendientes')).toBeVisible()

    // Clientes: extremo + vacío
    await page.goto('./#/clientes')
    const cliSearch = page.getByPlaceholder('Buscar cliente, NIT o teléfono...')
    await cliSearch.fill('000.000.999-9')
    await expect(page.getByText('000.000.999-9')).toBeVisible()
    await waitForVisualSettle(page)
    await assertNoHorizontalOverflow(page, 'Clientes worst-case 390')
    await page.screenshot({ path: path.join(WORSTCASE_DIR, 'clientes-390-worstcase.png') })
    await cliSearch.fill('zzzz-vacio-999')
    await expect(page.getByText('No hay clientes con estos filtros')).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Clientes vacío 390')
  })
})
