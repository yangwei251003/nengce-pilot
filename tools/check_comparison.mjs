import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {compareDay,clipNote} from '../pages/delta.mjs'
const data=JSON.parse(await readFile(new URL('../pages/case.json',import.meta.url),'utf8'))
for(const a of data.strategies)for(const b of data.strategies){
 const d=compareDay(data,a,b)
 assert.ok(Math.abs(d.points.reduce((s,p)=>s+p.cost,0)-d.energy)<1e-6)
 assert.ok(Math.abs(d.energy+d.proxy-d.total)<1e-6)
 assert.equal(d.points.length,96)
 if(a===b){assert.equal(d.total,0);assert.equal(d.peak,null)}
 if(a.id==='O1'||b.id==='O1')assert.equal(d.comparable,false)
 if(d.peak!==null)assert.equal(Math.abs(d.points[d.peak].cost),Math.max(...d.points.map(p=>Math.abs(p.cost))))
 if(d.clip!==null)assert.ok(d.points[d.clip].a.clip_kwh>1e-7||d.points[d.clip].b.clip_kwh>1e-7)
}
assert.equal(clipNote({},{clip_kwh:1e-14}),'无裁剪')
assert.match(clipNote({clip_no_export_kwh:1,clip_kwh:2},{clip_kwh:1}),/未提供/)
console.log('All strategy pairs reconcile with the public case.')
