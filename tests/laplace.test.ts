import { test } from 'node:test'
import assert from 'node:assert/strict'
import { causalLaplace, frequencyResponse, impulse, inROC, isStable, rationalValue, stepResponse, systemPoles, systemZeros } from '../src/labs/laplaceMath.ts'
import type { LaplaceSystem } from '../src/labs/laplaceMath.ts'
const first:LaplaceSystem={kind:'first',alpha:-1,beta:1,gain:2,zero:null}
const pair:LaplaceSystem={kind:'pair',alpha:-.6,beta:2,gain:1.3,zero:null}
const close=(a:number,b:number,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`)
test('causal first-order system obeys exact exponential, integral and pole/ROC',()=>{
  close(impulse(first,3),2*Math.exp(-3))
  close(stepResponse(first,3),2*(1-Math.exp(-3)))
  close(impulse(first,-1),0);close(stepResponse(first,0),0)
  assert.deepEqual(systemPoles(first),[{x:-1,y:0}]);assert.deepEqual(systemZeros(first),[])
  assert.equal(inROC(first,{x:-1,y:0}),false)
  assert.equal(causalLaplace(first,{x:-2,y:1}),null)
  assert.ok(rationalValue(first,{x:-2,y:1}))
  assert.equal(isStable(first),true)
  const atDC=frequencyResponse(first,0)!
  close(atDC.x,2);close(atDC.y,0)
})
test('integrator and unstable causal systems must not advertise ordinary frequency response',()=>{
  const integrator={...first,alpha:0}
  close(impulse(integrator,2),2);close(stepResponse(integrator,2),4)
  for(const sys of [integrator,{...first,alpha:.3},{...pair,alpha:0}]){
    assert.equal(isStable(sys),false);assert.equal(frequencyResponse(sys,1),null)
    assert.equal(inROC(sys,{x:0,y:1}),false)
  }
})
test('second-order system places conjugate poles and real zero, analytic time response agrees with step derivative',()=>{
  const withZero={...pair,zero:1}
  assert.deepEqual(systemPoles(pair),[{x:-.6,y:2},{x:-.6,y:-2}])
  assert.deepEqual(systemZeros(withZero),[{x:1,y:0}])
  close(impulse(pair,0),0);close(impulse(withZero,0),withZero.gain)
  for(const sys of [pair,withZero,{...pair,alpha:0,zero:-.5}]){
    for(const t of [.1,.6,1.5,3]){
      const h=1e-5
      close((stepResponse(sys,t+h)-stepResponse(sys,t-h))/(2*h),impulse(sys,t),1e-7)
    }
  }
  const zeroValue=rationalValue(withZero,{x:1,y:0})!
  close(zeroValue.x,0);close(zeroValue.y,0)
})
test('stable systems tend toward DC gain after unit step; right-half zero changes sign of DC gain',()=>{
  for(const sys of [pair,{...pair,zero:1},{...pair,zero:-2},first]){
    const dc=frequencyResponse(sys,0)!
    close(stepResponse(sys,100),dc.x,1e-7)
  }
})
test('Laplace integral matches rational transfer function for chosen convergent complex s',()=>{
  for(const sys of [first,pair,{...pair,zero:1},{...pair,alpha:.2,zero:-1}]){
    const s={x:1.1,y:1.3};const expected=causalLaplace(sys,s)!
    let re=0,im=0
    const dt=.0005
    for(let t=dt/2;t<30;t+=dt){
      const v=impulse(sys,t)*Math.exp(-s.x*t)*dt
      re+=v*Math.cos(s.y*t);im-=v*Math.sin(s.y*t)
    }
    close(re,expected.x,2e-7);close(im,expected.y,2e-7)
  }
})
