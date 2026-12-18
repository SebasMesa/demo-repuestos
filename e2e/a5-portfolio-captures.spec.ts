import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PORTFOLIO_DIR = path.resolve(process.cwd(), 'evidencias', 'portafolio')

async function waitForVisualSettle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    const animations = document.getAnimations()
    await Promise.allSettled(animations.map((a) => a.finished))
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
}

async function captureWebp(page: Page, filename: string) {
  const tmpPng = path.join(os.tmpdir(), `demo-repuestos-${filename}-${Date.now()}.png`)
  const outWebp = path.join(PORTFOLIO_DIR, `${filename}.webp`)
  await page.screenshot({ path: tmpPng, type: 'png' })
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        tmpPng,
        '-c:v',
        'libwebp',
        '-lossless',
        '1',
        '-compression_level',
        '6',
        outWebp,
      ],
      { stdio: 'pipe' }
    )
  } finally {
    fs.rmSync(tmpPng, { force: true })
  }

  // Verificar cabecera RIFF...WEBP y tamaño no vacío
  const header = fs.readFileSync(outWebp).subarray(0, 12).toString('ascii')
  expect(header.startsWith('RIFF') && header.endsWith('WEBP'), `${filename}.webp debe ser WebP válido`).toBe(true)
}

test.describe('Puerta A-G5 · 4 capturas WebP limpias para el portafolio', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PORTFOLIO_DIR, { recursive: true })
  })

  test('genera vender (1440x900), inventario (1440x900), cartera (390x844) e inicio (390x844) en WebP', async ({
    page,
  }) => {
    // 1. Vender · 1440 × 900 con pedido activo (Taller Los Cedros + 2 filtros) para lucir el mostrador
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('./#/vender')
    await expect(page.getByRole('heading', { name: 'Vender', level: 1 })).toBeVisible()
    await page.getByLabel('Seleccionar cliente').selectOption('cust_01')
    const addBtn = page.getByRole('button', { name: 'Agregar' }).first()
    await addBtn.click()
    await addBtn.click()
    await expect(page.getByRole('button', { name: /Cobrar · \$ 79\.587/ })).toBeVisible()
    await waitForVisualSettle(page)
    await captureWebp(page, 'vender')

    // 2. Inventario · 1440 × 900
    await page.goto('./#/inventario')
    await expect(page.getByRole('heading', { name: 'Inventario', level: 1 })).toBeVisible()
    await waitForVisualSettle(page)
    await captureWebp(page, 'inventario')

    // 3. Cartera · 390 × 844
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#/cartera')
    await expect(page.getByRole('heading', { name: 'Cartera', level: 1 })).toBeVisible()
    await waitForVisualSettle(page)
    await captureWebp(page, 'cartera')

    // 4. Inicio · 390 × 844
    await page.goto('./#/')
    await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeVisible()
    await waitForVisualSettle(page)
    await captureWebp(page, 'inicio')
  })
})
