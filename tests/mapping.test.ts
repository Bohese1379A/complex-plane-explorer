import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateMapping, mappedSegments, mappingDerivative } from '../src/labs/mappingMath.ts'
import type { Complex } from '../src/math.ts'
const close = (actual: Complex | null, expected: Complex, tol=1e-8) => {
  assert.ok(actual)
  assert.ok(Math.hypot(actual.x-expected.x,actual.y-expected.y)<tol, JSON.stringify(actual))
}

test('mapping presets agree with known values and exclude poles',()=>{
  close(evaluateMapping('square',{x:1,y:2}),{x:-3,y:4})
  close(evaluateMapping('inverse',{x:1,y:1}),{x:.5,y:-.5})
  close(evaluateMapping('exp',{x:0,y:Math.PI}),{x:-1,y:0})
  close(evaluateMapping('mobius',{x:1,y:0}),{x:0,y:0})
  close(evaluateMapping('log',{x:0,y:1}),{x:0,y:Math.PI/2})
  close(evaluateMapping('conjugate',{x:1,y:2}),{x:1,y:-2})
  for (const kind of ['inverse','log'] as const) assert.equal(evaluateMapping(kind,{x:0,y:0}),null)
  assert.equal(evaluateMapping('mobius',{x:-1,y:0}),null)
})
test('derivative at critical point, poles, and antiholomorphic mapping is identified',()=>{
  close(mappingDerivative('square',{x:0,y:0}),{x:0,y:0})
  close(mappingDerivative('square',{x:1,y:2}),{x:2,y:4})
  close(mappingDerivative('inverse',{x:0,y:1}),{x:1,y:0})
  close(mappingDerivative('mobius',{x:0,y:0}),{x:2,y:0})
  close(mappingDerivative('log',{x:1,y:0}),{x:1,y:0})
  assert.equal(mappingDerivative('conjugate',{x:1,y:0}),null)
  assert.equal(mappingDerivative('mobius',{x:-1,y:0}),null)
})
test('analytic principal logarithm excludes its cut and does not draw across it',()=>{
  assert.equal(evaluateMapping('log',{x:-1,y:0}),null)
  const top=evaluateMapping('log',{x:-1,y:.000001})!
  const bottom=evaluateMapping('log',{x:-1,y:-.000001})!
  assert.ok(top.y>3.14&&bottom.y< -3.14)
  const pieces=mappedSegments('log',[{x:-1,y:-.2},{x:-1,y:-.1},{x:-1,y:.1},{x:-1,y:.2}],5)
  assert.equal(pieces.length,2)
  assert.ok(pieces[0].every(z=>z.y<0))
  assert.ok(pieces[1].every(z=>z.y>0))
})
test('inversion splits sampled line crossing pole even between samples',()=>{
  const pieces=mappedSegments('inverse',[-1,-.5,.5,1].map(x=>({x,y:0})),10)
  assert.equal(pieces.length,2)
  assert.ok(pieces[0].every(z=>z.x<0))
  assert.ok(pieces[1].every(z=>z.x>0))
})
