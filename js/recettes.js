// Mes recettes & ma semaine — Outils des recettes : photos, import par lien, texte collé ou photo, saisons, avis, corbeille, partage, livre PDF, remplacements.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Photos des plats ================= */
// Les photos sont compressées (~50 Ko) et rangées à part : dans le téléphone (IndexedDB) et dans le carnet en ligne.
const photos = {};
const PHOTO_PENDING = "mes-recettes-photos-pending";
const idb = (()=>{
  let p;
  const open = () => p ||= new Promise((res, rej)=>{ const r = indexedDB.open("mes-recettes", 1); r.onupgradeneeded = ()=>r.result.createObjectStore("photos"); r.onsuccess = ()=>res(r.result); r.onerror = ()=>rej(r.error); });
  const tx = (mode, fn) => open().then(db=>new Promise((res, rej)=>{ const t = db.transaction("photos", mode); const q = fn(t.objectStore("photos")); t.oncomplete = ()=>res(q && q.result); t.onerror = ()=>rej(t.error); }));
  return {set:(k,v)=>tx("readwrite",s=>s.put(v,k)), del:k=>tx("readwrite",s=>s.delete(k)), keys:()=>tx("readonly",s=>s.getAllKeys()), all:()=>tx("readonly",s=>s.getAll())};
})();
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const photoSrc = id => { const r = getRecipe(id); const p = photos[id]; return r && r.photoV && p && PHOTO_RE.test(p.d) ? p.d : ""; };
const pendingPhotos = () => { try{ return JSON.parse(localStorage.getItem(PHOTO_PENDING)) || []; }catch(e){ return []; } };
const setPendingPhotos = a => { try{ localStorage.setItem(PHOTO_PENDING, JSON.stringify([...new Set(a)])); }catch(e){} };
async function loadPhotos(){
  try{ const [k, v] = await Promise.all([idb.keys(), idb.all()]); k.forEach((id,i)=>photos[id] = v[i]); if(k.length) render(); }catch(e){}
}
async function shrinkImage(file){
  const url = URL.createObjectURL(file);
  try{
    const img = await new Promise((res, rej)=>{ const i = new Image(); i.onload = ()=>res(i); i.onerror = rej; i.src = url; });
    const max = 720, sc = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width*sc); c.height = Math.round(img.height*sc);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let q = .75, d = c.toDataURL("image/jpeg", q);
    while(d.length > 160000 && q > .35){ q -= .1; d = c.toDataURL("image/jpeg", q); }
    return d;
  } finally { URL.revokeObjectURL(url); }
}
function dropPhoto(rid){
  delete photos[rid]; idb.del(rid).catch(()=>{});
  if(cloud.hid && fb) fb.F.deleteDoc(fb.F.doc(fb.db, "households", cloud.hid, "photos", rid)).catch(()=>{});
}
async function savePhoto(rid, d){
  const r = getRecipe(rid); if(!r) return;
  if(!d){ delete photos[rid]; delete r.photoV; idb.del(rid).catch(()=>{}); if(cloud.hid && fb) fb.F.deleteDoc(fb.F.doc(fb.db, "households", cloud.hid, "photos", rid)).catch(()=>{}); return; }
  const v = Date.now(); photos[rid] = {d, v}; r.photoV = v;
  idb.set(rid, {d, v}).catch(()=>{});
  setPendingPhotos([...pendingPhotos(), rid]); uploadPhotos();
}
async function uploadPhotos(){
  if(!cloud.hid || !fb) return;
  const left = [];
  for(const rid of pendingPhotos()){
    const r = getRecipe(rid), p = photos[rid];
    if(!r || !p || r.photoV !== p.v) continue;
    try{ await fb.F.setDoc(fb.F.doc(fb.db, "households", cloud.hid, "photos", rid), {d:p.d, v:p.v}); }catch(e){ left.push(rid); }
  }
  setPendingPhotos(left);
}
async function fetchMissingPhotos(){
  if(!cloud.hid || !fb) return;
  let got = 0;
  for(const r of state.recipes){
    if(!r.photoV || (photos[r.id] && photos[r.id].v >= r.photoV)) continue;
    try{
      const snap = await fb.F.getDoc(fb.F.doc(fb.db, "households", cloud.hid, "photos", r.id));
      if(snap.exists()){ const p = snap.data(); photos[r.id] = {d:p.d, v:p.v}; idb.set(r.id, photos[r.id]).catch(()=>{}); got++; }
    }catch(e){}
  }
  if(got && !document.activeElement?.matches?.("input, textarea, select")) render();
}

/* ================= Importer depuis un lien ================= */
const IMPORT_URL = "https://import-recette.j-karedas.workers.dev/";   // relais Cloudflare (voir worker/import-recette.js)
async function importFromLink(){
  const link = ($("#linkInput")?.value || "").trim();
  if(!/^https?:\/\//i.test(link)){ toast("Colle un lien qui commence par https://"); return; }
  const btn = document.querySelector('[data-act="linkRun"]'); if(btn){ btn.disabled = true; btn.textContent = "Import…"; }
  try{
    const r = await fetch(`${IMPORT_URL}?url=${encodeURIComponent(link)}`);
    const d = await r.json();
    if(!r.ok || d.error) throw new Error(d.error || "Erreur");
    if(d.name && !$("#rName").value.trim()) $("#rName").value = d.name;
    if(d.portions) $("#rPers").textContent = d.portions;
    if(d.prep) $("#rPrep").value = d.prep;
    if(d.cook) $("#rCook").value = d.cook;
    const ings = (d.ingredients||[]).map(parseIngredient).filter(Boolean);
    if(ings.length){ const box = $("#ings"); [...box.querySelectorAll(".irow")].forEach(x=>{ if(!x.querySelector(".in").value.trim()) x.remove(); }); box.insertAdjacentHTML("beforeend", ings.map(ingRowHtml).join("")); }
    const st = (d.steps||[]).filter(Boolean);
    if(st.length){ const n = $("#rNotes"); n.value = (n.value.trim() ? n.value.trim()+"\n" : "") + st.map((x,i)=>`${i+1}. ${x}`).join("\n") + (d.source ? `\nSource : ${d.source}` : ""); }
    if(d.image && /^data:image\//.test(d.image)){
      try{ const blob = await (await fetch(d.image)).blob(); edit.photo = await shrinkImage(blob); $("#phBox").innerHTML = photoEditHtml(edit.photo); }catch(e){}
    }
    $("#linkBox").hidden = true;
    toast(`Importé : ${plural(ings.length,"ingrédient","ingrédients")}, ${plural(st.length,"étape","étapes")}. Vérifie avant d'enregistrer.`);
  }catch(e){ toast(e.message && e.message !== "Failed to fetch" ? e.message : "Import impossible, essaie « Coller une recette »"); }
  finally{ if(btn){ btn.disabled = false; btn.textContent = "Importer"; } }
}

/* ================= Coller une recette ================= */
const FRAC = {"½":.5,"¼":.25,"¾":.75,"⅓":1/3,"⅔":2/3};
const UNIT_SYN = [
  [/^(cuill?(è|e)res?|cuil\.?|c\.?)\s*(à|a)\s*(soupe|s\.?)|^c\.?\s?s\.?(?=\s|$)|^cas(?=\s|$)/i, "c. à soupe", 1],
  [/^(cuill?(è|e)res?|cuil\.?|c\.?)\s*(à|a)\s*(café|cafe|c\.?)|^c\.?\s?c\.?(?=\s|$)|^cac(?=\s|$)/i, "c. à café", 1],
  [/^(kilogrammes?|kilos?|kg)(?=[\s.]|$)/i, "kg", 1], [/^(milligrammes?|mg)(?=[\s.]|$)/i, "g", .001],
  [/^(grammes?|gr|g)(?=[\s.]|$)/i, "g", 1], [/^(millilitres?|ml)(?=[\s.]|$)/i, "ml", 1],
  [/^(centilitres?|cl)(?=[\s.]|$)/i, "cl", 1], [/^(décilitres?|decilitres?|dl)(?=[\s.]|$)/i, "cl", 10],
  [/^(litres?|l)(?=[\s.]|$)/i, "L", 1], [/^pinc(é|e)es?/i, "pincée", 1], [/^sachets?/i, "sachet", 1],
  [/^bo(î|i)tes?/i, "boîte", 1], [/^tranches?/i, "tranche", 1], [/^gousses?/i, "gousse", 1],
  [/^bottes?/i, "botte", 1], [/^pots?(?=\s|$)/i, "pot", 1], [/^verres?/i, "verre", 1], [/^pi(è|e)ces?/i, "pièce", 1]
];
function parseDur(t){
  const m = t.match(/(\d+)\s*(h|heures?)\s*(\d+)?/i); if(m) return (+m[1])*60 + (+m[3]||0);
  const n = t.match(/(\d+)\s*(min|mn|minutes?)/i); return n ? +n[1] : 0;
}
function parseIngredient(line){
  let t = line.replace(/^\s*[-•*·▪●–—]\s*/, "").trim();
  let q = null;
  const m = t.match(/^(\d+(?:[.,]\d+)?)(?:\s+(\d+)\s*\/\s*(\d+)|\s*\/\s*(\d+))?\s*/);
  if(m){
    q = parseFloat(m[1].replace(",", "."));
    if(m[2]) q += (+m[2])/(+m[3]); else if(m[4]) q = q/(+m[4]);
    t = t.slice(m[0].length);
  } else if(FRAC[t[0]]){ q = FRAC[t[0]]; t = t.slice(1).trim(); }
  let u = q!==null ? "pièce" : "";
  for(const [re, unit, f] of UNIT_SYN){
    const mm = t.match(re);
    if(mm){ u = unit; if(q!==null) q = q*f; t = t.slice(mm[0].length).replace(/^\.\s*/, "").trim(); break; }
  }
  t = t.replace(/^(de |d'|d’|des )/i, "").trim();
  if(!t) return null;
  return {q: q!==null ? Math.round(q*100)/100 : null, u: q===null ? "" : u, n: t.charAt(0).toUpperCase() + t.slice(1)};
}
function parseRecipeText(text){
  const out = {name:"", portions:0, prep:0, cook:0, ingredients:[], steps:[]};
  let mode = "";
  const lines = text.replace(/\r/g, "").split("\n").map(l=>l.trim()).filter(Boolean);
  lines.forEach((l, idx)=>{
    const f = flat(l);
    const pm = f.match(/pour\s+(\d+)\s*(personnes?|pers|parts?|portions?)/) || f.match(/^(\d+)\s*(personnes|parts|portions)/);
    const isHeader = f.length < 50 && /^(ingredients?|preparation|etapes?|instructions?|recette|methode|deroulement|realisation)\b/.test(f) && !/\d+\s*(min|h)\b/.test(f);
    if(pm && !out.portions){ out.portions = +pm[1]; if(l.length < 40 && !isHeader) return; }
    if(/preparation\s*:?\s*\d/.test(f) && f.length < 60){ out.prep = parseDur(l) || out.prep; return; }
    if(/cuisson\s*:?\s*\d/.test(f) && f.length < 60){ out.cook = parseDur(l) || out.cook; return; }
    if(/^(temps total|total|difficulte|cout|budget|niveau)\b/.test(f) && f.length < 60) return;
    if(isHeader && /^ingredients?\b/.test(f)){ mode = "ing"; return; }
    if(isHeader){ mode = "steps"; return; }
    if(!out.name && idx === 0 && !/^\d/.test(l) && l.length < 80){ out.name = l.replace(/^#+\s*/, ""); return; }
    const looksIng = /^\s*([-•*·▪●–]\s*)?(\d|½|¼|¾|⅓|⅔)/.test(l) && l.length < 90;
    if(mode === "ing" || (mode === "" && looksIng)){
      if(mode === "ing" && l.length > 120){ mode = "steps"; out.steps.push(l); return; }
      const g = parseIngredient(l); if(g) out.ingredients.push(g); return;
    }
    if(/^(etape|step)\s*\d+\s*:?$/i.test(f)) return;
    out.steps.push(l.replace(/^(étape|etape)\s*\d+\s*[:.)-]?\s*/i, "").replace(/^\d+\s*[.)-]\s*/, "").replace(/^[-•*]\s*/, ""));
  });
  return out;
}

/* ================= Lire une recette en photo ================= */
const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/";
function loadScript(src){ return new Promise((ok, ko)=>{ const sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); }); }
async function shrinkImg(file){
  const bmp = await createImageBitmap(file); const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k);
  const x = c.getContext("2d"); x.filter = "grayscale(1) contrast(1.25)"; x.drawImage(bmp, 0, 0, c.width, c.height); return c;
}
async function runOcr(file){
  const msg = $("#ocrMsg"); if(!file || !msg) return;
  const say = t => { const m = $("#ocrMsg"); if(m){ m.hidden = false; m.textContent = t; } };
  say("Préparation de la lecture… La première fois, ça peut prendre une vingtaine de secondes.");
  try{
    if(!window.Tesseract) await loadScript(TESS + "tesseract.min.js");
    const img = await shrinkImg(file);
    const w = await Tesseract.createWorker("fra", 1, {workerPath: TESS + "worker.min.js", corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0/", langPath: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fra@1.0.0/4.0.0_best_int",
      logger: m => { if(m.status === "recognizing text") say(`Lecture de la photo… ${Math.round(m.progress*100)} %`); }});
    const {data} = await w.recognize(img); await w.terminate();
    const txt = (data.text||"").replace(/[|]/g,"").trim();
    if(!$("#pasteText")) return;
    if(txt.length < 15){ say("Je n'ai pas réussi à lire le texte. Essaie avec une photo plus nette, bien droite et bien éclairée."); return; }
    $("#pasteBox").hidden = false; $("#pasteText").value = txt; fillFromPaste();
    say("C'est lu ! Vérifie les ingrédients et les quantités : la lecture d'une photo fait parfois des erreurs. Le texte lu est dans la case au-dessus.");
  }catch(e){ console.warn(e); say(navigator.onLine ? "La lecture n'a pas marché. Réessaie avec une autre photo." : "Il faut être connecté à internet pour lire une photo."); }
}
document.addEventListener("change", e=>{ if(e.target.id === "ocrFile"){ runOcr(e.target.files[0]); e.target.value = ""; } });

/* ================= Saisons ================= */
// Calendrier des fruits et légumes de saison en France (mois 1 = janvier).
// Ce qui se trouve toute l'année (carotte, pomme de terre, oignon, salade, champignon…) n'est pas listé.
const SEASON_PRODUCE = [
  ["tomate",[6,7,8,9]],["courgette",[6,7,8,9]],["aubergine",[6,7,8,9]],["poivron",[7,8,9,10]],["concombre",[5,6,7,8,9]],
  ["haricot vert",[6,7,8,9]],["petit poi",[5,6,7]],["asperge",[4,5,6]],["artichaut",[5,6,7,8,9]],["radi",[4,5,6,7]],
  ["feve",[5,6,7]],["mai",[8,9]],["melon",[6,7,8,9]],["pasteque",[7,8]],["fraise",[4,5,6,7]],["framboise",[6,7,8,9]],
  ["myrtille",[7,8,9]],["cerise",[6,7]],["abricot",[6,7,8]],["peche",[6,7,8,9]],["nectarine",[6,7,8,9]],["prune",[7,8,9]],
  ["mirabelle",[8,9]],["figue",[8,9,10]],["raisin",[9,10]],["rhubarbe",[4,5,6]],["fenouil",[6,7,8,9,10,11]],["brocoli",[7,8,9,10,11]],
  ["potiron",[9,10,11,12,1,2]],["potimarron",[9,10,11,12,1,2]],["butternut",[9,10,11,12,1,2]],["courge",[9,10,11,12,1,2]],["citrouille",[9,10,11,12,1,2]],
  ["chou",[10,11,12,1,2,3]],["poireau",[9,10,11,12,1,2,3,4]],["endive",[10,11,12,1,2,3,4]],["navet",[10,11,12,1,2,3]],
  ["panai",[10,11,12,1,2,3]],["topinambour",[10,11,12,1,2,3]],["celeri",[9,10,11,12,1,2,3]],["epinard",[3,4,5,6,9,10,11]],
  ["mache",[10,11,12,1,2,3]],["clementine",[11,12,1,2]],["mandarine",[11,12,1,2]],["kiwi",[11,12,1,2,3]],["chataigne",[10,11,12]],["marron",[10,11,12]]
];
const SEASON_RE = Object.fromEntries(SEASON_PRODUCE.map(([k])=>[k, new RegExp("(^| )"+k+"($|[ -])")]));
// Ces mots veulent dire « en conserve, surgelé, séché… » : pas de contrainte de saison
const NOT_FRESH = /(pelee|concentre|coulis|conserve|surgele|seche|confiture|jus|sauce|puree|boite|confit|en poudre|sirop|ketchup|choucroute|pate de)/;
const SEASONS = {printemps:{label:"Printemps", m:[3,4,5]}, ete:{label:"Été", m:[6,7,8]}, automne:{label:"Automne", m:[9,10,11]}, hiver:{label:"Hiver", m:[12,1,2]}};
const MONTHS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const ALL_MONTHS = [1,2,3,4,5,6,7,8,9,10,11,12];
const weekMonth = () => { const d = curMonday(); d.setDate(d.getDate()+3); return d.getMonth()+1; };
function seasonalOf(r){
  const out = [];
  r.ingredients.forEach(i=>{
    if(!i.n) return; const nk = " " + norm(i.n);
    if(NOT_FRESH.test(nk)) return;
    const hit = SEASON_PRODUCE.find(([k])=>SEASON_RE[k].test(nk)); if(hit) out.push({n:i.n, m:hit[1]});
  });
  return out;
}
// Les mois où la recette est de saison : choix manuel s'il existe, sinon déduit des ingrédients
function seasonInfo(r){
  if(r.seasons && r.seasons.length){
    const m = [...new Set(r.seasons.flatMap(s=>SEASONS[s]?.m || []))];
    return {manual:true, months:m, items:[]};
  }
  const items = seasonalOf(r);
  if(!items.length) return {manual:false, months:ALL_MONTHS, items, always:true};
  const m = ALL_MONTHS.filter(x=>items.every(it=>it.m.includes(x)));
  return {manual:false, months:m, items};
}
const inSeason = (r, month) => seasonInfo(r).months.includes(month || weekMonth());
const offSeasonItems = (r, month) => { month ||= weekMonth(); const si = seasonInfo(r); return si.manual ? [] : si.items.filter(it=>!it.m.includes(month)).map(it=>it.n); };
function monthsLabel(m){
  if(!m.length) return "ingrédients de saisons différentes";
  if(m.length === 12) return "toute l'année";
  // retrouve la plage continue (même à cheval sur janvier)
  let start = m.find(x=>!m.includes(x===1?12:x-1)); if(!start) start = m[0];
  let end = start; while(m.includes(end===12?1:end+1) && (end===12?1:end+1)!==start) end = end===12?1:end+1;
  const contiguous = m.length === ((end - start + 12) % 12) + 1;
  return contiguous ? (start===end ? `en ${MONTHS[start-1]}` : `de ${MONTHS[start-1]} à ${MONTHS[end-1]}`) : m.map(x=>MONTHS[x-1].slice(0,4)).join(", ");
}
function seasonBadge(r){
  const si = seasonInfo(r); if(si.always) return "";
  if(si.months.includes(weekMonth())) return `<span class="sea on">${ico("leaf",12)} De saison</span>`;
  const off = offSeasonItems(r);
  return `<span class="sea off">${ico("leaf",12)} Hors saison${off.length?` : ${esc(off.join(", "))}`:""}</span>`;
}
const seasonSegHtml = () => `<button data-act="pickSeason" data-s="" class="${!edit.seasons.length?"on":""}" style="--c:var(--herb)">Auto</button>` + Object.entries(SEASONS).map(([k,v])=>`<button data-act="pickSeason" data-s="${k}" class="${edit.seasons.includes(k)?"on":""}" style="--c:var(--herb)">${v.label}</button>`).join("");

/* ================= À éviter ================= */
function avoidHits(r){
  const terms = state.avoid || [];
  if(!terms.length || !r) return [];
  return [...new Set(r.ingredients.filter(i=>i.n).flatMap(i=>{ const nk = norm(i.n); return terms.filter(t=>termHit(nk, t)); }))];
}
const avoidBadge = r => { const h = avoidHits(r); return h.length ? `<span class="warn">${ico("alert",13)} ${esc(h.join(", "))}</span>` : ""; };

/* ================= Avis ================= */
function starsHtml(id, v, act="rate"){
  return `<div class="stars" role="radiogroup" aria-label="Note">${[1,2,3,4,5].map(n=>`<button class="${n<=(v||0)?"on":""}" data-act="${act}" data-id="${id}" data-v="${n}" aria-label="${n} sur 5">${ico("star",26)}</button>`).join("")}</div>`;
}
function reviewHtml(r){
  return `${starsHtml(r.id, r.rating)}
    <div class="two" style="margin-top:10px"><button class="btn ghost sm ${r.verdict==="refaire"?"pickon":""}" data-act="verdict" data-id="${r.id}" data-v="refaire">${ico("check",18)}À refaire</button><button class="btn ghost sm ${r.verdict==="bof"?"pickon":""}" data-act="verdict" data-id="${r.id}" data-v="bof">${ico("x",18)}Bof</button></div>
    <label class="lbl">Remarque pour la prochaine fois</label><textarea class="inp" id="rTip" data-id="${r.id}" style="min-height:70px" placeholder="Ex : moins de sel, cuire 5 min de plus…">${esc(r.tip||"")}</textarea>`;
}
function openRate(id){
  const r = getRecipe(id); if(!r) return;
  openModal({title:`Alors, ${esc(r.name)} ?`, icon:"star", style:"--c:#d08f00", body:reviewHtml(r),
    foot:`<button class="btn" data-act="saveTip" data-id="${r.id}" data-close="1">Enregistrer</button>`});
}

/* ================= Corbeille ================= */
function trashRecipe(r){
  state.trash = state.trash || {};
  state.trash[r.id] = {...JSON.parse(JSON.stringify(r)), deletedAt: Date.now()};
  state.recipes = state.recipes.filter(x=>x.id!==r.id);
  for(const w of Object.values(state.weeks)) for(const k in w.plan) if(w.plan[k].rid===r.id) delete w.plan[k];
}
function restoreRecipe(id){
  const t = state.trash?.[id]; if(!t) return;
  const r = {...t}; delete r.deletedAt; state.recipes.push(r); delete state.trash[id];
}
function purgeTrash(all){
  const limit = Date.now() - 30*864e5;
  for(const [id,t] of Object.entries(state.trash||{})) if(all===id || all===true || t.deletedAt < limit){ delete state.trash[id]; dropPhoto(id); }
}

/* ================= Avec ce que j'ai ================= */
function haveTerms(){
  const typed = (recFilter.have||"").split(/[,;\n]+/).map(norm).filter(Boolean);
  const stock = (state.stock||[]).map(x=>norm(x.name));
  return [...new Set([...typed, ...stock])];
}
function haveScore(r, terms){
  const ings = r.ingredients.filter(i=>i.n).map(i=>({n:i.n, nk:norm(i.n)}));
  const got = ings.filter(i=>terms.some(t=>termHit(i.nk, t)));
  const miss = ings.filter(i=>!got.includes(i) && !state.pantry.includes(i.nk));
  const soon = got.filter(i=>(state.stock||[]).some(x=>isSoon(x) && termHit(i.nk, norm(x.name))));
  return {got, miss, soon};
}

/* ================= Partager une recette ================= */
async function shareRecipe(id, pers){
  const r = getRecipe(id); if(!r) return;
  const p = pers || r.portions, f = p / (r.portions||1);
  const lines = [`🍽️ ${r.name}`, `Pour ${p} personne${p>1?"s":""}${r.prep?` · Préparation ${fmtTime(+r.prep)}`:""}${r.cook?` · Cuisson ${fmtTime(+r.cook)}`:""}`, "", "Ingrédients :"];
  r.ingredients.filter(i=>i.n).forEach(i=>{ const q = num(i.q); lines.push(`- ${q!==null?fmtQty(q*f, i.u||"")+" ":""}${i.n}`); });
  const steps = splitSteps(r.notes);
  if(steps.length){ lines.push("", "Étapes :"); steps.forEach((s,k)=>lines.push(`${k+1}. ${s}`)); }
  const text = lines.join("\n");
  try{ if(navigator.share){ await navigator.share({title:r.name, text}); return; } }catch(e){ if(e && e.name==="AbortError") return; }
  try{ await navigator.clipboard.writeText(text); toast("Recette copiée, colle-la dans un message"); }
  catch(e){ openModal({title:"Ta recette", body:`<textarea class="inp" style="min-height:300px">${esc(text)}</textarea>`}); }
}

/* ================= Livre de recettes (PDF) ================= */
function printBook(){
  const list = state.recipes.slice().sort((a,b)=>CAT_NAMES.indexOf(a.cat)-CAT_NAMES.indexOf(b.cat) || a.name.localeCompare(b.name,"fr"));
  let html = `<div class="bk-cover"><h1>Mes recettes</h1><p>${plural(list.length,"recette","recettes")} · ${new Date().toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}</p></div>`;
  let cat = "";
  list.forEach(r=>{
    if(r.cat !== cat){ cat = r.cat; html += `<h2 class="bk-cat">${esc(cat)}</h2>`; }
    const pic = photoSrc(r.id); const steps = splitSteps(r.notes);
    html += `<article class="bk-r">${pic?`<img src="${pic}" alt="">`:""}<h3>${esc(r.name)}</h3>
      <p class="bk-m">Pour ${r.portions} pers.${r.prep?` · Préparation ${fmtTime(+r.prep)}`:""}${r.cook?` · Cuisson ${fmtTime(+r.cook)}`:""}${r.rating?` · ${"★".repeat(r.rating)}`:""}</p>
      <div class="bk-cols"><div><h4>Ingrédients</h4>${r.ingredients.filter(i=>i.n).map(i=>{ const q=num(i.q); return `<p>${q!==null?`<b>${fmtQty(q, i.u||"")}</b> `:""}${esc(i.n)}</p>`; }).join("")}</div>
      <div><h4>Étapes</h4>${steps.length?`<ol>${steps.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>`:"<p>—</p>"}${r.tip?`<p class="bk-tip">Astuce : ${esc(r.tip)}</p>`:""}</div></div></article>`;
  });
  let p = $("#print"); if(!p){ p = document.createElement("div"); p.id = "print"; document.body.appendChild(p); }
  p.innerHTML = html; p.className = "book";
  try{ window.print(); }catch(e){ toast("Impression impossible ici"); }
  setTimeout(()=>{ p.className = ""; }, 1500);
}

/* ================= Par quoi remplacer un ingrédient ? ================= */
// [nom, facteur de quantité, unité (null = la même), conseil]
const SUBS = [
  [/^creme( fraiche| liquide| epaisse| entiere)?( (epaisse|liquide|legere))?$/, [["Yaourt grec",1,null,"plus léger, à ajouter hors du feu"],["Lait de coco",1,null,"sans lactose, goût plus doux"],["Fromage blanc",1,null,"en fin de cuisson"]]],
  [/^beurre( doux| demi-sel| sale)?$/, [["Huile d'olive",0.8,null,"pour les plats salés"],["Margarine",1,null,""],["Compote de pommes",0.5,null,"dans les gâteaux, moins gras"]]],
  [/^oeuf/, [["Compote de pommes",50,"g","dans les gâteaux (50 g par œuf)"],["Banane écrasée|Bananes écrasées",0.5,"","dans les gâteaux (½ banane par œuf)"],["Graines de lin moulues",1,"c. à soupe","+ 3 c. à soupe d'eau, laisser gonfler 5 min"]]],
  [/^lait( entier| demi-ecreme| ecreme)?$/, [["Lait végétal (avoine, soja, amande)",1,null,""],["Eau + 1 c. à soupe de crème",1,null,"pour les sauces"]]],
  [/^sucre( en poudre| semoule| blanc)?$/, [["Miel",0.75,null,"baisser un peu le four"],["Sirop d'érable",0.75,null,""],["Sucre de coco",1,null,""]]],
  [/^farine/, [["Maïzena",0.5,null,"seulement pour épaissir une sauce"],["Poudre d'amande",1,null,"dans les gâteaux, sans gluten"]]],
  [/^vin blanc/, [["Bouillon + 1 c. à soupe de vinaigre",1,null,"sans alcool"]]],
  [/^vin rouge/, [["Bouillon + un trait de jus de raisin",1,null,"sans alcool"]]],
  [/^parmesan/, [["Comté râpé",1,null,""],["Grana padano",1,null,""]]],
  [/^(gruyere|emmental|comte)( rape)?$/, [["Mozzarella",1,null,"fond bien, goût plus doux"],["Cheddar",1,null,""]]],
  [/^lardon/, [["Dés de jambon",1,null,""],["Tofu fumé",1,null,"version végé"]]],
  [/^mascarpone/, [["Ricotta",1,null,""],["Fromage frais (type Saint Moret)",1,null,""]]],
  [/^ricotta/, [["Fromage frais",1,null,""],["Feta émiettée",0.8,null,"plus salée"]]],
  [/^chapelure/, [["Biscottes mixées",1,null,""],["Corn flakes écrasés",1,null,"plus croustillant"]]],
  [/^echalote/, [["Oignon",1,null,"goût un peu plus fort"]]],
  [/^levure chimique/, [["Bicarbonate + jus de citron",0.25,null,"¼ de la quantité de bicarbonate"]]],
  [/^(blanc de )?poulet/, [["Dinde",1,null,""],["Pois chiches",1,null,"version végé"]]],
  [/^(boeuf hache|viande hachee|steak hache)/, [["Lentilles cuites",1,null,"version végé, moins chère"],["Protéines de soja",0.4,null,"réhydratées"]]],
  [/^chocolat( noir| patissier)?/, [["Cacao en poudre + beurre",0.5,null,"pour les gâteaux"]]],
  [/^creme de coco|^lait de coco/, [["Crème fraîche",1,null,""]]],
];
const subsFor = n => { const f = flat(n); for(const [re, l] of SUBS) if(re.test(f)) return l; return null; };
