import { useMemo, useState } from 'react'
import { SignalChart } from './SignalChart'
import ContinuousFourierLab from './ContinuousFourierLab'
import { Range, pathData } from './Plot'
import { aliasTone, amplitudeSpectrum, sampleRate, sampleSignal, signalValue, strongestPeaks } from './fourierMath'
import type { Tone, WindowKind } from './fourierMath'

const initialA: Tone = { frequency: 3, amplitude: 1, phase: 0 }
const initialB: Tone = { frequency: 8, amplitude: .6, phase: 0 }
const format = (n: number) => Number(n.toFixed(3)).toString()

function ToneControls({ name, tone, setTone }: { name: string; tone: Tone; setTone: (tone: Tone) => void }) {
  return <fieldset className={`tone-controls tone-${name.toLowerCase()}`}>
    <legend>正弦分量 {name}</legend>
    <Range label={`分量 ${name} 的频率`} value={tone.frequency} min={1} max={24} step={.25} unit=" Hz" onChange={frequency => setTone({ ...tone, frequency })} />
    <div className="lab-paired">
      <Range label={`分量 ${name} 的振幅`} value={tone.amplitude} min={0} max={1.5} step={.05} onChange={amplitude => setTone({ ...tone, amplitude })} />
      <Range label={`分量 ${name} 的相位`} value={tone.phase} min={0} max={360} step={5} unit="°" onChange={phase => setTone({ ...tone, phase })} />
    </div>
  </fieldset>
}

function SampledFourierLab() {
  const [a, setA] = useState(initialA)
  const [b, setB] = useState(initialB)
  const [duration, setDuration] = useState(1)
  const [rate, setRate] = useState(sampleRate)
  const [showAlias,setShowAlias] = useState(true)
  const [window, setWindow] = useState<WindowKind>('rectangular')
  const [components, setComponents] = useState(true)
  const samples = useMemo(() => sampleSignal(a, b, duration, rate), [a, b, duration, rate])
  const bins = useMemo(() => amplitudeSpectrum(samples, window, rate), [samples, window, rate])
  const peaks = strongestPeaks(bins)
  const spectrumLimit = Math.max(1, Math.ceil(Math.max(...bins.map(bin => bin.amplitude)) * 2 + .1) / 2)
  const signalLimit = Math.max(1, Math.ceil((a.amplitude + b.amplitude) * 2) / 2)
  const aliases = [aliasTone(a,rate),aliasTone(b,rate)]
  const aliasActive = [a,b].some((tone,i)=>tone.amplitude>0&&Math.abs(aliases[i].frequency)!==tone.frequency)
  const waveCount=Math.max(512,Math.ceil(duration*Math.max(a.frequency,b.frequency)*32))
  const waveform = Array.from({ length: waveCount+1 }, (_, i) => {
    const time = i / waveCount * duration
    const first = signalValue(a, time)
    const second = signalValue(b, time)
    return { time, first, second, total: first + second, alias:signalValue(aliases[0],time)+signalValue(aliases[1],time) }
  })
  const wavePath = (key: 'first' | 'second' | 'total' | 'alias', point: (z: { x: number; y: number }) => { x: number; y: number }) =>
    pathData(waveform.map(s => ({ x: s.time, y: s[key] })), point)

  function preset(kind: 'two' | 'close' | 'cancel' | 'leakage' | 'alias') {
    setDuration(1)
    setWindow('rectangular')
    setRate(kind==='alias'?16:sampleRate)
    if(kind==='alias') {setA({frequency:11,amplitude:1,phase:0});setB({...initialB,amplitude:0});setShowAlias(true)}
    else if (kind === 'close') {
      setA({ ...initialA, frequency: 6 })
      setB({ ...initialB, frequency: 6.5, amplitude: 1 })
    } else if (kind === 'cancel') {
      setA({ ...initialA, frequency: 5 })
      setB({ frequency: 5, amplitude: 1, phase: 180 })
    } else if (kind === 'leakage') {
      setA({ ...initialA, frequency: 4.5 })
      setB({ ...initialB, amplitude: 0 })
    } else {
      setA(initialA)
      setB(initialB)
    }
  }

  return <main className="experiment-page">
    <header className="lab-heading">
      <h1>傅里叶调音台 <span>从波形看见频率</span></h1>
      <p>混合两条连续正弦波，改变采样率并观察混叠、窗函数和频率分辨率。实线为真实连续表达式的密集采样绘图，散点为实际离散样本。</p>
    </header>
    <div className="lab-workspace">
      <div className="lab-graphs">
        <SignalChart title="时域波形" caption={`采样率 ${rate} Hz · ${samples.length} 个样本${samples.length>256?'（点较密，仅绘制连续曲线）':''}`} xMax={duration} yMin={-signalLimit} yMax={signalLimit} xUnit="时间 / s" yUnit="幅值" xTicks={4}>
          {point => <>
            {components && <path d={wavePath('first', point)} className="signal-a" />}
            {components && <path d={wavePath('second', point)} className="signal-b" />}
            <path d={wavePath('total', point)} className="signal-sum" />
            {showAlias&&aliasActive&&<path d={wavePath('alias',point)} className="signal-alias"/>}
            {samples.length <= 256 && samples.map((y, i) => {
              const p = point({ x: i / rate, y })
              return <circle key={i} cx={p.x} cy={p.y} r="1.7" className="signal-sample" />
            })}
          </>}
        </SignalChart>
        <SignalChart title="单边振幅谱" caption={`频点间隔 Δf = ${format(1 / duration)} Hz`} xMax={rate / 2} yMin={0} yMax={spectrumLimit} xUnit="频率 / Hz" yUnit="振幅" xTicks={4}>
          {point => bins.filter(bin => bin.amplitude > 1e-6).map(bin => {
            const end = point({ x: bin.frequency, y: bin.amplitude })
            const isPeak = peaks.includes(bin)
            return <g key={bin.frequency} className={isPeak ? 'signal-peak' : 'signal-stem'}>
              <line x1={end.x} x2={end.x} y1={point({ x: bin.frequency, y: 0 }).y} y2={end.y} />
              <circle cx={end.x} cy={end.y} r={isPeak ? 3.5 : 2} />
              <title>{format(bin.frequency)+" Hz · 振幅 "+format(bin.amplitude)}</title>
            </g>
          })}
        </SignalChart>
        <div className="signal-key">
          <label className="lab-check"><input type="checkbox" checked={components} onChange={e => setComponents(e.target.checked)} /> 显示分量 A、B</label>
          {components && <><span className="signal-key-a">虚线 A</span><span className="signal-key-b">点线 B</span></>}
          <span className="signal-key-sum">实线 A + B</span>
          {showAlias&&aliasActive&&<span className="signal-key-alias">紫线：同样本混叠波形</span>}
        </div>
        <section className="signal-peaks" aria-label="频谱峰值">
          <h2>频谱峰值</h2>
          {peaks.length === 0 ? <p>未检出振幅峰。可能是两分量静音／抵消，或某些相位的采样恰好落在零点；不能据此断言连续信号为零。</p> : <ul>
            {peaks.map(bin => <li key={bin.frequency}><strong>{format(bin.frequency)} Hz</strong><span>振幅 {format(bin.amplitude)}</span></li>)}
          </ul>}
        </section>
        <section className="signal-peaks" aria-label="真实与折叠频率">
          <h2>真实频率 → 采样折叠频率</h2>
          <ul>{[a,b].map((tone,i)=><li key={i}><strong>{i===0?'A':'B'}：{format(tone.frequency)} Hz → {format(Math.abs(aliases[i].frequency))} Hz</strong><span>{tone.amplitude===0?'静音':aliases[i].frequency<0?'镜像折叠（有符号频率为负）':tone.frequency>rate/2?'混叠':tone.frequency===rate/2?'奈奎斯特边界':'未折叠'}</span></li>)}</ul>
          <p>奈奎斯特频率 {format(rate/2)} Hz。若两分量折叠到同一频率，可能叠加或相消；实际峰值还取决于相位、振幅、窗与观察时长。</p>
        </section>
      </div>
      <aside className="lab-controls">
        <h2>混合信号</h2>
        <div className="lab-pills" aria-label="调音台预设">
          <button onClick={() => preset('two')}>两个频率</button>
          <button onClick={() => preset('close')}>接近的频率</button>
          <button onClick={() => preset('cancel')}>反相抵消</button>
          <button onClick={() => preset('leakage')}>频谱泄漏</button>
          <button onClick={()=>preset('alias')}>采样混叠</button>
        </div>
        <ToneControls name="A" tone={a} setTone={setA} />
        <ToneControls name="B" tone={b} setTone={setB} />
        <label className="lab-select">采样率<select value={rate} onChange={e=>setRate(Number(e.target.value))}>{[8,12,16,24,32,48,64,96,128].map(fs=><option key={fs} value={fs}>{fs} Hz</option>)}</select></label>
        <label className="lab-check"><input type="checkbox" checked={showAlias} onChange={e=>setShowAlias(e.target.checked)}/>显示同样本的混叠波形</label>
        <label className="lab-select">观察时长<select value={duration} onChange={e => setDuration(Number(e.target.value))}>
          <option value="0.5">0.5 秒</option><option value="1">1 秒</option><option value="2">2 秒</option><option value="4">4 秒</option>
        </select></label>
        <label className="lab-select">窗函数<select value={window} onChange={e => setWindow(e.target.value as WindowKind)}>
          <option value="rectangular">矩形窗</option><option value="hann">汉宁窗（Hann）</option>
        </select></label>
      </aside>
    </div>
    <section className="lab-concept">
      <h2>试试「频谱泄漏」与「采样混叠」</h2>
      <p>4.5 Hz 在 1 秒内恰好振动 4.5 次，落在频谱的两个频点之间，振幅就会散到附近频点。把观察时长改成 2 秒，4.5 Hz 正好对齐一个频点。切换汉宁窗可以压低远处的泄漏，但会让主峰变宽。也可以选「接近的频率」，比较 1 秒和 4 秒的频谱。选择混叠预设：11 Hz 信号以 16 Hz 采样，和有符号 −5 Hz 正弦产生完全相同的样本；提高采样率至 32 Hz 就能区分。</p>
      <p className="lab-equation">频点间隔 Δf = 采样率 / 样本数 = 1 / 观察时长</p>
    </section>
  </main>
}


export default function FourierLab() {
  const [mode,setMode]=useState<'sampled'|'continuous'>('sampled')
  const [visited,setVisited]=useState(false)
  return <div>
    <div className="experiment-page signal-mode-bar"><div className="lab-pills" aria-label="傅里叶实验类型">
      <button aria-pressed={mode==='sampled'} onClick={()=>setMode('sampled')}>采样与离散频谱</button>
      <button aria-pressed={mode==='continuous'} onClick={()=>{setMode('continuous');setVisited(true)}}>连续变换与卷积</button>
    </div></div>
    <div hidden={mode!=='sampled'} className="lab-view"><SampledFourierLab/></div>
    {visited&&<div hidden={mode!=='continuous'} className="lab-view"><ContinuousFourierLab/></div>}
  </div>
}
