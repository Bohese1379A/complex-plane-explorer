import type { Complex } from '../math.ts'
import { multiply } from '../math.ts'

export const add = (a: Complex, b: Complex): Complex => ({ x: a.x + b.x, y: a.y + b.y })
export const subtract = (a: Complex, b: Complex): Complex => ({ x: a.x - b.x, y: a.y - b.y })
export const scale = (z: Complex, k: number): Complex => ({ x: z.x * k, y: z.y * k })
export const finite = (z: Complex) => Number.isFinite(z.x) && Number.isFinite(z.y)
export const zero = (z: Complex) => z.x === 0 && z.y === 0
export function divide(a: Complex, b: Complex): Complex | null {
  if (zero(b)) return null
  // Normalize first so that squaring the denominator does not overflow or underflow.
  const magnitude = Math.hypot(b.x, b.y)
  if (!Number.isFinite(magnitude) || magnitude === 0) return null
  const result = multiply({ x: a.x / magnitude, y: a.y / magnitude }, { x: b.x / magnitude, y: -b.y / magnitude })
  return finite(result) ? result : null
}
export const one = { x: 1, y: 0 }
export const nearDistance = (a: number, b: number) =>
  Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
export const rounded = (x: number, bound: number) => Math.round(Math.max(-bound, Math.min(bound, x)) * 100) / 100
