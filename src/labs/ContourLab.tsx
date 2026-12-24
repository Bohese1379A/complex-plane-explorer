import { useEffect, useMemo, useRef, useState } from 'react'
import type { Complex } from '../math'
import { algebra, fmt } from '../math'
import { Plot, Range, pathData } from './Plot'
import { contourIntegral, contourPoint, contourSteps, residueValue } from './contourMath'
import type { Contour, Pole } from './contourMath'
import { rounded, scale, zero } from './complexOps'

const firstPole: Pole = { position: { x: 0, y: 0 }, residue: 1 }
const secondPole: Pole = { position: { x: 2, y: 0 }, residue: -1 }
const initial: Contour = { center: { x: 0, y: 0 }, radiusX: 1.4, radiusY: 1.4, direction: 1 }
const describe = (z: Complex) => algebra(z)
const coefficientText = (coefficient: Complex) => zero(coefficient) ? '0' : '('+describe(coefficient)+')·2πi'

export default function ContourLab() {
  const [path, setPath] = useState(initial)
  const [ellipse, setEllipse] = useState(false)
  const [terms, setTerms] = useState<Pole[]>([firstPole])
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [challenge,setChallenge] = useState(false)
  const [revealed,setRevealed] = useState(false)
  const [prediction,setPrediction] = useState({x:'0',y:'0'})
  const [predictUndefined,setPredictUndefined] = useState(false)
  const drag = useRef<{kind:'center'|'pole'|'rx'|'ry'; index?:number; offset:Complex}>({kind:'center',offset:{x:0,y:0}})
  const result = useMemo(() => contourIntegral(path, terms), [path, terms])
  const visible = !challenge || revealed
  const samples = useMemo(() => Array.from({ length: contourSteps + 1 }, (_, i) => contourPoint(path, i / contourSteps)), [path])
  const step = Math.round(progress * contourSteps)
  const shown = visible ? result.cumulative?.slice(0, step + 1) : null
  const current = shown?.at(-1)
  const extent = visible && result.cumulative ? Math.max(2, Math.ceil(Math.max(...result.cumulative.flatMap(z => [Math.abs(z.x), Math.abs(z.y)])) / 2) * 2) : 2
  const exact = result.exact
  const coefficient = result.residueSum && scale(result.residueSum,path.direction)
  const predictionValid = predictUndefined || [prediction.x,prediction.y].every(s=>s.trim()!==''&&Number.isFinite(Number(s)))
  const correct = predictUndefined ? !exact : coefficient && Math.hypot(Number(prediction.x)-coefficient.x,Number(prediction.y)-coefficient.y)<1e-7

  useEffect(() => {
    if (!playing || !visible) return
    let frame: number
    let previous = 0
    const tick = (now: number) => {
      if (previous) {
        const change = Math.min(now - previous, 80) / 4700
        setProgress(value => Math.min(1, value + change))
      }
      previous = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing,visible])
  useEffect(() => {
    if (progress >= 1 || !exact) setPlaying(false)
  }, [progress, exact])
  function invalidate() { setRevealed(false);setPlaying(false);setProgress(0) }
  function changePath(next: Contour) { invalidate();setPath(next) }
  function changeTerms(next: Pole[]) { invalidate();setTerms(next) }
  function updatePole(i:number, patch:Partial<Pole>) {
    changeTerms(terms.map((p,j)=>i===j?{...p,...patch}:p))
  }
  function example(kind: 'inside' | 'outside' | 'touching' | 'both') {
    setEllipse(false)
    setTerms(kind==='both'?[firstPole,secondPole]:[firstPole])
    invalidate()
    if (kind === 'both') setPath({ ...initial, center: { x: 1, y: 0 }, radiusX: 1.7, radiusY: 1.7 })
    else setPath({ ...initial, center: { x: kind === 'outside' ? -2.5 : kind === 'touching' ? -1.4 : 0, y: 0 } })
  }

  return <main className="experiment-page">
    <header className="lab-heading">
      <h1>奇点与留数 <span>路径圈住了谁？</span></h1>
      <p>编辑极点位置、复留数和积分方向，拖动闭合路径。先预测积分系数，再验证每一段积分如何累积。</p>
    </header>
    <div className="lab-workspace">
      <div className="lab-graphs">
        <Plot title="积分路径 C" caption="拖动蓝色圆心、半轴端点和红色极点" extent={6.5}
          onPointerDown={(e, p) => {
            const node=(e.target as Element).closest('[data-contour-handle]')
            if(!node)return false
            const kind=node.getAttribute('data-contour-handle')
            if(kind==='pole'){
              const i=Number(node.getAttribute('data-index'))
              drag.current={kind:'pole',index:i,offset:{x:p.x-terms[i].position.x,y:p.y-terms[i].position.y}}
            }else if(kind==='rx'||kind==='ry') drag.current={kind,offset:{x:0,y:0}}
            else drag.current={kind:'center',offset:{x:p.x-path.center.x,y:p.y-path.center.y}}
            return true
          }} onPointerMove={p => {
            const d=drag.current
            if(d.kind==='pole')updatePole(d.index!,{position:{x:rounded(p.x-d.offset.x,3),y:rounded(p.y-d.offset.y,3)}})
            else if(d.kind==='center')changePath({...path,center:{x:rounded(p.x-d.offset.x,3),y:rounded(p.y-d.offset.y,3)}})
            else {
              const r=Math.round(Math.max(.3,Math.min(3,Math.abs(d.kind==='rx'?p.x-path.center.x:p.y-path.center.y)))*10)/10
              changePath({...path,...(d.kind==='rx'?{radiusX:r,radiusY:ellipse?path.radiusY:r}:{radiusY:r})})
            }
          }}>
          {(toPixel, unit) => {
            const center = toPixel(path.center)
            const active = toPixel(samples[step])
            const rx=toPixel({x:path.center.x+path.radiusX,y:path.center.y})
            const ry=toPixel({x:path.center.x,y:path.center.y+path.radiusY})
            return <>
              <ellipse cx={center.x} cy={center.y} rx={path.radiusX * unit} ry={path.radiusY * unit} className="lab-contour" />
              <ellipse cx={center.x} cy={center.y} rx={path.radiusX * unit} ry={path.radiusY * unit} className="lab-drag-target" data-contour-handle="center" />
              {visible&&<path d={pathData(samples.slice(0, step + 1), toPixel)} className="lab-source-trail" />}
              <circle cx={center.x} cy={center.y} r="12" className="lab-grip-hit" data-contour-handle="center" />
              <circle cx={center.x} cy={center.y} r="4" className="lab-grip" data-contour-handle="center" />
              <circle cx={rx.x} cy={rx.y} r="6" className="lab-grip" data-contour-handle="rx" />
              {ellipse&&<circle cx={ry.x} cy={ry.y} r="6" className="lab-grip" data-contour-handle="ry" />}
              {terms.map((pole, i) => {
                const p = toPixel(pole.position)
                return <g key={i} className="lab-pole pole-interactive" data-contour-handle="pole" data-index={i}>
                  <circle cx={p.x} cy={p.y} r="8" />
                  <path d={'M'+(p.x-3)+','+(p.y-3)+' l6,6 m0,-6 l-6,6'} />
                  <text x={p.x + 10} y={p.y - 10}>p{i+1}</text>
                </g>
              })}
              {visible&&<circle cx={active.x} cy={active.y} r="6" className="lab-marker" />}
            </>
          }}
        </Plot>
        <Plot title="累计积分" caption={visible?'绿线随路径前进逐步画出':'提交预测后显示积分轨迹'} extent={extent}>
          {toPixel => <>
            {visible&&result.cumulative && <path d={pathData(result.cumulative, toPixel)} className="lab-reference-trail" />}
            {shown && <path d={pathData(shown, toPixel)} className="lab-result-trail" />}
            {current && (() => { const p = toPixel(current); return <circle cx={p.x} cy={p.y} r="6" className="lab-result-dot" /> })()}
          </>}
        </Plot>
        <div className="lab-playback">
          <button type="button" className="lab-primary" disabled={!exact||!visible} onClick={() => {
            if (playing) setPlaying(false)
            else {if (progress >= 1) setProgress(0);setPlaying(true)}
          }}>{playing ? '暂停' : progress >= 1 ? '重播积分' : '播放积分'}</button>
          <div className={!visible?'range-hidden':''}><Range label="路径进度" value={Math.round(progress * 1000) / 10} min={0} max={100} step={.1} unit="%" onChange={value => {
            setPlaying(false);setProgress(value / 100)
          }} /></div>
          <output className="lab-readout" aria-label="当前累计积分">{!visible?'等待预测':current ? describe(current) : '未定义'}</output>
        </div>
        {challenge&&<section className="lab-concept lab-wide prediction">
          <h2>先预测，再验证</h2>
          <p>令积分 = k·2πi，猜复系数 k（逆时针为正）。如果有真实极点恰在路径上，则选未定义。</p>
          <div className="prediction-fields">
            <label>k 实部 <input type="number" step="any" disabled={predictUndefined} value={prediction.x} onChange={e=>{setPrediction({...prediction,x:e.target.value});invalidate()}}/></label>
            <label>k 虚部 <input type="number" step="any" disabled={predictUndefined} value={prediction.y} onChange={e=>{setPrediction({...prediction,y:e.target.value});invalidate()}}/></label>
            <label className="lab-check"><input type="checkbox" checked={predictUndefined} onChange={e=>{setPredictUndefined(e.target.checked);invalidate()}}/>积分未定义</label>
            <button type="button" disabled={!predictionValid} onClick={()=>setRevealed(true)}>验证预测</button>
          </div>
          {revealed&&<div className={'lab-result'+(!correct?' lab-warning':'')} role="status"><strong>{correct?'预测正确！':'重新检查圈内极点及方向。'}</strong><span>{coefficient?'k = '+describe(coefficient):'积分未定义'}</span></div>}
        </section>}
      </div>
      <aside className="lab-controls">
        <h2>设置路径</h2>
        <div className="lab-pills" aria-label="围道预设">
          <button onClick={() => example('inside')}>圈住原点</button>
          <button onClick={() => example('outside')}>原点在圈外</button>
          <button onClick={() => example('touching')}>碰到极点</button>
          <button onClick={() => example('both')}>圈住两个极点</button>
        </div>
        <label className="lab-select">路径形状<select value={ellipse ? 'ellipse' : 'circle'} onChange={e => {
          const isEllipse = e.target.value === 'ellipse'
          setEllipse(isEllipse)
          changePath({ ...path, radiusY: isEllipse ? .8 : path.radiusX })
        }}><option value="circle">圆</option><option value="ellipse">椭圆</option></select></label>
        <label className="lab-select">积分方向<select value={path.direction} onChange={e => changePath({ ...path, direction: e.target.value === '1' ? 1 : -1 })}>
          <option value="1">逆时针</option><option value="-1">顺时针</option>
        </select></label>
        <Range label={ellipse ? '横半轴' : '半径'} value={path.radiusX} min={.3} max={3} step={.1} onChange={radiusX => changePath({ ...path, radiusX, radiusY: ellipse ? path.radiusY : radiusX })} />
        {ellipse && <Range label="纵半轴" value={path.radiusY} min={.3} max={3} step={.1} onChange={radiusY => changePath({ ...path, radiusY })} />}
        <div className="lab-paired">
          <Range label="圆心实部" value={path.center.x} min={-3} max={3} step={.01} onChange={x => changePath({ ...path, center: { ...path.center, x } })} />
          <Range label="圆心虚部" value={path.center.y} min={-3} max={3} step={.01} onChange={y => changePath({ ...path, center: { ...path.center, y } })} />
        </div>
        <h2>设置简单极点项</h2>
        {terms.map((pole,i)=>{
          const residue=residueValue(pole.residue)
          return <fieldset key={i} className="tone-controls pole-controls">
            <legend>p{i+1} = {describe(pole.position)}</legend>
            <div className="lab-paired">
              <Range label={'p'+(i+1)+' 实部'} value={pole.position.x} min={-3} max={3} step={.01} onChange={x=>updatePole(i,{position:{...pole.position,x}})}/>
              <Range label={'p'+(i+1)+' 虚部'} value={pole.position.y} min={-3} max={3} step={.01} onChange={y=>updatePole(i,{position:{...pole.position,y}})}/>
              <Range label={'r'+(i+1)+' 实部'} value={residue.x} min={-3} max={3} step={.5} onChange={x=>updatePole(i,{residue:{...residue,x}})}/>
              <Range label={'r'+(i+1)+' 虚部'} value={residue.y} min={-3} max={3} step={.5} onChange={y=>updatePole(i,{residue:{...residue,y}})}/>
            </div>
            <button type="button" disabled={terms.length===1} onClick={()=>changeTerms(terms.filter((_,j)=>i!==j))}>移除此项</button>
          </fieldset>
        })}
        <button type="button" disabled={terms.length>=3} onClick={()=>changeTerms([...terms,{position:{x:terms.length===1?2:-2,y:0},residue:{x:1,y:0}}])}>＋ 加入极点项（最多三项）</button>
        <label className="lab-check"><input type="checkbox" checked={challenge} onChange={e=>{setChallenge(e.target.checked);invalidate()}}/>开启预测模式，隐藏答案</label>
        <div className={'lab-result'+(visible&&!exact?' lab-warning':'')} aria-live="polite">
          <span>f(z) = ∑ rⱼ/(z−pⱼ)</span>
          <small>重合项先合并；若净留数为零，则此处为可去点并按解析延拓处理。</small>
          {visible?<>
            <strong>{coefficient ? '∮ f(z) dz = '+coefficientText(coefficient) : '路径经过或数值上过于接近真实极点'}</strong>
            {result.residueSum&&<small>圈内留数和：{describe(result.residueSum)}；积分数值：{exact&&describe(exact)}</small>}
            <small>{result.poles.length?result.poles.map((pole,i)=>describe(pole.position)+'（r='+describe(residueValue(pole.residue))+'）：'+(result.locations[i]==='on'?'路径上／极近':result.locations[i]==='in'?'圈内':'圈外')).join(' · '):'全部极点项抵消'}</small>
          </>:<strong>填写预测并验证，查看积分值。</strong>}
        </div>
      </aside>
    </div>
    <section className="lab-concept"><h2>动手发现：留数可以是任意复数</h2>
      <p>试着选择两个极点，将其中一个拖出围道；或让它们重合且留数相消。再改变方向，观察正负变化。此实验针对简单极点和单圈圆／椭圆，不涉及主值积分。</p>
      <p className="lab-equation">∮<sub>C</sub> f(z) dz = 2πi × 方向 × 圈内留数之和</p>
      <p>当某极点的归一化径向距离距 1 不超过 {fmt(1e-9)} 时，程序保守停止积分，避免将数值边界误判为圈内或圈外。</p>
    </section>
  </main>
}
