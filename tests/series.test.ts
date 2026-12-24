import { test } from 'node:test'
import assert from 'node:assert/strict'
import { convergenceRegions, exactValue, expansions, seriesAt, seriesExamples } from '../src/labs/seriesMath.ts'
import type { Complex } from '../src/math.ts'
const origin={x:0,y:0}
const close=(a:Complex,b:Complex,tol=1e-7)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<tol,JSON.stringify({a,b}))
const [two,single,symmetric]=seriesExamples

test('regular expansion center has Taylor disk, exterior Laurent annulus, and exact center value',()=>{
  const regions=convergenceRegions(single.terms,origin)
  assert.deepEqual(regions,[{inner:0,outer:1,includesCenter:true,taylor:true},{inner:1,outer:Infinity,includesCenter:false,taylor:false}])
  const atCenter=seriesAt(single.terms,origin,regions[0],origin,4)
  assert.equal(atCenter.status,'ok')
  close(atCenter.partials!.at(-1)!,{x:-1,y:0})
  const inside=seriesAt(single.terms,origin,regions[0],{x:.25,y:.25},30)
  close(inside.partials!.at(-1)!,inside.exact!)
  const outside=seriesAt(single.terms,origin,regions[1],{x:3,y:1},30)
  close(outside.partials!.at(-1)!,outside.exact!)
})
test('center pole yields two Laurent annuli; negative and positive series sum correctly',()=>{
  const regions=convergenceRegions(two.terms,origin)
  assert.deepEqual(regions,[{inner:0,outer:2,includesCenter:false,taylor:false},{inner:2,outer:Infinity,includesCenter:false,taylor:false}])
  assert.deepEqual(expansions(two.terms,origin,regions[0]).map(e=>e.kind),['principal','regular'])
  assert.deepEqual(expansions(two.terms,origin,regions[1]).map(e=>e.kind),['principal','principal'])
  for(const [i,point] of [{x:.5,y:.4},{x:4,y:.8}].entries()){
    const result=seriesAt(two.terms,origin,regions[i],point,40)
    assert.equal(result.status,'ok')
    close(result.partials!.at(-1)!,result.exact!)
  }
})
test('equal pole distances produce a single boundary; selecting wrong region does not evaluate',()=>{
  const [inner,outer,...rest]=convergenceRegions(symmetric.terms,origin)
  assert.equal(rest.length,0);assert.equal(inner.outer,1);assert.equal(outer.inner,1)
  assert.equal(seriesAt(symmetric.terms,origin,inner,{x:2,y:0},20).status,'outside')
  assert.equal(seriesAt(symmetric.terms,origin,outer,{x:0,y:.5},20).status,'outside')
  assert.equal(seriesAt(symmetric.terms,origin,inner,{x:0,y:1},20).status,'boundary')
  assert.equal(seriesAt(symmetric.terms,origin,inner,{x:1,y:0},20).status,'pole')
  assert.equal(seriesAt(symmetric.terms,origin,inner,{x:.9999999999,y:0},20).status,'boundary')
  assert.equal(exactValue(symmetric.terms,{x:-1,y:0}),null)
})
test('moving center creates middle Laurent annulus and geometric sums work for complex center',()=>{
  const c={x:.5,y:.5}
  const regs=convergenceRegions(two.terms,c)
  assert.equal(regs.length,3)
  assert.equal(regs[0].taylor,true)
  assert.equal(regs[1].taylor,false)
  assert.deepEqual(expansions(two.terms,c,regs[1]).map(e=>e.kind),['principal','regular'])
  const result=seriesAt(two.terms,c,regs[1],{x:1.5,y:.5},60)
  assert.equal(result.status,'ok')
  close(result.partials!.at(-1)!,result.exact!)
})
test('increasing truncation reduces error for geometric example',()=>{
  const [region]=convergenceRegions(single.terms,origin)
  const point={x:.8,y:0}
  const a=seriesAt(single.terms,origin,region,point,4)
  const b=seriesAt(single.terms,origin,region,point,20)
  assert.ok(Math.abs(b.exact!.x-b.partials!.at(-1)!.x)<Math.abs(a.exact!.x-a.partials!.at(-1)!.x))
})
