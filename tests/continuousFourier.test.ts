import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sinc, rectangleTransform, overlapWidth, rectangleConvolution, convolutionSpectrum } from '../src/labs/continuousMath.ts'
const close=(a:number,b:number,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`)
test('rectangular pulse transform has correct area, symmetry and zero locations',()=>{
  close(sinc(0),1)
  close(rectangleTransform(1.5,2,0),3)
  for(const f of [.5,1,1.5])close(rectangleTransform(1.5,2,f),0)
  close(rectangleTransform(2,1,.25),rectangleTransform(2,1,-.25))
})
test('rectangle convolution makes triangle for equal widths and trapezoid for unequal widths',()=>{
  close(overlapWidth(2,2,0),2)
  close(overlapWidth(2,2,1),1)
  close(overlapWidth(2,2,2),0)
  close(overlapWidth(3,1,0),1)
  close(overlapWidth(3,1,.8),1)
  close(overlapWidth(3,1,1.5),.5)
  close(rectangleConvolution(2,3,3,1,-1.5),3)
})
test('analytic convolution spectrum matches numerical Fourier integral of overlap function',()=>{
  const a=1.5,b=.75,w1=2,w2=1.5
  for(const f of [0,.2,.5,.75]){
    let sum=0
    const step=.0005
    for(let t=-2;t<2;t+=step)sum+=rectangleConvolution(a,w1,b,w2,t+.5*step)*Math.cos(2*Math.PI*f*(t+.5*step))*step
    close(sum,convolutionSpectrum(a,w1,b,w2,f),1e-6)
  }
})
