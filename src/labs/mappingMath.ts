import type { Complex } from '../math.ts'
import { multiply } from '../math.ts'
import { add, subtract, divide, finite, one, scale, zero } from './complexOps.ts'

export type MappingKind = 'square' | 'inverse' | 'exp' | 'mobius' | 'log' | 'conjugate'
export const mappings: { id: MappingKind; formula: string; derivative: string; note: string; extent: number; singularity?: Complex }[] = [
  { id: 'square', formula: 'z²', derivative: '2z', note: '全平面解析；原点导数为零，因此不在原点保角。', extent: 9 },
  { id: 'inverse', formula: '1/z', derivative: '−1/z²', note: '原点为极点，其他点解析且保角；负幂会把远处与近处互换。', extent: 4, singularity: { x: 0, y: 0 } },
  { id: 'exp', formula: 'eᶻ', derivative: 'eᶻ', note: '处处解析且局部保角，但以 2πi 为周期，整体不是一一对应。', extent: 8 },
  { id: 'mobius', formula: '(z−1)/(z+1)', derivative: '2/(z+1)²', note: '极点 z=−1 除外，局部保角；广义圆（圆或直线）映成广义圆。', extent: 5, singularity: { x: -1, y: 0 } },
  { id: 'log', formula: 'Log z', derivative: '1/z', note: '主解析分支：−π<arg z<π；负实轴与原点排除在域外，不跨割线连线。', extent: 4, singularity: { x: 0, y: 0 } },
  { id: 'conjugate', formula: 'z̄', derivative: '不存在', note: '镜像保持无向角度，却反转定向；它不是解析函数。', extent: 4 },
]

export function evaluateMapping(kind: MappingKind, z: Complex): Complex | null {
  if (!finite(z)) return null
  let w: Complex | null
  switch (kind) {
    case 'square': w = multiply(z, z); break
    case 'inverse': w = divide(one, z); break
    case 'exp': w = { x: Math.exp(z.x) * Math.cos(z.y), y: Math.exp(z.x) * Math.sin(z.y) }; break
    case 'mobius': w = divide(subtract(z, one), add(z, one)); break
    case 'log': w = z.y === 0 && z.x <= 0 ? null : { x: Math.log(Math.hypot(z.x, z.y)), y: Math.atan2(z.y, z.x) }; break
    case 'conjugate': w = { x: z.x, y: -z.y }; break
  }
  return w && finite(w) ? w : null
}

export function mappingDerivative(kind: MappingKind, z: Complex): Complex | null {
  if (!evaluateMapping(kind, z)) return null
  switch (kind) {
    case 'square': return scale(z, 2)
    case 'inverse': return divide({ x: -1, y: 0 }, multiply(z, z))
    case 'exp': return evaluateMapping(kind, z)
    case 'mobius': { const d = add(z, one); return divide({ x: 2, y: 0 }, multiply(d, d)) }
    case 'log': return divide(one, z)
    case 'conjugate': return null
  }
}

function crossesExcludedSet(kind: MappingKind, a: Complex, b: Complex) {
  if (kind === 'log' && (a.y <= 0 && b.y >= 0 || b.y <= 0 && a.y >= 0)) {
    if (a.y === b.y) return Math.min(a.x, b.x) <= 0
    const intersection = a.x + (-a.y / (b.y - a.y)) * (b.x - a.x)
    if (intersection <= 0) return true
  }
  if (kind !== 'mobius' && kind !== 'inverse') return false
  const pole = mappings.find(mapping => mapping.id === kind)?.singularity
  if (!pole) return false
  const delta = subtract(b, a)
  if (zero(delta)) return zero(subtract(a, pole))
  const offset = subtract(pole, a)
  const t = (offset.x * delta.x + offset.y * delta.y) / (delta.x ** 2 + delta.y ** 2)
  return t >= 0 && t <= 1 && Math.hypot(a.x + t * delta.x - pole.x, a.y + t * delta.y - pole.y) < 1e-10
}

// Sampled visualization, not exact symbolic curve tracing. Break at poles, branch
// cuts and far-off-screen spikes, never connect opposite sides of an asymptote.
export function mappedSegments(kind: MappingKind, points: readonly Complex[], extent: number): Complex[][] {
  const segments: Complex[][] = []
  let part: Complex[] = []
  const finish = () => { if (part.length > 1) segments.push(part); part = [] }
  points.forEach((z, i) => {
    const w = evaluateMapping(kind, z)
    if (i && crossesExcludedSet(kind, points[i - 1], z)) finish()
    if (!w || Math.hypot(w.x, w.y) > extent * 3) { finish(); return }
    const previous = part.at(-1)
    if (previous && Math.hypot(w.x - previous.x, w.y - previous.y) > extent * 1.5) finish()
    part.push(w)
  })
  finish()
  return segments
}
