import type { Complex } from '../math.ts'
import { multiply } from '../math.ts'
import { add, subtract, divide, nearDistance, zero } from './complexOps.ts'

export type SimpleTerm = { pole: Complex; residue: number }
export type SeriesRegion = { inner: number; outer: number; includesCenter: boolean; taylor: boolean }
export type Expansion = { term: SimpleTerm; displacement: Complex; kind: 'regular' | 'principal' }

export const seriesExamples: { id: string; formula: string; terms: SimpleTerm[]; center: Complex; point: Complex }[] = [
  { id: 'two', formula: '1/[z(z−2)]', terms: [{ pole: { x: 0, y: 0 }, residue: -.5 }, { pole: { x: 2, y: 0 }, residue: .5 }], center: { x: 0, y: 0 }, point: { x: .5, y: .4 } },
  { id: 'single', formula: '1/(z−1)', terms: [{ pole: { x: 1, y: 0 }, residue: 1 }], center: { x: 0, y: 0 }, point: { x: .6, y: .2 } },
  { id: 'symmetric', formula: '1/(z²−1)', terms: [{ pole: { x: 1, y: 0 }, residue: .5 }, { pole: { x: -1, y: 0 }, residue: -.5 }], center: { x: 0, y: 0 }, point: { x: .3, y: .3 } },
]

export function convergenceRegions(terms: readonly SimpleTerm[], center: Complex): SeriesRegion[] {
  const distances = terms.map(term => Math.hypot(term.pole.x - center.x, term.pole.y - center.y)).sort((a,b) => a - b)
  const centerPole = distances[0] === 0
  // A repeated radius is a single boundary, not an empty annulus.
  const unique = distances.filter((r,i) => r > 0 && (!i || distances[i - 1] === 0 || !nearDistance(r, distances[i - 1])))
  const boundaries = [0, ...unique, Infinity]
  return boundaries.slice(0,-1).map((inner,i) => ({
    inner, outer: boundaries[i+1], includesCenter: i === 0 && !centerPole,
    taylor: i === 0 && !centerPole,
  }))
}

export function expansions(terms: readonly SimpleTerm[], center: Complex, region: SeriesRegion): Expansion[] {
  return terms.map(term => {
    const displacement = subtract(term.pole, center)
    const distance = Math.hypot(displacement.x, displacement.y)
    return { term, displacement, kind: distance < region.outer && (distance < region.inner || nearDistance(distance, region.inner)) ? 'principal' : 'regular' }
  })
}

export function exactValue(terms: readonly SimpleTerm[], point: Complex): Complex | null {
  let value: Complex = { x: 0, y: 0 }
  for (const term of terms) {
    const contribution = divide({ x: term.residue, y: 0 }, subtract(point, term.pole))
    if (!contribution) return null
    value = add(value, contribution)
  }
  return value
}

export function seriesAt(terms: readonly SimpleTerm[], center: Complex, region: SeriesRegion, point: Complex, count: number) {
  const q = subtract(point, center)
  const radius = Math.hypot(q.x, q.y)
  const exact = exactValue(terms, point)
  if (!exact) return { status: 'pole' as const, exact, partials: null }
  if ((region.inner > 0 && nearDistance(radius, region.inner)) ||
    (Number.isFinite(region.outer) && nearDistance(radius, region.outer))) {
    return { status: 'boundary' as const, exact, partials: null }
  }
  if (radius < region.inner || radius >= region.outer || zero(q) && !region.includesCenter) {
    return { status: 'outside' as const, exact, partials: null }
  }
  const blocks = expansions(terms, center, region)
  const series = blocks.map(({ term, displacement: d, kind }) => {
    if (kind === 'regular') return { current: divide({ x: -term.residue, y: 0 }, d)!, ratio: divide(q, d)! }
    return { current: divide({ x: term.residue, y: 0 }, q)!, ratio: divide(d, q)! }
  })
  let total: Complex = { x: 0, y: 0 }
  const partials: Complex[] = []
  for (let n=0; n<count; n++) {
    for (const block of series) {
      total = add(total, block.current)
      block.current = multiply(block.current, block.ratio)
    }
    partials.push(total)
  }
  return { status: 'ok' as const, exact, partials }
}
