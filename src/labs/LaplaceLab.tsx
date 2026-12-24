import { useMemo, useState } from 'react'
import type { Complex } from '../math'
import { algebra, angleText, fmt } from '../math'
import { Plot, Range, pathData } from './Plot'
import { SignalChart } from './SignalChart'
import { rounded } from './complexOps'
import { causalLaplace, frequencyResponse, impulse, inROC, isStable, laplacePresets, rationalValue, stepResponse, systemPoles, systemZeros } from './laplaceMath'
import type { LaplaceSystem } from './laplaceMath'

const sample=(xMax:number,fn:(x:number)=>number)=>Array.from({length:401},(_,i)=>{const x=xMax*i/400;return {x,y:fn(x)}})
const signed=(x:number)=>x<0?'('+fmt(x)+')':fmt(x)
function formula(s:LaplaceSystem) {
  const denominator=s.kind==='first'?'s − '+signed(s.alpha):'(s − '+signed(s.alpha)+')² + '+fmt(s.beta*s.beta)
  const numerator=s.kind==='pair'&&s.zero!==null?fmt(s.gain)+'(s − '+signed(s.zero)+')':fmt(s.gain)
  return 'H(s) = '+numerator+' / ['+denominator+']'
}
export default function LaplaceLab(){
  const [sys,setSys]=useState<LaplaceSystem>(laplacePresets[0].system)
  const [probe,setProbe]=useState<Complex>({x:.5,y:1})
  const [horizon,setHorizon]=useState(6)
  const [time,setTime]=useState(2)
  const [response,setResponse]=useState<'impulse'|'step'>('step')
  const [omega,setOmega]=useState(1.5)
  const stable=isStable(sys)
  const poles=systemPoles(sys),zeros=systemZeros(sys)
  const transform=causalLaplace(sys,probe)
  const rational=rationalValue(sys,probe)
  const freq=frequencyResponse(sys,omega)
  const timeFn=response==='impulse'?impulse:stepResponse
  const points=useMemo(()=>sample(horizon,t=>timeFn(sys,t)),[sys,horizon,timeFn])
  const values=points.map(p=>p.y)
  const minY=Math.min(0,...values),maxY=Math.max(0,...values)
  const margin=Math.max(1e-3,(maxY-minY)*.1)
  const frequencyPoints=useMemo(()=>stable?sample(10,w=>{const z=frequencyResponse(sys,w)!;return Math.hypot(z.x,z.y)}):[],[sys,stable])
  const maxMagnitude=Math.max(.1,...frequencyPoints.map(p=>p.y))*1.08
  function patch(p:Partial<LaplaceSystem>){setSys(old=>({...old,...p}))}
  function selectPreset(id:string){setSys({...laplacePresets.find(p=>p.id===id)!.system});setProbe({x:.5,y:1});setHorizon(6);setTime(2);setResponse('step')}
  const steer=(p:Complex)=>setProbe({x:rounded(p.x,4),y:rounded(p.y,4)})
  const timeNow=Math.min(time,horizon)
  return <main className="experiment-page">
    <header className="lab-heading"><h1>拉普拉斯与极零点 <span>从 s 平面看见系统行为</span></h1>
      <p>移动极点的实部与虚部，比较因果系统的冲激、阶跃响应和收敛域。拖动 s 平面的探针，严格区分有理式与收敛的拉普拉斯积分。</p>
    </header>
    <div className="lab-workspace">
      <div className="lab-graphs">
        <Plot title="s 平面：极零点与收敛域" caption="× 极点，○ 零点，绿色区域 Re s > α" extent={4.5}
          onPointerDown={(_,p)=>{steer(p);return true}} onPointerMove={steer}>
          {point=>{
            const boundary=point({x:sys.alpha,y:0}).x
            const q=point(probe)
            return <>
              <rect x={boundary} y={15} width={Math.max(0,422-boundary)} height={280} className="laplace-roc"/>
              <line x1={boundary} x2={boundary} y1={15} y2={295} className="map-cut"/>
              {poles.map((p,i)=>{const q=point(p); return <g key={i} className="lab-pole"><circle cx={q.x} cy={q.y} r="8"/><path d={'M'+(q.x-4)+','+(q.y-4)+' l8,8 m0,-8 l-8,8'}/><text x={q.x+12} y={q.y-10}>p{i+1}</text></g>})}
              {zeros.map((z,i)=>{const q=point(z);return <g key={i}><circle cx={q.x} cy={q.y} r="7" className="laplace-zero"/><text x={q.x+10} y={q.y+15} className="probe-label">z{i+1}</text></g>})}
              <circle cx={q.x} cy={q.y} r="7" className="map-drag-point"/>
              <text x={q.x+10} y={q.y-8} className="probe-label">s</text>
            </>
          }}
        </Plot>
        <SignalChart title={response==='impulse'?'冲激响应 h(t)':'单位阶跃响应 y(t)'} caption="t<0 时因果响应为 0；自动纵轴范围" xMax={horizon} yMin={minY-margin} yMax={maxY+margin} xUnit="t / s" yUnit={response==='impulse'?'h(t)':'y(t)'} xTicks={4}>
          {point=><><path d={pathData(points,point)} className="signal-sum"/><circle cx={point({x:timeNow,y:timeFn(sys,timeNow)}).x} cy={point({x:timeNow,y:timeFn(sys,timeNow)}).y} r="5" className="lab-result-dot"/></>}
        </SignalChart>
        {stable?<SignalChart title="频率响应 |H(jω)|" caption="虚轴位于收敛域内，单位 rad/s" xMax={10} yMin={0} yMax={maxMagnitude} xUnit="ω / rad·s⁻¹" yUnit="幅值" xTicks={5}>
          {point=><><path d={pathData(frequencyPoints,point)} className="signal-sum"/>{freq&&<circle cx={point({x:omega,y:Math.hypot(freq.x,freq.y)}).x} cy={point({x:omega,y:Math.hypot(freq.x,freq.y)}).y} r="5" className="lab-result-dot"/>}</>}
        </SignalChart>:<section className="lab-concept no-frequency">
          <h2>虚轴不在因果收敛域中</h2><p>α ≥ 0。此时普通连续时间系统频率响应积分不收敛；不把代入 s=jω 的有理式误当作实际频率响应。</p>
          <p>{sys.alpha===0?'极点在虚轴，响应可能持续振荡或累积，不满足 BIBO 稳定。':'右半平面极点使响应增长，不满足 BIBO 稳定。'}</p>
        </section>}
        <section className="lab-concept laplace-readout">
          <h2>当前 s 探针</h2>
          <p className="lab-equation">{algebra(probe)}</p>
          <p>{inROC(sys,probe)?'在收敛域内：拉普拉斯积分收敛。':rational?'不在收敛域：即使形式有理式有限，因果积分也不收敛。':'探针位于极点或数值不可计算处，拉普拉斯积分不定义。'}</p>
          <p className="lab-equation">{transform?'H(s) = '+algebra(transform):'H(s) 的因果积分在此不定义'}</p>
          {freq&&<p>ω={fmt(omega)} rad/s，|H(jω)|={fmt(Math.hypot(freq.x,freq.y))}，相位 {angleText(freq)}。</p>}
        </section>
        <div className="probe-stats">
          <div><span>最右极点实部 α</span><strong>{fmt(sys.alpha)}</strong></div>
          <div><span>因果 ROC</span><strong>Re s &gt; {fmt(sys.alpha)}</strong></div>
          <div><span>BIBO 稳定性</span><strong>{stable?'稳定':'不稳定'}</strong></div>
        </div>
      </div>
      <aside className="lab-controls">
        <h2>选择系统</h2>
        <div className="lab-pills">{laplacePresets.map(p=><button key={p.id} onClick={()=>selectPreset(p.id)}>{p.label}</button>)}</div>
        <label className="lab-select">系统类型<select value={sys.kind} onChange={e=>patch({kind:e.target.value as LaplaceSystem['kind'],zero:null})}><option value="first">一阶单实极点</option><option value="pair">二阶共轭极点</option></select></label>
        <Range label="极点实部 α" value={sys.alpha} min={-2} max={1} step={.1} onChange={alpha=>patch({alpha})}/>
        {sys.kind==='pair'&&<>
          <Range label="极点虚部大小 β" value={sys.beta} min={.5} max={3} step={.1} onChange={beta=>patch({beta})}/>
          <label className="lab-check"><input type="checkbox" checked={sys.zero!==null} onChange={e=>patch({zero:e.target.checked?1:null})}/>引入实零点</label>
          {sys.zero!==null&&<Range label="实零点位置 z₀" value={sys.zero} min={-3} max={3} step={.1} onChange={zero=>patch({zero})}/>}
        </>}
        <Range label="增益 K" value={sys.gain} min={.25} max={2} step={.05} onChange={gain=>patch({gain})}/>
        <div className="lab-paired"><Range label="探针实部" value={probe.x} min={-4} max={4} step={.01} onChange={x=>setProbe({...probe,x})}/>
        <Range label="探针虚部" value={probe.y} min={-4} max={4} step={.01} onChange={y=>setProbe({...probe,y})}/></div>
        <div className="lab-pills"><button aria-pressed={response==='impulse'} onClick={()=>setResponse('impulse')}>冲激响应</button><button aria-pressed={response==='step'} onClick={()=>setResponse('step')}>阶跃响应</button></div>
        <Range label="观察时长" value={horizon} min={2} max={10} step={.5} unit=" s" onChange={h=>{setHorizon(h);setTime(Math.min(time,h))}}/>
        <Range label="时间探针" value={timeNow} min={0} max={horizon} step={.05} unit=" s" onChange={setTime}/>
        {stable&&<Range label="角频率探针" value={omega} min={0} max={10} step={.05} onChange={setOmega}/>}
        <div className={'lab-result'+(!stable?' lab-warning':'')}>
          <span>严格真分式因果系统</span><strong>{formula(sys)}</strong>
          <small>{sys.kind==='first'?'h(t)=K e^(αt)u(t)':sys.zero===null?'h(t)=K e^(αt) sin(βt)/β·u(t)':'h(t)=K e^(αt)[cos(βt)+(α−z₀)sin(βt)/β]u(t)'}</small>
          <small>t={fmt(timeNow)} s，{response==='impulse'?'h':'y'}={fmt(timeFn(sys,timeNow))}。</small>
        </div>
      </aside>
    </div>
    <section className="lab-concept"><h2>动手发现：为什么极点的位置重要？</h2>
      <p>先选择一阶系统，将 α 从负改到零、再改成正，观察阶跃响应与 ROC 的变化。再选共轭极点，调整 β 改变振荡速度；引入右半平面零点可改变阶跃初期方向而不改变因果 ROC 或 BIBO 稳定性。</p>
      <p className="lab-equation">H(s)=∫₀^∞ h(t)e⁻ˢᵗdt；因果 ROC 为最右极点右侧开半平面</p>
      <p>本实验只处理一阶单实极点和二阶非实共轭极点（β&gt;0）的严格真分式，因此没有冲激直通项或极零相消；不是任意有理系统的符号求解器。</p>
    </section>
  </main>
}
