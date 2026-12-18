# Repuestos La Muestra · Demo de bodega de repuestos

Demostración interactiva en línea de un sistema de **inventario, ventas de mostrador, facturación interna, cartera y clientes** diseñado para bodegas y almacenes de repuestos, pensado para funcionar con comodidad tanto en celular como en computador.

- **Demo publicada:** https://sebasmesa.github.io/demo-repuestos/
- **Portafolio:** https://sebasmesa.github.io/portafolio/

## Aviso sobre los datos

**Todos los datos son inventados.** Las 65 referencias, marcas comerciales, ubicaciones en estantería, 15 clientes, vehículos de flota y 120 facturas de los últimos seis meses se generan de forma determinista en tu navegador (fechas siempre relativas al día de hoy).

Lo que crees, vendas o abones se guarda únicamente en el `localStorage` de tu navegador (`demo-repuestos:v1`) y puedes restaurarlo en cualquier momento con el botón **Reiniciar demo**. No se envía información a ningún servidor.

## Qué hace esta demo

- **Prueba guiada en un minuto:** panel interactivo («Pruébala en un minuto») cuyos 4 pasos se marcan únicamente cuando ocurren cambios reales en los datos:
  1. Vende 2 filtros a crédito a **Taller Los Cedros**.
  2. Comprueba en **Inventario** que la existencia bajó de `48` a `46`.
  3. Encuentra la factura nueva en **Cartera**.
  4. Registra un abono parcial o total y recarga la página para ver que todo persiste.
- **Inicio operativo:** muestra primero lo que pide atención hoy (cartera vencida, por vencer esta semana y productos agotados con enlaces directos filtrados), ventas del período (Semana, Mes, Trimestre, Año) comparadas contra el tramo anterior, gráfica mensual en SVG y los 5 repuestos más vendidos.
- **Inventario:** búsqueda por nombre, SKU o vehículo compatible; filtros por categoría y estado; ficha con ubicación en bodega, movimientos, sustitutos y ajuste manual de existencias. El costo y el margen bruto solo los ve el rol **Admin** (ocultos en **Vendedor**).
- **Vender (mostrador):** catálogo con tarifa pública o mayorista según el cliente, filtro de compatibilidad por vehículo de la flota del cliente, sugerencia inmediata de sustituto con existencias cuando una referencia está agotada, descuentos por línea y global, y cobro en efectivo (con cambio), transferencia, tarjeta, crédito (mostrando cupo antes y después) o pago mixto.
- **Facturas y comprobantes:** historial consultable, comprobante imprimible en formato ticket 80 mm o carta (`@media print` aislado), registro de abonos y anulación controlada con devolución de inventario.
- **Cartera:** cuatro totales que funcionan como filtros, vista por factura o agrupada por cliente, abonos parciales o totales con saldo proyectado y copia en un toque del recordatorio de cobro listo para WhatsApp.
- **Clientes:** ficha con cupo, deuda calculada automáticamente desde sus facturas abiertas, historial real de facturas y vehículos registrados.
- **Diseño adaptable y accesible:** modo claro por defecto y modo oscuro con contraste verificado (`>= 4,5:1`), tipografía IBM Plex autoalojada (sin fuentes externas), navegación inferior dedicada en celular (`< 900 px`) y atajos de teclado (`Ctrl + K` y `?`) en escritorio.

## Qué NO hace esta demo

- **No es un sistema en producción ni tiene backend:** no hay base de datos remota, sincronización multiusuario ni autenticación real (el cambio entre **Admin** y **Vendedor** existe solo para mostrar la diferencia de permisos).
- **No emite comprobantes con validez fiscal ni tributaria:** los comprobantes se muestran claramente como «Comprobante de demostración · Datos inventados. Sin validez fiscal».
- **No incluye módulos administrativos fuera del flujo principal:** cotizaciones, órdenes de compra, recepción de mercancía, proveedores, reportes avanzados, configuración de empresa ni modo sin conexión están fuera del alcance de esta muestra.

## Arquitectura y pila técnica

- **Interfaz:** React 19, TypeScript estricto, Tailwind CSS 4, Radix UI, TanStack Router (`createHashHistory`), TanStack Query, TanStack Table y Zustand.
- **Dominio puro (`src/domain/`):** cálculos de venta en pesos enteros (`calcularVenta`), reglas de crédito/estados, compatibilidad por vehículo, verificación de 6 invariantes (`verificarInvariantes`) y evaluación de la prueba guiada sin dependencia de React, compartidos por la pantalla, los repositorios y el comprobante.
- **Capa de datos desacoplada (`src/data/`):** interfaces de repositorio independientes de la persistencia local (`localStorage` validado con Zod); conectar un backend real solo requiere sustituir esta capa.
- **Calidad:** Vitest (pruebas unitarias y de invariantes tras 200 operaciones aleatorias con semilla fija), Playwright (pruebas E2E en celular 390 px y escritorio 1366 px) y Oxlint.

## Cómo correrla en tu computador

Requisitos: **Node.js 22.12+ o 24+** y `npm`.

```bash
# 1. Instalar dependencias
npm ci

# 2. Abrir servidor de desarrollo local
npm run dev
```

Vite servirá la aplicación en `http://localhost:5173/demo-repuestos/`.

### Comandos útiles

```bash
npm run typecheck   # Comprobación estricta de tipos (tsc -b)
npm run lint        # Revisión estática (oxlint)
npm test            # Pruebas unitarias y de invariantes (Vitest)
npm run build       # Compila dist/ para producción
npm run preview     # Previsualiza dist/ en http://localhost:4173/demo-repuestos/
npm run test:e2e    # Suite completa de extremo a extremo (Playwright)
```

Para ejecutar las pruebas de Playwright contra una URL publicada (por ejemplo GitHub Pages):

```bash
PLAYWRIGHT_BASE_URL=https://sebasmesa.github.io/demo-repuestos/ npx playwright test e2e/a4-guided-tour.spec.ts
```
