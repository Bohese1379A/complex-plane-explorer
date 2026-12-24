import { useState } from 'react'
import { SignalChart } from './SignalChart'
import { Range, pathData } from './Plot'
import { convolutionSpectrum, overlapWidth, rectangleConvolution, rectangleTransform } from './continuousMath'

const fmt=(n:number)=>Number(n.toFixed(4)).toString()
const samples=(min:number,max:number,fn:(x:number)=>number)=>Array.from({length:401},(_,i)=>{const x=min+(max-min)*i/400;return {x,y:fn(x)}})
const rect=(center:number,width:number,height:number,bound:number)=>[
  {x:-bound,y:0},{x:center-width/2,y:0},{x:center-width/2,y:height},
  {x:center+width/2,y:height},{x:center+width/2,y:0},{x:bound,y:0},
]

export default function ContinuousFourierLab(){
  const [mode,setMode]=useState<'pulse'|'convolution'>('pulse')
  const [widthA,setWidthA]=useState(2)
  const [widthB,setWidthB]=useState(1)
  const [a,setA]=useState(1)
  const [b,setB]=useState(1)
  const [shift,setShift]=useState(.8)
  const [freq,setFreq]=useState(.25)
  const maxFreq=5
  const bound=mode==='pulse'?4:6
  const area=overlapWidth(widthA,widthB,shift)
  const value=rectangleConvolution(a,widthA,b,widthB,shift)
  const firstSpectrum=(f:number)=>rectangleTransform(a,widthA,f)
  const convSpectrum=(f:number)=>convolutionSpectrum(a,widthA,b,widthB,f)
  const spectrum=mode==='pulse'?firstSpectrum:convSpectrum
  const specExtent=Math.max(1,a*widthA*(mode==='convolution'?b*widthB:1))*1.1
  const left=Math.max(-widthA/2,shift-widthB/2)
  const right=Math.min(widthA/2,shift+widthB/2)
  return <main className="experiment-page">
    <header className="lab-heading"><h1>连续傅里叶变换 <span>从矩形到 sinc，从重叠到卷积</span></h1>
      <p>本实验使用连续变换约定 X(f)=∫x(t)e⁻ⁱ²πᶠᵗdt，不用离散 FFT 冒充连续变换。拖动脉冲宽度和位移，观察解析公式与图形同步变化。</p>
    </header>
    <div className="lab-workspace">
      <div className="lab-graphs">
        {mode==='pulse'?<SignalChart title="连续矩形脉冲 x(t)" caption="宽度 T，高度 A" xMin={-bound} xMax={bound} yMin={-.1} yMax={Math.max(1,a)*1.15} xUnit="t / s" yUnit="x(t)" xTicks={4}>
          {point=><path className="signal-sum" d={pathData(rect(0,widthA,a,bound),point)}/>}
        </SignalChart>:<SignalChart title="滑动重叠" caption="蓝：x(τ)，橙：h(t−τ)，阴影是重叠区" xMin={-bound} xMax={bound} yMin={-.1} yMax={Math.max(1,a,b)*1.2} xUnit="τ / s" yUnit="幅值" xTicks={4}>
          {point=><>
            {area>0&&<rect className="convolution-overlap" x={point({x:left,y:0}).x} width={point({x:right,y:0}).x-point({x:left,y:0}).x} y={point({x:0,y:Math.min(a,b)}).y} height={point({x:0,y:0}).y-point({x:0,y:Math.min(a,b)}).y}/>}
            <path className="signal-a" d={pathData(rect(0,widthA,a,bound),point)}/>
            <path className="signal-b" d={pathData(rect(shift,widthB,b,bound),point)}/>
          </>}
        </SignalChart>}
        {mode==='convolution'&&<SignalChart title="卷积 x*h 的时域结果" caption="绿色标出当前位移 t 与积累面积" xMin={-6} xMax={6} yMin={-.1} yMax={Math.max(1,a*b*Math.min(widthA,widthB))*1.2} xUnit="t / s" yUnit="(x*h)(t)" xTicks={4}>
          {point=><><path className="signal-sum" d={pathData(samples(-6,6,t=>rectangleConvolution(a,widthA,b,widthB,t)),point)}/><circle className="lab-result-dot" cx={point({x:shift,y:value}).x} cy={point({x:shift,y:value}).y} r="5"/></>}
        </SignalChart>}
        <SignalChart title={mode==='pulse'?'连续频谱 X(f)':'时域卷积 ⇔ 频域相乘'} caption={mode==='pulse'?'解析实谱（含符号，不是振幅绝对值）':'X(f)H(f)，与卷积结果对应'} xMin={-maxFreq} xMax={maxFreq} yMin={-specExtent} yMax={specExtent} xUnit="f / Hz" yUnit="实部" xTicks={4}>
          {point=><><path className="signal-sum" d={pathData(samples(-maxFreq,maxFreq,spectrum),point)}/><circle className="lab-result-dot" cx={point({x:freq,y:spectrum(freq)}).x} cy={point({x:freq,y:spectrum(freq)}).y} r="5"/></>}
        </SignalChart>
        <div className="probe-stats">
          <div><span>{mode==='pulse'?'脉冲面积 X(0)':'重叠宽度'}</span><strong>{fmt(mode==='pulse'?a*widthA:area)}</strong></div>
          <div><span>{mode==='pulse'?'第一对零点':'卷积数值 (x*h)(t)'}</span><strong>{mode==='pulse'?'±'+fmt(1/widthA)+' Hz':fmt(value)}</strong></div>
          <div><span>f={fmt(freq)} Hz 处的实谱</span><strong>{fmt(spectrum(freq))}</strong></div>
        </div>
      </div>
      <aside className="lab-controls">
        <h2>连续变换实验</h2>
        <div className="lab-pills"><button aria-pressed={mode==='pulse'} onClick={()=>setMode('pulse')}>矩形脉冲</button><button aria-pressed={mode==='convolution'} onClick={()=>setMode('convolution')}>矩形卷积</button></div>
        <Range label="脉冲宽度 T₁" value={widthA} min={.5} max={4} step={.1} unit=" s" onChange={setWidthA}/>
        <Range label="脉冲幅值 A" value={a} min={.25} max={2} step={.05} onChange={setA}/>
        {mode==='convolution'&&<>
          <Range label="脉冲宽度 T₂" value={widthB} min={.5} max={4} step={.1} unit=" s" onChange={setWidthB}/>
          <Range label="第二幅值 B" value={b} min={.25} max={2} step={.05} onChange={setB}/>
          <Range label="滑动位移 t" value={shift} min={-4} max={4} step={.05} unit=" s" onChange={setShift}/>
          <button type="button" onClick={()=>{setWidthA(2);setWidthB(2);setShift(0);setA(1);setB(1)}}>等宽脉冲（卷积为三角形）</button>
        </>}
        <Range label="频谱探针" value={freq} min={-5} max={5} step={.05} unit=" Hz" onChange={setFreq}/>
        <div className="lab-result">
          <strong>{mode==='pulse'?'X(f) = AT·sinc(fT)':'(x*h)(t) = AB × 重叠宽度'}</strong>
          <small>{mode==='pulse'?'sinc(x)=sin(πx)/(πx)，sinc(0)=1。':'Y(f) = X(f)H(f) = AB T₁T₂ sinc(fT₁)sinc(fT₂)。'}</small>
        </div>
      </aside>
    </div>
    <section className="lab-concept"><h2>动手发现</h2>
      <p>增大矩形宽度，连续频谱主瓣会变窄而零点靠近原点。切换卷积，拖动 t 观察脉冲重叠长度从零增加再减少；等宽时得到三角形，不等宽时得到梯形。时域卷积与频域相乘是同一个数学规律在两个域的表达。</p>
    </section>
  </main>
}
