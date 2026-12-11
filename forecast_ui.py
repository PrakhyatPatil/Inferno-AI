"""Offline, accessible forecast explorer for the generated grocery report."""
import json
from html import escape

STYLE = """
#explorer {--accent:#166b60;--prediction:#275e9a;--risk:#a34d19;--line:#d8e3dd;}
.fx-controls,.fx-cards {display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,185px),1fr));}
.fx-controls label {display:grid;gap:.3rem;font-size:.86rem;font-weight:650;}
.fx-controls select {min-width:0;width:100%;font:inherit;background:white;border:1px solid #8aa69a;border-radius:6px;padding:.6rem;color:#202723;}
.fx-controls select:focus-visible {outline:3px solid var(--accent);outline-offset:2px;}
.fx-cards {margin:1rem 0;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));}
.fx-card,.fx-chart {background:#f8fbf9;border:1px solid var(--line);border-radius:10px;padding:.85rem;min-width:0;}
.fx-card span {display:block;color:#53645c;font-size:.8rem;}.fx-card strong {display:block;font-size:1.7rem;color:#17392f;font-variant-numeric:tabular-nums;}
.fx-charts {display:grid;gap:.8rem;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);}.fx-chart h3 {margin:.2rem 0 .4rem;font-size:1rem;}.fx-chart svg {width:100%;height:auto;display:block;}
.fx-legend {display:flex;flex-wrap:wrap;gap:.65rem;font-size:.8rem;}.fx-key {display:inline-block;width:18px;border-top:3px solid var(--accent);vertical-align:middle;margin-right:4px;}.fx-key.pred {border-top:3px dashed var(--prediction);}.fx-key.risk {border-top:3px dashed var(--risk);}
.fx-note {color:#53645c;font-size:.85rem;}.fx-status {margin:.8rem 0 .2rem;font-weight:650;}.fx-history {max-height:340px;overflow:auto;}.fx-history th {position:sticky;top:0;}
.fx-methods {display:grid;gap:.55rem;margin:.8rem 0;}.fx-method-row {display:grid;grid-template-columns:minmax(115px,1fr) 2fr 64px;align-items:center;gap:.5rem;font-size:.85rem;}.fx-bar {height:10px;border-radius:5px;background:#e2ebe7;overflow:hidden;}.fx-bar span {display:block;height:100%;background:#8ca69c;}.fx-method-row.selected .fx-bar span {background:var(--accent);}.fx-method-row.selected {font-weight:700;}
@media(max-width:820px){.fx-charts{grid-template-columns:1fr;}}@media(max-width:480px){.fx-method-row{grid-template-columns:1fr .8fr 48px;}.fx-card strong{font-size:1.35rem;}}
"""

SCRIPT = r"""
(() => {
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('fx-data').textContent);
  const fmt = v => Number(v).toLocaleString('en-IN',{maximumFractionDigits:3});
  const dateLabel = d => d.slice(8,10)+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(d.slice(5,7))-1];
  const namespace='http://www.w3.org/2000/svg';
  function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
  data.warehouses.forEach(w=>option($('fx-warehouse'),w.id,w.name));
  data.products.forEach(p=>option($('fx-product'),p.id,p.id+' · '+p.name));
  data.methods.forEach(m=>option($('fx-method'),m,m+(m===data.selected?' (used in stock projection)':'')));
  $('fx-method').value=data.selected;
  const swing = l => Math.max(...l.history.map(h=>h.actual_units))-Math.min(...l.history.map(h=>h.actual_units));
  const featured = [...data.lines].sort((a,b)=>Number(b.rows.some(r=>r.missed))-Number(a.rows.some(r=>r.missed))||swing(b)-swing(a))[0];
  $('fx-warehouse').value=featured.warehouse;$('fx-product').value=featured.product;
  function node(tag,attrs,text){const el=document.createElementNS(namespace,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));if(text!==undefined)el.textContent=text;return el;}
  function plot(id,points,series,boundary=null){
    const svg=$(id);svg.replaceChildren();const W=640,H=252,L=42,R=14,T=30,B=38;
    const top=Math.max(4,Math.ceil(Math.max(0,...points.flatMap(p=>series.map(s=>p[s.key]??0)))/4)*4);
    const x=i=>L+i*(W-L-R)/Math.max(1,points.length-1),y=v=>T+(top-v)*(H-T-B)/top;
    if(boundary!==null){const start=(x(boundary-1)+x(boundary))/2;svg.append(node('rect',{x:start,y:T,width:W-R-start,height:H-T-B,fill:'#e9f2fa'}));svg.append(node('line',{x1:start,x2:start,y1:T-6,y2:H-B,stroke:'#7293ab','stroke-dasharray':'4 4'}));svg.append(node('text',{x:Math.min(start+3,W-112),y:18,fill:'#275e9a','font-size':12},'Forecast starts'));}
    for(let k=0;k<=4;k++){const v=top*k/4;svg.append(node('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#dce6e0'}));svg.append(node('text',{x:L-6,y:y(v)+4,'text-anchor':'end',fill:'#52675d','font-size':12},fmt(v)));}
    for(const i of new Set([0,Math.floor((points.length-1)/3),Math.floor((points.length-1)*2/3),points.length-1]))svg.append(node('text',{x:x(i),y:H-13,'text-anchor':i===0?'start':i===points.length-1?'end':'middle',fill:'#52675d','font-size':12},dateLabel(points[i].date)));
    for(const s of series){let segment=[];const flush=()=>{if(segment.length>1)svg.append(node('polyline',{points:segment.join(' '),fill:'none',stroke:s.color,'stroke-width':2.6,'stroke-linejoin':'round','stroke-linecap':'round',...(s.dash?{'stroke-dasharray':'7 4'}:{})}));segment=[];};
      points.forEach((p,i)=>{if(p[s.key]==null){flush();return;}const cx=x(i),cy=y(p[s.key]);segment.push(cx+','+cy);if(s.dash||points.length<=14){const dot=node('circle',{cx,cy,r:3,fill:s.color});dot.append(node('title',{},p.date+' · '+s.label+': '+fmt(p[s.key])+' units'));svg.append(dot);}});flush();}
  }
  function rows(id,values){const tbody=$(id);tbody.replaceChildren();for(const record of values){const tr=document.createElement('tr');for(const v of record){const td=document.createElement('td');td.textContent=v;tr.append(td);}tbody.append(tr);}}
  function render(){const line=data.lines.find(l=>l.warehouse===$('fx-warehouse').value&&l.product===$('fx-product').value);const method=$('fx-method').value;
    if(!line){$('fx-status').textContent='No matching series.';return;}
    const hist=line.history.slice(-Number($('fx-period').value));const candidate=line.candidates[method];const f=line.rows;
    $('fx-status').textContent=line.name+' · '+data.start+' to '+data.end;
    const score=line.metrics[method];$('fx-score').textContent=method+' — held-out MAE '+fmt(score.mae)+' units; WAPE '+(score.wape==null?'undefined':fmt(score.wape)+'%')+'; '+score.samples+' observations.';
    $('fx-plan-note').textContent='Stock projection always uses '+data.selected+'. Changing the comparison method changes the demand chart only.';
    $('fx-total').textContent=fmt(f.reduce((s,r)=>s+r.demand,0));$('fx-receipts').textContent=fmt(f.reduce((s,r)=>s+r.arriving,0));$('fx-missed').textContent=fmt(f.reduce((s,r)=>s+r.missed,0));$('fx-closing').textContent=fmt(f.at(-1).closing);
    plot('fx-demand-chart',hist.map(h=>({date:h.date,actual:h.actual_units})).concat(candidate.map(p=>({date:p.date,predicted:p.predicted_units}))),[{key:'actual',label:'Observed',color:'#166b60'},{key:'predicted',label:'Predicted',color:'#275e9a',dash:true}],hist.length);
    plot('fx-stock-chart',f,[{key:'closing',label:'Projected closing',color:'#166b60'},{key:'missed',label:'Predicted unfilled',color:'#a34d19',dash:true}]);
    rows('fx-forecast-rows',f.map((r,i)=>[r.date,fmt(candidate[i].predicted_units),r.opening,r.arriving,r.demand,r.served,r.missed,r.closing]));
    rows('fx-history-rows',hist.map(r=>[r.date,r.actual_units]));
  }
  ['fx-warehouse','fx-product','fx-period','fx-method'].forEach(id=>$(id).addEventListener('change',render));render();
})();
"""


def render_explorer(evidence, network, projection):
    if not evidence:
        return ''
    lines = []
    for b in projection.balances:
        key = f'{b.warehouse}/{b.product}'
        lines.append({'warehouse': b.warehouse, 'product': b.product,
                      'name': f'{network.warehouses[b.warehouse].name} / {network.products[b.product].name}',
                      'history': evidence['observations'][key], 'metrics': evidence['per_series'][key],
                      'candidates': {method: all_series[key] for method, all_series in evidence['candidate_forecasts'].items()},
                      'rows': [{'date': r.date.isoformat(), 'opening': r.opening, 'arriving': r.arriving, 'demand': r.demand,
                                'served': r.served, 'closing': r.closing, 'missed': r.missed} for r in b.rows]})
    payload = {'warehouses': [{'id': k, 'name': v.name} for k,v in network.warehouses.items()],
               'products': [{'id': k, 'name': v.name} for k,v in network.products.items()],
               'methods': list(evidence['aggregate']), 'selected': evidence['selected'],
               'start': evidence['forecast_start'], 'end': evidence['forecast_end'], 'lines': lines}
    embedded = json.dumps(payload, ensure_ascii=True, allow_nan=False, separators=(',', ':')).replace('<', '\\u003c')
    max_mae = max(v['mae'] for v in evidence['aggregate'].values())
    bars = ''.join(f'<div class="fx-method-row {"selected" if method == evidence["selected"] else ""}"><span>{escape(method)}{" · selected" if method == evidence["selected"] else ""}</span><div class="fx-bar" aria-hidden="true"><span style="width:{100*m["mae"]/max_mae if max_mae else 0:.2f}%"></span></div><strong>{m["mae"]:.3f}</strong></div>' for method,m in evidence['aggregate'].items())
    return f'''<section id="explorer"><h2>Forecast explorer</h2><p class="fx-note">Organizer-provided historical grocery observations and predicted demand. Simulated inventory, not real transactions. Separate from USB-C pickups.</p>
<div class="fx-controls"><label for="fx-warehouse">Warehouse<select id="fx-warehouse"></select></label><label for="fx-product">Product<select id="fx-product"></select></label><label for="fx-period">History window<select id="fx-period"><option value="14">Last 14 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option></select></label><label for="fx-method">Compare forecast method<select id="fx-method"></select></label></div>
<p class="fx-status" id="fx-status" role="status"></p><p class="fx-note" id="fx-score"></p><p class="fx-note">Model training cutoff: {escape(evidence['final_model']['train_end'])}. <span id="fx-plan-note"></span></p>
<div class="fx-cards"><div class="fx-card"><span>Planned demand (whole units)</span><strong id="fx-total"></strong></div><div class="fx-card"><span>Estimated receipts</span><strong id="fx-receipts"></strong></div><div class="fx-card"><span>Predicted unfilled units</span><strong id="fx-missed"></strong></div><div class="fx-card"><span>Projected closing stock</span><strong id="fx-closing"></strong></div></div>
<div class="fx-charts"><div class="fx-chart"><h3>Observed demand vs prediction</h3><div class="fx-legend"><span><i class="fx-key"></i>Observed</span><span><i class="fx-key pred"></i>Predicted (shaded period)</span></div><svg id="fx-demand-chart" viewBox="0 0 640 252" role="img" aria-label="Observed and predicted units; forecast starts at shaded area. See data tables below."></svg></div><div class="fx-chart"><h3>Projected inventory</h3><div class="fx-legend"><span><i class="fx-key"></i>Closing stock</span><span><i class="fx-key risk"></i>Unfilled demand</span></div><svg id="fx-stock-chart" viewBox="0 0 640 252" role="img" aria-label="Simulated closing stock and unfilled demand. See data table below."></svg></div></div>
<h3>Forecast and inventory detail</h3><div class="scroll"><table><thead><tr><th>Date</th><th>Comparison prediction</th><th>Projected opening</th><th>Estimated receipts</th><th>Selected planned demand</th><th>Simulated served</th><th>Predicted unfilled</th><th>Projected closing</th></tr></thead><tbody id="fx-forecast-rows"></tbody></table></div><details><summary>Observed history behind chart</summary><div class="scroll fx-history"><table><thead><tr><th>Date</th><th>Observed units</th></tr></thead><tbody id="fx-history-rows"></tbody></table></div></details>
<h3>Model benchmark · MAE in units (lower is better)</h3><div class="fx-methods">{bars}</div><noscript>Interactive charts require browser JavaScript; all projection tables and model metrics are available below.</noscript><script type="application/json" id="fx-data">{embedded}</script><script>{SCRIPT}</script></section>'''
