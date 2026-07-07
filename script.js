const CAT_LABEL = {normativa:'Normativa', tecnico:'Técnico / QGIS', negocio:'Negocio M&R', personal:'Personal'};
const CAT_ORDER = ['normativa','tecnico','negocio','personal'];
const DOW = ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'];
const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const MONTHS_FULL = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

let entries = [];
let activeCat = 'normativa';
let activeFilter = 'all';
let searchTerm = '';

function todayStr(){
  const d = new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}

function fmtDate(dateStr){
  const [y,m,d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m-1, d);
  return {dow: DOW[dt.getDay()], label: d+' '+MONTHS[m-1]};
}

async function loadEntries(){
  try{
    const result = await window.storage.get('entries', false);
    entries = result && result.value ? JSON.parse(result.value) : [];
  }catch(e){
    entries = [];
  }
  render();
}

async function persist(){
  try{
    const ok = await window.storage.set('entries', JSON.stringify(entries), false);
    if(!ok) console.error('No se pudo guardar');
  }catch(e){
    console.error('Storage error', e);
  }
}

function computeStreak(){
  const days = new Set(entries.map(e => e.date));
  let streak = 0;
  let cursor = new Date();
  // if nothing today, streak can still count backwards from yesterday
  while(true){
    const ds = cursor.getFullYear()+'-'+String(cursor.getMonth()+1).padStart(2,'0')+'-'+String(cursor.getDate()).padStart(2,'0');
    if(days.has(ds)){
      streak++;
      cursor.setDate(cursor.getDate()-1);
    }else{
      break;
    }
  }
  return streak;
}

function renderStats(){
  const streak = computeStreak();
  document.getElementById('stats').innerHTML =
    'Entradas: <b>'+entries.length+'</b> &nbsp;·&nbsp; Racha: <b>'+streak+' día'+(streak===1?'':'s')+'</b>';
}

function renderRuler(){
  const days = new Set(entries.map(e => e.date));
  const today = new Date();
  const rows = [];
  for(let i=13;i>=0;i--){
    const d = new Date(today);
    d.setDate(d.getDate()-i);
    const ds = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    rows.push({ds, filled: days.has(ds), isToday: i===0});
  }

  const ruler = document.getElementById('ruler');
  ruler.innerHTML = rows.map(r =>
    '<div class="tick-row"><div class="tick-dot '+(r.filled?'filled ':'')+(r.isToday?'today':'')+'"></div><div class="tick-line"></div></div>'
  ).join('');

  const mobile = document.getElementById('rulerMobile');
  mobile.innerHTML = rows.map(r =>
    '<div class="tick-dot '+(r.filled?'filled ':'')+(r.isToday?'today':'')+'" style="flex-shrink:0;"></div>'
  ).join('');
}

function renderList(){
  let filtered = entries.slice().sort((a,b)=> b.id.localeCompare(a.id));

  if(activeFilter !== 'all'){
    filtered = filtered.filter(e => e.category === activeFilter);
  }
  if(searchTerm.trim()){
    const t = searchTerm.toLowerCase();
    filtered = filtered.filter(e => e.text.toLowerCase().includes(t));
  }

  const list = document.getElementById('entriesList');
  if(filtered.length === 0){
    list.innerHTML = '<div class="empty-state">'+(entries.length===0 ? 'Aún no hay entradas. Escribe la primera arriba.' : 'No hay entradas que coincidan con el filtro.')+'</div>';
    return;
  }

  list.innerHTML = filtered.map(e => {
    const {dow, label} = fmtDate(e.date);
    return '<div class="entry" data-id="'+e.id+'">'
      + '<div class="entry-date"><span class="dow">'+dow+'</span>'+label+'</div>'
      + '<div class="entry-body">'
        + '<span class="entry-tag '+e.category+'">'+CAT_LABEL[e.category]+'</span>'
        + '<div class="entry-text"></div>'
      + '</div>'
      + '<button class="delete-btn" title="Eliminar">✕</button>'
      + '</div>';
  }).join('');

  // set text safely (avoid HTML injection) and wire delete buttons
  const nodes = list.querySelectorAll('.entry');
  nodes.forEach((node, idx) => {
    const e = filtered[idx];
    node.querySelector('.entry-text').textContent = e.text;
    node.querySelector('.delete-btn').addEventListener('click', () => deleteEntry(e.id));
  });
}

function render(){
  renderStats();
  renderRuler();
  renderList();
}

async function deleteEntry(id){
  entries = entries.filter(e => e.id !== id);
  render();
  await persist();
}

async function saveEntry(){
  const textEl = document.getElementById('entryText');
  const text = textEl.value.trim();
  if(!text) return;

  const now = new Date();
  const entry = {
    id: now.toISOString(),
    date: todayStr(),
    category: activeCat,
    text: text
  };
  entries.push(entry);
  textEl.value = '';
  render();

  const btn = document.getElementById('saveBtn');
  btn.disabled = true;
  btn.textContent = 'Guardando…';
  await persist();
  btn.disabled = false;
  btn.textContent = 'Guardar entrada';
}

document.getElementById('catRow').addEventListener('click', (ev) => {
  const btn = ev.target.closest('.cat-btn');
  if(!btn) return;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  activeCat = btn.dataset.cat;
});

document.querySelectorAll('.filter-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    activeFilter = chip.dataset.filter;
    renderList();
  });
});

document.getElementById('searchInput').addEventListener('input', (ev) => {
  searchTerm = ev.target.value;
  renderList();
});

document.getElementById('saveBtn').addEventListener('click', saveEntry);
document.getElementById('entryText').addEventListener('keydown', (ev) => {
  if((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter'){
    ev.preventDefault();
    saveEntry();
  }
});

/* ---------- Tabs ---------- */
document.getElementById('tabs').addEventListener('click', (ev) => {
  const btn = ev.target.closest('.tab-btn');
  if(!btn) return;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const tab = btn.dataset.tab;
  document.getElementById('entriesView').style.display = tab === 'entries' ? '' : 'none';
  document.getElementById('summaryView').style.display = tab === 'summary' ? '' : 'none';
  if(tab === 'summary') renderSummary();
});

/* ---------- Monthly summary ---------- */
const monthPicker = document.getElementById('monthPicker');
monthPicker.value = todayStr().slice(0,7);
monthPicker.addEventListener('change', renderSummary);

function daysInMonth(monthValue){
  const [y,m] = monthValue.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function buildSummaryText(monthValue, monthEntries){
  const [y,m] = monthValue.split('-').map(Number);
  const lines = [];
  lines.push('DIARIO DE APRENDIZAJES — ' + MONTHS_FULL[m-1].toUpperCase() + ' ' + y);
  lines.push('='.repeat(40));
  lines.push('Total de entradas: ' + monthEntries.length);
  lines.push('');
  CAT_ORDER.forEach(cat => {
    const items = monthEntries.filter(e => e.category === cat).sort((a,b)=>a.id.localeCompare(b.id));
    if(items.length === 0) return;
    lines.push('-- ' + CAT_LABEL[cat].toUpperCase() + ' (' + items.length + ') --');
    items.forEach(e => {
      const {label} = fmtDate(e.date);
      lines.push(label + ': ' + e.text);
    });
    lines.push('');
  });
  return lines.join('\n');
}

function renderSummary(){
  const monthValue = monthPicker.value || todayStr().slice(0,7);
  const monthEntries = entries.filter(e => e.date.startsWith(monthValue));
  const container = document.getElementById('summaryContent');
  container.innerHTML = '';

  const [y,m] = monthValue.split('-').map(Number);
  const totalDays = daysInMonth(monthValue);
  const daysWithEntry = new Set(monthEntries.map(e => e.date)).size;

  const meta = document.createElement('div');
  meta.className = 'summary-meta';
  meta.innerHTML = '<b>' + monthEntries.length + '</b> entrada' + (monthEntries.length===1?'':'s') + ' registrada' + (monthEntries.length===1?'':'s') + ' en ' + MONTHS_FULL[m-1] + ' de ' + y + ' &nbsp;·&nbsp; <b>' + daysWithEntry + '</b> de ' + totalDays + ' días con al menos una entrada';
  container.appendChild(meta);

  if(monthEntries.length === 0){
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No hay entradas registradas para este mes.';
    container.appendChild(empty);
    return;
  }

  // category breakdown bars
  const maxCount = Math.max(...CAT_ORDER.map(cat => monthEntries.filter(e=>e.category===cat).length));
  CAT_ORDER.forEach(cat => {
    const count = monthEntries.filter(e => e.category === cat).length;
    if(count === 0) return;
    const row = document.createElement('div');
    row.className = 'cat-bar-row';
    const label = document.createElement('div');
    label.className = 'cat-bar-label';
    label.textContent = CAT_LABEL[cat];
    const track = document.createElement('div');
    track.className = 'cat-bar-track';
    const fill = document.createElement('div');
    fill.className = 'cat-bar-fill ' + cat;
    fill.style.width = Math.max(6, Math.round((count/maxCount)*100)) + '%';
    track.appendChild(fill);
    const countEl = document.createElement('div');
    countEl.className = 'cat-bar-count';
    countEl.textContent = count;
    row.appendChild(label); row.appendChild(track); row.appendChild(countEl);
    container.appendChild(row);
  });

  // grouped entry lists
  CAT_ORDER.forEach(cat => {
    const items = monthEntries.filter(e => e.category === cat).sort((a,b)=>a.id.localeCompare(b.id));
    if(items.length === 0) return;
    const title = document.createElement('span');
    title.className = 'summary-group-title ' + cat;
    title.style.background = 'var(--' + (cat==='normativa'?'blueprint':cat==='tecnico'?'ochre':cat==='negocio'?'sage':'ink') + ')';
    title.textContent = CAT_LABEL[cat];
    const titleWrap = document.createElement('div');
    titleWrap.appendChild(title);
    container.appendChild(titleWrap);

    items.forEach(e => {
      const {label} = fmtDate(e.date);
      const item = document.createElement('div');
      item.className = 'summary-item';
      const sdate = document.createElement('div');
      sdate.className = 'sdate';
      sdate.textContent = label;
      const text = document.createElement('div');
      text.textContent = e.text;
      item.appendChild(sdate);
      item.appendChild(text);
      container.appendChild(item);
    });
  });

  // copy block
  const copyBlock = document.createElement('div');
  copyBlock.className = 'copy-block';
  const btnRow = document.createElement('div');
  btnRow.className = 'copy-btn-row';
  const hint = document.createElement('span');
  hint.className = 'hint';
  hint.textContent = 'Resumen en texto plano, listo para copiar';
  const copyBtn = document.createElement('button');
  copyBtn.className = 'save-btn';
  copyBtn.textContent = 'Copiar resumen';
  const status = document.createElement('span');
  status.className = 'copy-status';
  btnRow.appendChild(hint);
  btnRow.appendChild(copyBtn);
  copyBlock.appendChild(btnRow);

  const ta = document.createElement('textarea');
  ta.readOnly = true;
  ta.value = buildSummaryText(monthValue, monthEntries);
  copyBlock.appendChild(ta);
  copyBlock.appendChild(status);
  container.appendChild(copyBlock);

  copyBtn.addEventListener('click', async () => {
    try{
      await navigator.clipboard.writeText(ta.value);
      status.textContent = '✓ copiado';
    }catch(e){
      ta.select();
      try{
        document.execCommand('copy');
        status.textContent = '✓ copiado';
      }catch(e2){
        status.textContent = 'Selecciona el texto de arriba y copia manualmente';
      }
    }
    setTimeout(() => status.textContent = '', 3000);
  });
}

loadEntries();
