import { multiply } from '../math.ts'
import type { Complex } from '../math.ts'

export type ProbeFunction = 'exp' | 'conjugate' | 'square' | 'normSquared'
export const polar = (r: number, theta: number): Complex => ({ x: r * Math.cos(theta), y: r * Math.sin(theta) })

export function exponential(z: Complex): Complex {
  return polar(Math.exp(z.x), z.y)
}

export function differenceQuotient(kind: ProbeFunction, z: Complex, h: Complex): Complex | null {
  const length = Math.hypot(h.x, h.y)
  if (length === 0) return null
  const unit = { x: h.x / length, y: -h.y / length }
  if (kind === 'conjugate') return multiply(unit, unit)
  if (kind === 'square') return { x: 2 * z.x + h.x, y: 2 * z.y + h.y }
  if (kind === 'normSquared') {
    // (|z+h|²−|z|²)/h = (2 Re(conj(z)·u) + |h|) conj(u), u=h/|h|.
    // This avoids subtracting almost equal norms when |h| is tiny.
    const numerator = 2 * (z.x * unit.x - z.y * unit.y) + length
    return { x: numerator * unit.x, y: numerator * unit.y }
  }

  // Evaluate e^h - 1 without subtracting two almost equal real numbers.
  const sinHalf = Math.sin(h.y / 2)
  const delta = {
    x: Math.expm1(h.x) * Math.cos(h.y) - 2 * sinHalf ** 2,
    y: Math.exp(h.x) * Math.sin(h.y),
  }
  return multiply(exponential(z), multiply({ x: delta.x / length, y: delta.y / length }, unit))
}


/** Complex derivative, not merely a directional derivative. */
export function derivativeLimit(kind: ProbeFunction, z: Complex): Complex | null {
  if (kind === 'exp') return exponential(z)
  if (kind === 'square') return { x: 2 * z.x, y: 2 * z.y }
  if (kind === 'normSquared' && z.x === 0 && z.y === 0) return { x: 0, y: 0 }
  return null
}

export function isAnalytic(kind: ProbeFunction) {
  // |z|² is differentiable only at 0, hence has no analytic neighbourhood.
  return kind === 'exp' || kind === 'square'
}

export function directionalLimit(kind: ProbeFunction, z: Complex, direction: number): Complex {
  const full = derivativeLimit(kind,z)
  if (full) return full
  const unit = polar(1, -direction)
  if (kind === 'conjugate') return multiply(unit, unit)
  const numerator = 2 * (z.x * unit.x - z.y * unit.y)
  return { x: numerator * unit.x, y: numerator * unit.y }
}
