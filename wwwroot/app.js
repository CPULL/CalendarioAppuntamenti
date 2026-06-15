// ──────────────────────────────────────────────
// CONFIG & CONSTANTS
// ──────────────────────────────────────────────

const BASE = (() => {
  const p = window.location.pathname;
  const dir = p.endsWith('/') ? p : p.substring(0, p.lastIndexOf('/') + 1);
  return dir;
})();

function apiUrl(path) { return `${BASE}api/${path}`; }

// Read pastel colors at runtime from CSS variables — single source of truth
function getCssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
function buildPastelArrays() {
  const colors=[], darks=[];
  for(let i=0;i<8;i++){
    colors.push(getCssVar(`--pastel-${i}`));
    darks.push(getCssVar(`--pastel-${i}-dark`));
  }
  return {colors, darks};
}
// Initialised on DOMContentLoaded — see boot section
let PASTEL_COLORS = [];
let PASTEL_DARK = [];
const LOCATIONS = ['Ponti Rossi','Porcellane','Poggio','Polidiagnostico'];
const WEEKDAY_NAMES = ['Lun','Mar','Mer','Gio','Ven'];
const MONTH_NAMES = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const HOUR_HEIGHT = 60;

// ──────────────────────────────────────────────
// UTILITIES
// ──────────────────────────────────────────────

function padZ(n) { return String(n).padStart(2,'0'); }
function toDateStr(d) { return `${d.getFullYear()}-${padZ(d.getMonth()+1)}-${padZ(d.getDate())}`; }
function parseDateStr(s) { const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); }
function weekStart(date) {
  const d=new Date(date), day=d.getDay();
  d.setDate(d.getDate()+(day===0?-6:1-day)); d.setHours(0,0,0,0); return d;
}
function addDays(date,n) { const d=new Date(date); d.setDate(d.getDate()+n); return d; }
function sameDay(a,b) { return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate(); }
function isWeekend(d) { const w=d.getDay(); return w===0||w===6; }
function timeToMinutes(t) { const [h,m]=t.split(':').map(Number); return h*60+m; }
function minutesToTime(m) { return `${padZ(Math.floor(m/60))}:${padZ(m%60)}`; }

function buildTimeOptions(fromTime='00:00',toTime='23:55') {
  const opts=[]; let m=timeToMinutes(fromTime); const end=timeToMinutes(toTime);
  while(m<=end){opts.push(minutesToTime(m));m+=5;} return opts;
}

function populateSelect(el,options,selectedValue) {
  el.innerHTML='';
  options.forEach(o=>{
    const opt=document.createElement('option');
    opt.value=o; opt.textContent=o;
    if(o===selectedValue) opt.selected=true;
    el.appendChild(opt);
  });
}

function toPascalCase(str) {
  return str.replace(/\S+/g,w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase());
}
function applyPascalCase(input) {
  const s=input.selectionStart,e=input.selectionEnd;
  input.value=toPascalCase(input.value);
  input.setSelectionRange(s,e);
}

function apptLabel(appt) {
  const parts=[appt.startTime, appt.patientName];
  if(appt.patientPhone) parts.push(appt.patientPhone);
  const therapists=[appt.therapistName,appt.therapistName2,appt.therapistName3].filter(Boolean);
  if(therapists.length) parts.push(therapists.join(', '));
  if(appt.notes) parts.push(appt.notes);
  return parts.join(' · ');
}


// ── Time picker helpers ──
function getTimePicker(prefix) {
  const h = document.getElementById(`${prefix}-h`);
  const m = document.getElementById(`${prefix}-m`);
  if (!h || !m || h.value === '' || m.value === '') return '';
  return `${padZ(parseInt(h.value))}:${padZ(parseInt(m.value))}`;
}

function setTimePicker(prefix, timeStr) {
  if (!timeStr) return;
  const [h, m] = timeStr.split(':').map(Number);
  const hEl = document.getElementById(`${prefix}-h`);
  const mEl = document.getElementById(`${prefix}-m`);
  if (hEl) hEl.value = h;
  if (mEl) mEl.value = m;
}


// Handle minutes wrap-around with hour carry
function handleMinuteChange(mElId, hElId) {
  const mEl = document.getElementById(mElId);
  const hEl = document.getElementById(hElId);
  if (!mEl || !hEl) return;

  mEl.addEventListener('change', () => {
    let m = parseInt(mEl.value);
    let h = parseInt(hEl.value) || 0;

    if (isNaN(m)) return;

    if (m > 59) {
      // Went up past 59 → wrap to 00, increment hour
      mEl.value = 0;
      hEl.value = Math.min(23, h + 1);
    } else if (m < 0) {
      // Went down below 0 → wrap to 55, decrement hour
      mEl.value = 55;
      hEl.value = Math.max(0, h - 1);
    } else if (m < 5 && mEl.dataset.prev !== undefined && parseInt(mEl.dataset.prev) > 54) {
      // Was above 54, went down into low range — already handled by < 0 branch
    }
    mEl.dataset.prev = mEl.value;
    checkApptOverlap();
  });

  // Track previous value for direction detection
  mEl.addEventListener('mousedown', () => { mEl.dataset.prev = mEl.value; });
  mEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      mEl.dataset.prev = mEl.value;
      const cur = parseInt(mEl.value) || 0;
      const h = parseInt(hEl.value) || 0;
      if (e.key === 'ArrowUp' && cur > 54) {
        e.preventDefault();
        mEl.value = 0;
        hEl.value = Math.min(23, h + 1);
        checkApptOverlap();
      } else if (e.key === 'ArrowDown' && cur < 5) {
        e.preventDefault();
        if (cur === 0) {
          mEl.value = 55;
          hEl.value = Math.max(0, h - 1);
        } else {
          mEl.value = 0;
        }
        checkApptOverlap();
      }
    }
  });
}

function formatDateIt(dateStr) {
  const d=parseDateStr(dateStr); const wd=d.getDay();
  return `${WEEKDAY_NAMES[wd===0?4:wd-1]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

async function apiFetch(path,options={}) {
  const res=await fetch(apiUrl(path),{headers:{'Content-Type':'application/json'},...options});
  if(!res.ok){const text=await res.text();throw new Error(`API error ${res.status}: ${text}`);}
  if(res.status===204) return null;
  const ct=res.headers.get('content-type')||'';
  return ct.includes('application/json')?res.json():null;
}

// ──────────────────────────────────────────────
// STATE
// ──────────────────────────────────────────────

const state = {
  currentView: 'agenda',
  agendaView: localStorage.getItem('agendaView')||'month',
  agendaDate: new Date(),
  agendaLocationFilter: localStorage.getItem('agendaLocationFilter')||'',
  agendaSpecialistFilter: localStorage.getItem('agendaSpecialistFilter')||'',

  editingSpecialistId: null,
  availMonthDate: new Date(),
  availabilities: [],
  dragAvailId: null,

  editingTherapistId: null,

  popupAvailId: null,
  popupDate: null,

  apptModalAvailability: null,
  apptModalDate: null,
  apptModalClickedTime: null,
  apptModalAppointmentId: null,
  apptModalDayInfo: null,  // {availabilityStart, availabilityEnd, booked:[{startTime,endTime}]}
  autocompleteTimer: null,
  therapistAutocompleteTimer: null,
  patientSearchTimer: null,

  dragAppt: null,
  dragGhost: null,
};

// ──────────────────────────────────────────────
// CONFIRM MODAL
// ──────────────────────────────────────────────

function showConfirm(title,message) {
  return new Promise(resolve=>{
    document.getElementById('confirm-title').textContent=title;
    document.getElementById('confirm-message').textContent=message;
    const backdrop=document.getElementById('confirm-modal');
    backdrop.classList.add('open');
    const ok=document.getElementById('confirm-ok');
    const cancel=document.getElementById('confirm-cancel');
    function cleanup(r){backdrop.classList.remove('open');ok.removeEventListener('click',onOk);cancel.removeEventListener('click',onCancel);resolve(r);}
    function onOk(){cleanup(true);} function onCancel(){cleanup(false);}
    ok.addEventListener('click',onOk); cancel.addEventListener('click',onCancel);
  });
}

// ──────────────────────────────────────────────
// VIEW SWITCHING
// ──────────────────────────────────────────────

function showView(name,pushHistory=true) {
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('#sidebar nav button').forEach(b=>b.classList.remove('active'));
  const el=document.getElementById(`view-${name}`);
  if(el) el.classList.add('active');
  const btn=document.querySelector(`#sidebar nav button[data-view="${name}"]`);
  if(btn) btn.classList.add('active');
  state.currentView=name;
  if(pushHistory) history.pushState({view:name},'',window.location.href);
}

// ──────────────────────────────────────────────
// COLOR PICKER
// ──────────────────────────────────────────────

function renderColorPicker(selectedIndex) {
  const container=document.getElementById('color-picker');
  container.innerHTML='';
  PASTEL_COLORS.forEach((color,i)=>{
    const swatch=document.createElement('div');
    swatch.className='color-swatch'+(i===selectedIndex?' selected':'');
    swatch.style.background=color; swatch.title=`Colore ${i+1}`; swatch.dataset.index=i;
    swatch.addEventListener('click',()=>{container.querySelectorAll('.color-swatch').forEach(s=>s.classList.remove('selected'));swatch.classList.add('selected');});
    container.appendChild(swatch);
  });
}
function getSelectedColor() {
  const sel=document.querySelector('#color-picker .color-swatch.selected');
  return sel?parseInt(sel.dataset.index):0;
}

// ──────────────────────────────────────────────
// AGENDA FILTERS
// ──────────────────────────────────────────────

async function loadAgendaFilter() {
  const locationFilter = state.agendaLocationFilter;
  const specialistSel = document.getElementById('agenda-specialist-filter');

  // Set location dropdown
  document.getElementById('agenda-location-filter').value = locationFilter;

  // Load specialists filtered by location
  const url = locationFilter ? `specialists?location=${encodeURIComponent(locationFilter)}` : 'specialists';
  const specialists = await apiFetch(url);

  specialistSel.innerHTML = '<option value="">Tutti gli specialisti</option>';
  specialists.filter(s=>!s.isSuspended).forEach(s=>{
    const opt=document.createElement('option');
    opt.value=s.id; opt.textContent=s.name;
    if(String(s.id)===state.agendaSpecialistFilter) opt.selected=true;
    specialistSel.appendChild(opt);
  });

  // Keep specialist if still valid in the new location list, otherwise reset
  const stillValid=[...specialistSel.options].some(o=>o.value===state.agendaSpecialistFilter&&o.value!=='');
  if(!stillValid&&state.agendaSpecialistFilter!=='') {
    state.agendaSpecialistFilter='';
    localStorage.setItem('agendaSpecialistFilter','');
  }
  specialistSel.value=state.agendaSpecialistFilter;

  updatePrintButton();
}

function updatePrintButton() {
  const show = state.agendaView==='day' &&
    state.agendaLocationFilter!=='' &&
    state.agendaSpecialistFilter!=='';
  document.getElementById('btn-print').style.display = show ? 'inline-flex' : 'none';
}

// ──────────────────────────────────────────────
// SPECIALISTS LIST
// ──────────────────────────────────────────────

async function loadSpecialistsList() {
  const list=await apiFetch('specialists');
  const container=document.getElementById('specialists-list');
  container.innerHTML='';
  if(!list.length){container.innerHTML='<p style="padding:20px;color:#888;">Nessuno specialista presente.</p>';return;}
  list.forEach(s=>{
    const card=document.createElement('div');
    card.className='specialist-card'+(s.isSuspended?' suspended':'');
    const dot=document.createElement('div');
    dot.className='specialist-color-dot';
    dot.style.background=PASTEL_COLORS[s.colorIndex]||PASTEL_COLORS[0];
    const info=document.createElement('div');
    info.className='specialist-info';
    info.innerHTML=`
      <div class="name">${s.name}${s.isSuspended?' <em style="font-size:.75rem;color:#e53e3e;">(Sospeso)</em>':''}
        <span class="location-badge">${s.location}</span>
      </div>
      <div class="meta">${s.tipo||''}${s.tipo&&s.phone?' · ':''}${s.phone||''}</div>
    `;
    card.append(dot,info);
    card.addEventListener('click',()=>openSpecialistEdit(s.id));
    container.appendChild(card);
  });
}

async function openSpecialistEdit(id=null) {
  state.editingSpecialistId=id;
  state.availMonthDate=new Date();
  state.availabilities=[];
  document.getElementById('edit-view-title').textContent=id?'Modifica Specialista':'Nuovo Specialista';
  document.getElementById('btn-delete-specialist').style.display=id?'inline-flex':'none';

  const timeOpts=buildTimeOptions('00:00','23:55');
  populateSelect(document.getElementById('f-start'),timeOpts,'09:00');
  populateSelect(document.getElementById('f-end'),timeOpts,'17:00');
  document.getElementById('f-name').value='';
  document.getElementById('f-tipo').value='';
  document.getElementById('f-phone').value='';
  document.getElementById('f-slot').value='30';
  document.getElementById('f-location').value='Ponti Rossi';
  document.getElementById('f-suspended').checked=false;
  renderColorPicker(0);

  if(id){
    const s=await apiFetch(`specialists/${id}`);
    document.getElementById('f-name').value=s.name;
    document.getElementById('f-tipo').value=s.tipo;
    document.getElementById('f-phone').value=s.phone;
    document.getElementById('f-slot').value=s.defaultSlotMinutes;
    document.getElementById('f-location').value=s.location;
    document.getElementById('f-suspended').checked=s.isSuspended;
    populateSelect(document.getElementById('f-start'),timeOpts,s.defaultStartTime);
    populateSelect(document.getElementById('f-end'),timeOpts,s.defaultEndTime);
    renderColorPicker(s.colorIndex);
    state.availabilities=await apiFetch(`availabilities?specialistId=${id}`);
  }
  renderAvailCalendar();
  showView('specialist-edit');
}

async function saveSpecialist() {
  const name=toPascalCase(document.getElementById('f-name').value.trim());
  if(!name){alert('Il nome è obbligatorio.');return;}
  const dto={
    name, tipo:document.getElementById('f-tipo').value.trim(),
    phone:document.getElementById('f-phone').value.trim(),
    colorIndex:getSelectedColor(),
    isSuspended:document.getElementById('f-suspended').checked,
    defaultSlotMinutes:parseInt(document.getElementById('f-slot').value)||30,
    location:document.getElementById('f-location').value,
    defaultStartTime:document.getElementById('f-start').value,
    defaultEndTime:document.getElementById('f-end').value,
  };
  if(state.editingSpecialistId){
    await apiFetch(`specialists/${state.editingSpecialistId}`,{method:'PUT',body:JSON.stringify(dto)});
  } else {
    const result=await apiFetch('specialists',{method:'POST',body:JSON.stringify(dto)});
    state.editingSpecialistId=result.id;
  }
  await loadSpecialistsList();
  showView('specialists');
}

async function deleteSpecialist() {
  const name=document.getElementById('f-name').value.trim();
  const ok=await showConfirm('Elimina Specialista',`Eliminare "${name}"? Tutte le disponibilità e gli appuntamenti associati saranno rimossi.`);
  if(!ok) return;
  await apiFetch(`specialists/${state.editingSpecialistId}`,{method:'DELETE'});
  await loadSpecialistsList();
  showView('specialists');
}

// ──────────────────────────────────────────────
// THERAPISTS
// ──────────────────────────────────────────────

async function loadTherapistsList() {
  const list=await apiFetch('therapists');
  const container=document.getElementById('therapists-list');
  container.innerHTML='';
  if(!list.length){container.innerHTML='<p style="padding:20px;color:#888;">Nessun terapista presente.</p>';return;}
  list.forEach(t=>{
    const card=document.createElement('div');
    card.className='specialist-card'+(t.isSuspended?' suspended':'');
    const info=document.createElement('div');
    info.className='specialist-info';
    info.innerHTML=`
      <div class="name">${t.name}${t.isSuspended?' <em style="font-size:.75rem;color:#e53e3e;">(Sospeso)</em>':''}</div>
      <div class="meta">${t.phone||''}</div>
    `;
    card.appendChild(info);
    card.addEventListener('click',()=>openTherapistEdit(t.id));
    container.appendChild(card);
  });
}

async function openTherapistEdit(id=null) {
  state.editingTherapistId=id;
  document.getElementById('therapist-edit-title').textContent=id?'Modifica Terapista':'Nuovo Terapista';
  document.getElementById('btn-delete-therapist').style.display=id?'inline-flex':'none';
  document.getElementById('ft-name').value='';
  document.getElementById('ft-phone').value='';
  document.getElementById('ft-suspended').checked=false;

  const section=document.getElementById('therapist-appts-section');
  section.style.display='none';

  if(id){
    const t=await apiFetch(`therapists/${id}`);
    document.getElementById('ft-name').value=t.name;
    document.getElementById('ft-phone').value=t.phone||'';
    document.getElementById('ft-suspended').checked=t.isSuspended;

    const appts=await apiFetch(`therapists/${id}/appointments`);
    const listEl=document.getElementById('therapist-appts-list');
    listEl.innerHTML='';
    if(appts.length){
      section.style.display='block';
      appts.forEach(a=>{
        const row=document.createElement('div');
        row.className='therapist-appt-row';
        const dot=document.createElement('div');
        dot.className='spec-dot';
        dot.style.cssText=`width:10px;height:10px;border-radius:50%;background:${PASTEL_COLORS[a.specialistColorIndex]};flex-shrink:0;`;
        row.innerHTML=`
          <span style="min-width:160px;font-weight:500;">${formatDateIt(a.date)}</span>
          <span style="min-width:110px;color:#6b7280;">${a.startTime}–${a.endTime}</span>
          <span style="flex:1;">per <strong>${a.patientName}</strong> con ${a.specialistName}</span>
        `;
        row.insertBefore(dot,row.firstChild);
        listEl.appendChild(row);
      });
    }
  }
  showView('therapist-edit');
}

async function saveTherapist() {
  const name=toPascalCase(document.getElementById('ft-name').value.trim());
  if(!name){alert('Il nome è obbligatorio.');return;}
  const dto={name,phone:document.getElementById('ft-phone').value.trim(),isSuspended:document.getElementById('ft-suspended').checked};
  if(state.editingTherapistId){
    await apiFetch(`therapists/${state.editingTherapistId}`,{method:'PUT',body:JSON.stringify(dto)});
  } else {
    await apiFetch('therapists',{method:'POST',body:JSON.stringify(dto)});
  }
  await loadTherapistsList();
  showView('therapists');
}

async function deleteTherapist() {
  const name=document.getElementById('ft-name').value.trim();
  const ok=await showConfirm('Elimina Terapista',`Eliminare "${name}"?`);
  if(!ok) return;
  await apiFetch(`therapists/${state.editingTherapistId}`,{method:'DELETE'});
  await loadTherapistsList();
  showView('therapists');
}

// ──────────────────────────────────────────────
// AVAILABILITY MINI-CALENDAR
// ──────────────────────────────────────────────

function renderAvailCalendar() {
  const date=state.availMonthDate;
  const year=date.getFullYear(),month=date.getMonth();
  document.getElementById('avail-month-label').textContent=`${MONTH_NAMES[month]} ${year}`;
  const grid=document.getElementById('avail-calendar-grid');
  grid.innerHTML='';
  WEEKDAY_NAMES.forEach(name=>{const h=document.createElement('div');h.className='avail-day-header';h.textContent=name;grid.appendChild(h);});

  const firstDay=new Date(year,month,1);
  const startDate=weekStart(firstDay);
  const lastDay=new Date(year,month+1,0);
  const cells=[];
  let cursor=new Date(startDate);
  while(cursor<=lastDay||cells.length%5!==0){
    if(!isWeekend(cursor)) cells.push(new Date(cursor));
    cursor=addDays(cursor,1);
    if(cursor>addDays(lastDay,7)) break;
  }

  cells.forEach(cellDate=>{
    const isCurrentMonth=cellDate.getMonth()===month;
    const dateStr=toDateStr(cellDate);
    const todayStr=toDateStr(new Date());
    const cell=document.createElement('div');
    cell.className='avail-day-cell'+(!isCurrentMonth?' other-month':'')+(dateStr===todayStr?' today':'');
    cell.dataset.date=dateStr;
    const numEl=document.createElement('div');
    numEl.className='day-number'; numEl.textContent=cellDate.getDate();
    cell.appendChild(numEl);
    state.availabilities.filter(a=>a.date===dateStr).forEach(av=>cell.appendChild(createAvailChip(av)));
    if(isCurrentMonth){
      cell.addEventListener('click',e=>{if(e.target.closest('.avail-chip')) return;openAvailPopup(null,dateStr,cell);});
      cell.addEventListener('dragover',e=>{e.preventDefault();cell.style.background='#e8f0fe';});
      cell.addEventListener('dragleave',()=>{cell.style.background='';});
      cell.addEventListener('drop',async e=>{e.preventDefault();cell.style.background='';if(state.dragAvailId===null) return;await moveAvailability(state.dragAvailId,dateStr);});
    }
    grid.appendChild(cell);
  });
}

function createAvailChip(av) {
  const chip=document.createElement('div');
  chip.className='avail-chip'; chip.draggable=true; chip.dataset.id=av.id;
  chip.style.background=PASTEL_COLORS[getSelectedColor()]; chip.style.color='#333';
  const label=document.createElement('span'); label.textContent=`${av.startTime}–${av.endTime}`;
  const del=document.createElement('span'); del.className='chip-del'; del.textContent='✕';
  del.addEventListener('click',async e=>{e.stopPropagation();await deleteAvailability(av.id);});
  chip.append(label,del);
  chip.addEventListener('click',e=>{e.stopPropagation();openAvailPopup(av.id,av.date,chip.closest('.avail-day-cell'));});
  chip.addEventListener('dragstart',e=>{state.dragAvailId=av.id;e.dataTransfer.effectAllowed='move';});
  chip.addEventListener('dragend',()=>{state.dragAvailId=null;});
  return chip;
}

async function moveAvailability(id,newDateStr) {
  const av=state.availabilities.find(a=>a.id===id);
  if(!av) return;
  await apiFetch(`availabilities/${id}`,{method:'PUT',body:JSON.stringify({specialistId:state.editingSpecialistId,date:newDateStr,startTime:av.startTime,endTime:av.endTime})});
  state.availabilities=await apiFetch(`availabilities?specialistId=${state.editingSpecialistId}`);
  renderAvailCalendar();
}

async function deleteAvailability(id) {
  await apiFetch(`availabilities/${id}`,{method:'DELETE'});
  state.availabilities=state.availabilities.filter(a=>a.id!==id);
  renderAvailCalendar();
}

// ──────────────────────────────────────────────
// AVAILABILITY POPUP
// ──────────────────────────────────────────────

function openAvailPopup(availId,dateStr,anchorEl) {
  state.popupAvailId=availId; state.popupDate=dateStr;
  const d=parseDateStr(dateStr);
  document.getElementById('avail-popup-date').textContent=`${WEEKDAY_NAMES[d.getDay()===0?4:d.getDay()-1]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
  const timeOpts=buildTimeOptions('00:00','23:55');
  let startVal=document.getElementById('f-start').value||'09:00';
  let endVal=document.getElementById('f-end').value||'17:00';
  if(availId){const av=state.availabilities.find(a=>a.id===availId);if(av){startVal=av.startTime;endVal=av.endTime;}}
  populateSelect(document.getElementById('popup-start'),timeOpts,startVal);
  populateSelect(document.getElementById('popup-end'),timeOpts,endVal);
  const popup=document.getElementById('avail-popup');
  popup.style.display='block';
  const rect=anchorEl.getBoundingClientRect();
  let left=rect.right+8,top=rect.top;
  if(left+250>window.innerWidth) left=rect.left-250;
  if(top+200>window.innerHeight) top=window.innerHeight-210;
  popup.style.left=`${left}px`; popup.style.top=`${top}px`;
}

function closeAvailPopup() {
  document.getElementById('avail-popup').style.display='none';
  state.popupAvailId=null; state.popupDate=null;
}

async function saveAvailPopup() {
  const startTime=document.getElementById('popup-start').value;
  const endTime=document.getElementById('popup-end').value;
  if(timeToMinutes(startTime)>=timeToMinutes(endTime)){alert("L'orario di inizio deve essere precedente all'orario di fine.");return;}
  if(state.popupAvailId){
    await apiFetch(`availabilities/${state.popupAvailId}`,{method:'PUT',body:JSON.stringify({specialistId:state.editingSpecialistId,date:state.popupDate,startTime,endTime})});
  } else {
    if(!state.editingSpecialistId){
      const name=document.getElementById('f-name').value.trim();
      if(!name){alert('Salvare prima lo specialista (inserire almeno il nome).');return;}
      const dto={name:toPascalCase(name),tipo:document.getElementById('f-tipo').value.trim(),phone:document.getElementById('f-phone').value.trim(),colorIndex:getSelectedColor(),isSuspended:document.getElementById('f-suspended').checked,defaultSlotMinutes:parseInt(document.getElementById('f-slot').value)||30,location:document.getElementById('f-location').value,defaultStartTime:document.getElementById('f-start').value,defaultEndTime:document.getElementById('f-end').value};
      const result=await apiFetch('specialists',{method:'POST',body:JSON.stringify(dto)});
      state.editingSpecialistId=result.id;
    }
    await apiFetch('availabilities',{method:'POST',body:JSON.stringify({specialistId:state.editingSpecialistId,date:state.popupDate,startTime,endTime})});
  }
  state.availabilities=await apiFetch(`availabilities?specialistId=${state.editingSpecialistId}`);
  closeAvailPopup(); renderAvailCalendar();
}

// ──────────────────────────────────────────────
// AGENDA
// ──────────────────────────────────────────────

async function renderAgenda() {
  const view=state.agendaView;
  const anchor=state.agendaDate;
  const body=document.getElementById('agenda-body');
  body.innerHTML='';

  document.querySelectorAll('.view-toggle button').forEach(b=>b.classList.toggle('active',b.dataset.agview===view));

  let fromDate,toDate,label;
  if(view==='day'){
    fromDate=toDate=anchor;
    const wd=anchor.getDay();
    label=`${WEEKDAY_NAMES[wd===0?4:wd-1]} ${anchor.getDate()} ${MONTH_NAMES[anchor.getMonth()]} ${anchor.getFullYear()}`;
  } else if(view==='week'){
    fromDate=weekStart(anchor); toDate=addDays(fromDate,4);
    label=`${fromDate.getDate()} – ${toDate.getDate()} ${MONTH_NAMES[toDate.getMonth()]} ${toDate.getFullYear()}`;
  } else {
    fromDate=new Date(anchor.getFullYear(),anchor.getMonth(),1);
    toDate=new Date(anchor.getFullYear(),anchor.getMonth()+1,0);
    label=`${MONTH_NAMES[anchor.getMonth()]} ${anchor.getFullYear()}`;
  }

  document.getElementById('agenda-label').textContent=label;
  // Dynamic view header title
  const locName=state.agendaLocationFilter;
  const specSel=document.getElementById('agenda-specialist-filter');
  const specName=specSel&&specSel.value?specSel.options[specSel.selectedIndex]?.text:'';
  let agendaTitle='Agenda';
  if(locName) agendaTitle=`Agenda ${locName}`;
  if(locName&&specName) agendaTitle=`Agenda ${locName} per ${specName}`;
  document.querySelector('#view-agenda .view-header h2').textContent=agendaTitle;
  updatePrintButton();

  const filterParam=state.agendaSpecialistFilter?`&specialistId=${state.agendaSpecialistFilter}`:'';
  const [avails,appts]=await Promise.all([
    apiFetch(`availabilities?from=${toDateStr(fromDate)}&to=${toDateStr(toDate)}${filterParam}`),
    apiFetch(`appointments?from=${toDateStr(fromDate)}&to=${toDateStr(toDate)}${filterParam}`),
  ]);

  if(view==='day') renderAgendaDay(body,anchor,avails,appts);
  else if(view==='week') renderAgendaWeek(body,fromDate,avails,appts);
  else renderAgendaMonth(body,anchor,fromDate,toDate,avails,appts);
}

// ── Day view ──

function renderAgendaDay(container,date,avails,appts) {
  const dateStr=toDateStr(date);
  const dayAvails=avails.filter(a=>a.date===dateStr);
  const dayAppts=appts.filter(a=>a.date===dateStr);

  const wrap=document.createElement('div');
  wrap.className='agenda-day-grid'; wrap.style.flex='1';

  const timeCol=document.createElement('div'); timeCol.className='time-col';
  const dayCol=document.createElement('div'); dayCol.className='day-col';

  const header=document.createElement('div'); header.className='day-col-header';
  const wd=date.getDay();
  header.textContent=`${WEEKDAY_NAMES[wd===0?4:wd-1]} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`;
  dayCol.appendChild(header);

  const rowsWrap=document.createElement('div');
  rowsWrap.style.position='relative';

  const DAY_START_H=8, DAY_END_H=18;
  for(let h=DAY_START_H;h<DAY_END_H;h++){
    const lbl=document.createElement('div');
    lbl.className='time-slot-label'; lbl.textContent=`${padZ(h)}:00`;
    timeCol.appendChild(lbl);
    const row=document.createElement('div'); row.className='hour-row';
    const half=document.createElement('div'); half.className='half-hour-line';
    row.appendChild(half); rowsWrap.appendChild(row);
  }

  const DAY_OFFSET=8*60;
  dayAvails.forEach(av=>{
    const startM=timeToMinutes(av.startTime),endM=timeToMinutes(av.endTime);
    const topPx=(startM-DAY_OFFSET)*HOUR_HEIGHT/60,heightPx=(endM-startM)*HOUR_HEIGHT/60;
    const bg=document.createElement('div'); bg.className='avail-bg-block';
    bg.style.cssText=`top:${topPx}px;height:${heightPx}px;background:${PASTEL_COLORS[av.specialistColorIndex]};`;
    rowsWrap.appendChild(bg);
    const zone=document.createElement('div'); zone.className='avail-click-zone';
    zone.style.cssText=`top:${topPx}px;height:${heightPx}px;`;
    zone.title=`Aggiungi appuntamento — ${av.specialistName}`;
    zone.addEventListener('click',e=>{
      const relY=e.clientY-zone.getBoundingClientRect().top;
      const clickedMinutes=startM+Math.floor((relY/heightPx)*(endM-startM));
      const snapped=minutesToTime(Math.max(startM,Math.min(Math.round(clickedMinutes/5)*5,endM-5)));
      openApptModal(av,dateStr,snapped);
    });
    rowsWrap.appendChild(zone);
  });

  dayAppts.forEach(appt=>{
    const block=buildDayApptBlock(appt,avails,dateStr,rowsWrap,DAY_OFFSET);
    rowsWrap.appendChild(block);
  });

  dayCol.appendChild(rowsWrap);
  wrap.append(timeCol,dayCol);
  container.appendChild(wrap);

  // Drop zone for drag
  rowsWrap.addEventListener('dragover',e=>{
    e.preventDefault();
    if(!state.dragAppt) return;
    const rect=rowsWrap.getBoundingClientRect();
    const minutes=Math.round(((e.clientY-rect.top)/HOUR_HEIGHT)*60/5)*5;
    showDropIndicator(rowsWrap,minutes);
  });
  rowsWrap.addEventListener('dragleave',()=>removeDropIndicator(rowsWrap));
  rowsWrap.addEventListener('drop',async e=>{
    e.preventDefault(); removeDropIndicator(rowsWrap);
    if(!state.dragAppt) return;
    const rect=rowsWrap.getBoundingClientRect();
    const rawMinutes=DAY_OFFSET*1+Math.round(((e.clientY-rect.top)/HOUR_HEIGHT)*60/5)*5;
    await dropApptOnDay(rawMinutes,dateStr);
  });
}

function buildDayApptBlock(appt,avails,dateStr,container,dayOffset=0) {
  const startM=timeToMinutes(appt.startTime),endM=timeToMinutes(appt.endTime);
  const topPx=(startM-dayOffset)*HOUR_HEIGHT/60,heightPx=Math.max((endM-startM)*HOUR_HEIGHT/60,20);

  const block=document.createElement('div');
  block.className='appt-block'; block.draggable=true;
  block.style.cssText=`top:${topPx}px;height:${heightPx}px;background:${PASTEL_COLORS[appt.specialistColorIndex]};border-left-color:${PASTEL_DARK[appt.specialistColorIndex]};`;

  const nameEl=document.createElement('div'); nameEl.className='appt-name';
  nameEl.textContent=apptLabel(appt);
  block.appendChild(nameEl);

  // Notes editable on click — shown in modal
  block.addEventListener('click',e=>{
    e.stopPropagation();
    const av=avails.find(a=>a.id===appt.availabilityId);
    openApptModal(av,dateStr,appt.startTime,appt);
  });

  block.addEventListener('dragstart',e=>{
    state.dragAppt={...appt}; block.classList.add('dragging');
    e.dataTransfer.effectAllowed='move';
    const ghost=document.createElement('div');
    ghost.className='drag-ghost';
    ghost.style.cssText=`background:${PASTEL_COLORS[appt.specialistColorIndex]};border-left:3px solid ${PASTEL_DARK[appt.specialistColorIndex]};padding:4px 8px;`;
    ghost.textContent=apptLabel(appt); document.body.appendChild(ghost);
    state.dragGhost=ghost; e.dataTransfer.setDragImage(ghost,0,0);
  });
  block.addEventListener('dragend',()=>{
    block.classList.remove('dragging');
    if(state.dragGhost){state.dragGhost.remove();state.dragGhost=null;}
    state.dragAppt=null;
  });

  return block;
}

function showDropIndicator(container,minutes) {
  removeDropIndicator(container);
  const indicator=document.createElement('div');
  indicator.className='drop-indicator'; indicator.style.top=`${minutes*HOUR_HEIGHT/60}px`;
  container.appendChild(indicator);
}
function removeDropIndicator(container) { container.querySelectorAll('.drop-indicator').forEach(el=>el.remove()); }

async function dropApptOnDay(rawMinutes,dateStr) {
  if(!state.dragAppt) return;
  const appt=state.dragAppt;
  const duration=timeToMinutes(appt.endTime)-timeToMinutes(appt.startTime);
  const newStart=Math.max(0,Math.min(rawMinutes,24*60-duration));
  const newEnd=newStart+duration;
  const newStartStr=minutesToTime(newStart),newEndStr=minutesToTime(newEnd);

  const avails=await apiFetch(`availabilities?specialistId=${appt.specialistId}&from=${dateStr}&to=${dateStr}`);
  const av=avails.find(a=>timeToMinutes(a.startTime)<=newStart&&timeToMinutes(a.endTime)>=newEnd);

  if(!av){alert('Impossibile spostare l\'appuntamento: nessuna disponibilità copre questo orario.');return;}

  try {
    await apiFetch(`appointments/${appt.id}`,{method:'PUT',body:JSON.stringify({
      specialistId:appt.specialistId,availabilityId:av.id,date:dateStr,
      startTime:newStartStr,endTime:newEndStr,
      patientName:appt.patientName,patientPhone:appt.patientPhone,
      therapistId:appt.therapistId,therapistId2:appt.therapistId2||null,therapistId3:appt.therapistId3||null,notes:appt.notes||'',
    })});
    renderAgenda();
  } catch(err) {
    if(err.message.includes('409')) alert('Impossibile spostare: orario sovrapposto a un altro appuntamento.');
    else alert('Errore: '+err.message);
  }
}

// ── Week view ──

function renderAgendaWeek(container,fromDate,avails,appts) {
  const wrap=document.createElement('div');
  wrap.className='agenda-table-wrap'; wrap.style.flex='1';
  const table=document.createElement('table'); table.className='agenda-table';
  const thead=document.createElement('thead'); const headerRow=document.createElement('tr');
  const dates=[];
  for(let i=0;i<5;i++) dates.push(addDays(fromDate,i));
  dates.forEach(d=>{
    const th=document.createElement('th'); const wd=d.getDay();
    th.textContent=`${WEEKDAY_NAMES[wd===0?4:wd-1]} ${d.getDate()}`;
    if(sameDay(d,new Date())) th.style.color='#3a5276';
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow); table.appendChild(thead);
  const tbody=document.createElement('tbody'); const tr=document.createElement('tr');

  dates.forEach(d=>{
    const dateStr=toDateStr(d);
    const td=document.createElement('td');
    if(sameDay(d,new Date())) td.classList.add('today-cell');
    const dayAvails=avails.filter(a=>a.date===dateStr);
    const dayAppts=appts.filter(a=>a.date===dateStr);

    dayAvails.forEach(av=>{
      const chip=document.createElement('div'); chip.className='agenda-avail-chip';
      chip.style.background=PASTEL_COLORS[av.specialistColorIndex];
      chip.textContent=`${av.startTime}–${av.endTime} ${av.specialistName}`;
      chip.addEventListener('click',()=>openApptModal(av,dateStr,null));
      td.appendChild(chip);
    });

    dayAppts.forEach(appt=>{
      const chip=document.createElement('div'); chip.className='agenda-appt-chip';
      chip.draggable=true;
      chip.style.background=PASTEL_COLORS[appt.specialistColorIndex];
      chip.style.borderLeftColor=PASTEL_DARK[appt.specialistColorIndex];
      chip.textContent=apptLabel(appt); chip.title=apptLabel(appt);
      chip.addEventListener('click',()=>{const av=avails.find(a=>a.id===appt.availabilityId);openApptModal(av,dateStr,appt.startTime,appt);});
      chip.addEventListener('dragstart',e=>{
        state.dragAppt={...appt}; chip.style.opacity='0.4'; e.dataTransfer.effectAllowed='move';
        const ghost=document.createElement('div'); ghost.className='drag-ghost';
        ghost.style.cssText=`background:${PASTEL_COLORS[appt.specialistColorIndex]};padding:4px 8px;`;
        ghost.textContent=apptLabel(appt); document.body.appendChild(ghost);
        state.dragGhost=ghost; e.dataTransfer.setDragImage(ghost,0,0);
      });
      chip.addEventListener('dragend',()=>{chip.style.opacity='';if(state.dragGhost){state.dragGhost.remove();state.dragGhost=null;}state.dragAppt=null;});
      td.appendChild(chip);
    });

    td.addEventListener('dragover',e=>{e.preventDefault();td.style.background='#e8f0fe';});
    td.addEventListener('dragleave',()=>{td.style.background='';});
    td.addEventListener('drop',async e=>{e.preventDefault();td.style.background='';if(!state.dragAppt) return;await dropApptOnDay(timeToMinutes(state.dragAppt.startTime),dateStr);});
    tr.appendChild(td);
  });

  tbody.appendChild(tr); table.appendChild(tbody); wrap.appendChild(table); container.appendChild(wrap);
}

// ── Month view ──

function renderAgendaMonth(container,anchor,fromDate,toDate,avails,appts) {
  const wrap=document.createElement('div'); wrap.className='agenda-table-wrap'; wrap.style.flex='1';
  const table=document.createElement('table'); table.className='agenda-table';
  const thead=document.createElement('thead'); const headerRow=document.createElement('tr');
  WEEKDAY_NAMES.forEach(name=>{const th=document.createElement('th');th.textContent=name;headerRow.appendChild(th);});
  thead.appendChild(headerRow); table.appendChild(thead);

  const dates=[];
  let cursor=new Date(fromDate);
  while(cursor<=toDate){if(!isWeekend(cursor)) dates.push(new Date(cursor));cursor=addDays(cursor,1);}

  const tbody=document.createElement('tbody');
  const weeks=[]; let week=[];
  dates.forEach(d=>{week.push(d);if(d.getDay()===5||d===dates[dates.length-1]){weeks.push(week);week=[];}});

  weeks.forEach(weekDates=>{
    const tr=document.createElement('tr');
    weekDates.forEach(d=>{
      const dateStr=toDateStr(d);
      const td=document.createElement('td');
      if(sameDay(d,new Date())) td.classList.add('today-cell');
      const dateLabel=document.createElement('div'); dateLabel.className='cell-date'; dateLabel.textContent=d.getDate();
      td.appendChild(dateLabel);
      const dayAvails=avails.filter(a=>a.date===dateStr);
      const dayAppts=appts.filter(a=>a.date===dateStr);
      dayAvails.forEach(av=>{
        const bookedInAvail=dayAppts.filter(ap=>ap.availabilityId===av.id);
        const chip=document.createElement('div'); chip.className='agenda-avail-chip';
        chip.style.background=PASTEL_COLORS[av.specialistColorIndex]; chip.style.opacity='0.7';
        chip.textContent=av.specialistName; chip.style.cursor='pointer';
        chip.addEventListener('click',()=>openApptModal(av,dateStr,null));
        td.appendChild(chip);
        const counts=document.createElement('div'); counts.className='month-counts';
        counts.innerHTML=`<span class="booked">${bookedInAvail.length} prenotati</span><br><span class="free">${countFreeSlots(av,bookedInAvail)} liberi</span>`;
        td.appendChild(counts);
      });
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });

  table.appendChild(tbody); wrap.appendChild(table); container.appendChild(wrap);
}

function countFreeSlots(av,bookedAppts) {
  const availStart=timeToMinutes(av.startTime),availEnd=timeToMinutes(av.endTime);
  const booked=bookedAppts.map(a=>({start:timeToMinutes(a.startTime),end:timeToMinutes(a.endTime)})).sort((a,b)=>a.start-b.start);
  let freeSlots=0,cursor=availStart;
  booked.forEach(b=>{freeSlots+=Math.floor((b.start-cursor)/35);cursor=b.end;});
  freeSlots+=Math.floor((availEnd-cursor)/35);
  return freeSlots;
}

// ──────────────────────────────────────────────
// PRINT
// ──────────────────────────────────────────────

async function printDayView() {
  const dateStr=toDateStr(state.agendaDate);
  const specialistId=state.agendaSpecialistFilter;
  const location=state.agendaLocationFilter;

  const [avails,appts]=await Promise.all([
    apiFetch(`availabilities?specialistId=${specialistId}&from=${dateStr}&to=${dateStr}`),
    apiFetch(`appointments?specialistId=${specialistId}&from=${dateStr}&to=${dateStr}`),
  ]);

  const av=avails[0];
  if(!av) return;

  const specialistName=av.specialistName;
  const PX_PER_MIN=2.2;

  // Compute grid start/end: snap outward to 30-min marks, max 30 min before/after
  const availStartM=timeToMinutes(av.startTime);
  const availEndM=timeToMinutes(av.endTime);
  const gridStartM=Math.max(availStartM-30, Math.floor(availStartM/30)*30);
  const gridEndM=Math.min(availEndM+30, Math.ceil(availEndM/30)*30);
  const totalPx=(gridEndM-gridStartM)*PX_PER_MIN;

  function minToPx(m){ return (m-gridStartM)*PX_PER_MIN; }

  // Title
  const d=parseDateStr(dateStr);
  const wd=d.getDay();
  const dayNames=['Domenica','Lunedi','Martedi','Mercoledi','Giovedi','Venerdi','Sabato'];
  const title=`Appuntamenti di ${specialistName} per ${dayNames[wd]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;

  const printArea=document.getElementById('print-area')||createPrintArea();
  printArea.innerHTML='';

  const heading=document.createElement('div');
  heading.className='print-heading';
  heading.innerHTML=`<div class="print-title">${title}</div><div class="print-sub">${location}</div>`;
  printArea.appendChild(heading);

  // Timeline wrapper
  const timeline=document.createElement('div');
  timeline.className='print-timeline';
  timeline.style.height=totalPx+'px';

  const hourCol=document.createElement('div');
  hourCol.className='print-hour-col';
  hourCol.style.height=totalPx+'px';

  const apptCol=document.createElement('div');
  apptCol.className='print-appt-col';
  apptCol.style.height=totalPx+'px';

  // Availability zone (colored on screen, border-only in print via @media print CSS)
  const availBg=document.createElement('div');
  availBg.className='print-avail-bg';
  availBg.style.top=minToPx(availStartM)+'px';
  availBg.style.height=(availEndM-availStartM)*PX_PER_MIN+'px';
  apptCol.appendChild(availBg);

  // Hour ticks + lines every 30 min
  for(let m=gridStartM;m<=gridEndM;m+=30){
    const px=minToPx(m);

    const tick=document.createElement('div');
    tick.className='print-tick';
    tick.style.top=px+'px';
    tick.textContent=minutesToTime(m);
    hourCol.appendChild(tick);

    const line=document.createElement('div');
    line.className='print-hline';
    line.style.top=px+'px';
    apptCol.appendChild(line);
  }

  // Appointment boxes
  appts.forEach(a=>{
    const startM=timeToMinutes(a.startTime);
    const endM=timeToMinutes(a.endTime);
    const topPx=minToPx(startM);
    const heightPx=Math.max((endM-startM)*PX_PER_MIN,32);

    const box=document.createElement('div');
    box.className='print-appt-box';
    box.style.top=topPx+'px';
    box.style.height=heightPx+'px';

    const mainParts=[`${a.startTime}–${a.endTime}`,a.patientName,a.patientPhone||null,a.therapistName||null].filter(Boolean);
    const mainLine=document.createElement('div');
    mainLine.className='print-appt-main';
    mainLine.textContent=mainParts.join(' · ');
    box.appendChild(mainLine);

    if(a.notes){
      const notesLine=document.createElement('div');
      notesLine.className='print-appt-notes';
      notesLine.textContent=a.notes;
      box.appendChild(notesLine);
    }

    apptCol.appendChild(box);
  });

  timeline.appendChild(hourCol);
  timeline.appendChild(apptCol);
  printArea.appendChild(timeline);

  window.print();
}

function createPrintArea() {
  const el=document.createElement('div');
  el.id='print-area';
  document.body.appendChild(el);
  return el;
}

// ──────────────────────────────────────────────
// APPOINTMENT MODAL
// ──────────────────────────────────────────────

async function openApptModal(availability,dateStr,clickedTime,existingAppt=null) {
  state.apptModalAvailability=availability;
  state.apptModalDate=dateStr;
  state.apptModalClickedTime=clickedTime;
  state.apptModalAppointmentId=existingAppt?.id||null;

  const excludeId=existingAppt?.id||null;
  state.apptModalDayInfo=await apiFetch(`appointments/dayinfo?specialistId=${availability.specialistId}&availabilityId=${availability.id}&date=${dateStr}${excludeId?`&excludeAppointmentId=${excludeId}`:''}`);

  document.getElementById('appt-specialist-badge').innerHTML=
    `<strong>${availability.specialistName}</strong>${availability.specialistTipo?` — ${availability.specialistTipo}`:''}`;
  document.getElementById('appt-modal-title').textContent=existingAppt?'Modifica Appuntamento':'Nuovo Appuntamento';
  document.getElementById('appt-delete-btn').style.display=existingAppt?'inline-flex':'none';

  buildApptStartSelect(clickedTime,existingAppt);

  document.getElementById('appt-patient-name').value=existingAppt?.patientName||'';
  document.getElementById('appt-patient-phone').value=existingAppt?.patientPhone||'';
  document.getElementById('appt-notes').value=existingAppt?.notes||'';

  // Therapists
  setTherapistField(0, existingAppt?.therapistId||null, existingAppt?.therapistName||'');
  setTherapistField(1, existingAppt?.therapistId2||null, existingAppt?.therapistName2||'');
  setTherapistField(2, existingAppt?.therapistId3||null, existingAppt?.therapistName3||'');
  updateTherapistSlots();

  document.getElementById('appt-overlap-warning').classList.remove('visible');
  document.getElementById('appt-autocomplete').classList.remove('open');
  [0,1,2].forEach(i=>{
    const el=document.getElementById(`appt-therapist-autocomplete-${i}`);
    if(el) el.classList.remove('open');
  });
  document.getElementById('appt-modal').classList.add('open');
}



function buildApptStartSelect(preferredStart,existingAppt) {
  const dayInfo=state.apptModalDayInfo;
  let selectedStart=existingAppt?.startTime||preferredStart||dayInfo?.availabilityStart||'09:00';
  setTimePicker('appt-start', selectedStart);
  if(!existingAppt){
    const startM=timeToMinutes(selectedStart);
    const slotMin=state.apptModalAvailability?.specialistSlotMinutes||30;
    setTimePicker('appt-end', minutesToTime(startM+slotMin));
  } else {
    setTimePicker('appt-end', existingAppt.endTime||'');
  }
  checkApptOverlap();
}

function updateApptEndFromStart() {
  const startTime=getTimePicker('appt-start');
  if(!startTime) return;
  const startM=timeToMinutes(startTime);
  const slotMin=state.apptModalAvailability?.specialistSlotMinutes||30;
  setTimePicker('appt-end', minutesToTime(startM+slotMin));
  checkApptOverlap();
}

function checkApptOverlap() {
  const startVal=getTimePicker('appt-start');
  const endVal=getTimePicker('appt-end');
  const warning=document.getElementById('appt-overlap-warning');
  if(!startVal||!endVal){warning.classList.remove('visible');warning.textContent='';return;}
  const startM=timeToMinutes(startVal);
  const endM=timeToMinutes(endVal);
  const dayInfo=state.apptModalDayInfo;
  const messages=[];
  if(dayInfo){
    const availStartM=timeToMinutes(dayInfo.availabilityStart);
    const availEndM=timeToMinutes(dayInfo.availabilityEnd);
    if(startM<availStartM||endM>availEndM)
      messages.push(`⚠️ Fuori dalla disponibilità (${dayInfo.availabilityStart}–${dayInfo.availabilityEnd})`);
    const overlap=(dayInfo.booked||[]).find(b=>timeToMinutes(b.startTime)<endM&&timeToMinutes(b.endTime)>startM);
    if(overlap)
      messages.push(`⚠️ Sovrapposizione con appuntamento ${overlap.startTime}–${overlap.endTime}`);
  }
  if(messages.length){warning.textContent=messages.join(' · ');warning.classList.add('visible');}
  else{warning.textContent='';warning.classList.remove('visible');}
}

function closeApptModal() {
  document.getElementById('appt-modal').classList.remove('open');
  document.getElementById('appt-autocomplete').classList.remove('open');
  [0,1,2].forEach(i=>{
    const el=document.getElementById(`appt-therapist-autocomplete-${i}`);
    if(el) el.classList.remove('open');
  });
  state.apptModalAppointmentId=null;
}

async function saveApptModal() {
  const startTime=getTimePicker('appt-start');
  const endTime=getTimePicker('appt-end');
  const patientName=toPascalCase(document.getElementById('appt-patient-name').value.trim());
  const patientPhone=document.getElementById('appt-patient-phone').value.trim();
  const therapistId=document.getElementById('appt-therapist-id-0').value||null;
  const therapistId2=document.getElementById('appt-therapist-id-1').value||null;
  const therapistId3=document.getElementById('appt-therapist-id-2').value||null;
  const notes=document.getElementById('appt-notes').value;

  if(!patientName){alert('Il nome del paziente è obbligatorio.');return;}
  if(timeToMinutes(startTime)>=timeToMinutes(endTime)){alert("L'orario di inizio deve essere precedente all'orario di fine.");return;}

  const dto={
    specialistId:state.apptModalAvailability.specialistId,
    availabilityId:state.apptModalAvailability.id,
    date:state.apptModalDate,startTime,endTime,patientName,patientPhone,
    therapistId:therapistId?parseInt(therapistId):null,
    therapistId2:therapistId2?parseInt(therapistId2):null,
    therapistId3:therapistId3?parseInt(therapistId3):null,
    notes,
  };

  try {
    if(state.apptModalAppointmentId){
      await apiFetch(`appointments/${state.apptModalAppointmentId}`,{method:'PUT',body:JSON.stringify(dto)});
    } else {
      await apiFetch('appointments',{method:'POST',body:JSON.stringify(dto)});
    }
    closeApptModal(); renderAgenda();
  } catch(err) {
    if(err.message.includes('409')) alert('Esiste già un appuntamento in questo intervallo. Scegliere un orario diverso.');
    else alert('Errore nel salvataggio: '+err.message);
  }
}

async function deleteApptModal() {
  const apptId=state.apptModalAppointmentId;
  const ok=await showConfirm('Elimina Appuntamento','Eliminare questo appuntamento?');
  if(!ok) return;
  await apiFetch(`appointments/${apptId}`,{method:'DELETE'});
  closeApptModal(); renderAgenda();
}

// ── Patient autocomplete ──

async function handlePatientNameInput(e) {
  applyPascalCase(e.target);
  const val=e.target.value;
  const list=document.getElementById('appt-autocomplete');
  if(val.length<4){list.classList.remove('open');return;}
  clearTimeout(state.autocompleteTimer);
  state.autocompleteTimer=setTimeout(async()=>{
    const suggestions=await apiFetch(`appointments/patients?prefix=${encodeURIComponent(val)}`);
    list.innerHTML='';
    if(!suggestions.length){list.classList.remove('open');return;}
    suggestions.forEach(s=>{
      const item=document.createElement('div'); item.className='autocomplete-item';
      item.innerHTML=`${s.patientName}<div class="ac-phone">${s.patientPhone||''}</div>`;
      item.addEventListener('click',()=>{
        document.getElementById('appt-patient-name').value=s.patientName;
        document.getElementById('appt-patient-phone').value=s.patientPhone||'';
        list.classList.remove('open');
      });
      list.appendChild(item);
    });
    list.classList.add('open');
  },200);
}

// ── Therapist autocomplete ──

function setTherapistField(index, id, name) {
  const nameEl=document.getElementById(`appt-therapist-name-${index}`);
  const idEl=document.getElementById(`appt-therapist-id-${index}`);
  if(nameEl) nameEl.value=name||'';
  if(idEl) idEl.value=id||'';
}

function updateTherapistSlots() {
  // Show slot 1 if slot 0 has a value, show slot 2 if slot 1 has a value
  for(let i=1;i<3;i++){
    const prev=document.getElementById(`appt-therapist-id-${i-1}`);
    const row=document.getElementById(`therapist-row-${i}`);
    if(row) row.style.display=(prev&&prev.value)?'flex':'none';
  }
}

async function handleTherapistNameInput(e) {
  const index=parseInt(e.target.dataset.index);
  const val=e.target.value.trim();
  const list=document.getElementById(`appt-therapist-autocomplete-${index}`);
  document.getElementById(`appt-therapist-id-${index}`).value='';
  updateTherapistSlots();
  if(val.length<2){list.classList.remove('open');return;}
  clearTimeout(state.therapistAutocompleteTimer);
  state.therapistAutocompleteTimer=setTimeout(async()=>{
    const results=await apiFetch(`therapists/search?q=${encodeURIComponent(val)}`);
    list.innerHTML='';
    if(!results.length){list.classList.remove('open');return;}
    results.forEach(t=>{
      const item=document.createElement('div'); item.className='autocomplete-item';
      item.innerHTML=`${t.name}<div class="ac-phone">${t.phone||''}</div>`;
      item.addEventListener('click',()=>{
        document.getElementById(`appt-therapist-name-${index}`).value=t.name;
        document.getElementById(`appt-therapist-id-${index}`).value=t.id;
        list.classList.remove('open');
        updateTherapistSlots();
      });
      list.appendChild(item);
    });
    list.classList.add('open');
  },200);
}

// ──────────────────────────────────────────────
// PATIENTS VIEW
// ──────────────────────────────────────────────

async function handlePatientSearch(e) {
  const q=e.target.value.trim();
  const results=document.getElementById('patient-results');
  if(q.length<3){results.innerHTML='';return;}
  clearTimeout(state.patientSearchTimer);
  state.patientSearchTimer=setTimeout(async()=>{
    const patients=await apiFetch(`appointments/search?q=${encodeURIComponent(q)}`);
    results.innerHTML='';
    if(!patients.length){results.innerHTML='<p style="color:#888;">Nessun paziente trovato.</p>';return;}
    patients.forEach(p=>results.appendChild(buildPatientCard(p)));
  },250);
}

function buildPatientCard(p) {
  const card=document.createElement('div'); card.className='patient-card';
  const header=document.createElement('div'); header.className='patient-card-header';
  header.innerHTML=`
    <span class="patient-name">${p.patientName}</span>
    ${p.patientPhone?`<span class="patient-phone">${p.patientPhone}</span>`:''}
    ${p.futureCount>0?`<span class="patient-future">${p.futureCount} futuri</span>`:''}
    <span class="chevron">▶</span>
  `;
  const body=document.createElement('div'); body.className='patient-card-body';
  const footer=document.createElement('div'); footer.className='patient-card-footer';
  const vediTutti=document.createElement('button'); vediTutti.className='btn btn-secondary btn-sm';
  vediTutti.textContent='Vedi tutti';
  vediTutti.addEventListener('click',e=>{e.stopPropagation();openPatientAllModal(p);});
  footer.appendChild(vediTutti);
  let loaded=false;
  header.addEventListener('click',async()=>{
    const isOpen=header.classList.contains('open');
    header.classList.toggle('open',!isOpen);
    body.classList.toggle('open',!isOpen);
    footer.classList.toggle('open',!isOpen);
    if(!isOpen&&!loaded){
      loaded=true;
      body.innerHTML='<p style="color:#888;font-size:.85rem;">Caricamento...</p>';
      const appts=await apiFetch(`appointments/bypatient?name=${encodeURIComponent(p.patientName)}&phone=${encodeURIComponent(p.patientPhone||'')}`);
      const today=toDateStr(new Date());
      const future=appts.filter(a=>a.date>=today);
      body.innerHTML='';
      if(!future.length){body.innerHTML='<p style="color:#888;font-size:.85rem;padding:4px 0;">Nessun appuntamento futuro.</p>';}
      else{future.forEach(a=>body.appendChild(buildPatientApptRow(a,false)));}
    }
  });
  card.append(header,body,footer);
  return card;
}

function buildPatientApptRow(appt,isPast) {
  const row=document.createElement('div'); row.className='patient-appt-row';
  const dateEl=document.createElement('div'); dateEl.className='appt-date'; dateEl.textContent=formatDateIt(appt.date);
  const hoursEl=document.createElement('div'); hoursEl.className='appt-hours'; hoursEl.textContent=`${appt.startTime}–${appt.endTime}`;
  const specEl=document.createElement('div'); specEl.className='appt-spec';
  const dot=document.createElement('div'); dot.className='spec-dot'; dot.style.background=PASTEL_COLORS[appt.specialistColorIndex]||PASTEL_COLORS[0];
  specEl.append(dot,document.createTextNode(appt.specialistName));
  row.append(dateEl,hoursEl,specEl);
  if(!isPast){
    const actions=document.createElement('div'); actions.className='appt-actions';
    const editBtn=document.createElement('button'); editBtn.className='btn btn-secondary btn-sm'; editBtn.textContent='Modifica';
    editBtn.addEventListener('click',async()=>{
      const avails=await apiFetch(`availabilities?specialistId=${appt.specialistId}&from=${appt.date}&to=${appt.date}`);
      const av=avails.find(a=>a.id===appt.availabilityId);
      if(av) openApptModal(av,appt.date,appt.startTime,appt);
    });
    const delBtn=document.createElement('button'); delBtn.className='btn btn-danger btn-sm'; delBtn.textContent='Elimina';
    delBtn.addEventListener('click',async()=>{
      const ok=await showConfirm('Elimina Appuntamento',`Eliminare l'appuntamento del ${formatDateIt(appt.date)}?`);
      if(!ok) return;
      await apiFetch(`appointments/${appt.id}`,{method:'DELETE'});
      row.remove();
    });
    actions.append(editBtn,delBtn); row.appendChild(actions);
  }
  return row;
}

async function openPatientAllModal(p) {
  document.getElementById('patient-all-title').textContent=`${p.patientName} — tutti gli appuntamenti`;
  const list=document.getElementById('patient-all-list');
  list.innerHTML='<p style="color:#888;font-size:.85rem;">Caricamento...</p>';
  document.getElementById('patient-all-modal').classList.add('open');
  const appts=await apiFetch(`appointments/bypatient?name=${encodeURIComponent(p.patientName)}&phone=${encodeURIComponent(p.patientPhone||'')}`);
  list.innerHTML='';
  const today=toDateStr(new Date());
  appts.forEach(a=>{
    const row=document.createElement('div'); row.className='patient-all-row'+(a.isPast?' past':'');
    const dateEl=document.createElement('div'); dateEl.className='appt-date'; dateEl.textContent=formatDateIt(a.date);
    const hoursEl=document.createElement('div'); hoursEl.className='appt-hours'; hoursEl.textContent=`${a.startTime}–${a.endTime}`;
    const specEl=document.createElement('div'); specEl.className='appt-spec';
    const dot=document.createElement('div'); dot.className='spec-dot'; dot.style.background=PASTEL_COLORS[a.specialistColorIndex]||PASTEL_COLORS[0];
    specEl.append(dot,document.createTextNode(a.specialistName));
    row.append(dateEl,hoursEl,specEl); list.appendChild(row);
  });
  if(!appts.length) list.innerHTML='<p style="color:#888;font-size:.85rem;">Nessun appuntamento.</p>';
}

// ──────────────────────────────────────────────
// AGENDA NAVIGATION
// ──────────────────────────────────────────────

function agendaNavigate(direction) {
  const view=state.agendaView; const d=state.agendaDate;
  if(view==='day'){let next=addDays(d,direction);while(isWeekend(next)) next=addDays(next,direction);state.agendaDate=next;}
  else if(view==='week') state.agendaDate=addDays(d,direction*7);
  else state.agendaDate=new Date(d.getFullYear(),d.getMonth()+direction,1);
  renderAgenda();
}

// ──────────────────────────────────────────────
// BOOT
// ──────────────────────────────────────────────

document.addEventListener('DOMContentLoaded',()=>{

  // Initialise color arrays from CSS
  ({colors:PASTEL_COLORS,darks:PASTEL_DARK}=buildPastelArrays());

  // Sidebar
  document.querySelectorAll('#sidebar nav button[data-view]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const view=btn.dataset.view;
      if(view==='agenda'){showView('agenda');renderAgenda();}
      else if(view==='specialists'){showView('specialists');loadSpecialistsList();}
      else if(view==='therapists'){showView('therapists');loadTherapistsList();}
      else if(view==='patients'){showView('patients');document.getElementById('patient-search').value='';document.getElementById('patient-results').innerHTML='';}
    });
  });

  // Specialist actions
  document.getElementById('btn-new-specialist').addEventListener('click',()=>openSpecialistEdit(null));
  document.getElementById('btn-back-specialists').addEventListener('click',async()=>{await loadSpecialistsList();showView('specialists');});
  document.getElementById('btn-save-specialist').addEventListener('click',saveSpecialist);
  document.getElementById('btn-delete-specialist').addEventListener('click',deleteSpecialist);

  // Therapist actions
  document.getElementById('btn-new-therapist').addEventListener('click',()=>openTherapistEdit(null));
  document.getElementById('btn-back-therapists').addEventListener('click',async()=>{await loadTherapistsList();showView('therapists');});
  document.getElementById('btn-save-therapist').addEventListener('click',saveTherapist);
  document.getElementById('btn-delete-therapist').addEventListener('click',deleteTherapist);

  // Availability calendar
  document.getElementById('avail-prev').addEventListener('click',()=>{state.availMonthDate=new Date(state.availMonthDate.getFullYear(),state.availMonthDate.getMonth()-1,1);renderAvailCalendar();});
  document.getElementById('avail-next').addEventListener('click',()=>{state.availMonthDate=new Date(state.availMonthDate.getFullYear(),state.availMonthDate.getMonth()+1,1);renderAvailCalendar();});
  document.getElementById('popup-cancel').addEventListener('click',closeAvailPopup);
  document.getElementById('popup-save').addEventListener('click',saveAvailPopup);
  document.addEventListener('click',e=>{
    const popup=document.getElementById('avail-popup');
    if(popup.style.display==='block'&&!popup.contains(e.target)&&!e.target.closest('.avail-day-cell')) closeAvailPopup();
  });

  // Agenda toolbar
  document.querySelectorAll('.view-toggle button[data-agview]').forEach(btn=>{
    btn.addEventListener('click',()=>{state.agendaView=btn.dataset.agview;localStorage.setItem('agendaView',state.agendaView);renderAgenda();});
  });

  document.getElementById('agenda-location-filter').addEventListener('change',async e=>{
    state.agendaLocationFilter=e.target.value;
    localStorage.setItem('agendaLocationFilter',e.target.value);
    // Keep specialist selection; loadAgendaFilter will reset it if not in new location
    await loadAgendaFilter();
    renderAgenda();
  });

  document.getElementById('agenda-specialist-filter').addEventListener('change',e=>{
    state.agendaSpecialistFilter=e.target.value;
    localStorage.setItem('agendaSpecialistFilter',e.target.value);
    updatePrintButton();
    renderAgenda();
  });

  document.getElementById('agenda-prev').addEventListener('click',()=>agendaNavigate(-1));
  document.getElementById('agenda-next').addEventListener('click',()=>agendaNavigate(1));
  document.getElementById('agenda-today').addEventListener('click',()=>{state.agendaDate=new Date();renderAgenda();});
  document.getElementById('btn-print').addEventListener('click',printDayView);

  // Appointment modal
  document.getElementById('appt-cancel').addEventListener('click',closeApptModal);
  document.getElementById('appt-save').addEventListener('click',saveApptModal);
  document.getElementById('appt-delete-btn').addEventListener('click',deleteApptModal);
  document.getElementById('appt-modal').addEventListener('click',e=>{if(e.target===document.getElementById('appt-modal')) closeApptModal();});
  // Minutes wrap-around
  handleMinuteChange('appt-start-m','appt-start-h');
  handleMinuteChange('appt-end-m','appt-end-h');

  // Time picker change listeners
  ['appt-start-h','appt-start-m'].forEach(id=>{
    document.getElementById(id).addEventListener('change',()=>{updateApptEndFromStart();checkApptOverlap();});
    document.getElementById(id).addEventListener('input',checkApptOverlap);
  });
  ['appt-end-h','appt-end-m'].forEach(id=>{
    document.getElementById(id).addEventListener('change',checkApptOverlap);
    document.getElementById(id).addEventListener('input',checkApptOverlap);
  });
  document.getElementById('appt-patient-name').addEventListener('input',handlePatientNameInput);
  // Wire therapist inputs dynamically — they exist in HTML with fixed ids 0,1,2
  [0,1,2].forEach(i=>{
    const inp=document.getElementById(`appt-therapist-name-${i}`);
    if(inp) inp.addEventListener('input',handleTherapistNameInput);
    const clrBtn=document.getElementById(`appt-therapist-clear-${i}`);
    if(clrBtn) clrBtn.addEventListener('click',()=>{
      setTherapistField(i,null,'');
      updateTherapistSlots();
    });
  });
  document.addEventListener('click',e=>{
    if(!e.target.closest('#appt-autocomplete')&&!e.target.closest('#appt-patient-name')) document.getElementById('appt-autocomplete').classList.remove('open');
    [0,1,2].forEach(i=>{
      const list=document.getElementById(`appt-therapist-autocomplete-${i}`);
      const inp=document.getElementById(`appt-therapist-name-${i}`);
      if(list&&inp&&!e.target.closest(`#appt-therapist-autocomplete-${i}`)&&!e.target===inp) list.classList.remove('open');
    });
  });

  // Patient all modal
  document.getElementById('patient-all-close').addEventListener('click',()=>document.getElementById('patient-all-modal').classList.remove('open'));
  document.getElementById('patient-all-modal').addEventListener('click',e=>{if(e.target===document.getElementById('patient-all-modal')) document.getElementById('patient-all-modal').classList.remove('open');});

  // Patient search
  document.getElementById('patient-search').addEventListener('input',handlePatientSearch);

  // Pascal case
  document.getElementById('f-name').addEventListener('input',e=>applyPascalCase(e.target));
  document.getElementById('ft-name').addEventListener('input',e=>applyPascalCase(e.target));

  // Browser back button
  window.addEventListener('popstate',()=>{closeApptModal();closeAvailPopup();showView('agenda',false);renderAgenda();});
  history.pushState({view:'agenda'},'',window.location.href);

  // Initial load
  loadAgendaFilter().then(()=>renderAgenda());
});
