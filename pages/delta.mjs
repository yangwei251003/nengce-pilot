export function compareDay(data,selected,base){
 const dt=data.dataset.interval_minutes/60
 const points=data.points.map(p=>{
  const a=p.strategies[selected.id],b=p.strategies[base.id]
  const kw=a.grid_kw-b.grid_kw
  return {a,b,kw,cost:kw*dt*p.price}
 })
 const extreme=score=>points.reduce((best,v,k)=>score(v)>score(points[best])?k:best,0)
 const peak=extreme(x=>Math.abs(x.cost))
 const clip=extreme(x=>Math.max(x.a.clip_kwh,x.b.clip_kwh))
 const total=selected.total_cost-base.total_cost
 const energy=selected.energy_cost-base.energy_cost
 return {points,energy,total,proxy:selected.degradation_cost-base.degradation_cost,
  peak:Math.abs(points[peak].cost)>1e-7?peak:null,
  clip:Math.max(points[clip].a.clip_kwh,points[clip].b.clip_kwh)>1e-7?clip:null,
  comparable:[selected,base].every(s=>s.id!=='O1'&&s.comparison_valid&&s.cost_complete)}
}
export function clipNote(strategy,meter){
 if(meter.clip_kwh<1e-7)return '无裁剪'
 const allExport=Math.abs(strategy.clip_no_export_kwh-strategy.clip_kwh)<1e-7
 return '裁剪 '+meter.clip_kwh.toFixed(3)+' kWh'+(allExport?'（全天归因均为禁止反送电）':'（时段原因未提供）')
}
