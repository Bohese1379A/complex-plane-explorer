import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const dist = fileURLToPath(new URL('../dist/',import.meta.url))
let html = readFileSync(path.join(dist,'index.html'),'utf8')
const scripts = [...html.matchAll(/<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g)]
const styles = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*\/?>/g)]
assert.equal(scripts.length,1,'Single bundled module required for offline distribution.')
assert.equal(styles.length,1,'Single bundled stylesheet required for offline distribution.')
function localAsset(src) {
  const asset = path.resolve(dist,src.replace(/^\/+/, ''))
  assert.ok(asset.startsWith(path.resolve(dist)+path.sep),'Expected a bundled local asset.')
  return readFileSync(asset,'utf8')
}
const js = localAsset(scripts[0][1]), css = localAsset(styles[0][1])
assert.ok(!/<\/script/i.test(js),'Inline JS must not contain a raw closing script tag.')
assert.ok(!/<\/style/i.test(css),'Inline CSS must not contain a raw closing style tag.')
html=html.replace(scripts[0][0],()=>'<script type="module">'+js+'</script>')
html=html.replace(styles[0][0],()=>'<style>'+css+'</style>')
// The artifact must be a single file: no asynchronous module chunks, styles or image URLs.
assert.ok(!/<script[^>]+src=/i.test(html) && !/<link[^>]+rel="(?:stylesheet|modulepreload)"/i.test(html))
const out=path.join(dist,'complex-plane-explorer-offline.html')
writeFileSync(out,html,'utf8')
console.log('Portable offline app:',out,Buffer.byteLength(html),'bytes')
