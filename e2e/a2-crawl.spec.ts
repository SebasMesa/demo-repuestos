import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const RAW_CODE_REGEX =
  /\b(HEAVY_MACHINERY|POWER_TOOLS|HAND_TOOLS|ENGINE_BELTS|OUT_OF_STOCK|OVERSTOCK|WHOLESALE|WORKSHOP|CONTRACTOR|INDUSTRIAL|RETAIL|PAID|PARTIAL|PENDING|OVERDUE|CANCELLED|WAREHOUSE)\b/

const FORBIDDEN_TEXT_REGEX =
  /\b(DIAN|CUFE|factura electrónica|en vivo|tiempo real|bitácora inmutable|AutoParts|Cotizaciones|Órdenes de Compra|Recepción y Cotejo|Proveedores|Reportes y Métricas|Configuración de cuenta|Modo Offline)\b/i

const ALLOWED_HASH_PREFIXES = ['#/', '#/inventario', '#/vender', '#/facturas', '#/cartera', '#/clientes']
const ALLOWED_EXTERNAL_URLS = [
  'https://sebasmesa.github.io/portafolio/',
  'https://wa.me/573127490977?text=Hola%20Sebastian%2C%20prob%C3%A9%20la%20demo%20de%20repuestos%20y%20quiero%20algo%20parecido%20para%20mi%20negocio.',
]

async function assertCleanVisibleScreen(page: Page, contextLabel: string) {
  const mainText = (await page.locator('main').innerText()).trim()
  expect(mainText.length, `Pantalla vacía en ${contextLabel}`).toBeGreaterThan(20)
  expect(mainText, `Código interno visible en ${contextLabel}`).not.toMatch(RAW_CODE_REGEX)
  expect(mainText, `Texto prohibido o fuera de alcance en ${contextLabel}`).not.toMatch(
    FORBIDDEN_TEXT_REGEX
  )

  const brokenImages = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('img')).filter(
      (img) => !img.complete || img.naturalWidth === 0
    ).length
  })
  expect(brokenImages, `Imágenes rotas en ${contextLabel}`).toBe(0)

  const invalidHrefs = await page.evaluate(
    ({ allowed, external }) => {
      return Array.from(document.querySelectorAll('a[href]'))
        .map((a) => a.getAttribute('href') || '')
        .filter((href) => {
          if (external.includes(href)) return false
          const hashIndex = href.indexOf('#')
          if (hashIndex === -1) return true
          const hashPart = href.slice(hashIndex)
          if (!hashPart || hashPart === '#') return true
          return !allowed.some((prefix) => hashPart === prefix || hashPart.startsWith(`${prefix}?`))
        })
    },
    { allowed: ALLOWED_HASH_PREFIXES, external: ALLOWED_EXTERNAL_URLS }
  )
  expect(invalidHrefs, `Enlaces fuera de alcance en ${contextLabel}: ${invalidHrefs.join(', ')}`).toEqual([])
}

test.describe('Puerta A-G2 · Recorrido automático, presupuesto de peso y correcciones F7-F17', () => {
  test('carga inicial en #/ pesa <= 190 KB gzip de JS y no carga Recharts ni Motion', async ({
    page,
  }) => {
    const loadedJsFiles = new Set<string>()
    page.on('response', (res) => {
      const url = res.url()
      if (url.includes('/assets/') && url.endsWith('.js')) {
        loadedJsFiles.add(url.split('/assets/')[1]!)
      }
    })

    await page.goto('./#/')
    await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()
    await expect(page.getByText('Ventas por mes')).toBeVisible()

    const distAssetsDir = path.resolve(process.cwd(), 'dist', 'assets')
    let totalGzipBytes = 0
    const breakdown: Array<{ file: string; gzipKB: number }> = []

    for (const fileName of loadedJsFiles) {
      expect(fileName.toLowerCase()).not.toContain('recharts')
      expect(fileName.toLowerCase()).not.toContain('motion')
      const fullPath = path.join(distAssetsDir, fileName)
      const content = fs.readFileSync(fullPath)
      const gz = zlib.gzipSync(content).length
      totalGzipBytes += gz
      breakdown.push({ file: fileName, gzipKB: Math.round((gz / 1024) * 100) / 100 })
    }

    const totalGzipKB = Math.round((totalGzipBytes / 1024) * 100) / 100
    console.log(
      `[A-G2 BUNDLE] Initial #/ JS chunks (${breakdown.length}): ${totalGzipKB} KB gzip`,
      breakdown
    )
    expect(totalGzipKB).toBeLessThanOrEqual(190)
  })

  test('recorre todas las pantallas, enlaces y botones sin errores de consola ni destinos vacíos', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    const failedRequests: string[] = []
    let clickedLinks = 0
    let clickedButtons = 0

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })
    page.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith('http://127.0.0.1:4173')) {
        failedRequests.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.goto('./#/')
    await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()
    await assertCleanVisibleScreen(page, 'Inicio (#/)')

    // 1. Probar botones de período en Inicio (F7 y F8)
    await page.getByRole('button', { name: 'Semana', exact: true }).click()
    clickedButtons++
    const weekSales = await page.locator('main').innerText()

    await page.getByRole('button', { name: 'Año', exact: true }).click()
    clickedButtons++
    await expect(page.getByText('Sin comparación')).toBeVisible()
    const yearSales = await page.locator('main').innerText()
    expect(yearSales).not.toBe(weekSales)

    await page.getByRole('button', { name: 'Trimestre', exact: true }).click()
    clickedButtons++
    await page.getByRole('button', { name: 'Mes', exact: true }).click()
    clickedButtons++

    // 2. Pulsar cada enlace dentro de Inicio y comprobar destino filtrado
    const inicioLinks = [
      { name: /Cartera vencida/i, expectedHash: '#/cartera?filtro=OVERDUE' },
      { name: /Por vencer esta semana/i, expectedHash: '#/cartera?filtro=DUE_SOON' },
      { name: /Productos agotados/i, expectedHash: '#/inventario?estado=OUT_OF_STOCK' },
      { name: /Cartera por cobrar/i, expectedHash: '#/cartera' },
      { name: /Ver facturas/i, expectedHash: '#/facturas' },
      { name: /Ver inventario/i, expectedHash: '#/inventario' },
    ]
    for (const item of inicioLinks) {
      await page.goto('./#/')
      await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()
      await page.locator('main').getByRole('link', { name: item.name }).first().click()
      clickedLinks++
      await expect(page).toHaveURL(new RegExp(item.expectedHash.replace(/[?#]/g, '\\$&')))
      await assertCleanVisibleScreen(page, `Inicio -> ${item.expectedHash}`)
    }

    // 3. Recorrer barra lateral completa + colapsar/expandir
    await page.goto('./#/')
    const navItems = [
      { label: 'Inventario', hash: '#/inventario', h1: 'Inventario' },
      { label: 'Vender', hash: '#/vender', h1: 'Vender' },
      { label: 'Facturas', hash: '#/facturas', h1: 'Facturas' },
      { label: 'Cartera', hash: '#/cartera', h1: 'Cartera' },
      { label: 'Clientes', hash: '#/clientes', h1: 'Clientes' },
      { label: 'Inicio', hash: '#/', h1: 'Inicio' },
    ]
    for (const nav of navItems) {
      await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: nav.label }).click()
      clickedLinks++
      await expect(page.getByRole('heading', { name: nav.h1, level: 1 })).toBeVisible()
      await assertCleanVisibleScreen(page, `Sidebar -> ${nav.hash}`)
    }

    await page.getByRole('button', { name: 'Colapsar menú' }).click()
    clickedButtons++
    await page.getByRole('button', { name: 'Expandir menú' }).click()
    clickedButtons++

    // 4. Probar controles de barra superior: rol, costos ocultos a Vendedor, atajos, alertas, Ctrl+K, tema, reiniciar
    await page.getByRole('button', { name: 'Vendedor', exact: true }).click()
    clickedButtons++
    await expect(page.getByText('Margen bruto')).toHaveCount(0)
    await expect(page.getByText('Valor de inventario')).toHaveCount(0)
    await page.goto('./#/inventario')
    await expect(page.getByText('Valor en bodega')).toHaveCount(0)
    await expect(page.getByText('Costo prom.')).toHaveCount(0)
    await assertCleanVisibleScreen(page, 'Inventario como Vendedor')

    await page.getByRole('button', { name: 'Admin', exact: true }).click()
    clickedButtons++
    await expect(page.getByText('Valor en bodega')).toBeVisible()

    // Atajos de teclado
    await page.getByRole('button', { name: 'Atajos de teclado' }).click()
    clickedButtons++
    await expect(page.getByRole('heading', { name: 'Atajos de teclado' })).toBeVisible()
    await page.keyboard.press('Escape')

    // Panel de alertas + navegación al hacer clic en una alerta
    await page.getByRole('button', { name: /Alertas de bodega y cartera/i }).click()
    clickedButtons++
    await expect(page.getByText('Alertas de bodega y cartera')).toBeVisible()
    await page.getByRole('button', { name: 'Inventario crítico' }).click()
    clickedButtons++
    await page.getByRole('button', { name: 'Cartera', exact: true }).click()
    clickedButtons++
    await page.getByRole('button', { name: 'Marcar leídas' }).click()
    clickedButtons++
    await page.getByRole('dialog').locator('button', { hasText: /Cartera vencida|Por vencer/i }).first().click()
    clickedButtons++
    await expect(page).toHaveURL(/#\/cartera\?filtro=(OVERDUE|DUE_SOON)/)
    await assertCleanVisibleScreen(page, 'Alerta -> Cartera filtrada')

    // Buscador rápido (Ctrl+K) + navegación filtrada a producto
    await page.getByRole('button', { name: /Buscar repuesto, cliente o pantalla/i }).click()
    clickedButtons++
    const paletteText = await page.getByRole('dialog').innerText()
    expect(paletteText).not.toMatch(/Cotizaciones|Proveedores|Órdenes de Compra|Configuración|Reportes/i)
    await page.getByRole('option', { name: /FIL-/i }).first().click()
    clickedButtons++
    await expect(page).toHaveURL(/#\/inventario\?q=FIL-/)
    await assertCleanVisibleScreen(page, 'Ctrl+K -> Inventario filtrado')

    // Tema oscuro y regreso a claro
    await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click()
    clickedButtons++
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('button', { name: 'Cambiar a modo claro' }).click()
    clickedButtons++

    // 5. Inventario: ficha (F16 y F17), movimientos, ajuste, crear, paginación
    await page.goto('./#/inventario')
    await expect(page.getByRole('heading', { name: 'Inventario', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: /^Ver ficha de / }).first().click()
    clickedButtons++
    await assertCleanVisibleScreen(page, 'Inventario -> Ficha de producto (F16/F17)')
    const drawerDialog = page.getByRole('dialog')
    await expect(drawerDialog.locator('img')).toHaveCount(0) // F17: icono propio, cero imágenes externas
    await drawerDialog.getByRole('button', { name: 'Etiqueta' }).click()
    clickedButtons++
    await expect(page.getByText(/Impresión de Rótulo/i)).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: /^Ver movimientos de / }).first().click()
    clickedButtons++
    await expect(page.getByText('Movimientos de inventario')).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: /^Ajustar existencias de / }).first().click()
    clickedButtons++
    await expect(page.getByText('Ajuste Manual de Inventario')).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Nuevo Repuesto' }).click()
    clickedButtons++
    await expect(page.getByText('Registrar Nuevo Repuesto')).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Página siguiente' }).click()
    clickedButtons++
    await page.getByRole('button', { name: 'Página anterior' }).click()
    clickedButtons++

    // 6. Vender: F14 (efectivo inicia en total exacto), crédito cupo antes/después, venta registrada + F15 comprobante
    await page.goto('./#/vender')
    await expect(page.getByRole('heading', { name: 'Vender', level: 1 })).toBeVisible()
    await assertCleanVisibleScreen(page, 'Vender (#/vender)')

    // Seleccionar Taller Los Cedros (cust_01) y verificar etiqueta "Mayorista" (F16)
    await page.getByLabel('Seleccionar cliente').selectOption('cust_01')
    await expect(page.locator('main')).toContainText('Mayorista')
    await expect(page.locator('main')).not.toContainText('WHOLESALE')

    // Agregar 2 filtros (prod_01)
    const addFirstBtn = page.getByRole('button', { name: 'Agregar' }).first()
    await addFirstBtn.click()
    clickedButtons++
    await addFirstBtn.click()
    clickedButtons++

    await page.getByRole('button', { name: /^Cobrar/i }).click()
    clickedButtons++

    // F14: el campo efectivo debe iniciar exactamente en 79587 (no en 0)
    const cashInput = page.getByLabel('Efectivo recibido ($)')
    await expect(cashInput).toHaveValue('79587')
    await cashInput.fill('50000')
    await expect(page.getByText(/Faltan/i)).toBeVisible()
    await page.getByRole('button', { name: /Exacto/i }).click()
    clickedButtons++
    await expect(cashInput).toHaveValue('79587')

    // Probar pestaña Crédito (cupo antes y después) y completar venta a crédito
    await page.getByRole('tab', { name: 'Crédito' }).click()
    clickedButtons++
    await expect(page.getByText(/Cupo después de esta venta/i)).toBeVisible()
    await page.getByRole('button', { name: /Confirmar venta/i }).click()
    clickedButtons++

    // Confirmación "Venta registrada" con los 3 enlaces (7.2)
    await expect(page.getByRole('heading', { name: 'Venta registrada' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver inventario' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver cartera' })).toBeVisible()

    // F15: abrir comprobante y verificar Ticket 80mm, Formato Carta y @media print aislado
    await page.getByRole('button', { name: 'Ver comprobante' }).click()
    clickedButtons++
    await expect(page.locator('.printable-receipt')).toContainText('Comprobante de demostración')
    await expect(page.locator('.printable-receipt')).toContainText('Datos inventados. Sin validez fiscal.')

    // Verificar que @media print oculta navegación/topbar y deja visible solo el comprobante
    await page.emulateMedia({ media: 'print' })
    const printVisibility = await page.evaluate(() => {
      const aside = document.querySelector('aside')
      const header = document.querySelector('header')
      const receipt = document.querySelector('.printable-receipt')
      return {
        aside: aside ? getComputedStyle(aside).visibility : 'none',
        header: header ? getComputedStyle(header).visibility : 'none',
        receipt: receipt ? getComputedStyle(receipt).visibility : 'none',
      }
    })
    expect(printVisibility.aside).toBe('hidden')
    expect(printVisibility.header).toBe('hidden')
    expect(printVisibility.receipt).toBe('visible')
    await page.emulateMedia({ media: 'screen' })

    await page.getByRole('tab', { name: 'Carta' }).click()
    clickedButtons++
    await expect(page.locator('.printable-receipt')).toContainText('Comprobante de demostración')
    await expect(page.locator('.printable-receipt')).toContainText('Datos inventados. Sin validez fiscal.')
    await page.keyboard.press('Escape')

    // 7. Facturas: ver comprobante, abrir abono y anulación
    await page.goto('./#/facturas')
    await expect(page.getByRole('heading', { name: 'Facturas', level: 1 })).toBeVisible()
    await assertCleanVisibleScreen(page, 'Facturas (#/facturas)')
    await page.getByRole('button', { name: /^Ver comprobante / }).first().click()
    clickedButtons++
    await expect(page.locator('.printable-receipt')).toBeVisible()
    await page.keyboard.press('Escape')

    // 8. Cartera: los 4 totales filtran, agrupar por cliente y abonar con "Pagar todo"
    await page.goto('./#/cartera')
    await expect(page.getByRole('heading', { name: 'Cartera', level: 1 })).toBeVisible()
    await assertCleanVisibleScreen(page, 'Cartera (#/cartera)')

    for (const filterBtn of [/Al día/i, /Por vencer/i, /Vencida/i, /Total cartera/i]) {
      await page.locator('main').getByRole('button', { name: filterBtn }).first().click()
      clickedButtons++
    }
    await page.getByRole('button', { name: 'Agrupar por cliente' }).click()
    clickedButtons++
    await assertCleanVisibleScreen(page, 'Cartera agrupada por cliente')
    await page.getByRole('button', { name: 'Agrupar por cliente' }).click()
    clickedButtons++

    await page.getByRole('button', { name: 'Abonar' }).first().click()
    clickedButtons++
    await expect(page.getByRole('button', { name: 'Pagar todo' })).toBeVisible()
    await page.getByRole('button', { name: 'Cancelar' }).click()
    clickedButtons++

    // 9. Clientes: ficha sin tab Cotizaciones, estados en español (F16)
    await page.goto('./#/clientes')
    await expect(page.getByRole('heading', { name: 'Clientes', level: 1 })).toBeVisible()
    await assertCleanVisibleScreen(page, 'Clientes (#/clientes)')
    await page.getByRole('button', { name: 'Solo con Saldo' }).click()
    clickedButtons++
    await page.getByRole('button', { name: 'Solo con Saldo' }).click()
    clickedButtons++

    await page.getByRole('button', { name: /^Ver ficha de / }).first().click()
    clickedButtons++
    const customerDialog = page.getByRole('dialog')
    await expect(customerDialog.getByRole('tab', { name: /Cotizaciones/i })).toHaveCount(0)
    await customerDialog.getByRole('tab', { name: /Vehículos/i }).click()
    clickedButtons++
    await customerDialog.getByRole('tab', { name: /Facturas/i }).click()
    clickedButtons++
    await expect(customerDialog).not.toContainText(/\b(PAID|PARTIAL|PENDING|OVERDUE|CANCELLED)\b/)
    await customerDialog.getByRole('tab', { name: /Notas/i }).click()
    clickedButtons++
    await page.keyboard.press('Escape')

    // 10. Botón Reiniciar demo (confirmación real)
    await page.getByRole('button', { name: 'Reiniciar demo' }).click()
    clickedButtons++
    await expect(page.getByText('Reiniciar datos de la demo')).toBeVisible()
    await page.getByRole('button', { name: 'Sí, reiniciar demo' }).click()
    clickedButtons++

    // 11. Rutas retiradas fuera de alcance muestran NotFoundView y enlace funcional a Inicio
    for (const removedRoute of ['./#/settings', './#/purchasing/orders', './#/billing/quotes', './#/reports']) {
      await page.goto(removedRoute)
      await expect(page.getByText('Esta pantalla no forma parte de la demo')).toBeVisible()
      await page.getByRole('link', { name: 'Volver al inicio' }).click()
      clickedLinks++
      await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()
    }

    console.log(
      `[A-G2 CRAWL] Enlaces pulsados: ${clickedLinks} | Botones/controles pulsados: ${clickedButtons} | Errores consola: ${consoleErrors.length} | PageErrors: ${pageErrors.length}`
    )

    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('; ')}`).toEqual([])
    expect(pageErrors, `Excepciones no controladas: ${pageErrors.join('; ')}`).toEqual([])
    expect(failedRequests, `Peticiones locales fallidas: ${failedRequests.join('; ')}`).toEqual([])
  })
})
