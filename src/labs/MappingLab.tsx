import { useMemo, useState } from 'react'
import type { Complex } from '../math'
import { algebra, angleText, fmt } from '../math'
import { Plot, Range, pathData } from './Plot'
import { add, rounded, zero } from './complexOps'
import { evaluateMapping, mappedSegments, mappingDerivative, mappings } from './mappingMath'
import type { MappingKind } from './mappingMath'

const initialPoint = { x: 1, y: .5 }
const grid = Array.from({ length: 9 }, (_, i) => (i - 4) / 2).flatMap(fixed => [
  { direction: 'horizontal', points: Array.from({ length: 161 }, (_, n) => ({ x: -2 + n / 40, y: fixed })) },
  { direction: 'vertical', points: Array.from({ length: 161 }, (_, n) => ({ x: fixed, y: -2 + n / 40 })) },
])
const line = (center: Complex, radius: number, vertical: boolean) =>
  Array.from({ length: 41 }, (_, n) => add(center, vertical ? { x: 0, y: radius * n / 40 } : { x: radius * n / 40, y: 0 }))
const ring = (center: Complex, radius: number) => Array.from({ length: 81 }, (_, n) => ({
  x: center.x + radius * Math.cos(n / 40 * Math.PI), y: center.y + radius * Math.sin(n / 40 * Math.PI),
}))

export default function MappingLab() {
  const [kind, setKind] = useState<MappingKind>('square')
  const [z, setZ] = useState<Complex>(initialPoint)
  const [h, setH] = useState(.25)
  const [wExtent, setWExtent] = useState(9)
  const [showGrid, setShowGrid] = useState(true)
  const [showRing, setShowRing] = useState(true)
  const mapping = mappings.find(m => m.id === kind)!
  const w = evaluateMapping(kind, z)
  const derivative = mappingDerivative(kind, z)
  const local = useMemo(() => [
    { direction: 'horizontal', points: line(z,h,false) },
    { direction: 'vertical', points: line(z,h,true) },
    ...(showRing ? [{ direction: 'ring', points: ring(z,h) }] : []),
  ], [z,h,showRing])
  const imageGrid = useMemo(() => grid.map(g => ({ ...g, segments: mappedSegments(kind, g.points, wExtent) })), [kind,wExtent])
  const imageLocal = useMemo(() => local.map(g => ({ ...g, segments: mappedSegments(kind, g.points, wExtent) })), [kind,local,wExtent])
  const isConformal = derivative !== null && !zero(derivative)
  const changeMapping = (next: MappingKind) => {
    setKind(next)
    setWExtent(mappings.find(m => m.id === next)!.extent)
  }
  const status = !w ? '此点不在定义域' : isConformal ? '此点局部保角（导数非零）' : kind === 'conjugate' ? '反转定向，不是解析映射' : '临界点：导数为零'
  return <main className="experiment-page">
    <header className="lab-heading">
      <h1>复变映射 <span>看见整个平面如何变形</span></h1>
      <p>拖动 z，观察 w=f(z) 及其附近正交小线段和圆的像。切换函数，比较局部旋转、伸缩与整体变形。</p>
    </header>
    <div className="lab-workspace">
      <div className="lab-graphs">
        <Plot title="原平面 z" caption="蓝色和橙色网格对应两组方向" extent={3.1}
          onPointerDown={(_, p) => { setZ({ x: rounded(p.x,2.5), y: rounded(p.y,2.5) }); return true }}
          onPointerMove={p => setZ({ x: rounded(p.x,2.5), y: rounded(p.y,2.5) })}>
          {point => <>
            {showGrid && grid.map((g,i) => <path key={i} d={pathData(g.points,point)} className={'map-grid map-'+g.direction}/>)}
            {kind === 'log' && <line x1={point({x:-5,y:0}).x} x2={point({x:0,y:0}).x} y1={point({x:0,y:0}).y} y2={point({x:0,y:0}).y} className="map-cut"/>}
            {mapping.singularity && (()=>{const p=point(mapping.singularity);return <g className="lab-pole"><circle cx={p.x} cy={p.y} r="7"/><path d={'M'+(p.x-3)+','+(p.y-3)+' l6,6 m0,-6 l-6,6'}/></g>})()}
            {local.map(g => <path key={g.direction} d={pathData(g.points,point)} className={'map-local map-'+g.direction}/>)}
            <circle cx={point(z).x} cy={point(z).y} r="7" className="map-drag-point"/>
            <text x={point(z).x+9} y={point(z).y-6} className="probe-label">z</text>
          </>}
        </Plot>
        <Plot title="像平面 w" caption="同色曲线是原网格的逐点映射" extent={wExtent}>
          {point => <>
            {showGrid && imageGrid.flatMap((g,i) => g.segments.map((s,j) => <path key={i+'-'+j} d={pathData(s,point)} className={'map-grid map-'+g.direction}/>))}
            {imageLocal.flatMap(g => g.segments.map((s,i) => <path key={g.direction+i} d={pathData(s,point)} className={'map-local map-'+g.direction}/>))}
            {w && Math.max(Math.abs(w.x),Math.abs(w.y)) <= wExtent * 1.02 && <>
              <circle cx={point(w).x} cy={point(w).y} r="7" className="lab-result-dot"/>
              <text x={point(w).x+9} y={point(w).y-6} className="probe-label">w</text>
            </>}
          </>}
        </Plot>
        <div className="probe-stats">
          <div><span>输入 z</span><strong>{algebra(z)}</strong></div>
          <div><span>输出 w</span><strong>{w ? algebra(w) : '未定义'}</strong></div>
          <div><span>局部导数 f′(z)</span><strong>{derivative ? algebra(derivative) : '未定义'}</strong></div>
        </div>
      </div>
      <aside className="lab-controls">
        <h2>定义映射</h2>
        <div className="lab-pills" aria-label="映射函数">
          {mappings.map(m => <button key={m.id} type="button" aria-pressed={kind===m.id} onClick={()=>changeMapping(m.id)}>{m.formula}</button>)}
        </div>
        <div className="lab-paired">
          <Range label="z 实部" value={z.x} min={-2.5} max={2.5} step={.01} onChange={x=>setZ({...z,x})}/>
          <Range label="z 虚部" value={z.y} min={-2.5} max={2.5} step={.01} onChange={y=>setZ({...z,y})}/>
        </div>
        <Range label="局部探针半径" value={h} min={.03} max={.5} step={.01} onChange={setH}/>
        <Range label="像平面范围" value={wExtent} min={1} max={30} step={1} onChange={setWExtent}/>
        <label className="lab-check"><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/>显示映射网格</label>
        <label className="lab-check"><input type="checkbox" checked={showRing} onChange={e=>setShowRing(e.target.checked)}/>显示局部圆</label>
        <button type="button" onClick={()=>{setZ(initialPoint);setH(.25);changeMapping('square');setShowGrid(true);setShowRing(true)}}>重置实验</button>
        <div className={'lab-result'+(!w?' lab-warning':'')} aria-live="polite">
          <span>f′(z) = {mapping.derivative}</span>
          <strong>{status}</strong>
          {derivative && <small>局部伸缩 |f′| = {fmt(Math.hypot(derivative.x,derivative.y))}，旋转角 {angleText(derivative)}</small>}
          {w && Math.max(Math.abs(w.x),Math.abs(w.y)) > wExtent && <small>像点超出当前坐标范围；调大范围查看。</small>}
          <small>{mapping.note}</small>
        </div>
      </aside>
    </div>
    <section className="lab-concept"><h2>动手发现：保角不是保持距离</h2>
      <p>选 z²，拖到原点附近缩小探针半径，对比非零点和零点。再试 z̄：它保留无向直角，但反转定向。切换 Log z 时跨越负实轴会跳到割线另一边。</p>
      <p className="lab-equation">f(z+h) ≈ f(z) + f′(z)h（解析点的局部线性近似）</p>
      <p>图像以离散采样绘制；极点、割线和离开绘图区的远端曲线分段显示。有限大小圆的像未必是圆，局部结论只在探针半径趋于零时成立。</p>
    </section>
  </main>
}
