import {JSDOM,VirtualConsole} from 'jsdom'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const html=fs.readFileSync(new URL('../dist/complex-plane-explorer-offline.html',import.meta.url),'utf8')
const errors=[]
const vc=new VirtualConsole()
vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));vc.on('warn',(...args)=>errors.push(args.join(' ')))
const dom=new JSDOM(html,{url:'file:///C:/Users/example/complex-lab.html',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:vc})
const w=dom.window
assert.equal(w.document.querySelectorAll('script[src], link[rel=stylesheet], link[rel=modulepreload]').length,0)
const script=w.document.querySelector('script[type=module]').textContent
assert.ok(script.length>10000)
w.fetch=()=>{throw new Error('Unexpected external fetch in offline app')}
w.scrollTo=()=>{}
w.DOMPoint=class {constructor(x,y){this.x=x;this.y=y}matrixTransform(){return this}}
w.SVGElement.prototype.getScreenCTM=()=>({inverse:()=>({})})
const captured=new WeakMap()
w.SVGElement.prototype.setPointerCapture=function(i){captured.set(this,i)}
w.SVGElement.prototype.hasPointerCapture=function(i){return captured.get(this)===i}
w.SVGElement.prototype.releasePointerCapture=function(){captured.delete(this)}
// Only evaluate our own production bundle. No third-party script or network access.
w.eval(script)
const d=w.document
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const waitFor=async(fn,label)=>{for(let i=0;i<80;i++){const x=fn();if(x)return x;await delay(30)}throw new Error('Timed out: '+label)}
const visible=e=>!e.closest('[hidden]')
const find=(sel,pred=e=>true)=>[...d.querySelectorAll(sel)].find(e=>visible(e)&&pred(e))
const text=()=>[...d.querySelectorAll('.experiment-page')].filter(visible).map(e=>e.textContent).join(' ')
const title=()=>find('h1')?.textContent
async function nav(hash,titleString){
 const a=[...d.querySelectorAll('nav.lab-nav a')].find(e=>e.getAttribute('href')==='#'+hash)
 assert.ok(a,hash)
 a.click()
 await waitFor(()=>title()?.includes(titleString),hash+' navigation')
}
async function button(label){
 const b=find('button',e=>e.textContent.trim()===label)
 assert.ok(b,'Missing button '+label);b.click();await delay(60)
}
async function setRange(label,value){
 const e=find('input[type=range]',e=>e.getAttribute('aria-label')===label)
 assert.ok(e,'Missing range '+label)
 const set=Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set
 set.call(e,String(value))
 e.dispatchEvent(new w.Event('input',{bubbles:true}))
 e.dispatchEvent(new w.Event('change',{bubbles:true}))
 await delay(70)
}
async function setSelect(label,value){
 const el=find('select',e=>e.closest('label')?.textContent.startsWith(label))
 assert.ok(el,'Missing select '+label)
 el.value=String(value);el.dispatchEvent(new w.Event('change',{bubbles:true}));await delay(60)
}
async function check(label,checked=true){
 const e=find('input[type=checkbox]',e=>e.closest('label')?.textContent.includes(label))
 assert.ok(e,'Missing checkbox '+label)
 if(e.checked!==checked)e.click()
 await delay(60)
}
function pointer(target,type,x,y,id=1){
 const e=new w.MouseEvent(type,{bubbles:true,button:0,clientX:x,clientY:y})
 Object.defineProperties(e,{pointerId:{value:id},isPrimary:{value:true},pointerType:{value:'mouse'}})
 target.dispatchEvent(e)
}
async function dragSvg(title,targetSel,from,to){
 const svg=find('svg',e=>e.getAttribute('aria-label')===title)
 assert.ok(svg,'Missing '+title)
 const target=targetSel?svg.querySelector(targetSel):svg
 assert.ok(target,'Missing drag target '+targetSel)
 pointer(target,'pointerdown',from.x,from.y)
 pointer(svg,'pointermove',to.x,to.y)
 pointer(svg,'pointerup',to.x,to.y)
 await delay(80)
}
await waitFor(()=>title()?.includes('一次乘法'),'initial multiplication')
console.log('Initial multiply loads from actual self-contained offline artifact.')
await nav('mapping','复变映射')
await dragSvg('原平面 z',null,{x:220,y:157},{x:220,y:157})
assert.match(text(),/临界点/)
await button('Log z')
assert.match(text(),/不在定义域/)
console.log('Mapping pointer event -> critical point -> Log singularity')
await nav('derivative','复导数探针')
await button('模平方 |z|²')
assert.match(text(),/极限依赖方向/)
await button('将 z₀ 置于原点')
assert.match(text(),/仅在原点复可导/)
assert.match(text(),/不解析/)
await button('缩小 10 倍')
assert.match(text(),/当前差商到极限的距离/)
console.log('Derivative |z|² at nonzero point and origin; shrink h')
await nav('series','级数收敛')
await setSelect('选择展开区域',1)
assert.match(text(),/不在选定区域内/)
await button('1/(z−1)')
assert.match(text(),/Taylor/)
const unit=132/7.25
await dragSvg('收敛区域','[data-series-handle=center]',{x:220,y:157},{x:220+unit,y:157})
assert.match(text(),/Laurent/)
await setRange('z 实部',1);await setRange('z 虚部',0)
assert.match(text(),/恰在极点/)
console.log('Series region changes, draggable center and singular evaluation')
await nav('contour','奇点与留数')
await button('圈住两个极点')
await check('开启预测模式')
assert.match(text(),/填写预测并验证/)
assert.equal(find('.lab-reference-trail'),undefined)
await button('验证预测')
assert.match(text(),/预测正确/)
await button('碰到极点')
await check('积分未定义')
await button('验证预测')
assert.match(text(),/预测正确/)
await check('开启预测模式',false)
await button('圈住原点')
await setRange('r1 虚部',2)
assert.match(text(),/1 \+ 2i/)
await setRange('圆心实部',3)
await setRange('圆心虚部',3)
await setRange('半径',3)
const ellipse=find('.lab-contour')
const [cx,cy,rx,ry]=['cx','cy','rx','ry'].map(name=>Number(ellipse.getAttribute(name)))
assert.ok(cx+rx<=422&&cx-rx>=18&&cy+ry<=295&&cy-ry>=15)
console.log('Contour prediction, opposite residue cancellation, path-on-pole, complex residues and path bounds')
await nav('mapping','复变映射')
assert.match(text(),/不在定义域/)
console.log('Experiment state persists when switching navigation')
await nav('fourier','傅里叶调音台')
await button('采样混叠')
assert.match(text(),/11 Hz → 5 Hz/)
await setSelect('采样率',32)
assert.match(text(),/11 Hz → 11 Hz/)
await button('连续变换与卷积')
await waitFor(()=>title()?.includes('连续傅里叶变换'),'continuous nav')
await button('矩形卷积')
await button('等宽脉冲（卷积为三角形）')
await setRange('滑动位移 t',1)
assert.match(text(),/重叠宽度1/)
assert.match(text(),/卷积数值 \(x\*h\)\(t\)1/)
console.log('Fourier aliasing, sampling rate, continuous convolution controls')
await nav('laplace','拉普拉斯与极零点')
assert.ok(find('svg',e=>e.getAttribute('aria-label')==='频率响应 |H(jω)|'))
await button('积分器')
assert.match(text(),/虚轴不在因果收敛域中/)
assert.equal(find('svg',e=>e.getAttribute('aria-label')==='频率响应 |H(jω)|'),undefined)
await button('右半平面零点')
assert.ok(find('svg',e=>e.getAttribute('aria-label')==='频率响应 |H(jω)|'))
await setRange('探针实部',-2)
assert.match(text(),/不在收敛域/)
console.log('Laplace stable/unstable, hidden invalid frequency response, ROC outside')
assert.deepEqual(errors,[])
console.log('PASS: portable offline app loaded and all DOM interaction scenarios passed; no virtual-console errors. Layout and physical device gestures remain unverified.')
w.close()
