// ══════════════════════════════════════════════════════════
// § 1  CONSTANTS
// ══════════════════════════════════════════════════════════
const CSV_URL = 'HW_III.csv';
const SCHEMA  = 'https://vega.github.io/schema/vega-lite/v5.json';
const ITEMS       = ['Pencil','Binder','Pen','Desk','Pen Set'];
const ITEM_COLORS = ['#60a5fa','#22d3ee','#f59e0b','#a78bfa','#f97373'];
const ITEM_MAP    = Object.fromEntries(ITEMS.map((it,i)=>[it,ITEM_COLORS[i]]));
const REGION_DOMAIN = ['East','Central','West'];
const REGION_COLORS = ['#60a5fa','#22d3ee','#f97373'];

const AXIS = {
  gridColor:'#2c456f', gridOpacity:0.45, domainColor:'#33517f', tickColor:'#33517f',
  labelColor:'#bccce8', titleColor:'#dce8fc', labelFont:'Inter', titleFont:'Inter',
  labelFontSize:11, titleFontSize:11
};
const LEG  = {
  labelColor:'#d8e6ff', titleColor:'#a9bcde', labelFont:'Inter', titleFont:'Inter',
  labelFontSize:11, titleFontSize:11, symbolSize:88
};
const VG_CFG = {
  background:'transparent',
  view:{stroke:'transparent',fill:'transparent'},
  axis:AXIS,
  legend:LEG,
  title:{color:'#e6efff',font:'Manrope',fontSize:13,fontWeight:700}
};
const EMBED_OPT = {actions:false,renderer:'canvas',config:VG_CFG};

// cross-filter state for scatter brush
let _brushUpdating = false;
let _brushTimer    = null;

// ══════════════════════════════════════════════════════════
// § 2  DATA LOADING — proper CSV parser handles quoted fields
// ══════════════════════════════════════════════════════════

function parseCSVLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { fields.push(current); current = ''; }
    else { current += ch; }
  }
  fields.push(current);
  return fields.map(f => f.trim());
}

function parseNum(s) {
  if (!s) return 0;
  return parseFloat(s.replace(/,/g, '').replace(/\s/g, '').replace(/\t/g, '')) || 0;
}

function parseDate(s) {
  if (!s) return null;
  // Handle M/D/YY format
  const parts = s.split('/');
  if (parts.length === 3) {
    let y = parseInt(parts[2]);
    if (y < 100) y += 2000;
    const m = parts[0].padStart(2, '0');
    const d = parts[1].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  // Already ISO
  return s;
}

function parseCSV(text) {
  const lines = text.trim().replace(/\r/g, '').split('\n');
  const headers = parseCSVLine(lines[0]);
  // Normalize headers: "Unit Cost" → "UnitCost", remove empty trailing
  const cleanHeaders = headers.map(h => h.replace(/\s+/g, '')).filter(h => h.length > 0);
  
  return lines.slice(1).map(line => {
    if (!line.trim()) return null;
    const vals = parseCSVLine(line);
    const row = {};
    cleanHeaders.forEach((h, i) => {
      const v = (vals[i] || '').trim();
      if (h === 'OrderDate') row[h] = parseDate(v);
      else if (h === 'Units' || h === 'UnitCost' || h === 'Total') row[h] = parseNum(v);
      else row[h] = v;
    });
    return row;
  }).filter(r => r && r.OrderDate && r.OrderDate.length > 0);
}

const FALLBACK_CSV = `OrderDate,Region,Rep,Item,Units,Unit Cost,Total
1/6/21,East,Jones,Pencil,95,1.99,189.05
1/23/21,Central,Kivell,Binder,50,19.99,999.50
2/9/21,Central,Jardine,Pencil,36,4.99,179.64
2/26/21,Central,Gill,Pen,27,19.99,539.73
3/15/21,West,Sorvino,Pencil,56,2.99,167.44
4/1/21,East,Jones,Binder,60,4.99,299.40
4/18/21,Central,Andrews,Pencil,75,1.99,149.25
5/5/21,Central,Jardine,Pencil,90,4.99,449.10
5/22/21,West,Thompson,Pencil,32,1.99,63.68
6/8/21,East,Jones,Binder,60,8.99,539.40
6/25/21,Central,Morgan,Pencil,90,4.99,449.10
7/12/21,East,Howard,Binder,29,1.99,57.71
7/29/21,East,Parent,Binder,81,19.99,1619.19
8/15/21,East,Jones,Pencil,35,4.99,174.65
9/1/21,Central,Smith,Desk,2,125.00,250.00
9/18/21,East,Jones,Pen Set,16,15.99,255.84
10/5/21,Central,Morgan,Binder,28,8.99,251.72
10/22/21,East,Jones,Pen,64,8.99,575.36
11/8/21,East,Parent,Pen,15,19.99,299.85
11/25/21,Central,Kivell,Pen Set,96,4.99,479.04
12/12/21,Central,Smith,Pencil,67,1.29,86.43
12/29/21,East,Parent,Pen Set,74,15.99,1183.26
1/15/22,Central,Gill,Binder,46,8.99,413.54
2/1/22,Central,Smith,Binder,87,15.00,1305.00
2/18/22,East,Jones,Binder,4,4.99,19.96
3/7/22,West,Sorvino,Binder,7,19.99,139.93
3/24/22,Central,Jardine,Pen Set,50,4.99,249.50
4/10/22,Central,Andrews,Pencil,66,1.99,131.34
4/27/22,East,Howard,Pen,96,4.99,479.04
5/14/22,Central,Gill,Pencil,53,1.29,68.37
5/31/22,Central,Gill,Binder,80,8.99,719.20
6/17/22,Central,Kivell,Desk,5,125.00,625.00
7/4/22,East,Jones,Pen Set,62,4.99,309.38
7/21/22,Central,Morgan,Pen Set,55,12.49,686.95
8/7/22,Central,Kivell,Pen Set,42,23.95,1005.90
8/24/22,West,Sorvino,Desk,3,275.00,825.00
9/10/22,Central,Gill,Pencil,7,1.29,9.03
9/27/22,West,Sorvino,Pen,76,1.99,151.24
10/14/22,West,Thompson,Binder,57,19.99,1139.43
10/31/22,Central,Andrews,Pencil,14,1.29,18.06
11/17/22,Central,Jardine,Binder,11,4.99,54.89
12/4/22,Central,Jardine,Binder,94,19.99,1879.06
12/21/22,Central,Andrews,Binder,28,4.99,139.72`;

async function loadData() {
  try {
    const res = await fetch(CSV_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    console.log('[data] Loaded from', CSV_URL);
    return parseCSV(text);
  } catch (err) {
    console.warn('[data] fetch failed (' + err.message + '), using inline fallback');
    return parseCSV(FALLBACK_CSV);
  }
}

// ══════════════════════════════════════════════════════════
// § 3  GLOBAL STATE + HELPERS
// ══════════════════════════════════════════════════════════

const STATE = { rawData: [], region: 'All', rep: 'All', items: new Set() };

function pulseClass(el, cls='flash') {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), 260);
}

function getFiltered() {
  return STATE.rawData.filter(d => {
    if (STATE.region !== 'All' && d.Region !== STATE.region) return false;
    if (STATE.rep !== 'All' && d.Rep !== STATE.rep) return false;
    if (STATE.items.size > 0 && !STATE.items.has(d.Item)) return false;
    return true;
  });
}

function aggBy(rows, groupBy) {
  const map = {};
  rows.forEach(d => {
    const key = groupBy.map(f => d[f]).join('__');
    if (!map[key]) map[key] = {...Object.fromEntries(groupBy.map(f=>[f,d[f]])), Total:0, Units:0, Count:0};
    map[key].Total += d.Total; map[key].Units += d.Units; map[key].Count += 1;
  });
  return Object.values(map).map(r => ({...r, Total:+r.Total.toFixed(2), Units:+r.Units.toFixed(0)}));
}

function allMonths() {
  return [...new Set(STATE.rawData.map(d => d.OrderDate.slice(0,7)))].sort();
}

function updateKPIs(rows) {
  const rev = rows.reduce((s,d) => s+d.Total, 0);
  const units = rows.reduce((s,d) => s+d.Units, 0);
  const reps = new Set(rows.map(d=>d.Rep)).size;
  const hasFilter = STATE.region!=='All' || STATE.rep!=='All' || STATE.items.size>0;
  const $ = id => document.getElementById(id);

  const values = {
    'kpi-rev': '$' + Math.round(rev).toLocaleString(),
    'kpi-txn': String(rows.length),
    'kpi-units': units.toLocaleString(),
    'kpi-avg': rows.length ? '$' + Math.round(rev / rows.length) : '$0',
    'kpi-reps': String(reps)
  };

  Object.entries(values).forEach(([id, next]) => {
    const el = $(id);
    if (!el) return;
    if (el.textContent !== next) pulseClass(el.closest('.kpi-card'));
    el.textContent = next;
  });

  document.querySelectorAll('.kpi-card').forEach(c => c.classList.toggle('active', hasFilter));
}

function updateFilterBadge() {
  const parts = [];
  if (STATE.region !== 'All') parts.push(`Region: ${STATE.region}`);
  if (STATE.rep !== 'All') parts.push(`Rep: ${STATE.rep}`);
  if (STATE.items.size > 0) parts.push(`Items: ${[...STATE.items].join(', ')}`);
  const el = document.getElementById('active-filter-text');
  const html = parts.length
    ? parts.map(p=>`<span class="pill">${p}</span>`).join(' ')
    : '<span style="color:var(--muted);font-size:11px;">No active filter</span>';
  if (el.innerHTML !== html) pulseClass(el);
  el.innerHTML = html;
}

function innerW(id, fallback=560) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const s = getComputedStyle(el);
  return Math.max(200, Math.floor(el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 40));
}

function itemColor(showLegend=true) {
  return { field:'Item', type:'nominal', scale:{domain:ITEMS, range:ITEM_COLORS}, legend: showLegend ? {...LEG, orient:'right', title:'Product', symbolSize:80} : null };
}

function embed(divId, spec, extra={}) {
  const mount = document.getElementById(divId);
  if (mount) mount.classList.remove('viz-ready');

  return vegaEmbed('#'+divId, spec, {...EMBED_OPT, ...extra})
    .then(res => {
      if (mount) window.requestAnimationFrame(() => mount.classList.add('viz-ready'));
      return res;
    })
    .catch(err => {
      console.error(err);
      return null;
    });
}

// ══════════════════════════════════════════════════════════
// § 5  STANDALONE CHART FACTORIES
// ══════════════════════════════════════════════════════════

// ── Part 2: Donut Chart ──────────────────────────────────
function createDonutChart(rows) {
  const values = aggBy(rows, ['Rep']);
  const spec = {
    $schema: SCHEMA, width: 280, height: 280,
    data: { values },
    params: [{ name: 'donut_sel', select: { type: 'point', fields: ['Rep'], on: 'click', clear: 'dblclick' } }],
    mark: { type: 'arc', innerRadius: 75, outerRadius: 125, stroke: '#081124', strokeWidth: 2 },
    encoding: {
      theta: { field: 'Total', type: 'quantitative' },
      color: { field: 'Rep', type: 'nominal', scale: { scheme: 'tableau10' }, legend: {...LEG, orient:'right', title:'Representative', symbolSize:80} },
      opacity: { condition: { param: 'donut_sel', empty: true, value: 1 }, value: 0.3 },
      tooltip: [
        { field:'Rep', type:'nominal', title:'Representative' },
        { field:'Total', type:'quantitative', title:'Revenue ($)', format:',.2f' },
        { field:'Count', type:'quantitative', title:'Orders' }
      ]
    }
  };
  embed('chart-donut', spec).then(res => {
    if (!res) return;
    res.view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Rep) {
        const rep = item.datum.Rep;
        STATE.rep = (STATE.rep === rep) ? 'All' : rep;
        document.getElementById('f-rep').value = STATE.rep;
        renderAll();
      }
    });
  });
}

// ── Part 3: Streamgraph ──────────────────────────────────
function createStreamgraph(rows) {
  const values = rows.map(d => ({...d, Month: d.OrderDate.slice(0,7)}));
  const months = allMonths();
  const w = innerW('part3');
  const spec = {
    $schema: SCHEMA, width: Math.max(400, w-60), height: 260,
    data: { values },
    params: [{ name: 'streamHL', select: { type: 'point', fields: ['Item'], on: 'pointerover' }, bind: 'legend' }],
    mark: { type: 'area', interpolate: 'monotone' },
    encoding: {
      x: { field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-40, labelFontSize:10} },
      y: { field:'Total', type:'quantitative', aggregate:'sum', stack:'center', axis:{title:'Revenue ($)', format:'$.0f'} },
      color: itemColor(true),
      opacity: { condition: { param: 'streamHL', empty: true, value: 0.92 }, value: 0.1 },
      tooltip: [
        { field:'Item', type:'nominal' },
        { field:'Month', type:'ordinal' },
        { field:'Total', type:'quantitative', aggregate:'sum', title:'Revenue ($)', format:',.2f' }
      ]
    }
  };
  embed('chart-stream', spec);
}

// ── Part 4: Trellis Histogram ────────────────────────────
function createHistogram(rows) {
  if (!rows.length) {
    document.getElementById('chart-hist').innerHTML = '<p style="color:var(--muted);padding:20px;font-size:12px;">No data for current filters.</p>';
    return;
  }
  const spec = {
    $schema: SCHEMA, data: { values: rows },
    facet: { field:'Item', type:'nominal', columns:5, header:{labelColor:'#dbe8ff', labelFont:'Inter', labelFontSize:11, titleColor:'transparent'} },
    spec: {
      width: 160, height: 145,
      layer: [
        { mark: { type:'bar', color:'#22d3ee', opacity:0.75, cornerRadiusEnd:2, cursor:'pointer' },
          encoding: {
            x: { field:'Units', type:'quantitative', bin:{maxbins:8}, title:'Units', axis:{labelFontSize:8} },
            y: { aggregate:'count', type:'quantitative', title:'Count', axis:{labelFontSize:8} },
            tooltip: [ { field:'Units', type:'quantitative', bin:true, title:'Units Range' }, { aggregate:'count', type:'quantitative', title:'Frequency' } ]
          }
        },
        { mark: { type:'rule', color:'#fb7185', strokeWidth:2.5, strokeDash:[5,3] },
          encoding: { x: { field:'Units', aggregate:'mean', type:'quantitative' }, tooltip: [{ field:'Units', aggregate:'mean', type:'quantitative', title:'Mean Units', format:'.1f' }] }
        },
        { mark: { type:'text', dy:-9, fontSize:9, color:'#fb7185', fontWeight:700 },
          encoding: { x:{field:'Units', aggregate:'mean', type:'quantitative'}, y:{value:0}, text:{field:'Units', aggregate:'mean', type:'quantitative', format:'.0f'} }
        }
      ]
    },
    resolve: { scale: { x:'independent', y:'independent' } }
  };
  embed('chart-hist', spec).then(res => {
    if (!res) return;
    res.view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Item) {
        const it = item.datum.Item;
        if (STATE.items.has(it)) { STATE.items.delete(it); } else { STATE.items.clear(); STATE.items.add(it); }
        document.querySelectorAll('.item-btn').forEach(b => b.classList.toggle('active', STATE.items.has(b.textContent)));
        renderAll();
      }
    });
  });
}

// ── Part 5a: Heatmap ─────────────────────────────────────
function createHeatmap(rows) {
  const values = rows.map(d => ({...d, Month: d.OrderDate.slice(0,7)}));
  const months = allMonths();
  const w = innerW('part5');
  const spec = {
    $schema: SCHEMA, width: Math.max(400,w-40), height: 180,
    data: { values },
    params: [{ name: 'heat_sel', select: { type: 'point', fields: ['Item'], on: 'click', clear: 'dblclick' } }],
    mark: { type:'rect', stroke:'#081124', strokeWidth:1, cornerRadius:2 },
    encoding: {
      x: { field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-40, labelFontSize:9} },
      y: { field:'Item', type:'nominal', sort:ITEMS, title:null, axis:{labelFontSize:11} },
      color: { field:'Total', type:'quantitative', aggregate:'sum', scale:{scheme:'teals', domainMin:0}, legend:{...LEG, title:'Revenue ($)', gradientLength:110} },
      opacity: { condition: { param: 'heat_sel', empty: true, value: 1 }, value: 0.3 },
      tooltip: [ { field:'Item', type:'nominal' }, { field:'Month', type:'ordinal' }, { field:'Total', type:'quantitative', aggregate:'sum', title:'Revenue ($)', format:',.2f' } ]
    }
  };
  embed('chart-heat', spec).then(res => {
    if (!res) return;
    res.view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Item) {
        const it = item.datum.Item;
        if (STATE.items.has(it)) { STATE.items.delete(it); } else { STATE.items.clear(); STATE.items.add(it); }
        document.querySelectorAll('.item-btn').forEach(b => b.classList.toggle('active', STATE.items.has(b.textContent)));
        renderAll();
      }
    });
  });
}

// ── Part 5b: Scatter ─────────────────────────────────────
function createScatter(rows) {
  const w = innerW('chart-scatter', 400);
  const spec = {
    $schema: SCHEMA, width: Math.max(280, Math.min(520, w)), height: 280,
    data: { values: rows },
    params: [{ name: 'scatter_brush', select: { type: 'interval', resolve: 'global' } }],
    mark: { type:'circle', opacity:0.85, stroke:'#081124', strokeWidth:0.5 },
    encoding: {
      x: { field:'Units', type:'quantitative', title:'Units Sold' },
      y: { field:'Total', type:'quantitative', title:'Revenue ($)', axis:{format:',.0f'} },
      size: { field:'UnitCost', type:'quantitative', scale:{range:[40,500]}, legend:{...LEG, title:'Unit Cost ($)', orient:'right'} },
      color: itemColor(false),
      opacity: { condition: { param:'scatter_brush', empty:true, value:0.9 }, value:0.15 },
      tooltip: [
        { field:'Rep', type:'nominal', title:'Representative' }, { field:'Item', type:'nominal', title:'Product' },
        { field:'Region', type:'nominal' }, { field:'Units', type:'quantitative', title:'Units Sold' },
        { field:'UnitCost', type:'quantitative', title:'Unit Cost ($)', format:',.2f' },
        { field:'Total', type:'quantitative', title:'Revenue ($)', format:',.2f' }
      ]
    }
  };
  embed('chart-scatter', spec).then(res => {
    if (!res) return;
    res.view.addSignalListener('scatter_brush', (_name, value) => {
      if (_brushUpdating) return;
      clearTimeout(_brushTimer);
      _brushTimer = setTimeout(() => {
        _brushUpdating = true;
        const noSelection = !value || Object.keys(value).length === 0;
        if (noSelection) {
          STATE.items.clear();
          document.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        } else {
          const xR = value['Units'], yR = value['Total'];
          if (!xR || !yR) { _brushUpdating = false; return; }
          const base = STATE.rawData.filter(d => {
            if (STATE.region !== 'All' && d.Region !== STATE.region) return false;
            if (STATE.rep    !== 'All' && d.Rep    !== STATE.rep)    return false;
            return true;
          });
          const brushed = base.filter(d =>
            d.Units >= xR[0] && d.Units <= xR[1] &&
            d.Total >= yR[0] && d.Total <= yR[1]
          );
          if (!brushed.length) { _brushUpdating = false; return; }
          STATE.items = new Set(brushed.map(d => d.Item));
          document.querySelectorAll('.item-btn').forEach(b =>
            b.classList.toggle('active', STATE.items.has(b.textContent))
          );
        }
        // Re-render everything EXCEPT scatter (to preserve the brush)
        const d = getFiltered();
        updateKPIs(d); updateFilterBadge();
        createDonutChart(d); createStreamgraph(d); createHistogram(d);
        createHeatmap(d); createBoxplot(d); createLineChart(d); createBarChart(d);
        createRepDetail(d); createParetoChart(d); createQuadrantChart(d); createSeasonalChart(d); createPriceChart(d);
        _brushUpdating = false;
      }, 380);
    });
  });
}

// ── Part 5c: Box Plot ────────────────────────────────────
// Vega-Lite doesn't support selections on boxplot marks directly.
// We layer invisible points on top for click detection + JS handler.
function createBoxplot(rows) {
  if (!rows.length) { document.getElementById('chart-box').innerHTML='<p style="color:var(--muted);padding:20px;font-size:12px;">No data.</p>'; return; }
  const w = innerW('chart-box', 400);
  const spec = {
    $schema: SCHEMA, width: Math.max(280, Math.min(520, w)), height: 280,
    data: { values: rows },
    layer: [
      {
        mark: { type:'boxplot', extent:'min-max', median:{color:'#60a5fa', strokeWidth:2.5}, ticks:true, size:50 },
        encoding: {
          x: { field:'Item', type:'nominal', sort:ITEMS, title:null, axis:{labelFontSize:11} },
          y: { field:'Units', type:'quantitative', title:'Units per Order' },
          color: itemColor(true)
        }
      },
      {
        mark: { type:'circle', opacity:0.35, cursor:'pointer', size:60 },
        encoding: {
          x: { field:'Item', type:'nominal', sort:ITEMS },
          y: { field:'Units', type:'quantitative' },
          color: itemColor(false),
          tooltip: [ { field:'Item', type:'nominal', title:'Product' }, { field:'Units', type:'quantitative', title:'Units' }, { field:'Rep', type:'nominal', title:'Rep' } ]
        }
      }
    ]
  };
  embed('chart-box', spec).then(res => {
    if (!res) return;
    res.view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Item) {
        const it = item.datum.Item;
        if (STATE.items.has(it)) { STATE.items.delete(it); } else { STATE.items.clear(); STATE.items.add(it); }
        document.querySelectorAll('.item-btn').forEach(b => b.classList.toggle('active', STATE.items.has(b.textContent)));
        renderAll();
      }
    });
  });
}

// ── Part 5d: Line Chart ──────────────────────────────────
function createLineChart(rows) {
  const values = rows.map(d => ({...d, Month: d.OrderDate.slice(0,7)}));
  const months = allMonths();
  const w = innerW('chart-line', 400);
  const spec = {
    $schema: SCHEMA, width: Math.max(280, Math.min(520, w)), height: 280,
    data: { values },
    params: [
      { name: 'line_hl', select: { type: 'point', fields: ['Item'], on: 'pointerover' }, bind: 'legend' }
    ],
    mark: { type:'line', interpolate:'monotone', strokeWidth:2.5, point:{filled:true, size:50} },
    encoding: {
      x: { field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-40, labelFontSize:9} },
      y: { field:'Total', type:'quantitative', aggregate:'sum', title:'Revenue ($)', axis:{format:',.0f'} },
      color: itemColor(true),
      opacity: { condition: { param:'line_hl', empty:true, value:0.95 }, value:0.1 },
      tooltip: [ { field:'Item', type:'nominal' }, { field:'Month', type:'ordinal' }, { field:'Total', type:'quantitative', aggregate:'sum', title:'Revenue ($)', format:',.2f' } ]
    }
  };
  embed('chart-line', spec);
}

// ── Part 5e: Bar Chart ───────────────────────────────────
function createBarChart(rows) {
  const values = aggBy(rows, ['Region']);
  const w = innerW('chart-bar', 400);
  const spec = {
    $schema: SCHEMA, width: Math.max(280, Math.min(520, w)), height: 280,
    data: { values },
    params: [{ name: 'region_hl', select: { type: 'point', fields: ['Region'], on: 'click', clear: 'dblclick' } }],
    mark: { type:'bar', cornerRadiusEnd:4 },
    encoding: {
      x: { field:'Region', type:'nominal', title:null, sort:'-y', axis:{labelFontSize:13} },
      y: { field:'Total', type:'quantitative', title:'Revenue ($)', axis:{format:',.0f'} },
      color: { field:'Region', type:'nominal', scale:{domain:REGION_DOMAIN, range:REGION_COLORS}, legend:null },
      opacity: { condition: { param:'region_hl', empty:true, value:1 }, value:0.35 },
      tooltip: [ { field:'Region', type:'nominal' }, { field:'Total', type:'quantitative', title:'Revenue ($)', format:',.2f' }, { field:'Count', type:'quantitative', title:'Orders' } ]
    }
  };
  embed('chart-bar', spec).then(res => {
    if (!res) return;
    res.view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Region) {
        const region = item.datum.Region;
        STATE.region = (STATE.region === region) ? 'All' : region;
        document.getElementById('f-region').value = STATE.region;
        renderAll();
      }
    });
  });
}

// ── Part 5f: Rep Revenue → Individual Orders (linked detail) ─
function createRepDetail(rows) {
  const el = document.getElementById('chart-rep-detail');
  if (!el) return;
  if (!rows.length) {
    el.innerHTML = '<p style="color:var(--muted);padding:20px;font-size:12px;">No data for current filters.</p>';
    return;
  }
  const w = innerW('part5-rep', 560);
  const chartW = Math.max(400, w - 60);
  const spec = {
    $schema: SCHEMA,
    data: { values: rows },
    params: [{
      name: 'rep_detail_sel',
      select: { type: 'point', fields: ['Rep'], on: 'click', clear: 'dblclick' }
    }],
    vconcat: [
      {
        title: { text: 'Rep Revenue — Click to Filter Orders', color:'#9cb0d3', fontSize:12, fontWeight:700, anchor:'start' },
        width: chartW, height: 220,
        transform: [
          { aggregate: [{ op:'sum', field:'Total', as:'TotalRev' }, { op:'count', as:'Cnt' }], groupby: ['Rep'] }
        ],
        mark: { type:'bar', cornerRadiusEnd: 4 },
        encoding: {
          y: { field:'Rep', type:'nominal', sort:'-x', title:null, axis:{ labelFontSize:12 } },
          x: { field:'TotalRev', type:'quantitative', title:'Total Revenue ($)', axis:{ format:'$,.0f' } },
          color: { value:'#3b82f6' },
          opacity: { condition: { param:'rep_detail_sel', empty:true, value:1 }, value:0.28 },
          tooltip: [
            { field:'Rep',      type:'nominal',      title:'Representative' },
            { field:'TotalRev', type:'quantitative',  title:'Revenue ($)', format:'$,.2f' },
            { field:'Cnt',      type:'quantitative',  title:'Orders' }
          ]
        }
      },
      {
        title: { text: "Selected rep's individual orders by Item  (all shown when nothing selected)", color:'#9cb0d3', fontSize:11, anchor:'start' },
        width: chartW, height: 220,
        transform: [{ filter: { param: 'rep_detail_sel' } }],
        mark: { type:'circle', size:64, opacity:0.88, stroke:'#081124', strokeWidth:0.5 },
        encoding: {
          x: { field:'Item',  type:'nominal', sort:ITEMS, title:null, axis:{ labelFontSize:12 } },
          y: { field:'Total', type:'quantitative', title:'Order Total ($)', axis:{ format:'$,.0f' } },
          color: itemColor(false),
          tooltip: [
            { field:'Rep',      type:'nominal',     title:'Rep' },
            { field:'Item',     type:'nominal',     title:'Product' },
            { field:'Units',    type:'quantitative',title:'Units' },
            { field:'UnitCost', type:'quantitative',title:'Unit Cost ($)', format:'$,.2f' },
            { field:'Total',    type:'quantitative',title:'Revenue ($)',   format:'$,.2f' }
          ]
        }
      }
    ],
    spacing: 18
  };
  embed('chart-rep-detail', spec);
}

// ══════════════════════════════════════════════════════════
// § 5g  Pareto Chart — 80/20 Rule
// ══════════════════════════════════════════════════════════
function createParetoChart(rows) {
  const el = document.getElementById('chart-pareto');
  if (!el) return;
  if (!rows.length) { el.innerHTML='<p style="color:var(--muted);padding:20px;font-size:12px;">No data.</p>'; return; }

  // Aggregate by rep, sort descending
  const byRep = aggBy(rows, ['Rep']).sort((a,b) => b.Total - a.Total);
  const grandTotal = byRep.reduce((s,d) => s+d.Total, 0);
  let cumSum = 0;
  const values = byRep.map((d,i) => {
    cumSum += d.Total;
    return { ...d, rank: i+1, CumPct: +(cumSum/grandTotal*100).toFixed(1) };
  });

  const topN = parseInt(document.getElementById('pareto-n')?.value || '3');
  const w = innerW('part6-pareto', 500);

  const spec = {
    $schema: SCHEMA,
    data: { values },
    width: Math.max(320, w - 60),
    height: 280,
    encoding: { x: { field:'Rep', type:'nominal', sort:{field:'Total', order:'descending'}, title:null, axis:{labelAngle:-35, labelFontSize:10} } },
    layer: [
      {
        mark: { type:'bar', cornerRadiusEnd:3 },
        encoding: {
          y: { field:'Total', type:'quantitative', title:'Revenue ($)', axis:{format:'$,.0f'} },
          color: { condition:{test:`datum.rank <= ${topN}`, value:'#60a5fa'}, value:'#2a4065' },
          tooltip: [
            {field:'Rep',type:'nominal',title:'Representative'},
            {field:'Total',type:'quantitative',title:'Revenue ($)',format:'$,.2f'},
            {field:'CumPct',type:'quantitative',title:'Cumulative %',format:'.1f'},
            {field:'Count',type:'quantitative',title:'Orders'}
          ]
        }
      },
      {
        mark: { type:'line', interpolate:'monotone', color:'#f59e0b', strokeWidth:2.5, point:{filled:true, size:55, fill:'#f59e0b'} },
        encoding: {
          y: { field:'CumPct', type:'quantitative', title:'Cumulative %', axis:{format:'.0f', titleColor:'#f59e0b', labelColor:'#f59e0b'} },
          tooltip: [
            {field:'Rep',type:'nominal'},
            {field:'CumPct',type:'quantitative',title:'Cumulative %',format:'.1f'}
          ]
        }
      },
      {
        mark: { type:'rule', color:'rgba(251,185,11,0.4)', strokeDash:[4,3], strokeWidth:1.5 },
        data: { values:[{y:80}] },
        encoding: { y: { field:'y', type:'quantitative' } }
      }
    ],
    resolve: { scale:{ y:'independent' } }
  };
  embed('chart-pareto', spec);
}

// ══════════════════════════════════════════════════════════
// § 5h  Rep Efficiency Quadrant Scatter
// ══════════════════════════════════════════════════════════
function createQuadrantChart(rows) {
  const el = document.getElementById('chart-quadrant');
  if (!el) return;
  if (!rows.length) { el.innerHTML='<p style="color:var(--muted);padding:20px;font-size:12px;">No data.</p>'; return; }

  // Per-rep averages
  const repMap = {};
  rows.forEach(d => {
    if (!repMap[d.Rep]) repMap[d.Rep] = { Rep:d.Rep, totalUnits:0, totalCost:0, count:0 };
    repMap[d.Rep].totalUnits += d.Units;
    repMap[d.Rep].totalCost  += d.UnitCost;
    repMap[d.Rep].count      += 1;
  });
  const repData = Object.values(repMap).map(r => ({
    Rep: r.Rep,
    AvgUnits: +(r.totalUnits/r.count).toFixed(2),
    AvgCost:  +(r.totalCost /r.count).toFixed(2),
    Orders:   r.count
  }));

  const avgU = +(repData.reduce((s,d)=>s+d.AvgUnits,0)/repData.length).toFixed(2);
  const avgC = +(repData.reduce((s,d)=>s+d.AvgCost, 0)/repData.length).toFixed(2);

  // Annotate quadrant label per rep
  const labeled = repData.map(r => ({
    ...r,
    Quadrant: (r.AvgUnits >= avgU && r.AvgCost >= avgC) ? 'High Vol / High Val' :
              (r.AvgUnits >= avgU && r.AvgCost <  avgC) ? 'High Vol / Low Val'  :
              (r.AvgUnits <  avgU && r.AvgCost >= avgC) ? 'Low Vol / High Val'  :
                                                          'Low Vol / Low Val'
  }));

  const w = innerW('part6-quadrant', 500);
  // Use vconcat: scatter on top, linked bar below
  const spec = {
    $schema: SCHEMA,
    data: { values: labeled },
    vconcat: [
      {
        // Scatter with brush
        width: Math.max(320, w-60), height: 220,
        params: [{ name:'quad_brush', select:{type:'interval', resolve:'global'} }],
        mark: { type:'point', filled:true, size:120, opacity:0.9, stroke:'#081124', strokeWidth:0.5, cursor:'pointer' },
        encoding: {
          x: { field:'AvgUnits', type:'quantitative', title:'Avg Units per Order', scale:{zero:false} },
          y: { field:'AvgCost',  type:'quantitative', title:'Avg Unit Cost ($)', axis:{format:'$,.0f'}, scale:{zero:false} },
          color: { field:'Quadrant', type:'nominal',
            scale:{domain:['High Vol / High Val','High Vol / Low Val','Low Vol / High Val','Low Vol / Low Val'],
                   range:['#34d399','#60a5fa','#f59e0b','#fb7185']},
            legend:{...LEG, title:'Quadrant', labelFontSize:9} },
          size: { field:'Orders', type:'quantitative', scale:{range:[60,400]}, legend:null },
          opacity: { condition:{param:'quad_brush', empty:true, value:0.9}, value:0.2 },
          tooltip: [
            {field:'Rep',      type:'nominal',      title:'Rep'},
            {field:'AvgUnits', type:'quantitative', title:'Avg Units/Order', format:'.1f'},
            {field:'AvgCost',  type:'quantitative', title:'Avg Unit Cost ($)', format:'$,.2f'},
            {field:'Orders',   type:'quantitative', title:'Orders'},
            {field:'Quadrant', type:'nominal',      title:'Quadrant'}
          ]
        }
      },
      {
        // Rep labels layer (static text, same data)
        width: Math.max(320, w-60), height: 220,
        mark: { type:'text', fontSize:9, color:'#b8ceee', fontWeight:600, dy:-8 },
        encoding: {
          x: { field:'AvgUnits', type:'quantitative', title:null, scale:{zero:false} },
          y: { field:'AvgCost',  type:'quantitative', title:null, scale:{zero:false} },
          text: { field:'Rep', type:'nominal' },
          opacity: { condition:{param:'quad_brush', empty:true, value:1}, value:0.25 }
        }
      }
    ],
    spacing: 0,
    resolve: { scale:{ x:'shared', y:'shared' } }
  };

  embed('chart-quadrant', spec).then(res => {
    if (!res) return;
    res.view.addSignalListener('quad_brush', (_name, value) => {
      clearTimeout(window._quadTimer);
      window._quadTimer = setTimeout(() => {
        const noSel = !value || Object.keys(value).length === 0;
        if (noSel) { renderAll(); return; }
        const xR = value['AvgUnits'], yR = value['AvgCost'];
        if (!xR || !yR) return;
        const brushedReps = labeled.filter(r =>
          r.AvgUnits >= xR[0] && r.AvgUnits <= xR[1] &&
          r.AvgCost  >= yR[0] && r.AvgCost  <= yR[1]
        ).map(r => r.Rep);
        if (!brushedReps.length) return;
        const filtered = STATE.rawData.filter(d => {
          if (STATE.region !== 'All' && d.Region !== STATE.region) return false;
          return brushedReps.includes(d.Rep);
        });
        updateKPIs(filtered); updateFilterBadge();
        createDonutChart(filtered); createStreamgraph(filtered); createHistogram(filtered);
        createHeatmap(filtered); createBoxplot(filtered); createLineChart(filtered);
        createBarChart(filtered); createRepDetail(filtered);
        createParetoChart(filtered); createSeasonalChart(filtered); createPriceChart(filtered);
      }, 320);
    });
  });
}

// ══════════════════════════════════════════════════════════
// § 5i  Product Seasonality Faceted Chart
// ══════════════════════════════════════════════════════════
function createSeasonalChart(rows, overrideRegion) {
  const el = document.getElementById('chart-seasonal');
  if (!el) return;
  const selRegion = overrideRegion || document.getElementById('seasonal-region')?.value || 'All';
  let filtered = rows;
  if (selRegion !== 'All') filtered = rows.filter(d => d.Region === selRegion);
  if (!filtered.length) { el.innerHTML='<p style="color:var(--muted);padding:20px;font-size:12px;">No data for this region.</p>'; return; }

  const values = filtered.map(d => ({...d, Month: d.OrderDate.slice(0,7)}));
  const months = allMonths();
  const w = innerW('part6-seasonal', 500);

  const spec = {
    $schema: SCHEMA,
    data: { values },
    facet: { field:'Item', type:'nominal', columns:3, header:{labelColor:'#dbe8ff',labelFont:'Inter',labelFontSize:10,titleColor:'transparent'} },
    spec: {
      width: Math.max(130, Math.floor((w-80)/3)),
      height: 100,
      layer: [
        {
          mark: { type:'area', interpolate:'monotone', opacity:0.65, line:{strokeWidth:1.8} },
          encoding: {
            x: { field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-45,labelFontSize:7} },
            y: { field:'Units', type:'quantitative', aggregate:'sum', title:'Units', axis:{labelFontSize:8,titleFontSize:8} },
            color: itemColor(false),
            tooltip: [{field:'Item',type:'nominal'},{field:'Month',type:'ordinal'},{field:'Units',type:'quantitative',aggregate:'sum',title:'Units Sold'}]
          }
        }
      ]
    },
    resolve: { scale:{x:'shared', y:'independent'} }
  };
  embed('chart-seasonal', spec);
}

// ══════════════════════════════════════════════════════════
// § 5j  Price Point Jittered Strip Plot
// ══════════════════════════════════════════════════════════
function createPriceChart(rows, overrideMax) {
  const el = document.getElementById('chart-price');
  if (!el) return;
  const maxCost = overrideMax !== undefined ? overrideMax : parseInt(document.getElementById('price-max')?.value || '300');
  const filtered = rows.filter(d => d.UnitCost <= maxCost);
  if (!filtered.length) { el.innerHTML='<p style="color:var(--muted);padding:20px;font-size:12px;">No data for this range.</p>'; return; }

  // Add jitter
  const values = filtered.map(d => ({
    ...d,
    JitterY: (Math.random()-0.5)*0.6
  }));

  const w = innerW('part6-price', 500);
  const spec = {
    $schema: SCHEMA,
    data: { values },
    width: Math.max(320, w-60), height: 250,
    params: [{name:'price_hl', select:{type:'point',fields:['Item'],on:'pointerover'}, bind:'legend'}],
    mark: { type:'circle', opacity:0.6, size:35 },
    encoding: {
      x: { field:'UnitCost', type:'quantitative', title:'Unit Cost ($)', axis:{format:'$,.2f'} },
      y: { field:'Item', type:'nominal', sort:ITEMS, title:null, axis:{labelFontSize:11},
           band:0.6 },
      yOffset: { field:'JitterY', type:'quantitative', scale:{range:[-14,14]} },
      color: itemColor(true),
      opacity: { condition:{param:'price_hl',empty:true,value:0.65}, value:0.1 },
      tooltip: [
        {field:'Item',type:'nominal',title:'Product'},
        {field:'UnitCost',type:'quantitative',title:'Unit Cost ($)',format:'$,.2f'},
        {field:'Units',type:'quantitative',title:'Units'},
        {field:'Rep',type:'nominal',title:'Rep'},
        {field:'Total',type:'quantitative',title:'Revenue ($)',format:'$,.2f'}
      ]
    }
  };
  embed('chart-price', spec);
}

// ══════════════════════════════════════════════════════════
// § 6  FINAL MULTIVIEW — 12 charts, fully linked
// ══════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════
// § 6  FINAL MULTIVIEW — full cross-filtering
//      Every chart both emits AND responds to shared params:
//        mv_rep    → point selection on Rep
//        mv_item   → point selection on Item
//        mv_region → point selection on Region
//        mv_brush  → interval brush on Units×Total
// ══════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════
// § 6  MULTIVIEW — JS-driven cross-filtering
//      MV_STATE tracks what is selected in the multiview.
//      Every chart click/brush calls mvApply() which
//      re-renders ALL multiview charts with updated data.
// ══════════════════════════════════════════════════════════

// Multiview filter state — completely independent of main dashboard STATE
const MV_STATE = {
  reps:    new Set(),   // selected rep names
  items:   new Set(),   // selected item names
  regions: new Set(),   // selected region names
  unitMin: null, unitMax: null,   // scatter brush range
  totalMin: null, totalMax: null
};

function mvGetFiltered() {
  return STATE.rawData.filter(d => {
    if (MV_STATE.reps.size    > 0 && !MV_STATE.reps.has(d.Rep))       return false;
    if (MV_STATE.items.size   > 0 && !MV_STATE.items.has(d.Item))     return false;
    if (MV_STATE.regions.size > 0 && !MV_STATE.regions.has(d.Region)) return false;
    if (MV_STATE.unitMin  !== null && d.Units < MV_STATE.unitMin)      return false;
    if (MV_STATE.unitMax  !== null && d.Units > MV_STATE.unitMax)      return false;
    if (MV_STATE.totalMin !== null && d.Total < MV_STATE.totalMin)     return false;
    if (MV_STATE.totalMax !== null && d.Total > MV_STATE.totalMax)     return false;
    return true;
  });
}

function mvToggle(set, value) {
  if (set.has(value)) set.delete(value); else set.add(value);
}

function mvUpdatePills() {
  const el = document.getElementById('mv-filter-pills');
  if (!el) return;
  const parts = [];
  if (MV_STATE.reps.size    > 0) parts.push(`Rep: ${[...MV_STATE.reps].join(', ')}`);
  if (MV_STATE.items.size   > 0) parts.push(`Item: ${[...MV_STATE.items].join(', ')}`);
  if (MV_STATE.regions.size > 0) parts.push(`Region: ${[...MV_STATE.regions].join(', ')}`);
  if (MV_STATE.unitMin  !== null) parts.push(`Units: ${MV_STATE.unitMin.toFixed(0)}–${MV_STATE.unitMax.toFixed(0)}`);
  el.innerHTML = parts.length
    ? parts.map(p=>`<span style="background:rgba(34,211,238,.15);border:1px solid rgba(34,211,238,.4);color:#b3f4ff;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;">${p}</span>`).join('')
    : '<span style="color:#6a8fbf;font-size:11px;">No filter active — click any chart element</span>';
}

function mvReset() {
  MV_STATE.reps.clear(); MV_STATE.items.clear(); MV_STATE.regions.clear();
  MV_STATE.unitMin = MV_STATE.unitMax = MV_STATE.totalMin = MV_STATE.totalMax = null;
  mvRenderAll();
}

// ── Shared config ─────────────────────────────────────────
const MV_SCHEMA  = 'https://vega.github.io/schema/vega-lite/v5.json';
const MV_CFG     = {
  background:'transparent',
  view:{stroke:'transparent',fill:'transparent'},
  axis:AXIS, legend:LEG,
  title:{color:'#e6efff',font:'Manrope',fontSize:12,fontWeight:700}
};
const MV_OPT = {actions:false, renderer:'canvas', config:MV_CFG};

function mvEmbed(divId, spec, onView) {
  const el = document.getElementById(divId);
  if (!el) return;
  vegaEmbed('#'+divId, spec, MV_OPT).then(res => {
    if (res && onView) onView(res.view);
  }).catch(e => console.error('[mv]', divId, e));
}

function mvGetFullW() {
  // Use the multiview container as reference
  const cont = document.getElementById('part-final');
  if (!cont) return 820;
  const w = cont.getBoundingClientRect().width;
  if (w > 200) return Math.floor(w) - 88; // account for padding
  return 820;
}

function mvGetHalfW() {
  return Math.floor((mvGetFullW() - 20) / 2);
}

function mvRenderAll() {
  const rows  = mvGetFiltered();
  const data  = rows.map(d => ({...d, Month: d.OrderDate.slice(0,7)}));
  const months = allMonths();

  // Compute actual pixel widths from DOM
  const W2 = mvGetHalfW();   // half-width charts
  const WF = mvGetFullW();   // full-width charts
  const H2 = 210;             // half-width height
  const HF = 170;             // full-width height

  mvUpdatePills();

  const iClr = (leg=false) => ({
    field:'Item', type:'nominal',
    scale:{domain:ITEMS, range:ITEM_COLORS},
    legend: leg ? {...LEG, orient:'right', title:'Product', labelFontSize:9} : null
  });

  // Helper: opacity expression for selected set
  function dimSet(set, field, fullVal, dimVal) {
    if (set.size === 0) return fullVal;
    const test = [...set].map(v => `datum['${field}']==='${v}'`).join(' || ');
    return { condition:{ test, value:fullVal }, value:dimVal };
  }

  // ── ① DONUT ─────────────────────────────────────────
  const donutData = aggBy(STATE.rawData, ['Rep']);
  mvEmbed('mv-donut', {
    $schema:MV_SCHEMA, width:230, height:210,
    data:{values: donutData},
    mark:{type:'arc', innerRadius:55, outerRadius:100, stroke:'#081124', strokeWidth:2, cursor:'pointer'},
    encoding:{
      theta:{field:'Total', type:'quantitative'},
      color:{field:'Rep', type:'nominal', scale:{scheme:'tableau10'}, legend:{...LEG,title:'Rep',labelFontSize:9}},
      opacity: dimSet(MV_STATE.reps, 'Rep', 1, 0.18),
      tooltip:[{field:'Rep',type:'nominal'},{field:'Total',type:'quantitative',title:'Revenue ($)',format:',.2f'},{field:'Count',type:'quantitative',title:'Orders'}]
    }
  }, view => {
    view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Rep) { mvToggle(MV_STATE.reps, item.datum.Rep); mvRenderAll(); }
    });
  });

  // ── ② REGION BAR ──────────────────────────────────
  const allRegionData = aggBy(STATE.rawData, ['Region']);
  mvEmbed('mv-region', {
    $schema:MV_SCHEMA, width: Math.max(300, WF - 280), height:210,
    data:{values: allRegionData},
    mark:{type:'bar', cornerRadiusEnd:5, cursor:'pointer'},
    encoding:{
      x:{field:'Region', type:'nominal', sort:'-y', title:null, axis:{labelFontSize:14}},
      y:{field:'Total', type:'quantitative', title:'Revenue ($)', axis:{format:'$,.0f'}},
      color:{field:'Region', type:'nominal', scale:{domain:REGION_DOMAIN,range:REGION_COLORS}, legend:null},
      opacity: dimSet(MV_STATE.regions, 'Region', 1, 0.18),
      tooltip:[{field:'Region',type:'nominal'},{field:'Total',type:'quantitative',title:'Revenue ($)',format:'$,.2f'},{field:'Count',type:'quantitative',title:'Orders'}]
    }
  }, view => {
    view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Region) { mvToggle(MV_STATE.regions, item.datum.Region); mvRenderAll(); }
    });
  });

  // ── ③ STREAMGRAPH ─────────────────────────────────
  // Shows filtered data; click to filter item
  const streamData = rows.length ? data : STATE.rawData.map(d=>({...d,Month:d.OrderDate.slice(0,7)}));
  mvEmbed('mv-stream', {
    $schema:MV_SCHEMA, width:WF, height:165,
    data:{values: streamData},
    mark:{type:'area', interpolate:'monotone', cursor:'pointer'},
    encoding:{
      x:{field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-35,labelFontSize:9}},
      y:{field:'Total', type:'quantitative', aggregate:'sum', stack:'center', axis:{title:'Revenue ($)',format:'$.0f'}},
      color: iClr(true),
      opacity: dimSet(MV_STATE.items, 'Item', 0.9, 0.1),
      tooltip:[{field:'Item',type:'nominal'},{field:'Month',type:'ordinal'},{field:'Total',type:'quantitative',aggregate:'sum',title:'Revenue ($)',format:',.2f'}]
    }
  }, view => {
    view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Item) { mvToggle(MV_STATE.items, item.datum.Item); mvRenderAll(); }
    });
  });

  // ── ④ HISTOGRAMS ──────────────────────────────────
  const histContainer = document.getElementById('mv-hist');
  if (histContainer) {
    histContainer.innerHTML = '';
    ITEMS.forEach((item, i) => {
      const d = document.createElement('div');
      d.id = `mv-hist-${i}`;
      d.style.flex = '1';
      histContainer.appendChild(d);
      const itemRows = rows.filter(r => r.Item === item);
      if (!itemRows.length) { d.innerHTML = `<div style="color:#6a8fbf;font-size:10px;padding:8px;">${item}<br>No data</div>`; return; }
      vegaEmbed('#mv-hist-'+i, {
        $schema:MV_SCHEMA, width:148, height:90, config:MV_CFG,
        data:{values: itemRows},
        title:{text:item, color:ITEM_COLORS[i], fontSize:10},
        layer:[
          { mark:{type:'bar',color:ITEM_COLORS[i],opacity:0.78,cornerRadiusEnd:2},
            encoding:{ x:{field:'Units',type:'quantitative',bin:{maxbins:7},title:'Units',axis:{labelFontSize:7}}, y:{aggregate:'count',type:'quantitative',title:'n',axis:{labelFontSize:7}} } },
          { mark:{type:'rule',color:'#fb7185',strokeWidth:2,strokeDash:[4,3]},
            encoding:{ x:{field:'Units',aggregate:'mean',type:'quantitative'} } },
          { mark:{type:'text',dy:-7,fontSize:8,color:'#fb7185',fontWeight:700},
            encoding:{ x:{field:'Units',aggregate:'mean',type:'quantitative'}, y:{value:0}, text:{field:'Units',aggregate:'mean',type:'quantitative',format:'.0f'} } }
        ]
      }, {actions:false,renderer:'canvas',config:MV_CFG}).catch(()=>{});
    });
  }

  // ── ⑤ HEATMAP ─────────────────────────────────────
  if (!data.length) {
    const el = document.getElementById('mv-heat');
    if (el) el.innerHTML = '<p style="color:#6a8fbf;padding:20px;font-size:12px;">No data for current filters.</p>';
  } else {
    mvEmbed('mv-heat', {
      $schema:MV_SCHEMA, width:W2, height:H2,
      data:{values: data},
      mark:{type:'rect', stroke:'#081124', strokeWidth:1, cornerRadius:2, cursor:'pointer'},
      encoding:{
        x:{field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-40,labelFontSize:8}},
        y:{field:'Item', type:'nominal', sort:ITEMS, title:null, axis:{labelFontSize:10}},
        color:{field:'Total',type:'quantitative',aggregate:'sum',scale:{scheme:'teals'},legend:{...LEG,gradientLength:80,title:'Rev ($)',labelFontSize:9}},
        tooltip:[{field:'Item',type:'nominal'},{field:'Month',type:'ordinal'},{field:'Total',type:'quantitative',aggregate:'sum',title:'Revenue ($)',format:',.2f'}]
      }
    }, view => {
      view.addEventListener('click', (_e, item) => {
        if (item && item.datum && item.datum.Item) { mvToggle(MV_STATE.items, item.datum.Item); mvRenderAll(); }
      });
    });
  }

  // ── ⑥ SCATTER + BRUSH ─────────────────────────────
  if (!rows.length) {
    const el = document.getElementById('mv-scatter');
    if (el) el.innerHTML = '<p style="color:#6a8fbf;padding:20px;font-size:12px;">No data for current filters.</p>';
  } else {
    mvEmbed('mv-scatter', {
      $schema:MV_SCHEMA, width:W2, height:H2,
      data:{values: rows},
      params:[{name:'mv_brush', select:{type:'interval', resolve:'global'}}],
      mark:{type:'circle', stroke:'#081124', strokeWidth:0.5, opacity:0.85},
      encoding:{
        x:{field:'Units', type:'quantitative', title:'Units Sold'},
        y:{field:'Total', type:'quantitative', title:'Revenue ($)', axis:{format:',.0f'}},
        size:{field:'UnitCost', type:'quantitative', scale:{range:[30,300]}, legend:null},
        color: iClr(false),
        opacity:{condition:{param:'mv_brush',empty:true,value:0.85},value:0.1},
        tooltip:[{field:'Rep',type:'nominal'},{field:'Item',type:'nominal'},{field:'Units',type:'quantitative'},{field:'Total',type:'quantitative',format:',.2f'}]
      }
    }, view => {
      let _bt = null;
      view.addSignalListener('mv_brush', (_n, val) => {
        clearTimeout(_bt);
        _bt = setTimeout(() => {
          const empty = !val || Object.keys(val).length === 0;
          if (empty) {
            MV_STATE.unitMin = MV_STATE.unitMax = MV_STATE.totalMin = MV_STATE.totalMax = null;
          } else {
            const xR = val['Units'], yR = val['Total'];
            if (xR) { MV_STATE.unitMin = xR[0]; MV_STATE.unitMax = xR[1]; }
            if (yR) { MV_STATE.totalMin = yR[0]; MV_STATE.totalMax = yR[1]; }
          }
          mvRenderAll();
        }, 350);
      });
    });
  }

  // ── ⑦ BOX PLOT ────────────────────────────────────
  if (!rows.length) {
    const el = document.getElementById('mv-box');
    if (el) el.innerHTML = '<p style="color:#6a8fbf;padding:20px;font-size:12px;">No data.</p>';
  } else {
    mvEmbed('mv-box', {
      $schema:MV_SCHEMA, width:W2, height:H2,
      data:{values: rows},
      mark:{type:'boxplot', extent:'min-max', size:44, median:{color:'#e2f0ff',strokeWidth:2.5}, ticks:true},
      encoding:{
        x:{field:'Item', type:'nominal', sort:ITEMS, title:null, axis:{labelFontSize:10}},
        y:{field:'Units', type:'quantitative', title:'Units per Order'},
        color: iClr(false),
        tooltip:[{field:'Item',type:'nominal'},{field:'Units',type:'quantitative'}]
      }
    });
  }

  // ── ⑧ LINE CHART ──────────────────────────────────
  if (!data.length) {
    const el = document.getElementById('mv-line');
    if (el) el.innerHTML = '<p style="color:#6a8fbf;padding:20px;font-size:12px;">No data.</p>';
  } else {
    mvEmbed('mv-line', {
      $schema:MV_SCHEMA, width:W2, height:H2,
      data:{values: data},
      mark:{type:'line', interpolate:'monotone', strokeWidth:2.5, point:{filled:true,size:44}, cursor:'pointer'},
      encoding:{
        x:{field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-40,labelFontSize:8}},
        y:{field:'Total', type:'quantitative', aggregate:'sum', title:'Revenue ($)', axis:{format:',.0f'}},
        color: iClr(false),
        opacity: dimSet(MV_STATE.items, 'Item', 0.95, 0.12),
        tooltip:[{field:'Item',type:'nominal'},{field:'Month',type:'ordinal'},{field:'Total',type:'quantitative',aggregate:'sum',title:'Revenue ($)',format:',.2f'}]
      }
    }, view => {
      view.addEventListener('click', (_e, item) => {
        if (item && item.datum && item.datum.Item) { mvToggle(MV_STATE.items, item.datum.Item); mvRenderAll(); }
      });
    });
  }

  // ── ⑨ REP BAR ─────────────────────────────────────
  const repBarData = aggBy(rows, ['Rep']);
  if (!repBarData.length) {
    const el = document.getElementById('mv-repbar');
    if (el) el.innerHTML = '<p style="color:#6a8fbf;padding:20px;font-size:12px;">No data.</p>';
  } else {
    mvEmbed('mv-repbar', {
      $schema:MV_SCHEMA, width:WF, height:120,
      data:{values: repBarData},
      mark:{type:'bar', cornerRadiusEnd:4, cursor:'pointer'},
      encoding:{
        x:{field:'Rep', type:'nominal', sort:'-y', title:null, axis:{labelFontSize:11}},
        y:{field:'Total', type:'quantitative', title:'Revenue ($)', axis:{format:'$,.0f'}},
        color:{field:'Rep', type:'nominal', scale:{scheme:'tableau10'}, legend:null},
        opacity: dimSet(MV_STATE.reps, 'Rep', 1, 0.22),
        tooltip:[{field:'Rep',type:'nominal'},{field:'Total',type:'quantitative',title:'Revenue ($)',format:'$,.2f'},{field:'Count',type:'quantitative',title:'Orders'}]
      }
    }, view => {
      view.addEventListener('click', (_e, item) => {
        if (item && item.datum && item.datum.Rep) { mvToggle(MV_STATE.reps, item.datum.Rep); mvRenderAll(); }
      });
    });
  }

  // ── ⑩ PARETO ──────────────────────────────────────
  const allRepData = aggBy(STATE.rawData, ['Rep']).sort((a,b)=>b.Total-a.Total);
  const grand = allRepData.reduce((s,d)=>s+d.Total, 0);
  let cum = 0;
  const paretoData = allRepData.map((d,i) => { cum+=d.Total; return {...d,rank:i+1,CumPct:+(cum/grand*100).toFixed(1)}; });
  mvEmbed('mv-pareto', {
    $schema:MV_SCHEMA, width:WF, height:145,
    data:{values: paretoData},
    encoding:{x:{field:'Rep',type:'nominal',sort:{field:'Total',order:'descending'},title:null,axis:{labelAngle:-30,labelFontSize:9}}},
    layer:[
      {
        mark:{type:'bar',cornerRadiusEnd:3},
        encoding:{
          y:{field:'Total',type:'quantitative',title:'Revenue ($)',axis:{format:'$,.0f',labelFontSize:8}},
          color:{condition:{test:'datum.rank<=3',value:'#60a5fa'},value:'#2a4065'},
          opacity: dimSet(MV_STATE.reps, 'Rep', 1, 0.15),
          tooltip:[{field:'Rep',type:'nominal'},{field:'Total',type:'quantitative',title:'Revenue ($)',format:'$,.2f'},{field:'CumPct',type:'quantitative',title:'Cumul %',format:'.1f'}]
        }
      },
      {
        mark:{type:'line',interpolate:'monotone',color:'#f59e0b',strokeWidth:2,point:{filled:true,size:38,fill:'#f59e0b'}},
        encoding:{y:{field:'CumPct',type:'quantitative',title:'Cumul %',axis:{format:'.0f',titleColor:'#f59e0b',labelColor:'#f59e0b',labelFontSize:8}}}
      },
      {
        mark:{type:'rule',color:'rgba(251,185,11,.4)',strokeDash:[4,3],strokeWidth:1.5},
        data:{values:[{y:80}]},
        encoding:{y:{field:'y',type:'quantitative'}}
      }
    ],
    resolve:{scale:{y:'independent'}}
  });

  // ── ⑪ QUADRANT ────────────────────────────────────
  const qMap = {};
  STATE.rawData.forEach(d => {
    if (!qMap[d.Rep]) qMap[d.Rep] = {Rep:d.Rep,tU:0,tC:0,n:0};
    qMap[d.Rep].tU += d.Units; qMap[d.Rep].tC += d.UnitCost; qMap[d.Rep].n += 1;
  });
  const qArr = Object.values(qMap).map(r => ({Rep:r.Rep, AvgUnits:+(r.tU/r.n).toFixed(2), AvgCost:+(r.tC/r.n).toFixed(2), Orders:r.n}));
  const au = qArr.reduce((s,r)=>s+r.AvgUnits,0)/qArr.length;
  const ac = qArr.reduce((s,r)=>s+r.AvgCost, 0)/qArr.length;
  const quadData = qArr.map(r => ({...r,
    Q: (r.AvgUnits>=au && r.AvgCost>=ac)?'Hi-Vol/Hi-Val':
       (r.AvgUnits>=au)?'Hi-Vol/Lo-Val':
       (r.AvgCost>=ac)?'Lo-Vol/Hi-Val':'Lo-Vol/Lo-Val'
  }));
  mvEmbed('mv-quadrant', {
    $schema:MV_SCHEMA, width:W2, height:H2,
    data:{values: quadData},
    mark:{type:'point', filled:true, size:130, stroke:'#081124', strokeWidth:0.5, cursor:'pointer'},
    encoding:{
      x:{field:'AvgUnits', type:'quantitative', title:'Avg Units/Order', scale:{zero:false}},
      y:{field:'AvgCost',  type:'quantitative', title:'Avg Unit Cost ($)', axis:{format:'$,.0f'}, scale:{zero:false}},
      color:{field:'Q', type:'nominal',
        scale:{domain:['Hi-Vol/Hi-Val','Hi-Vol/Lo-Val','Lo-Vol/Hi-Val','Lo-Vol/Lo-Val'],
               range:['#34d399','#60a5fa','#f59e0b','#fb7185']},
        legend:{...LEG,title:'Quadrant',labelFontSize:9}},
      size:{field:'Orders', type:'quantitative', scale:{range:[60,380]}, legend:null},
      opacity: dimSet(MV_STATE.reps, 'Rep', 0.95, 0.12),
      tooltip:[{field:'Rep',type:'nominal'},{field:'AvgUnits',type:'quantitative',format:'.1f'},{field:'AvgCost',type:'quantitative',format:'$,.2f'},{field:'Q',type:'nominal',title:'Quadrant'},{field:'Orders',type:'quantitative'}]
    }
  }, view => {
    view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Rep) { mvToggle(MV_STATE.reps, item.datum.Rep); mvRenderAll(); }
    });
  });

  // ── ⑫ SEASONALITY ─────────────────────────────────
  const seasonalCharts = ITEMS.map((item, i) => {
    const itemData = data.filter(d => d.Item === item);
    return {
      title:{text:item, color:ITEM_COLORS[i], fontSize:10},
      width:130, height:80,
      data:{values: itemData.length ? itemData : [{Month:'—',Units:0}]},
      mark:{type:'area', interpolate:'monotone', opacity:0.78, color:ITEM_COLORS[i], line:{color:ITEM_COLORS[i],strokeWidth:1.8}},
      encoding:{
        x:{field:'Month', type:'ordinal', sort:months, title:null, axis:{labelAngle:-45,labelFontSize:6}},
        y:{field:'Units', type:'quantitative', aggregate:'sum', title:'Units', axis:{labelFontSize:7,titleFontSize:7}},
        tooltip:[{field:'Month',type:'ordinal'},{field:'Units',type:'quantitative',aggregate:'sum',title:'Units Sold'}]
      }
    };
  });
  mvEmbed('mv-seasonal', {
    $schema:MV_SCHEMA, hconcat:seasonalCharts, spacing:4,
    resolve:{scale:{x:'shared',y:'independent'}}
  });

  // ── ⑬ PRICE STRIP ─────────────────────────────────
  mvEmbed('mv-price', {
    $schema:MV_SCHEMA, width:WF, height:155,
    data:{values: rows.length ? rows : STATE.rawData},
    mark:{type:'circle', size:36, cursor:'pointer'},
    encoding:{
      x:{field:'UnitCost', type:'quantitative', title:'Unit Cost ($)', axis:{format:'$,.2f',labelFontSize:9}},
      y:{field:'Item', type:'nominal', sort:ITEMS, title:null, axis:{labelFontSize:11}, band:0.7},
      color: iClr(false),
      opacity: dimSet(MV_STATE.items, 'Item', 0.7, 0.08),
      tooltip:[{field:'Item',type:'nominal'},{field:'UnitCost',type:'quantitative',title:'Unit Cost ($)',format:'$,.2f'},{field:'Units',type:'quantitative'},{field:'Rep',type:'nominal'}]
    }
  }, view => {
    view.addEventListener('click', (_e, item) => {
      if (item && item.datum && item.datum.Item) { mvToggle(MV_STATE.items, item.datum.Item); mvRenderAll(); }
    });
  });
}



function createMultiview() {
  // Delay so DOM has fully laid out and getBoundingClientRect() returns real values
  requestAnimationFrame(() => setTimeout(() => mvReset(), 80));
}

// ══════════════════════════════════════════════════════════
// § 7  STATE + INIT
// ══════════════════════════════════════════════════════════

function renderAll() {
  _brushUpdating = false;
  const rows = getFiltered();
  updateKPIs(rows);
  updateFilterBadge();
  createDonutChart(rows);
  createStreamgraph(rows);
  createHistogram(rows);
  createHeatmap(rows);
  createScatter(rows);
  createBoxplot(rows);
  createLineChart(rows);
  createBarChart(rows);
  createRepDetail(rows);
  createParetoChart(rows);
  createQuadrantChart(rows);
  createSeasonalChart(rows);
  createPriceChart(rows);
}

function resetFilters() {
  STATE.region='All'; STATE.rep='All'; STATE.items.clear();
  document.getElementById('f-region').value='All';
  document.getElementById('f-rep').value='All';
  document.querySelectorAll('.item-btn').forEach(b=>b.classList.remove('active'));
  renderAll();
}

function buildMVLegend() {
  const bar = document.getElementById('mv-legend-bar');
  if (!bar) return;
  ITEMS.forEach((item,i) => {
    const div = document.createElement('div');
    div.className='mv-legend-item';
    div.innerHTML=`<span class="mv-legend-dot" style="background:${ITEM_COLORS[i]}"></span>${item}`;
    bar.appendChild(div);
  });
}

function initControls() {
  const repSel = document.getElementById('f-rep');
  [...new Set(STATE.rawData.map(d=>d.Rep))].sort().forEach(rep => {
    const opt = document.createElement('option');
    opt.value=rep; opt.textContent=rep;
    repSel.appendChild(opt);
  });
  const btnCont = document.getElementById('item-btns');
  ITEMS.forEach(item => {
    const btn = document.createElement('button');
    btn.className='item-btn'; btn.textContent=item;
    btn.style.borderColor=ITEM_MAP[item];
    btn.addEventListener('click', () => {
      if (STATE.items.has(item)) { STATE.items.delete(item); btn.classList.remove('active'); }
      else { STATE.items.add(item); btn.classList.add('active'); }
      renderAll();
    });
    btnCont.appendChild(btn);
  });
  document.getElementById('f-region').addEventListener('change', e => { STATE.region=e.target.value; renderAll(); });
  repSel.addEventListener('change', e => { STATE.rep=e.target.value; renderAll(); });

  // Pareto slider
  const paretoSlider = document.getElementById('pareto-n');
  const paretoVal    = document.getElementById('pareto-n-val');
  if (paretoSlider) {
    paretoSlider.addEventListener('input', () => {
      if (paretoVal) paretoVal.textContent = paretoSlider.value;
      createParetoChart(getFiltered());
    });
  }

  // Seasonal region dropdown (independent of global region filter)
  const seasonalSel = document.getElementById('seasonal-region');
  if (seasonalSel) {
    seasonalSel.addEventListener('change', () => createSeasonalChart(getFiltered()));
  }

  // Price max slider
  const priceSlider = document.getElementById('price-max');
  const priceVal    = document.getElementById('price-max-val');
  if (priceSlider) {
    priceSlider.addEventListener('input', () => {
      if (priceVal) priceVal.textContent = '$' + priceSlider.value;
      createPriceChart(getFiltered(), parseInt(priceSlider.value));
    });
  }
}

async function initDashboard() {
  STATE.rawData = await loadData();
  if (!STATE.rawData.length) { console.error('[init] No data loaded.'); return; }
  console.log('[init] Loaded', STATE.rawData.length, 'rows. Sample:', STATE.rawData[0]);
  const dates = STATE.rawData.map(d=>d.OrderDate).sort();
  const reps = [...new Set(STATE.rawData.map(d=>d.Rep))];
  document.getElementById('hdr-meta').textContent = `HW_III.csv · ${STATE.rawData.length} transactions · ${dates[0].slice(0,7)} – ${dates[dates.length-1].slice(0,7)} · ${ITEMS.length} products · 3 regions · ${reps.length} reps`;
  initControls();
  buildMVLegend();
  renderAll();
  createMultiview();
}

window.addEventListener('DOMContentLoaded', () => setTimeout(initDashboard, 120));