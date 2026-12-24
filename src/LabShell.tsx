import { useEffect, useState } from 'react'
import App from './App'
import ContourLab from './labs/ContourLab'
import DerivativeLab from './labs/DerivativeLab'
import FourierLab from './labs/FourierLab'
import MappingLab from './labs/MappingLab'
import SeriesLab from './labs/SeriesLab'
import LaplaceLab from './labs/LaplaceLab'
import './labs/labs.css'

const tabs = [
  { id: 'multiply', label: '复数乘法' },
  { id: 'mapping', label: '复变映射' },
  { id: 'derivative', label: '复导数探针' },
  { id: 'series', label: '级数收敛' },
  { id: 'contour', label: '奇点与留数' },
  { id: 'fourier', label: '傅里叶变换' },
  { id: 'laplace', label: '拉普拉斯与极零点' },
] as const

type LabId = (typeof tabs)[number]['id']
function activeLab(): LabId {
  const id = window.location.hash.slice(1)
  return tabs.find(tab => tab.id === id)?.id ?? 'multiply'
}

export default function LabShell() {
  const [lab, setLab] = useState(activeLab)
  const [visited, setVisited] = useState<LabId[]>(() => [activeLab()])
  useEffect(() => {
    const update = () => {
      const next = activeLab()
      setLab(next)
      setVisited(old => old.includes(next) ? old : [...old, next])
      if (tabs.some(tab => `#${tab.id}` === window.location.hash)) {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return <>
    <nav className="lab-nav" aria-label="实验室导航">
      <span className="lab-nav-name">复变函数交互实验室</span>
      {tabs.map(tab => <a key={tab.id} href={`#${tab.id}`} aria-current={tab.id === lab ? 'page' : undefined}>{tab.label}</a>)}
    </nav>
    {visited.includes('mapping') && <div hidden={lab !== 'mapping'} className="lab-view"><MappingLab /></div>}
    {visited.includes('series') && <div hidden={lab !== 'series'} className="lab-view"><SeriesLab /></div>}
    {visited.includes('contour') && <div hidden={lab !== 'contour'} className="lab-view"><ContourLab /></div>}
    {visited.includes('derivative') && <div hidden={lab !== 'derivative'} className="lab-view"><DerivativeLab /></div>}
    {visited.includes('fourier') && <div hidden={lab !== 'fourier'} className="lab-view"><FourierLab /></div>}
    {visited.includes('laplace') && <div hidden={lab !== 'laplace'} className="lab-view"><LaplaceLab /></div>}
    {visited.includes('multiply') && <div hidden={lab !== 'multiply'} className="lab-view"><App /></div>}
  </>
}
