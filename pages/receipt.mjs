// A deliberately small, user-initiated snapshot. Never cache API requests or tokens.
async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
export function receipt(host,key) {
  let version=0
  async function read() {
    const ticket=++version
    const msg=host.querySelector('output')
    try {
      const raw=localStorage.getItem(key)
      if(!raw){msg.textContent='尚未保留快照。';return}
      const {text,digest}=JSON.parse(raw)
      if(typeof text!=='string'||await hash(text)!==digest)throw Error()
      const v=JSON.parse(text)
      const lines=v.costs.map(([id,value])=>id+' · '+(value===null?'费用不完整':value+' 元'))
      if(ticket===version)msg.textContent=['只读快照 · '+v.time,'运行 '+v.id,v.range,
        ...lines,...v.notes,'SHA-256 · '+digest,'摘要用于检查本机内容变化，不能证明来源真实性。'].join('\n')
    } catch {if(ticket===version)msg.textContent='快照不可用，内容或摘要异常，亦可能是浏览器限制。'}
  }
  host.innerHTML='<details style="margin:12px 0;padding:14px;border:1px solid #91a7ac;border-radius:10px;background:#f6f9f9;color:#183638"><summary style="cursor:pointer">最近一次保留的成功结果 · 本机只读快照</summary><p>只保存运行编号、区间、策略总费用和警告，覆盖此浏览器的上一份。共用设备请及时清除。服务中断时需能打开前端。</p><button type="button">保留本次结果</button> <button type="button">清除快照</button><output style="display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin-top:12px" role="status"></output></details>'
  const [store,clear]=host.querySelectorAll('button')
  const msg=host.querySelector('output')
  clear.onclick=()=>{++version;try{localStorage.removeItem(key);read()}catch{msg.textContent='清除失败，请检查浏览器存储权限。'}}
  let active
  store.onclick=async()=>{
    const ticket=++version
    if(!active)return
    try {
      const s=active.summary
      const text=JSON.stringify({id:active.api_run_id||active.runId||active.run_id,time:new Date().toISOString(),
        range:s.period_start+' → '+s.period_end,costs:active.strategies.map(x=>[x.id,x.total_cost]),notes:s.warnings||[]})
      const digest=await hash(text)
      if(version!==ticket)return
      localStorage.setItem(key,JSON.stringify({text,digest}))
      await read()
    }catch{msg.textContent='未能保存，请检查本机存储与安全上下文。'}
  }
  store.disabled=true
  read()
  return result=>{active=result;store.disabled=!result}
}
