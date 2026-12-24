import type { Complex } from '../math.ts'
import { multiply } from '../math.ts'
import { add, zero } from './complexOps.ts'

export type Contour = { center: Complex; radiusX: number; radiusY: number; direction: 1 | -1 }
export type Pole = { position: Complex; residue: number | Complex }
export const residueValue = (r: Pole["residue"]): Complex => typeof r === "number" ? { x: r, y: 0 } : r

// Coincident simple-pole terms combine; zero net residue is removable for this model.
export function effectivePoles(poles: readonly Pole[]): Pole[] {
  const grouped: Pole[] = []
  for (const pole of poles) {
    const existing = grouped.find(p => p.position.x === pole.position.x && p.position.y === pole.position.y)
    if (existing) existing.residue = add(residueValue(existing.residue), residueValue(pole.residue))
    else grouped.push({ position: { ...pole.position }, residue: { ...residueValue(pole.residue) } })
  }
  return grouped.filter(p => !zero(residueValue(p.residue)))
}

const turn = 2 * Math.PI
export const contourSteps = 240
export const contourPoint = (path: Contour, t: number): Complex => ({
  x: path.center.x + path.radiusX * Math.cos(path.direction * turn * t),
  y: path.center.y + path.radiusY * Math.sin(path.direction * turn * t),
})

function relativePosition(path: Contour, pole: Pole) {
  return {
    x: (pole.position.x - path.center.x) / path.radiusX,
    y: (pole.position.y - path.center.y) / path.radiusY,
  }
}

export function poleLocation(path: Contour, pole: Pole) {
  const relative = relativePosition(path, pole)
  const radius = Math.hypot(relative.x, relative.y)
  if (Math.abs(radius - 1) <= 1e-9) return 'on'
  return radius < 1 ? 'in' : 'out'
}

export function contourIntegral(path: Contour, terms: readonly Pole[]) {
  const poles = effectivePoles(terms)
  const locations = poles.map(pole => poleLocation(path, pole))
  if (locations.includes('on')) return { poles, locations, residueSum: null, cumulative: null, exact: null }

  const cumulative = Array.from({ length: contourSteps + 1 }, () => ({ x: 0, y: 0 }))
  for (const pole of poles) {
    const radial = relativePosition(path, pole)
    const radialTurns = path.direction * Math.atan2(radial.y, radial.x) / turn
    const nearest = (radialTurns + 1) % 1
    let phase = 0
    const displacement = (t: number) => {
      const z = contourPoint(path, t)
      return { x: z.x - pole.position.x, y: z.y - pole.position.y }
    }
    const initial = displacement(0)
    const initialLog = Math.log(Math.hypot(initial.x, initial.y))
    let previous = initial
    const phaseChange = (a: Complex, b: Complex) =>
      Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)
    for (let i = 1; i <= contourSteps; i++) {
      const t = i / contourSteps
      const current = displacement(t)
      // Split the arc at the radial ray through the pole so a tiny gap to the path
      // cannot hide a nearly full turn of the local argument within one sample.
      if (nearest > (i - 1) / contourSteps && nearest < t) {
        const midpoint = displacement(nearest)
        phase += phaseChange(previous, midpoint) + phaseChange(midpoint, current)
      } else {
        phase += phaseChange(previous, current)
      }
      const primitive = { x: Math.log(Math.hypot(current.x, current.y)) - initialLog, y: phase }
      cumulative[i] = add(cumulative[i], multiply(residueValue(pole.residue), primitive))
      previous = current
    }
  }
  const residueSum = poles.reduce((sum, pole, i) => locations[i] === 'in' ? add(sum, residueValue(pole.residue)) : sum, { x: 0, y: 0 })
  return { poles, locations, residueSum, cumulative, exact: multiply({ x: 0, y: turn * path.direction }, residueSum) }
}
