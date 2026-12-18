/** Espera fija por operación pública de repositorio (sección 6: 120 ms). */
export const DEFAULT_DEMO_DELAY_MS = 120

/**
 * Simula una espera fija una vez por operación pública, sin aleatoriedad.
 */
export async function simulateLatency(ms = DEFAULT_DEMO_DELAY_MS): Promise<void> {
  if (ms <= 0) return
  return new Promise((resolve) => setTimeout(resolve, ms))
}
