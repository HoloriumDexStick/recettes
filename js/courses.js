// Mes recettes & ma semaine — Outils des courses : rayons, frigo/congélo/placard, budget, mode magasin, dictée, péremption, code-barres, achats réguliers.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Ordre des rayons ================= */
function rayonList(){
  const o = (state.rayonOrder||[]).filter(r=>RAYON_ORDER.includes(r));
  return [...o, ...RAYON_ORDER.filter(r=>!o.includes(r))];
}

/* ================= Frigo, congélo, placard ================= */
const WHERE = {frigo:"Frigo", congelo:"Congélo", placard:"Placard"};
const termHit = (nk, t) => t && (nk.includes(t) || t.includes(nk));
function stockFor(nk){ return (state.stock||[]).find(x=>termHit(nk, norm(x.name))); }

/* ================= Budget ================= */
// Un prix par ingrédient : € par kg, par litre, ou par pièce/sachet…
function priceUnitOf(u){ return u==="g" ? "kg" : u==="ml" ? "L" : COUNTABLE.has(u) ? (u==="" ? "pièce" : u) : null; }
function costOf(nk, u, q){
  const pr = (state.prices||{})[nk]; if(!pr || q===null) return null;
  const pu = priceUnitOf(u); if(!pu || pu !== pr.u) return null;
  const n = u==="g" || u==="ml" ? q/1000 : Math.ceil(q - 1e-9);
  return n * pr.p;
}
const fmtEur = v => v.toLocaleString("fr-FR", {minimumFractionDigits: v < 10 ? 2 : 0, maximumFractionDigits: 2}) + " €";
function recipeCost(r, pers){
  const f = (pers || r.portions) / (r.portions || 1); let sum = 0, known = 0, total = 0;
  r.ingredients.forEach(i=>{
    if(!i.n) return; const nk = norm(i.n); if(state.pantry.includes(nk)) return;
    total++; const b = toBase(i.u||"", num(i.q)); const c = costOf(nk, b.u, b.q===null ? null : b.q*f);
    if(c !== null){ sum += c; known++; }
  });
  return {sum, known, total};
}

/* ================= Mode magasin ================= */
let storeOn = false;
function openStore(){
  storeOn = true; keepAwake(true); layerOpen();
  document.body.insertAdjacentHTML("beforeend", `<div id="store" role="dialog" aria-modal="true"></div>`);
  document.body.style.overflow = "hidden"; drawStore();
}
function closeStore(fromPop){ if(!fromPop && $("#store")) layerClose(); $("#store")?.remove(); storeOn = false; keepAwake(false); document.body.style.overflow = ""; render(); }
function drawStore(){
  const el = $("#store"); if(!el) return;
  const items = computeList().filter(i=>!i.pantry && !W().checked[i.key]);
  const ex = W().extras.filter(x=>!x.done);
  const groups = {}; items.forEach(i=>(groups[i.rayon] ||= []).push(i));
  const left = items.length + ex.length;
  el.innerHTML = `<div class="ck-top"><button class="xbtn" data-act="closeStore" aria-label="Quitter le mode magasin">${ico("x")}</button><b>Mode magasin</b><span></span></div>
    <div class="st-count"><b>${left}</b> ${left>1?"articles restants":"article restant"}</div>
    <div class="st-body">${left ? rayonList().filter(r=>groups[r]).map(r=>`<div class="st-sec">${r}</div>${groups[r].map(i=>`<button class="st-item" data-act="storeCheck" data-key="${esc(i.key)}"><span class="box"></span><span>${qtyLabel(i)?`<b>${esc(qtyLabel(i))}</b> `:""}${esc(i.name)}</span></button>`).join("")}`).join("")
      + (ex.length?`<div class="st-sec">Ajouts</div>${ex.map(x=>`<button class="st-item" data-act="storeExtra" data-id="${x.id}"><span class="box"></span><span>${esc(x.text)}</span></button>`).join("")}`:"")
      : `<div class="empty" style="font-size:20px">🎉<br><b>Tout est dans le caddie !</b></div>`}</div>`;
}
function storeTick(btn, fn){
  btn.classList.add("gone"); btn.disabled = true;
  try{ navigator.vibrate?.(15); }catch(e){}
  setTimeout(()=>{ fn(); save(); drawStore(); }, 380);
}

/* ================= Dicter la liste de courses ================= */
let dictRec = null;
function dictate(btn){
  const S = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!S){ toast("La dictée n'est pas disponible sur ce navigateur"); return; }
  if(dictRec){ try{ dictRec.stop(); }catch(e){} return; }
  const rec = new S(); rec.lang = "fr-FR"; rec.interimResults = false; rec.continuous = false; dictRec = rec;
  btn.classList.add("rec"); toast("Je t'écoute… ex : « lait, œufs et papier toilette »");
  rec.onresult = ev=>{
    const txt = [...ev.results].map(r=>r[0].transcript).join(" ");
    const items = dictItems(txt); if(!items.length) return;
    const b = snap(); items.forEach(v=>W().extras.push({id:uid(), text:v, done:false, ...(myName()?{add:myName()}:{})}));
    save(); render(); toastUndo(`Ajouté : ${items.join(", ")}`, b);
  };
  rec.onerror = e=>{ if(e.error === "not-allowed" || e.error === "service-not-allowed") toast("Autorise le micro pour dicter"); else if(e.error === "no-speech") toast("Je n'ai rien entendu"); };
  rec.onend = ()=>{ dictRec = null; document.querySelector("[data-act=dictate]")?.classList.remove("rec"); };
  try{ rec.start(); }catch(e){ dictRec = null; btn.classList.remove("rec"); }
}
const dictItems = txt => txt.split(/,|;|\.|\bet puis\b|\bpuis\b|\bet\b|\baussi\b/i).map(x=>x.trim().replace(/^(du|de la|des|de l'|un|une|le|la|les)\s+/i,"")).filter(x=>x.length>1).map(x=>x[0].toUpperCase()+x.slice(1));

/* ================= Péremption ================= */
const daysLeft = x => { if(!x.exp) return null; const d = new Date(x.exp+"T12:00:00"), t = new Date(); t.setHours(12,0,0,0); return Math.round((d - t)/864e5); };
const isSoon = x => !!x.soon || (daysLeft(x) !== null && daysLeft(x) <= 2);
function expLabel(x){
  const d = daysLeft(x); if(d === null) return "";
  return d < 0 ? `<b class="soon">Périmé depuis ${-d} j</b>` : d === 0 ? `<b class="soon">Périme aujourd'hui</b>` : d <= 2 ? `<b class="soon">Périme dans ${d} j</b>` : `Périme le ${new Date(x.exp+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short"})}`;
}
function openStockItem(id){
  const x = state.stock.find(x=>x.id===id); if(!x) return;
  openModal({title:esc(x.name), icon:"fridge", style:"--c:var(--herb)", body:`<label class="lbl" style="margin-top:0">Nom</label><input class="inp" id="skName" value="${esc(x.name)}">
    <label class="lbl">Où ?</label><select class="inp" id="skWhere">${Object.entries(WHERE).map(([k,v])=>`<option value="${k}" ${x.where===k?"selected":""}>${v}</option>`).join("")}</select>
    <label class="lbl">Date de péremption (facultatif)</label><input class="inp" type="date" id="skExp" value="${x.exp||""}">
    <button class="toggle ${x.soon?"on":""}" data-act="toggleOn" id="skSoon" style="margin-top:14px"><span class="tx"><b>À finir vite</b><span>Mis en avant dans les recettes et les idées</span></span><span class="sw"></span></button>`,
    foot:`<button class="btn danger" data-act="stockDel" data-id="${x.id}">${ico("trash",18)}Retirer</button><button class="btn" data-act="stockSave" data-id="${x.id}">Enregistrer</button>`});
}

/* ================= Code-barres ================= */
let scanStream = null, scanTimer = null;
async function openScan(){
  openModal({title:"Scanner un produit", icon:"camera", style:"--c:var(--herb)", body:`<div class="scanbox"><video id="scanVideo" playsinline muted></video><div class="scanline"></div></div>
    <p class="muted" id="scanMsg" style="font-size:14px;margin:10px 2px">Vise le code-barres du produit.</p>
    <div class="addbar" style="margin:0"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="scanCode" inputmode="numeric" placeholder="Ou tape les chiffres du code" autocomplete="off"></label><button class="btn" data-act="scanManual">OK</button></div>`});
  if(!("BarcodeDetector" in window)){ $("#scanMsg").textContent = "Ton navigateur ne sait pas lire les codes-barres avec la caméra : tape les chiffres sous le code."; $("#scanVideo").parentElement.hidden = true; return; }
  try{
    const det = new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e"]});
    scanStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
    const v = $("#scanVideo"); if(!v){ stopScan(); return; }
    v.srcObject = scanStream; await v.play();
    scanTimer = setInterval(async ()=>{
      if(!$("#scanVideo")){ stopScan(); return; }
      try{ const c = await det.detect(v); if(c.length){ stopScan(); lookupCode(c[0].rawValue); } }catch(e){}
    }, 350);
  }catch(e){ $("#scanMsg").textContent = "Impossible d'ouvrir la caméra. Tape les chiffres sous le code."; }
}
function stopScan(){ clearInterval(scanTimer); scanTimer = null; scanStream?.getTracks().forEach(t=>t.stop()); scanStream = null; }
async function lookupCode(code){
  code = String(code).replace(/\D/g, ""); if(code.length < 8){ toast("Code trop court"); return; }
  const msg = $("#scanMsg"); if(msg) msg.textContent = `Code ${code} : recherche du produit…`;
  let name = "";
  try{
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name_fr,product_name,generic_name_fr,brands`);
    const d = await r.json();
    if(d.status === 1 && d.product) name = (d.product.product_name_fr || d.product.product_name || d.product.generic_name_fr || "").trim();
  }catch(e){}
  stopScan();
  openModal({title: name ? "Produit trouvé" : "Produit inconnu", icon:"fridge", style:"--c:var(--herb)", body:`<p class="muted" style="font-size:14px;margin:0 0 8px">${name ? "Tu peux raccourcir le nom (ex : « Yaourt nature » plutôt que la marque)." : "Ce code n'est pas dans la base Open Food Facts. Écris le nom du produit."}</p>
    <input class="inp" id="skName" value="${esc(name)}" placeholder="Nom du produit">
    <div class="two" style="margin-top:8px"><select class="inp" id="skWhere">${Object.entries(WHERE).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select><input class="inp" type="date" id="skExp" aria-label="Date de péremption"></div>`,
    foot:`<button class="btn ghost" data-act="scan">${ico("camera",18)}Scanner un autre</button><button class="btn" data-act="stockAddScanned">Ajouter</button>`});
}

/* ================= Achats de chaque semaine ================= */
function ensureRecurring(){
  if(weekOffset < 0 || !(state.recurring||[]).length) return false;
  const w = W(); w.recSkip ||= []; let changed = false;
  state.recurring.forEach(r=>{
    if(w.extras.some(x=>x.rec===r.id) || w.recSkip.includes(r.id)) return;
    w.extras.push({id:uid(), text:r.text, done:false, rec:r.id}); changed = true;
  });
  return changed;
}

/* ================= Quantité modifiée à la main ================= */
// « 10 Carotte » → « 10 Carottes » (noms d'un seul mot, comptés à la pièce)
const itemName = i => (!(W().qtyFix||{})[i.key] && i.q>=2 && (i.u===""||i.u==="pièce") && /^[\p{L}œ'-]+$/u.test(i.name) && !/[sxz]$/i.test(i.name)) ? i.name+"s" : i.name;
const qtyLabel = i => (W().qtyFix||{})[i.key] || (i.parts ? i.parts.map(p=>fmtQty(p.q, p.u)).join(" + ") : i.q!==null ? fmtQty(i.q, i.u) : "");
