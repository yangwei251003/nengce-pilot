import {receipt} from './receipt.mjs'
const saveCase = receipt(document.querySelector('#public-receipt'),'nengce.public.snapshot.1')
import {compareDay,clipNote} from './delta.mjs';
const $=id=>document.getElementById(id);
const format=(value,digits=2)=>typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('zh-CN',{maximumFractionDigits:digits,minimumFractionDigits:digits}):'—';
const unit=(value,name)=>`${format(value)} ${name}`;
let data;
function show(view){
  document.querySelectorAll('[data-page]').forEach(el=>el.hidden=el.dataset.page!==view);
  document.querySelectorAll('[data-view]').forEach(el=>{if(el.dataset.view===view)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
}
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>show(button.dataset.view)));
function draw(){
  const selected=data.strategies.find(s=>s.id===$('strategy').value);
  $('total-cost').textContent=unit(selected.total_cost,'示例元');
  $('peak-grid').textContent=unit(selected.peak_grid_kw,'kW');
  $('clip-energy').textContent=unit(selected.clip_kwh,'kWh');
  $('comparison').textContent=selected.comparison_valid?'可比较':'不可公平比较';
  const base=data.strategies.find(s=>s.id===$('base').value);
  const diff=compareDay(data,selected,base);
  const index=Number($('time').value),point=data.points[index],actual=point.strategies[selected.id];
  const now=diff.points[index],n=diff.points.length;
  const signed=v=>(v>=.005?'+':'')+format(Math.abs(v)<.005?0:v);
  const put=(key,value)=>{$(key).textContent=value};
  put('line-a',selected.id+' 购电');put('line-b',base.id+' 购电');
  put('day-energy',signed(diff.energy));put('day-proxy',signed(diff.proxy));put('day-total',signed(diff.total));
  put('validity',!diff.comparable?'仅作诊断，不可据此选型':base===selected?'相同策略 · 曲线重合':'单日示例 · 未计需量费');
  if(selected.id==='O1')put('comparison','仅事后诊断');
  put('timestamp',point.timestamp);
  $('time').setAttribute('aria-valuetext',point.timestamp);
  put('delta',`${selected.id} ${unit(now.a.grid_kw,'kW')} − ${base.id} ${unit(now.b.grid_kw,'kW')}　购电差 ${signed(now.kw)} kW`);
  put('why',`本时段电量费差 ${signed(now.cost)} 示例元，按购电功率差 × ${data.dataset.interval_minutes/60} h × 单价 ${format(point.price)} 示例元/kWh 计算。`);
  put('causes',`${selected.id} ${clipNote(selected,now.a)}　·　${base.id} ${clipNote(base,now.b)}`);
  for(const [id,k] of [['peak',diff.peak],['clip',diff.clip],['back',index>0?index-1:null],['forth',index<n-1?index+1:null]]){
    $(id).disabled=k===null;
    $(id).onclick=()=>seek(k);
  }
  const query=new URLSearchParams({strategy:selected.id,base:base.id,t:String(index)});
  $('permalink').href='?'+query+'#study';
  chart(diff,index);
  $('tick-load').textContent=unit(point.actual_kw,'kW');$('tick-grid').textContent=unit(actual.grid_kw,'kW');
  $('tick-soc').textContent=unit(actual.soc_kwh,'kWh');$('tick-actions').textContent=`${format(actual.charge_kw)} / ${format(actual.discharge_kw)} kW`;
}
try{
  const response=await fetch(new URL('./case.json',import.meta.url));if(!response.ok)throw Error('公开案例文件暂不可读');data=await response.json();
  if(data.mode!=='read-only-precomputed-public-case'||data.dataset.public_data!==true)throw Error('案例身份未通过公开边界检查');
  saveCase(data);
  $('dataset-name').textContent=data.dataset.name;$('period').textContent=`${data.summary.period_start.slice(0,10)} · 历史单日回放`;
  $('interval').textContent=`原生 ${data.dataset.interval_minutes} 分钟 · ${data.points.length} 时段`;
  $('time').max=data.points.length-1;
  for(const strategy of data.strategies){const option=document.createElement('option');option.value=strategy.id;option.textContent=`${strategy.id} · ${strategy.name}`;$('strategy').append(option);$('base').append(option.cloneNode(true));}
  $('base').value='B0';
  $('base').addEventListener('change',draw);
  $('swap').onclick=()=>{
    const previous=$('base').value;
    $('base').value=$('strategy').value;
    $('strategy').value=previous;
    draw();
  };
  $('chart').onclick=e=>{
    const svg=$('chart');
    const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    seek(Math.round((pos.x-50)/(svg.viewBox.baseVal.width-70)*(data.points.length-1)));
  };
  $('strategy').value='B2';$('strategy').addEventListener('change',draw);$('time').addEventListener('input',draw);
  $('case-warning').textContent=data.summary.warnings.join(' ');
  $('source-warning').textContent=data.provenance.warning;
  for(const text of data.limitations){const li=document.createElement('li');li.textContent=text;$('limitations').append(li);}
  $('dataset-source').href=data.provenance.source_url;$('run-id').textContent=data.runId;$('result-hash').textContent=data.sourceResultSha256;
  const precision=$('precision');
  function drawCosts(raw){
    const body=$('strategy-costs');
    body.replaceChildren();
    const amount=v=>raw&&Number.isFinite(v)?String(v):format(v);
    const cents=v=>Number(format(v).replaceAll(',','').replace('.',''));
    for(const strategy of data.strategies){
      const row=document.createElement('tr');
      const bills=strategy.monthly_bills || [];
      const disabled=bills.length>0&&bills.every(b=>b.demand_status==='disabled_by_contract');
      const demand=disabled?'示例未计入':amount(strategy.demand_cost);
      const parts=[strategy.energy_cost,strategy.demand_cost,strategy.degradation_cost];
      const diff=parts.every(Number.isFinite)&&Number.isFinite(strategy.total_cost)
        ?format((cents(strategy.total_cost)-parts.reduce((a,v)=>a+cents(v),0))/100):'—';
      const cells=[strategy.id+' · '+strategy.name,amount(strategy.energy_cost),demand,
        amount(strategy.degradation_cost),amount(strategy.total_cost),diff,
        strategy.id==='O1'?'不可部署诊断':strategy.comparison_valid?'可比较':'不可比'];
      for(const text of cells){const cell=document.createElement('td');cell.textContent=text;row.append(cell);}
      body.append(row);
    }
    precision.setAttribute('aria-pressed',String(raw));
    precision.textContent=raw?'恢复两位小数':'展开原始精度';
    $('rounding').hidden=false;
  }
  precision.addEventListener('click',()=>drawCosts(precision.getAttribute('aria-pressed')!=='true'));
  drawCosts(false);
  const query=new URLSearchParams(location.search);
  for(const name of ['strategy','base']){
    if(data.strategies.some(s=>s.id===query.get(name)))$(name).value=query.get(name);
  }
  const tick=query.get('t');
  if(tick&&/^\d+$/.test(tick)&&Number(tick)<data.points.length)$('time').value=tick;
  $('case-content').hidden=false;draw();
  $('enter-study').hidden=false;
  const focusStudy=()=>{show('overview');$('study').focus({preventScroll:true});$('study').scrollIntoView()};
  $('enter-study').onclick=focusStudy;
  if(location.hash==='#study')focusStudy();
  new ResizeObserver(()=>chartIfVisible()).observe($('chart'));$('load-status').textContent='';
}catch(error){$('load-status').textContent=`案例未加载：${error.message}。请通过 README 下载本地版本。`;}

function seek(i){
  $('time').value=Math.max(0,Math.min(data.points.length-1,i));
  draw();
}
function chartIfVisible(){if($('chart').clientWidth)draw()}
function chart(diff,index){
  const svg=$('chart'),width=Math.max(310,svg.clientWidth),n=data.points.length;
  svg.setAttribute('viewBox',`0 0 ${width} 310`);
  svg.replaceChildren();
  const paint=(tag,attrs,text)=>{
    const el=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    if(text!==undefined)el.textContent=text;
    svg.append(el);
  };
  const max=Math.ceil(Math.max(...data.points.flatMap((p,i)=>[p.actual_kw,p.forecast_kw,diff.points[i].a.grid_kw,diff.points[i].b.grid_kw]))/40)*40||40;
  const x=i=>50+i/(n-1)*(width-70),y=v=>193-v/max*174;
  const label=(i,j,t)=>paint('text',{x:i,y:j,'font-size':12,'text-anchor':'middle',fill:'#415a73'},t);
  for(let k=0;k<=4;k++){
    const h=y(k*max/4);
    paint('line',{x1:50,x2:x(n-1),y1:h,y2:h,stroke:'#dbe3ec'});
    label(23,h+4,k*max/4);
  }
  for(const i of [0,24,48,72,95])label(x(i),214,data.points[i].timestamp.slice(11,16));
  const lines=[
    [i=>data.points[i].actual_kw,'#6784a6','0',1.5],
    [i=>data.points[i].forecast_kw,'#966327','3 4',1.8],
    [i=>diff.points[i].a.grid_kw,'#006e6d','0',3],
    [i=>diff.points[i].b.grid_kw,'#7940a1','6 4',2]
  ];
  for(const [value,stroke,dash,w] of lines){
    paint('polyline',{points:data.points.map((_,i)=>[x(i),y(value(i))].join(',')).join(' '),fill:'none',stroke,'stroke-dasharray':dash,'stroke-width':w});
  }
  const extent=Math.max(...diff.points.map(p=>Math.abs(p.cost)),.01);
  const bar=Math.max(1,(width-70)/(n-1)*.76);
  paint('line',{x1:50,x2:x(n-1),y1:264,y2:264,stroke:'#8192a3'});
  label(23,242,'+'+format(extent,1));label(23,293,'−'+format(extent,1));
  diff.points.forEach((p,i)=>{
    const h=p.cost/extent*34;
    paint('rect',{x:x(i)-bar/2,y:264-Math.max(0,h),height:Math.abs(h),width:bar,fill:h>0?'#ac5120':'#007363'});
  });
  paint('line',{x1:x(index),x2:x(index),y1:10,y2:302,stroke:'#223954','stroke-dasharray':'4 3'});
  for(const [value,stroke] of lines.slice(2))paint('circle',{cx:x(index),cy:y(value(index)),r:4,fill:'white',stroke,'stroke-width':2});
}
