/** Semilla fija oficial para la generación determinista del estado inicial. */
export const DEMO_SEED = 20261215

/**
 * Generador pseudoaleatorio determinista Mulberry32.
 * Misma semilla produce siempre exactamente la misma secuencia en [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Entero pseudoaleatorio en [min, max] inclusive. */
export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min
}

/** Selecciona un elemento pseudoaleatorio de una lista no vacía. */
export function pick<T>(rng: () => number, items: ReadonlyArray<T>): T {
  if (items.length === 0) {
    throw new Error('No se puede elegir un elemento de una lista vacía.')
  }
  return items[Math.floor(rng() * items.length)]!
}
