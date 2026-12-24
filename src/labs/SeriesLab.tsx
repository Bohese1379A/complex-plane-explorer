import { useMemo, useRef, useState } from 'react'
import type { Complex } from '../math'
import { algebra, fmt } from '../math'
import { Plot, Range, pathData } from './Plot'
import { rounded } from './complexOps'
import { convergenceRegions, expansions, seriesAt, seriesExamples } from './seriesMath'
import type { SeriesRegion } from './seriesMath'

const regionText = (r: SeriesRegion) => r.taylor ? '|z−c| < '+fmt(r.outer) :
  fmt(r.inner)+' < |z−c|'+(Number.isFinite(r.outer)?' < '+fmt(r.outer):' < ∞')
const statusMessages = { ok: '选定区域内，显示截断级数', pole: '探针恰在极点，函数未定义', boundary: '探针在或非常接近收敛边界；不判定边界收敛', outside: '探针不在选定区域内，不能用此展开' }

export default function SeriesLab() {
  const [exampleId,setExampleId] = useState(seriesExamples[0].id)
  const [center,setCenter] = useState<Complex>(seriesExamples[0].center)
  const [point,setPoint] = useState<Complex>(seriesExamples[0].point)
  const [selected,setSelected] = useState(0)
  const [count,setCount] = useState(12)
  const target = useRef<'center'|'point'>('point')
  const example = seriesExamples.find(e=>e.id===exampleId)!
  const regions = useMemo(()=>convergenceRegions(example.terms,center),[example,center])
  const regionIndex = Math.min(selected,regions.length-1)
  const region = regions[regionIndex]
  const blocks = expansions(example.terms,center,region)
  const result = useMemo(()=>seriesAt(example.terms,center,region,point,count),[example,center,region,point,count])
  const sum = result.partials?.at(-1)
  const error = sum && result.exact ? Math.hypot(sum.x-result.exact.x,sum.y-result.exact.y) : null
  const radius = Math.hypot(point.x-center.x,point.y-center.y)
  const partialExtent = Math.max(2, ...[...(result.partials??[]),...(result.exact?[result.exact]:[])].map(z=>Math.max(Math.abs(z.x),Math.abs(z.y))*1.15))
  const changeCenter = (next: Complex) => {setCenter(next);setSelected(0)}
  const preset = (id:string) => {
    const next = seriesExamples.find(e=>e.id===id)!
    setExampleId(id);setCenter(next.center);setPoint(next.point);setSelected(0);setCount(12)
  }
  const move = (p:Complex) => {
    const bound = target.current==='center'?2:4
    const next = {x:rounded(p.x,bound),y:rounded(p.y,bound)}
    if(target.current==='center') changeCenter(next); else setPoint(next)
  }
  return <main className="experiment-page">
    <header className="lab-heading">
      <h1>级数收敛 <span>同一个函数，不同的圆环</span></h1>
      <p>蓝点为展开中心 c，绿点为求值探针 z。拖动中心后观察奇点距离如何改变收敛区域；切换圆环，比较同一函数的不同展开式。</p>
    </header>
    <div className="lab-workspace">
      <div className="lab-graphs">
        <Plot title="收敛区域" caption="拖动蓝色中心或绿色探针；红叉为极点" extent={7.25}
          onPointerDown={(e,p)=>{
            const handle=(e.target as Element).closest('[data-series-handle]')?.getAttribute('data-series-handle')
            target.current=handle==='center'?'center':'point'
            move(p);return true
          }} onPointerMove={move}>
          {(toPixel,unit)=>{
            const c=toPixel(center), z=toPixel(point)
            const radii=regions.map(r=>r.outer).filter(Number.isFinite)
            const outer=Number.isFinite(region.outer)?region.outer:30
            const donut=(r:number)=>'M '+(c.x+r*unit)+' '+c.y+' a '+(r*unit)+' '+(r*unit)+' 0 1 0 '+(-2*r*unit)+' 0 a '+(r*unit)+' '+(r*unit)+' 0 1 0 '+(2*r*unit)+' 0 Z'
            return <>
              <path d={donut(outer)+(region.inner>0?' '+donut(region.inner):'')} className="series-region" fillRule="evenodd"/>
              {radii.map((r,i)=><circle key={i} cx={c.x} cy={c.y} r={r*unit} className="series-boundary"/>)}
              <line x1={c.x} y1={c.y} x2={z.x} y2={z.y} className="series-distance"/>
              {example.terms.map((term,i)=>{const p=toPixel(term.pole);return <g key={i} className="lab-pole"><circle cx={p.x} cy={p.y} r="7"/>
                <path d={'M'+(p.x-3)+','+(p.y-3)+' l6,6 m0,-6 l-6,6'}/><text x={p.x+9} y={p.y-10}>p{i+1}</text></g>})}
              <circle cx={c.x} cy={c.y} r="13" className="lab-grip-hit" data-series-handle="center"/>
              <circle cx={c.x} cy={c.y} r="6.5" className="map-drag-point" data-series-handle="center"/>
              <text x={c.x+10} y={c.y+18} className="probe-label">c</text>
              <circle cx={z.x} cy={z.y} r="13" className="lab-grip-hit" data-series-handle="point"/>
              <circle cx={z.x} cy={z.y} r="6.5" className="series-probe" data-series-handle="point"/>
              <text x={z.x+10} y={z.y+16} className="probe-label">z</text>
            </>
          }}
        </Plot>
        <Plot title="部分和轨迹" caption="S₁→S₂→…→Sₙ；红叉是真值" extent={partialExtent}>
          {toPixel=><>
            {result.partials && <>
              <path className="lab-result-trail" d={pathData(result.partials,toPixel)}/>
              {result.partials.map((s,i)=><circle key={i} cx={toPixel(s).x} cy={toPixel(s).y} r="2" className="series-partial"/>)}
            </>}
            {sum&&<circle cx={toPixel(sum).x} cy={toPixel(sum).y} r="5" className="lab-result-dot"/>}
            {result.exact&&(()=>{const p=toPixel(result.exact!);return <g className="lab-pole"><circle cx={p.x} cy={p.y} r="6"/><path d={'M'+(p.x-3)+','+(p.y-3)+' l6,6 m0,-6 l-6,6'}/></g>})()}
          </>}
        </Plot>
        <div className="probe-stats">
          <div><span>原函数 f(z)</span><strong>{result.exact?algebra(result.exact):'未定义'}</strong></div>
          <div><span>部分和 Sₙ</span><strong>{sum?algebra(sum):'不计算'}</strong></div>
          <div><span>截断误差 |Sₙ−f(z)|</span><strong>{error!==null?fmt(error):'—'}</strong></div>
        </div>
      </div>
      <aside className="lab-controls">
        <h2>选择函数与展开点</h2>
        <div className="lab-pills" aria-label="级数函数预设">{seriesExamples.map(e=><button key={e.id} aria-pressed={e.id===exampleId} onClick={()=>preset(e.id)}>{e.formula}</button>)}</div>
        <div className="lab-paired">
          <Range label="c 实部" value={center.x} min={-2} max={2} step={.01} onChange={x=>changeCenter({...center,x})}/>
          <Range label="c 虚部" value={center.y} min={-2} max={2} step={.01} onChange={y=>changeCenter({...center,y})}/>
          <Range label="z 实部" value={point.x} min={-4} max={4} step={.01} onChange={x=>setPoint({...point,x})}/>
          <Range label="z 虚部" value={point.y} min={-4} max={4} step={.01} onChange={y=>setPoint({...point,y})}/>
        </div>
        <label className="lab-range"><span>选择展开区域</span><select value={regionIndex} onChange={e=>setSelected(Number(e.target.value))}>
          {regions.map((r,i)=><option key={i} value={i}>{r.taylor?'Taylor 圆盘':'Laurent 圆环'} · {regionText(r)}</option>)}
        </select></label>
        <Range label="每个几何级数保留项数 N" value={count} min={1} max={40} step={1} onChange={setCount}/>
        <div className={'lab-result'+(result.status==='ok'?'':' lab-warning')} aria-live="polite">
          <span>{region.taylor?'Taylor（无负幂）':'Laurent（含主部）'} · {regionText(region)}</span>
          <strong>{statusMessages[result.status]}</strong>
          <small>|z−c| = {fmt(radius)}；R 为从 c 到极点的距离。</small>
        </div>
      </aside>
    </div>
    <section className="lab-concept">
      <h2>当前圆环的展开式</h2>
      <p>令 q=z−c，dⱼ=pⱼ−c。原函数写成 ∑ rⱼ/(q−dⱼ)；对每个极点分别用对应的几何级数。当前每项取 n=0 到 N−1，再相加。</p>
      <div className="series-formulas">{blocks.map(({term,displacement,kind},i)=><div key={i}>
        <strong>第 {i+1} 项 · r={fmt(term.residue)}，d={algebra(displacement)}</strong>
        <p className="lab-equation">{kind==='regular'?'−(r/d) ∑ₙ₌₀^∞ (q/d)ⁿ':'(r/q) ∑ₙ₌₀^∞ (d/q)ⁿ'}</p>
        <small>{kind==='regular'?'正幂／常数项 · |q|<|d|':'负幂主部 · |q|>|d|'}{displacement.x===0&&displacement.y===0?'；d=0 时仅 r/q 非零。':''}</small>
      </div>)}</div>
      <p>试着让 c 和极点重合，或令两个极点与 c 等距，再选内外圆环。边界上的级数可能需要另行判定，本实验不作一概而论；误差为浮点近似，接近机器精度时不代表严格相等。</p>
    </section>
  </main>
}
