import type { Complex } from '../math.ts'
import { multiply } from '../math.ts'
import { divide, add, subtract } from './complexOps.ts'

/** Strictly proper causal rational transfer functions; no pole-zero cancellation. */
export type LaplaceSystem = { kind:'first' | 'pair'; alpha:number; beta:number; gain:number; zero:number | null }

export const laplacePresets: {id:string;label:string;system:LaplaceSystem}[] = [
  {id:'first',label:'稳定一阶',system:{kind:'first',alpha:-1,beta:1,gain:1,zero:null}},
  {id:'integrator',label:'积分器',system:{kind:'first',alpha:0,beta:1,gain:1,zero:null}},
  {id:'unstable',label:'不稳定一阶',system:{kind:'first',alpha:.5,beta:1,gain:1,zero:null}},
  {id:'damped',label:'稳定振荡',system:{kind:'pair',alpha:-.6,beta:2,gain:1,zero:null}},
  {id:'undamped',label:'无阻尼振荡',system:{kind:'pair',alpha:0,beta:2,gain:1,zero:null}},
  {id:'nonminimum',label:'右半平面零点',system:{kind:'pair',alpha:-.7,beta:1.6,gain:1,zero:1}},
]
export function systemPoles(sys:LaplaceSystem):Complex[] {
  return sys.kind==='first'?[{x:sys.alpha,y:0}]:[{x:sys.alpha,y:sys.beta},{x:sys.alpha,y:-sys.beta}]
}
export function systemZeros(sys:LaplaceSystem):Complex[] {
  return sys.kind==='pair' && sys.zero!==null?[{x:sys.zero,y:0}]:[]
}
export function inROC(sys:LaplaceSystem,s:Complex) {
  return s.x>sys.alpha
}
export function isStable(sys:LaplaceSystem) {
  return sys.alpha<0
}
/** Algebraic rational expression, which is not the causal Laplace integral outside the ROC. */
export function rationalValue(sys:LaplaceSystem,s:Complex):Complex | null {
  const shifted=subtract(s,{x:sys.alpha,y:0})
  if(sys.kind==='first')return divide({x:sys.gain,y:0},shifted)
  const denominator=add(multiply(shifted,shifted),{x:sys.beta**2,y:0})
  const numerator=sys.zero===null?{x:sys.gain,y:0}:{x:sys.gain*(s.x-sys.zero),y:sys.gain*s.y}
  return divide(numerator,denominator)
}
export function causalLaplace(sys:LaplaceSystem,s:Complex):Complex | null {
  return inROC(sys,s)?rationalValue(sys,s):null
}
export function frequencyResponse(sys:LaplaceSystem,omega:number):Complex | null {
  // Ordinary continuous-time LTI frequency response only if the imaginary axis is in ROC.
  return causalLaplace(sys,{x:0,y:omega})
}
export function impulse(sys:LaplaceSystem,t:number) {
  if(t<0)return 0
  const exponential=Math.exp(sys.alpha*t)
  if(sys.kind==='first')return sys.gain*exponential
  const sin=Math.sin(sys.beta*t)/sys.beta
  if(sys.zero===null)return sys.gain*exponential*sin
  return sys.gain*exponential*(Math.cos(sys.beta*t)+(sys.alpha-sys.zero)*sin)
}
export function stepResponse(sys:LaplaceSystem,t:number) {
  if(t<=0)return 0
  const a=sys.alpha
  if(sys.kind==='first')return sys.gain*(a===0?t:Math.expm1(a*t)/a)
  const b=sys.beta
  const p=a*a+b*b
  const exponential=Math.exp(a*t)
  const sin=Math.sin(b*t),cos=Math.cos(b*t)
  // Write 1−e^(at)cos(bt) using sin(bt/2)^2 and expm1(at) to avoid cancellation.
  const oneMinusExpCos=2*Math.sin(b*t/2)**2-Math.expm1(a*t)*cos
  const sineIntegral=(exponential*a*sin+b*oneMinusExpCos)/(b*p)
  if(sys.zero===null)return sys.gain*sineIntegral
  const cosineIntegral=(-a*oneMinusExpCos+exponential*b*sin)/p
  return sys.gain*(cosineIntegral+(a-sys.zero)*sineIntegral)
}
