import { useId } from 'react'
import type { ReactNode } from 'react'
const format = (n:number) => Number(n.toFixed(3)).toString()

export function SignalChart({ title, caption, xMin = 0, xMax, yMin, yMax, xUnit, yUnit, xTicks, children }: {
  title: string
  caption: string
  xMin?: number
  xMax: number
  yMin: number
  yMax: number
  xUnit: string
  yUnit: string
  xTicks: number
  children: (point: (p: { x: number; y: number }) => { x: number; y: number }) => ReactNode
}) {
  const id = useId()
  const left = 47, right = 459, top = 24, bottom = 229
  const point = (p: { x: number; y: number }) => ({
    x: left + (p.x - xMin) / (xMax - xMin) * (right - left),
    y: bottom - (p.y - yMin) / (yMax - yMin) * (bottom - top),
  })
  const xValues = Array.from({ length: xTicks + 1 }, (_, i) => xMin + i / xTicks * (xMax - xMin))
  const yValues = Array.from({ length: 5 }, (_, i) => yMin + i / 4 * (yMax - yMin))
  return <figure className="lab-chart">
    <figcaption><strong>{title}</strong><span>{caption}</span></figcaption>
    <svg role="img" aria-label={title} viewBox="0 0 480 270">
      {xValues.map(x => <g key={x}>
        <line className="signal-grid" x1={point({ x, y: 0 }).x} x2={point({ x, y: 0 }).x} y1={top} y2={bottom} />
        <text x={point({ x, y: 0 }).x} y={bottom + 18} textAnchor="middle" className="lab-tick">{format(x)}</text>
      </g>)}
      {yValues.map(y => <g key={y}>
        <line className={y === 0 ? 'signal-axis' : 'signal-grid'} x1={left} x2={right} y1={point({ x: 0, y }).y} y2={point({ x: 0, y }).y} />
        <text x={left - 7} y={point({ x: 0, y }).y + 4} textAnchor="end" className="lab-tick">{format(y)}</text>
      </g>)}
      {yMin<0&&yMax>0&&!yValues.some(y=>y===0)&&<line className="signal-axis" x1={left} x2={right} y1={point({x:0,y:0}).y} y2={point({x:0,y:0}).y}/>}
      {xMin<0&&xMax>0&&<line className="signal-axis" x1={point({x:0,y:0}).x} x2={point({x:0,y:0}).x} y1={top} y2={bottom}/>}
      <text className="lab-tick" x={left} y={16}>{yUnit}</text>
      <text className="lab-tick" x={right} y={263} textAnchor="end">{xUnit}</text>
      <defs><clipPath id={id}><rect x={left} y={top} width={right-left} height={bottom-top}/></clipPath></defs>
      <g clipPath={`url(#${id})`}>{children(point)}</g>
    </svg>
  </figure>
}

