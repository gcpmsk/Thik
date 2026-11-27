/* =====================================================================
   🚨 EMERGENCY WALA — Live Stock · 🏬 Storage Hall · ⚙️ Settings
   ---------------------------------------------------------------------
   • sg_em_cfg  — settings (limit, 2 owner number, "1 qty = कितने किलो" table, Storage Hall limits/mapping)
   • sg_em_in   — सिर्फ़ opening stock / adjust (माल आवत Notebook से अपने आप आता है)
   • sg_em_hall — Storage Hall: {off:{item:गिनती-सुधार}, log:[], tasks:[]}
   गेहूँ का आवत = Notebook "माल आवत खाते" (NETT / FILL − 700g × बोरा).
   निकासी = हर Atta Receipt. Storage Hall का खाली बोरा / Pouch भी रसीद + Notebook से अपने आप घटता-बढ़ता है.
   Low-stock WhatsApp + AI call (गेहूँ आदि) n8n के cw_tick() से जाता है.
   ===================================================================== */
'use strict';
const EM_CFG = 'sg_em_cfg', EM_IN = 'sg_em_in', EM_HALL = 'sg_em_hall';
const EM = { tab: 'stock', stock: null, err: '', ttype: 'bora' };

/* Storage Hall के सामान */
const EM_HALL_ITEMS = [
  { k: 'cotton', n: 'खाली सूती बोरा', ico: '🧵', u: 'पीस', kgp: 0 },
  { k: 'pouch5', n: '5kg Pouch · Rolling Packet Bundle', ico: '🛍️', u: 'रोल', roll: true, kgp: 5 },
  { k: 'pouch10', n: '10kg Pouch · Rolling Packet Bundle', ico: '🛍️', u: 'रोल', roll: true, kgp: 10 },
  { k: 'bag18', n: 'Atta खाली बोरा 18kg', ico: '📦', u: 'पीस', kgp: 18 },
  { k: 'bag23', n: 'Atta खाली बोरा 23kg', ico: '📦', u: 'पीस', kgp: 23 },
  { k: 'bag48', n: 'Atta खाली बोरा 48kg', ico: '📦', u: 'पीस', kgp: 48 },
  { k: 'chokar', n: 'Chokar खाली बोरा', ico: '🌾', u: 'पीस', kgp: 30 },
  { k: 'plastic', n: 'Plastic खाली बोरा', ico: '🧺', u: 'पीस', kgp: 0 }
];
const EM_TTYPES = [['bora', '🧺 बोरा'], ['chakki', '⚙️ चक्की'], ['kutki', '🔨 कुटकी'], ['other', '➕ और काम']];
const EM_DEF = { jute: 0.7, bagKg: 50, nb: true, repeatH: 24, owners: ['', ''], from: '', waTemplate: '', waLang: 'hi',
  mats: [{ k: 'wheat', n: 'गेहूँ', unit: 'kg', limit: 200 }, { k: 'chana', n: 'चना', unit: 'kg', limit: 0 }],
  ded: { 'Atta Gold': { m: 'wheat', kg: 50 }, 'Atta 50kg': { m: 'wheat', kg: 50 }, 'Atta 47kg': { m: 'wheat', kg: 47 }, 'Atta 18kg': { m: 'wheat', kg: 18 }, 'Atta 10kg': { m: 'wheat', kg: 10 },
    'Atta 5kg': { m: 'wheat', kg: 5 }, 'Chokar (30kg)': { m: 'wheat', kg: 30 }, 'Sattu 200g': { m: 'chana', kg: 0.2 }, 'Sattu 500g': { m: 'chana', kg: 0.5 }, 'Besan 200g': { m: 'chana', kg: 0.2 }, 'Besan 500g': { m: 'chana', kg: 0.5 } },
  /* Storage Hall: limit (कितना कम होने पर LOW), roll (1 roll में कितने packet), map (रसीद का item → कौन सा सामान, 1 qty पर कितना) */
  hall: { limits: { cotton: 0, pouch5: 0, pouch10: 0, bag18: 0, bag23: 0, bag48: 0, chokar: 0, plastic: 0 }, roll: { pouch5: 0, pouch10: 0 },
    map: { 'Atta 5kg': { h: 'pouch5', n: 1 }, 'Atta 10kg': { h: 'pouch10', n: 1 }, 'Atta 18kg': { h: 'bag18', n: 1 }, 'Atta Gold': { h: 'bag23', n: 1 },
      'Atta 47kg': { h: 'bag48', n: 1 }, 'Atta 50kg': { h: 'bag48', n: 1 }, 'Chokar (30kg)': { h: 'chokar', n: 1 }, 'Jut Bora (Fresh)': { h: 'cotton', n: 1 }, 'Jut Bora (Normal)': { h: 'cotton', n: 1 } } } };
const emE = s => (typeof esc === 'function' ? esc(s) : String(s ?? ''));
const emN = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const emF = n => (Math.round(emN(n) * 10) / 10).toLocaleString('en-IN');
function emCfg() {
  let c = {}; try { c = JSON.parse(localStorage.getItem(EM_CFG) || '{}') || {}; } catch (e) {}
  const d = JSON.parse(JSON.stringify(EM_DEF)), r = Object.assign(d, c), h = c.hall || {};
  r.hall = { limits: Object.assign({}, EM_DEF.hall.limits, h.limits || {}), roll: Object.assign({}, EM_DEF.hall.roll, h.roll || {}), map: h.map || JSON.parse(JSON.stringify(EM_DEF.hall.map)) };
  return r;
}
function emArr(k) { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function emSet(k, v) { localStorage.setItem(k, JSON.stringify(v)); try { window.sgSync && window.sgSync.push(); } catch (e) {} }
function emHall() { let h = {}; try { h = JSON.parse(localStorage.getItem(EM_HALL) || '{}') || {}; } catch (e) {} return { off: h.off || {}, log: Array.isArray(h.log) ? h.log : [], tasks: Array.isArray(h.tasks) ? h.tasks : [] }; }
const emHallSet = h => emSet(EM_HALL, h);
const emId = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const emYmd = d => { const p = String(d || '').split('-'); return p.length === 3 && p[2].length === 4 ? p[2] + p[1] + p[0] : ''; };
const emLow = s => String(s || '').trim().toLowerCase();

/* ---------- 🧮 पूरा हिसाब (Notebook + रसीदें + Pending order) — सब localStorage से ---------- */
function emCalc() {
  const c = emCfg(), hall = emHall(), from = emYmd(c.from) || '00000000', jute = emN(c.jute), bagKg = emN(c.bagKg) || 50;
  const R = { c, hall, matIn: {}, matOut: {}, pendKg: {}, hUse: {}, hPend: {}, bIn: 0, pIn: 0, kgB: 0, rc: { n: 0, kg: 0 }, pend: { n: 0, kg: 0 }, unmapped: [] };
  const dedL = {}; Object.keys(c.ded).forEach(k => { dedL[emLow(k)] = c.ded[k]; });
  const mapL = {}; Object.keys(c.hall.map).forEach(k => { mapL[emLow(k)] = c.hall.map[k]; });
  const addIn = (m, v) => { R.matIn[m] = (R.matIn[m] || 0) + v; }, addOut = (m, v) => { R.matOut[m] = (R.matOut[m] || 0) + v; };
  const bagIn = (kg, bags, plastic) => { if (kg > 0 && bags > 0) { R.kgB += kg; R.bIn += bags; R.pIn += Math.min(bags, Math.max(0, plastic)); } };
  /* सिर्फ़ Opening / adjust entry */
  emArr(EM_IN).forEach(e => { if (e.cut || (emYmd(e.date) && emYmd(e.date) < from)) return; const q = emN(e.net);
    if (e.dir === 'out') addOut(e.mat, q); else { addIn(e.mat, q); if (e.mat === 'wheat') bagIn(q, emN(e.bags), emN(e.plastic)); } });
  const today = emYmd(typeof DATE !== 'undefined' ? DATE : '');
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i); if (!k) continue; let d;
    if (k.indexOf('sg_nb_') === 0 && emYmd(d = k.slice(6)) >= from) {
      if (!c.nb) continue; let db = null; try { db = JSON.parse(localStorage.getItem(k)); } catch (e) {}
      ((db && db.maal) || []).forEach(m => { if (m.cut || (m.cat && m.cat !== 'wheat') || m.kind === 'simple') return;
        const pic = emN(m.pic), kg = Math.max(0, (emN(m.nett) || emN(m.fillTotal)) - jute * pic); addIn('wheat', kg); bagIn(kg, pic, emN(m.plastic)); });
    } else if (k.indexOf('sg_arcpt_') === 0 && emYmd(d = k.slice(9)) >= from) {
      let arr = []; try { arr = JSON.parse(localStorage.getItem(k)) || []; } catch (e) {}
      arr.forEach(r => { if (!r || r.cancelled || r.tvCut) return; if (emYmd(d) === today) R.rc.n++;
        (r.items || []).forEach(it => { const q = emN(it.qty), nm = emLow(it.name), dd = dedL[nm], hm = mapL[nm]; if (!(q > 0)) return;
          if (dd) { addOut(dd.m, q * emN(dd.kg)); if (emYmd(d) === today && dd.m === 'wheat') R.rc.kg += q * emN(dd.kg); }
          else if (nm && R.unmapped.indexOf(it.name) < 0) R.unmapped.push(String(it.name).trim());
          if (hm && hm.h) R.hUse[hm.h] = (R.hUse[hm.h] || 0) + q * (emN(hm.n) || 1); }); });
    }
  }
  /* Pending order (बाक़ी item) */
  try { (typeof ordPending === 'function' ? ordPending() : []).forEach(o => { R.pend.n++;
    (typeof ordRemain === 'function' ? ordRemain(o) : o.items || []).forEach(it => { const q = emN(it.qty), nm = emLow(it.name), dd = dedL[nm], hm = mapL[nm]; if (!(q > 0)) return;
      if (dd) { R.pendKg[dd.m] = (R.pendKg[dd.m] || 0) + q * emN(dd.kg); if (dd.m === 'wheat') R.pend.kg += q * emN(dd.kg); }
      if (hm && hm.h) R.hPend[hm.h] = (R.hPend[hm.h] || 0) + q * (emN(hm.n) || 1); }); }); } catch (e) {}
  /* गेहूँ ख़त्म होते ही उसके बोरे ख़ाली: Plastic जितने भरे, बाक़ी सब सूती */
  const avgKg = R.bIn > 0 ? R.kgB / R.bIn : bagKg, used = Math.min(R.bIn, avgKg > 0 ? (R.matOut.wheat || 0) / avgKg : 0), pr = R.bIn > 0 ? R.pIn / R.bIn : 0;
  R.empty = { used, plastic: used * pr, cotton: used * (1 - pr), bIn: R.bIn, pIn: R.pIn };
  /* Storage Hall — उपलब्ध = हाथ की गिनती (off) + अपने आप जुड़ना/घटना */
  R.items = EM_HALL_ITEMS.map(it => {
    const per = it.roll ? emN(c.hall.roll[it.k]) : 1, use = R.hUse[it.k] || 0, pend = R.hPend[it.k] || 0;
    let plus = 0, minus = 0, src = '';
    if (it.k === 'cotton') { plus = R.empty.cotton; minus = use; src = 'गेहूँ ख़ाली हुआ +' + emF(plus) + ' · बिका/निकला −' + emF(minus); }
    else if (it.k === 'plastic') { plus = R.empty.plastic; src = 'गेहूँ ख़ाली हुआ +' + emF(plus); }
    else { minus = per > 0 ? use / per : 0; src = per > 0 ? 'रसीद से −' + emF(minus) + ' ' + it.u : (it.roll ? '⚠️ Settings में 1 roll = कितने packet भरें' : 'रसीद से −' + emF(minus)); }
    const off = emN(hall.off[it.k]), auto = plus - minus, avail = off + auto, need = per > 0 ? pend / per : pend;
    const limit = emN(c.hall.limits[it.k]);
    return Object.assign({}, it, { per, off, auto, avail, need, more: Math.max(0, need - avail), limit, low: limit > 0 && avail <= limit, src,
      pcs: it.roll ? avail * per : avail, kg: it.roll ? avail * per * it.kgp : avail * it.kgp }); });
  return R;
}

function emOpen() { emRender(); emLoad(); }
window.emOpen = emOpen;
async function emLoad() {
  try { if (typeof cwFlush === 'function') await cwFlush(); EM.stock = await cwApi({ view: 'stock' }); EM.err = ''; } catch (e) { EM.err = e.message || String(e); }
  if (EM.tab === 'stock') emPane();
}
function emRender() {
  const el = document.getElementById('em-body'); if (!el) return;
  const tabs = [['stock', '📦 Live Stock'], ['hall', '🏬 Storage Hall'], ['set', '⚙️ Settings']];
  el.innerHTML = `<div class="cw-head"><button class="back-btn" data-go="home">← Home</button>
      <div class="cw-title">🚨 EMERGENCY WALA<small>Live Stock · Storage Hall · Low-Stock Alert</small></div><button class="cw-go grey sm" id="em-ref">↻ Refresh</button></div>
    <div class="cw-tabs">${tabs.map(t => `<button class="cw-tab ${EM.tab === t[0] ? 'on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="em-pane"></div>`;
  el.querySelectorAll('.cw-tab').forEach(b => b.addEventListener('click', () => { EM.tab = b.dataset.t; emRender(); if (EM.tab === 'stock') emLoad(); }));
  el.querySelector('#em-ref').addEventListener('click', () => { toast('↻'); emLoad(); emPane(); });
  emPane();
}
function emPane() { const el = document.getElementById('em-pane'); if (!el) return; ({ stock: emStock, hall: emHallPane, set: emSettings })[EM.tab](el); }

/* ---------- 📅 काम / तारीख़ का छोटा हिस्सा (Live Stock में भी दिखता है) ---------- */
function emTaskWhen(iso) {
  const t = new Date(); t.setHours(0, 0, 0, 0); const d = new Date(iso + 'T00:00:00'); if (isNaN(d)) return { txt: iso, cls: '' };
  const n = Math.round((d - t) / 864e5);
  return n === 0 ? { txt: 'आज', cls: 'now' } : n === 1 ? { txt: 'कल', cls: 'soon' } : n > 1 ? { txt: n + ' दिन बाद', cls: n <= 3 ? 'soon' : '' } : { txt: -n + ' दिन देर', cls: 'late' };
}
const emTIco = k => (EM_TTYPES.find(t => t[0] === k) || ['', '📌'])[1].split(' ')[0];
const emDmy = iso => { const p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : iso; };
function emTasksHtml(h, withBtn) {
  const list = h.tasks.filter(t => !t.done).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return list.length ? list.map(t => { const w = emTaskWhen(t.date);
    return `<div class="em-e em-task ${w.cls}"><span style="font-size:18px">${emTIco(t.type)}</span><b>${emE(t.title)}</b><small>${emE(emDmy(t.date))}${t.note ? ' · ' + emE(t.note) : ''}</small><span class="em-when ${w.cls}">${emE(w.txt)}</span>${withBtn ? `<button data-tdone="${emE(t.id)}">✔ हो गया</button><button data-tdel="${emE(t.id)}">🗑</button>` : ''}</div>`; }).join('')
    : '<div class="tvempty">— कोई तारीख़ का काम नहीं —</div>';
}
function emWireTasks(el) {
  el.querySelectorAll('[data-tdone]').forEach(b => b.addEventListener('click', () => { const h = emHall(), t = h.tasks.find(x => x.id === b.dataset.tdone); if (t) { t.done = true; emHallSet(h); emPane(); } }));
  el.querySelectorAll('[data-tdel]').forEach(b => b.addEventListener('click', () => { if (!window.confirm('यह काम हटा दें?')) return; const h = emHall(); h.tasks = h.tasks.filter(x => x.id !== b.dataset.tdel); emHallSet(h); emPane(); }));
}

/* ---------- 📦 Live Stock ---------- */
function emCard(o) {
  const pct = o.limit > 0 ? Math.max(3, Math.min(100, o.cur / (o.limit * 3) * 100)) : 100;
  return `<div class="em-mat ${o.low ? 'low' : ''}"><h5>${o.ico || ''} ${emE(o.n)}${o.low ? '<span class="em-low">LOW STOCK</span>' : ''}</h5>
    <div class="big">${emF(o.cur)}<small>${emE(o.u)}</small></div>${o.kgLine ? `<div class="sub">${o.kgLine}</div>` : ''}
    <div class="em-rows"><div>📋 Order चाहिए<b>${emF(o.need)} ${emE(o.u)}</b></div><div class="${o.more > 0 ? 'bad' : 'ok'}">➕ और चाहिए<b>${o.more > 0 ? emF(o.more) + ' ' + emE(o.u) : 'ज़रूरत नहीं ✔'}</b></div>
      <div>🔔 Limit<b>${o.limit > 0 ? emF(o.limit) + ' ' + emE(o.u) : 'set नहीं'}</b></div></div>
    ${o.src ? `<div class="sub">${o.src}</div>` : ''}<div class="em-meter"><i style="width:${pct}%"></i></div></div>`;
}
function emStock(el) {
  const R = emCalc(), c = R.c, s = EM.stock, h = R.hall, own = (c.owners || []).filter(x => String(x || '').replace(/\D/g, '').length >= 10).length;
  const matCards = c.mats.filter(m => m.k !== 'pbag').map(m => { const kg = m.unit === 'kg', inn = R.matIn[m.k] || 0, out = R.matOut[m.k] || 0, bal = inn - out, bagKg = emN(c.bagKg) || 50, pk = R.pendKg[m.k] || 0;
    const cur = kg ? bal / bagKg : bal, need = kg ? pk / bagKg : pk, lim = emN(m.limit);
    return emCard({ ico: m.k === 'wheat' ? '🌾' : '🫘', n: m.n, u: kg ? 'बोरा' : 'पीस', cur, need, more: Math.max(0, need - cur), limit: lim, low: lim > 0 && cur <= lim,
      kgLine: kg ? `= <b>${emF(bal)} किलो</b> (${emE(String(bagKg))} kg/बोरा) · Order के लिए ${emF(pk)} kg · और चाहिए <b>${emF(Math.max(0, pk - bal))} kg</b>` : '',
      src: kg ? `आवत ${emF(inn)} kg − निकासी ${emF(out)} kg` : `आवत ${emF(inn)} − निकासी ${emF(out)}` }); }).join('');
  const hallCards = R.items.map(i => emCard({ ico: i.ico, n: i.n, u: i.u, cur: i.avail, need: i.need, more: i.more, limit: i.limit, low: i.low,
    kgLine: i.roll ? `= ${emF(i.pcs)} packet${i.kgp ? ' · ' + emF(i.kg) + ' kg आटा' : ''}` : (i.kgp ? `= ${emF(i.kg)} kg आटा भरने लायक` : ''), src: emE(i.src) })).join('');
  const lows = R.items.filter(i => i.low).map(i => i.n).concat(c.mats.filter(m => m.k !== 'pbag' && emN(m.limit) > 0 && (m.unit === 'kg' ? ((R.matIn[m.k] || 0) - (R.matOut[m.k] || 0)) / (emN(c.bagKg) || 50) : (R.matIn[m.k] || 0) - (R.matOut[m.k] || 0)) <= emN(m.limit)).map(m => m.n));
  el.innerHTML = `${!c.from ? '<div class="cw-warn" style="margin-bottom:10px">⚠️ पहले ⚙️ Settings में <b>Stock कब से गिनना है</b> (तारीख़) और आज का गिना हुआ गेहूँ भरें — वरना पुरानी सारी रसीदें घट जाएँगी.</div>' : ''}
    ${own < 2 ? '<div class="cw-warn" style="margin-bottom:10px">⚠️ ⚙️ Settings में दोनों Owner नंबर भरें — तभी Low-Stock alert जाएगा.</div>' : ''}
    ${lows.length ? `<div class="cw-warn" style="margin-bottom:10px;background:#fee2e2;color:#991b1b">🚨 LOW STOCK: <b>${lows.map(emE).join(' · ')}</b></div>` : ''}
    <div class="cw-card"><h4>📅 आने वाले काम <small>Storage Hall में जो तारीख़ डाली है</small></h4>${emTasksHtml(h, true)}</div>
    <h4 class="em-h">🌾 माल (Notebook + रसीद से अपने आप)</h4><div class="em-grid">${matCards}</div>
    <h4 class="em-h">🏬 Storage Hall — खाली बोरा / Pouch</h4><div class="em-grid">${hallCards}</div>
    <div class="cw-card"><h4>📊 आज <small>${emE((s && s.at) || '')}</small></h4><div class="cw-pf">
      <div>आज रसीद कटी<b>${emE(String(R.rc.n))}</b></div><div>आज गेहूँ का माल निकला<b>${emF(R.rc.kg)} kg</b></div>
      <div>Pending order<b>${emE(String(R.pend.n))}</b></div><div>Pending के लिए गेहूँ चाहिए<b>${emF(R.pend.kg)} kg</b></div>
      <div>गेहूँ से ख़ाली हुए बोरे<b>${emF(R.empty.used)}</b></div><div>कुल बोरा आया (Notebook)<b>${emF(R.empty.bIn)} <small>(Plastic ${emF(R.empty.pIn)})</small></b></div></div>
      ${R.unmapped.length ? `<div class="cw-warn">⚠️ इन item की "1 qty = कितने किलो" setting नहीं है, इसलिए stock से नहीं घट रहे: <b>${R.unmapped.map(emE).join(', ')}</b> — ⚙️ Settings में जोड़ें</div>` : ''}</div>
    <div class="cw-card"><h4>🔔 पिछले Alert</h4>${s && (s.alerts || []).length ? s.alerts.map(a => `<div class="em-e"><small>${emE(a.t)}</small><span>${emE(a.body)}</span></div>`).join('') : `<div class="tvempty">${EM.err && !s ? '⚠️ ' + emE(EM.err) : '— अभी तक कोई alert नहीं गया —'}</div>`}</div>`;
  emWireTasks(el);
}

/* ---------- 🏬 Storage Hall ---------- */
function emHallPane(el) {
  const R = emCalc(), h = R.hall, c = R.c, today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  el.innerHTML = `<div class="cw-card"><h4>🏬 Storage Hall — अभी कितना available है <small>नीचे गिनकर भरें → ✅ Save. आगे का घटना-बढ़ना अपने आप</small></h4>
      <table class="em-tbl" id="eh-t"><tr><th>सामान</th><th>अभी Available (${'गिनती'})</th><th>अपने आप</th><th>Order चाहिए</th></tr>
      ${R.items.map(i => `<tr data-k="${i.k}"><td>${i.ico} <b>${emE(i.n)}</b><br><small>${i.roll ? (i.per > 0 ? '1 roll = ' + emF(i.per) + ' packet' : '⚠️ Settings में 1 roll = कितने packet भरें') : i.u}</small></td>
        <td><input type="number" inputmode="decimal" class="eh-v" value="${emE(String(Math.round(i.avail * 10) / 10))}"> <small>${emE(i.u)}</small></td>
        <td><small>${emE(i.src)}</small></td><td>${emF(i.need)} ${emE(i.u)}${i.more > 0 ? `<br><b style="color:#b91c1c">और चाहिए ${emF(i.more)}</b>` : ''}</td></tr>`).join('')}</table>
      <div class="cw-bar"><span class="cw-chip ord">Plastic बोरा = Notebook माल आवत की entry में भरा Plastic (P) | बाक़ी सब सूती</span><button class="cw-go" id="eh-save">✅ Save — Storage Hall भरा</button></div></div>
    <div class="cw-card"><h4>➕ तुरंत जोड़ें / घटाएँ <small>नया बोरा / Pouch आया या ख़राब हुआ</small></h4><div class="cw-form">
      <label>सामान<select id="ea-k">${EM_HALL_ITEMS.map(i => `<option value="${i.k}">${emE(i.n)}</option>`).join('')}</select></label>
      <label>क्या हुआ<select id="ea-d"><option value="1">⬇ आया (जुड़ेगा)</option><option value="-1">⬆ गया / ख़राब (घटेगा)</option></select></label>
      <label>संख्या<input type="number" inputmode="decimal" id="ea-q"></label><label class="w">नोट<input id="ea-n" placeholder="कहाँ से / क्यों"></label></div>
      <div class="cw-bar"><button class="cw-go" id="ea-save">💾 जोड़ें</button></div></div>
    <div class="cw-card"><h4>📅 काम / तारीख़ जोड़ें <small>बोरा · चक्की · कुटकी · कुछ भी — तारीख़ Live Stock में दिखेगी</small></h4><div class="cw-form">
      <label>किस चीज़ का काम<select id="et-type">${EM_TTYPES.map(t => `<option value="${t[0]}" ${EM.ttype === t[0] ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></label>
      <label>तारीख़<input type="date" id="et-date" value="${today}"></label>
      <label class="w">काम<input id="et-title" placeholder="जैसे: चक्की की सफ़ाई / कुटकी का मशीन ठीक / 500 बोरा मँगाना"></label>
      <label class="w">नोट<input id="et-note" placeholder="optional"></label></div>
      <div class="cw-bar"><button class="cw-go" id="et-save">📌 काम जोड़ें</button></div>
      <h4 style="margin-top:10px">📋 बाक़ी काम</h4>${emTasksHtml(h, true)}
      ${h.tasks.some(t => t.done) ? `<h4 style="margin-top:10px">✔ हो चुके काम</h4>${h.tasks.filter(t => t.done).slice(-10).reverse().map(t => `<div class="em-e cut"><span>${emTIco(t.type)}</span><b>${emE(t.title)}</b><small>${emE(emDmy(t.date))}</small></div>`).join('')}` : ''}</div>
    <div class="cw-card"><h4>📒 Storage Hall की entry <small>${h.log.length}</small></h4>${h.log.slice().reverse().slice(0, 60).map(e => `<div class="em-e ${e.d < 0 ? 'out' : ''}"><small>${emE(e.date)} ${emE(e.ts || '')}</small><b>${emE((EM_HALL_ITEMS.find(i => i.k === e.k) || { n: e.k }).n)}</b><span>${emE(e.note || '')}</span><span class="q">${e.d < 0 ? '−' : '+'}${emF(Math.abs(e.q))}</span></div>`).join('') || '<div class="tvempty">— अभी कोई entry नहीं —</div>'}</div>`;
  const g = id => el.querySelector(id), stamp = () => ({ date: typeof DATE !== 'undefined' ? DATE : '', ts: typeof nowTS === 'function' ? nowTS() : '' });
  g('#eh-save').addEventListener('click', () => { const hh = emHall(), Rn = emCalc(); let n = 0;
    el.querySelectorAll('#eh-t tr[data-k]').forEach(r => { const k = r.dataset.k, v = emN(r.querySelector('.eh-v').value), it = Rn.items.find(x => x.k === k); if (!it) return;
      const off = Math.round((v - it.auto) * 100) / 100; if (Math.abs(off - emN(hh.off[k])) > 0.001) { hh.log.push(Object.assign({ id: emId(), k, d: v - it.avail >= 0 ? 1 : -1, q: Math.round((v - it.avail) * 100) / 100, note: 'गिनती से Save (Available = ' + emF(v) + ')' }, stamp())); n++; }
      hh.off[k] = off; });
    emHallSet(hh); toast('✅ Storage Hall Save' + (n ? ' (' + n + ' बदलाव)' : '')); emPane(); });
  g('#ea-save').addEventListener('click', () => { const q = emN(g('#ea-q').value), d = emN(g('#ea-d').value) < 0 ? -1 : 1, k = g('#ea-k').value; if (!(q > 0)) { toast('संख्या भरें'); return; }
    const hh = emHall(); hh.off[k] = Math.round((emN(hh.off[k]) + d * q) * 100) / 100; hh.log.push(Object.assign({ id: emId(), k, d, q, note: g('#ea-n').value.trim() }, stamp())); emHallSet(hh); toast('✔ Save'); emPane(); });
  g('#et-save').addEventListener('click', () => { const t = g('#et-title').value.trim(), d = g('#et-date').value; if (!t || !d) { toast('काम और तारीख़ भरें'); return; }
    const hh = emHall(); hh.tasks.push({ id: emId(), type: g('#et-type').value, date: d, title: t, note: g('#et-note').value.trim(), done: false }); EM.ttype = g('#et-type').value; emHallSet(hh); toast('📌 काम जुड़ गया — Live Stock में दिखेगा'); emPane(); });
  emWireTasks(el);
}

/* ---------- ⚙️ Settings ---------- */
function emSettings(el) {
  const c = emCfg(), iso = /^(\d{2})-(\d{2})-(\d{4})$/.exec(c.from || ''), hl = c.hall.limits;
  const matSel = v => c.mats.map(m => `<option value="${emE(m.k)}" ${m.k === v ? 'selected' : ''}>${emE(m.n)}</option>`).join('');
  const hallSel = v => `<option value="">— कोई नहीं —</option>` + EM_HALL_ITEMS.map(i => `<option value="${i.k}" ${i.k === v ? 'selected' : ''}>${emE(i.n)}</option>`).join('');
  const mapKeys = Object.keys(c.hall.map);
  el.innerHTML = `<div class="cw-card"><h4>🔔 Low-Stock Alert <small>limit छूते ही दोनों Owner को WhatsApp + AI कॉल (गेहूँ/चना)</small></h4><div class="cw-form">
      <label>Owner नंबर 1<input type="tel" id="es-o1" value="${emE(c.owners[0] || '')}" placeholder="10 अंक"></label><label>Owner नंबर 2<input type="tel" id="es-o2" value="${emE(c.owners[1] || '')}" placeholder="10 अंक"></label>
      <label>stock कम ही रहे तो दोबारा alert (घंटे)<input type="number" id="es-rep" value="${emE(String(c.repeatH))}"></label>
      <label>WhatsApp Template नाम <small style="font-weight:500">(ख़ाली = सादा text)</small><input id="es-tpl" value="${emE(c.waTemplate || '')}" placeholder="जैसे stock_alert"></label></div></div>
    <div class="cw-card"><h4>📦 Stock की गिनती <small>सूती बोरा कटौती यहीं से</small></h4><div class="cw-form">
      <label>Stock कब से गिनना है<input type="date" id="es-from" value="${iso ? `${iso[3]}-${iso[2]}-${iso[1]}` : ''}"></label>
      <label>1 बोरा गेहूँ = कितने किलो<input type="number" id="es-bag" value="${emE(String(c.bagKg))}"></label>
      <label>🧵 सूती बोरा कटौती — 1 बोरे का वजन (kg)<input type="number" step="any" id="es-jute" value="${emE(String(c.jute))}"></label>
      <label>Notebook का गेहूँ आवत अपने आप जोड़ें<select id="es-nb"><option value="1" ${c.nb ? 'selected' : ''}>हाँ</option><option value="0" ${c.nb ? '' : 'selected'}>नहीं</option></select></label></div>
      <table class="em-tbl" style="margin-top:10px" id="es-mats"><tr><th>माल</th><th>इकाई</th><th>Alert limit (kg वाले में बोरा)</th></tr>${c.mats.filter(m => m.k !== 'pbag').map(m => `<tr data-k="${emE(m.k)}"><td><input class="mn" value="${emE(m.n)}"></td><td><select class="mu"><option value="kg" ${m.unit === 'kg' ? 'selected' : ''}>kg</option><option value="pcs" ${m.unit === 'pcs' ? 'selected' : ''}>पीस</option></select></td><td><input class="ml" type="number" value="${emE(String(m.limit || ''))}" placeholder="0 = alert नहीं"></td></tr>`).join('')}</table>
      <div class="cw-bar"><button class="cw-go grey sm" id="es-addm">➕ नया माल</button></div>
      <h4 style="margin-top:12px">🏁 शुरुआती (Opening) गेहूँ stock <small>आज का गिना हुआ गेहूँ — एक बार डालें</small></h4><div class="cw-form">
      <label>कुल बोरा<input type="number" inputmode="decimal" id="eo-bags"></label><label>कुल वजन kg <small style="font-weight:500">(ख़ाली = बोरा × ${emE(String(c.bagKg))})</small><input type="number" inputmode="decimal" id="eo-kg"></label>
      <label>इनमें Plastic बोरा कितने<input type="number" inputmode="decimal" id="eo-pl" value="0"></label></div>
      <div class="cw-bar"><button class="cw-go grey sm" id="eo-save">➕ Opening stock जोड़ें</button></div>
      ${emArr(EM_IN).length ? `<div style="margin-top:6px">${emArr(EM_IN).slice(-5).reverse().map(e => `<div class="em-e ${e.cut ? 'cut' : ''}"><small>${emE(e.date)}</small><b>${emE(e.mat)}</b><span>${emE(String(e.bags || ''))} बोरा${e.plastic ? ' (Plastic ' + emE(String(e.plastic)) + ')' : ''}</span><span class="q">${e.dir === 'out' ? '−' : '+'}${emF(e.net)} kg</span><button data-cut="${emE(e.id)}">${e.cut ? '↩ वापस' : '✂ Cut'}</button></div>`).join('')}</div>` : ''}</div>
    <div class="cw-card"><h4>🏬 Storage Hall — Limit और Roll <small>limit से कम होते ही LOW STOCK दिखेगा</small></h4>
      <table class="em-tbl" id="es-hl"><tr><th>सामान</th><th>Alert limit</th><th>1 Roll = कितने packet</th></tr>${EM_HALL_ITEMS.map(i => `<tr data-k="${i.k}"><td>${i.ico} ${emE(i.n)}</td><td><input class="hl" type="number" value="${emE(String(hl[i.k] || ''))}" placeholder="0 = alert नहीं"></td><td>${i.roll ? `<input class="hr" type="number" value="${emE(String(c.hall.roll[i.k] || ''))}" placeholder="जैसे 500">` : '—'}</td></tr>`).join('')}</table></div>
    <div class="cw-card"><h4>🧾 रसीद कटते ही Storage Hall से क्या घटे <small>जैसे 5kg की 1 रसीद-qty = 1 packet → Pouch roll घटेगा; 18kg = 1 खाली बोरा</small></h4>
      <table class="em-tbl" id="es-hm"><tr><th>रसीद का Item</th><th>कौन सा सामान घटे</th><th>1 qty = कितने</th></tr>${mapKeys.map(k => `<tr><td><input class="hn" value="${emE(k)}"></td><td><select class="hs">${hallSel(c.hall.map[k].h)}</select></td><td><input class="hk" type="number" step="any" value="${emE(String(c.hall.map[k].n))}"></td></tr>`).join('')}</table>
      <div class="cw-bar"><button class="cw-go grey sm" id="es-addh">➕ Item जोड़ें</button></div>
      <div class="cw-hint" style="margin-top:6px">🧵 सूती बोरा: गेहूँ जितना ख़त्म होता है उतने बोरे ख़ाली गिने जाते हैं. Notebook के माल आवत में जो <b>Plastic बोरा (P)</b> भरा वही Plastic, बाक़ी सब सूती.</div></div>
    <div class="cw-card"><h4>🧾 रसीद कटते ही माल की कटौती <small>रसीद की 1 qty पर कौन सा माल कितने किलो घटे</small></h4>
      <table class="em-tbl" id="es-ded"><tr><th>रसीद का Item</th><th>कौन सा माल घटे</th><th>1 qty = kg</th></tr>${Object.keys(c.ded).map(k => `<tr><td><input class="dn" value="${emE(k)}"></td><td><select class="dm">${matSel(c.ded[k].m)}</select></td><td><input class="dk" type="number" step="any" value="${emE(String(c.ded[k].kg))}"></td></tr>`).join('')}</table>
      <div class="cw-bar"><button class="cw-go grey sm" id="es-addd">➕ Item जोड़ें</button><button class="cw-go" id="es-save">💾 Settings Save</button></div></div>`;
  el.querySelector('#es-addm').addEventListener('click', () => el.querySelector('#es-mats').insertAdjacentHTML('beforeend', `<tr data-k="m${Date.now().toString(36)}"><td><input class="mn" placeholder="नाम"></td><td><select class="mu"><option value="kg">kg</option><option value="pcs">पीस</option></select></td><td><input class="ml" type="number"></td></tr>`));
  el.querySelector('#es-addd').addEventListener('click', () => el.querySelector('#es-ded').insertAdjacentHTML('beforeend', `<tr><td><input class="dn" placeholder="रसीद वाला पूरा नाम"></td><td><select class="dm">${matSel('wheat')}</select></td><td><input class="dk" type="number" step="any"></td></tr>`));
  el.querySelector('#es-addh').addEventListener('click', () => el.querySelector('#es-hm').insertAdjacentHTML('beforeend', `<tr><td><input class="hn" placeholder="रसीद वाला पूरा नाम"></td><td><select class="hs">${hallSel('')}</select></td><td><input class="hk" type="number" step="any" value="1"></td></tr>`));
  el.querySelector('#eo-save').addEventListener('click', () => { const b = emN(el.querySelector('#eo-bags').value), kg0 = el.querySelector('#eo-kg').value, kg = kg0 !== '' ? emN(kg0) : b * emN(c.bagKg);
    if (!(kg > 0)) { toast('बोरा / वजन भरें'); return; } const a = emArr(EM_IN);
    a.push({ id: emId(), date: typeof DATE !== 'undefined' ? DATE : '', ts: typeof nowTS === 'function' ? nowTS() : '', mat: 'wheat', dir: 'in', party: 'Opening stock', bags: b, plastic: emN(el.querySelector('#eo-pl').value), gross: kg, jute: 0, net: Math.round(kg * 100) / 100, note: 'शुरुआती stock' });
    emSet(EM_IN, a); toast('✔ Opening stock जुड़ गया'); emPane(); });
  el.querySelectorAll('[data-cut]').forEach(b => b.addEventListener('click', () => { const a = emArr(EM_IN), e = a.find(x => x.id === b.dataset.cut); if (e) { e.cut = !e.cut; emSet(EM_IN, a); emPane(); } }));
  el.querySelector('#es-save').addEventListener('click', () => {
    const v = id => el.querySelector(id).value.trim(), f = v('#es-from').split('-'), n = {};
    n.owners = [v('#es-o1'), v('#es-o2')]; n.repeatH = emN(v('#es-rep')) || 24; n.waTemplate = v('#es-tpl'); n.waLang = c.waLang || 'hi';
    n.from = f.length === 3 ? `${f[2]}-${f[1]}-${f[0]}` : ''; n.bagKg = emN(v('#es-bag')) || 50; n.jute = emN(v('#es-jute')); n.nb = v('#es-nb') === '1';
    n.mats = [...el.querySelectorAll('#es-mats tr[data-k]')].map(r => ({ k: r.dataset.k, n: r.querySelector('.mn').value.trim(), unit: r.querySelector('.mu').value, limit: emN(r.querySelector('.ml').value) })).filter(m => m.n);
    n.ded = {}; el.querySelectorAll('#es-ded tr').forEach(r => { const a = r.querySelector('.dn'); if (!a) return; const nm = a.value.trim(), kg = emN(r.querySelector('.dk').value); if (nm && kg > 0) n.ded[nm] = { m: r.querySelector('.dm').value, kg }; });
    n.hall = { limits: {}, roll: {}, map: {} };
    el.querySelectorAll('#es-hl tr[data-k]').forEach(r => { const k = r.dataset.k; n.hall.limits[k] = emN(r.querySelector('.hl').value); const hr = r.querySelector('.hr'); if (hr) n.hall.roll[k] = emN(hr.value); });
    el.querySelectorAll('#es-hm tr').forEach(r => { const a = r.querySelector('.hn'); if (!a) return; const nm = a.value.trim(), h = r.querySelector('.hs').value, q = emN(r.querySelector('.hk').value); if (nm && h && q > 0) n.hall.map[nm] = { h, n: q }; });
    emSet(EM_CFG, n); toast('⚙️ Emergency settings save ✔'); emPane();
  });
}
