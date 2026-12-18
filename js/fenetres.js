// Mes recettes & ma semaine — Fenêtres (modales) : choisir un plat, voir/modifier une recette, idées, etc.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Modales ================= */
function openModal({title, icon, style="", body, foot="", sticky=false}){
  closeModal(true);
  layerOpen();
  const o = document.createElement("div"); o.className="overlay"; o.id="overlay";
  modalReturn ||= document.activeElement;
  o.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle" style="${style}"><div class="mhead">${icon?`<span class="mi">${ico(icon)}</span>`:""}<h2 id="mTitle" tabindex="-1">${title}</h2><button class="xbtn" data-act="close" aria-label="Fermer">${ico("x")}</button></div><div class="mbody">${body}</div>${foot?`<div class="mfoot">${foot}</div>`:""}</div>`;
  if(sticky) o.dataset.sticky = "1";
  o.addEventListener("click", e=>{ if(e.target===o && !sticky) closeModal(); });
  document.body.appendChild(o);
  document.body.style.overflow = "hidden"; document.body.classList.add("modal-open");
  if(isDesk()){ const f=o.querySelector(".mbody input:not([type=checkbox]),.mbody textarea"); (f||o.querySelector("#mTitle")).focus({preventScroll:true}); }
  else o.querySelector("#mTitle").focus({preventScroll:true});
}
let modalReturn = null;
// Tab reste dans la fenêtre ouverte
document.addEventListener("keydown", e=>{
  if(e.key!=="Tab") return; const m=$("#overlay .modal"); if(!m) return;
  const f=[...m.querySelectorAll('button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[href],[tabindex]:not([tabindex="-1"])')].filter(x=>x.offsetParent);
  if(!f.length) return; const a=f[0], z=f[f.length-1];
  if(e.shiftKey && (document.activeElement===a || !m.contains(document.activeElement))){ e.preventDefault(); z.focus(); }
  else if(!e.shiftKey && document.activeElement===z){ e.preventDefault(); a.focus(); }
});
function closeModal(keep, fromPop){
  try{ stopScan(); }catch(e){}
  const had = !!$("#overlay"); $("#overlay")?.remove();
  if(!keep){ document.body.style.overflow = ""; document.body.classList.remove("modal-open"); const r=modalReturn; modalReturn=null; if(r && r.isConnected && isDesk()) try{ r.focus({preventScroll:true}); }catch(e){}
    if(had && !fromPop && !$("#cook") && !$("#store") && !$("#viewer")) layerClose(); }
}
function askConfirm(msg, yes, onYes){
  openModal({title:msg, body:"", foot:`<button class="btn ghost" data-act="close">Annuler</button><button class="btn" id="yesBtn">${yes}</button>`});
  $("#yesBtn").onclick = ()=>{ closeModal(); onYes(); };
}

/* --- Choisir un plat pour une case --- */
function openSlot(d, sk){
  const s = slotByKey(sk);
  const key = d+"-"+sk; const e = W().plan[key]; const x = entryOf(e); const cur = x && x.r;
  if(!slotCtx || slotCtx.key!==key) slotCtx = {d, sk, key, showAll:false, q:""};
  let b = "";
  if(x){
    const sameAs = o => o && (e.sp ? o.sp===e.sp : o.rid===e.rid);
    b += `<div class="cur-card"><div class="muted" style="font-size:13px;font-weight:700;color:var(--ct)">Au menu</div><div class="t">${x.sp?ico(x.icon,18)+" ":""}${esc(x.name)}</div>
      ${cur && !e.left?`<div class="cur-row"><span style="font-weight:600">Pour combien ?</span><div class="stepper"><button data-act="pers" data-v="-1" aria-label="Moins">−</button><b>${e.p}</b><button data-act="pers" data-v="1" aria-label="Plus">+</button></div></div>`:""}
      <div class="lbl" style="margin:12px 0 6px">Le mettre aussi…</div><div class="days7">${DAYS.map((dn,i)=>{ if(i===d) return `<span class="d7 self">${dn.slice(0,3)}</span>`; const on=sameAs(W().plan[i+"-"+sk]); return `<button class="d7 ${on?"on":""}" data-act="copyTo" data-day="${i}" aria-pressed="${on}">${dn.slice(0,3)}</button>`; }).join("")}</div>
      ${cur?`<button class="toggle ${e.left?"on":""}" data-act="toggleLeft" style="margin-top:10px"><span class="tx"><b>Ce sont des restes</b><span>Rien n'est ajouté aux courses pour ce repas</span></span><span class="sw"></span></button>`:""}
      <label class="lbl" style="margin:12px 0 6px">Note pour ce repas</label><div class="addbar" style="margin:0"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="mealNote" value="${esc(e.note||"")}" placeholder="Ex : on sera 6, invités" autocomplete="off"></label><button class="btn" data-act="saveNote">OK</button></div>
      <div class="three" style="margin-top:12px">${cur?`<button class="btn ghost sm" data-act="viewRecipe" data-id="${cur.id}">${ico("book",18)}Recette</button>`:""}<button class="btn ghost sm" data-act="moveSlot">${ico("swap",18)}Déplacer</button><button class="btn danger sm" data-act="removeSlot">${ico("x",18)}Retirer</button></div></div>
      <div class="sec" style="margin-top:18px">Changer pour…</div>`;
  }
  // Restes : les plats déjà prévus plus tôt dans la semaine
  const order = k => { const [dd,sk2] = k.split("-"); return (+dd)*10 + slotIdx(sk2); };
  const here = order(key);
  const seen = new Set(), lefts = [];
  Object.entries(W().plan).sort((a,b)=>order(a[0])-order(b[0])).forEach(([k,v])=>{
    const r = getRecipe(v.rid);
    if(r && !v.left && !v.sp && order(k) < here && !seen.has(r.id) && !(e && e.rid===r.id)){ seen.add(r.id); lefts.push([k,r]); }
  });
  if(lefts.length){
    b += `<label class="lbl" style="margin-top:4px">Des restes ?</label><div class="chips">${lefts.map(([k,r])=>{ const [dd,sk2]=k.split("-"); return `<button class="chip" data-act="pickLeft" data-id="${r.id}">${esc(r.name)} <span>${DAYS[+dd].slice(0,3)} ${slotByKey(sk2).label.toLowerCase()}</span></button>`; }).join("")}</div>`;
  }
  b += `<label class="lbl" style="margin-top:4px">Sans recette</label><div class="chips">${Object.entries(SPECIALS).map(([k,v])=>`<button class="chip ${e&&e.sp===k?"on":""}" data-act="pickSpecial" data-sp="${k}">${ico(v.icon,14)} ${v.label}</button>`).join("")}</div>`;
  b += `<label class="search">${ico("search")}<input id="slotSearch" placeholder="Chercher un plat…" value="${esc(slotCtx.q)}" autocomplete="off"></label>`;
  b += `<div class="chips"><button class="chip ${!slotCtx.showAll?"on":""}" data-act="slotAll" data-v="0">${s.cat}</button><button class="chip ${slotCtx.showAll?"on":""}" data-act="slotAll" data-v="1">Toutes les recettes</button>${state.recipes.length?`<button class="chip" data-act="pickRandom">${ico("shuffle",14)} Au hasard</button>`:""}</div>`;
  b += `<div class="plist" id="slotList">${slotListHtml()}</div>`;
  openModal({title:`${DAYS[d]} · ${s.label}`, icon:s.icon, style:slotStyle(s), body:b,
    foot:`<button class="btn ghost" data-act="newRecipe">${ico("plus",18)}Nouvelle recette</button>`});
}

/* Choisir une recette au hasard, en privilégiant favoris et plats pas faits depuis longtemps */
function pickWeighted(list, st){
  if(!list.length) return null;
  const now = Date.now();
  const soonT = (state.stock||[]).filter(isSoon).map(x=>norm(x.name));
  const w = list.map(r=>{
    const last = st[r.id]?.last; const days = last ? Math.max(0,(now-last)/864e5) : 60;
    let v = (r.fav?3:1) * (1 + Math.min(days,60)/10);
    if(r.verdict==="bof") v *= .3; if(r.verdict==="refaire") v *= 1.5; if(r.rating) v *= .6 + r.rating*.2;
    if(soonT.length && r.ingredients.some(i=>i.n && soonT.some(t=>termHit(norm(i.n), t)))) v *= 4;
    if(avoidHits(r).length) v *= .05;
    if(!inSeason(r)) v *= .1;
    return v;
  });
  let t = Math.random() * w.reduce((a,b)=>a+b,0);
  for(let i=0;i<list.length;i++){ t -= w[i]; if(t<=0) return list[i]; }
  return list[list.length-1];
}
function recipesFor(s){ return state.recipes.filter(r=>r.cat===s.cat); }

/* Déplacer / échanger un repas */
function openMove(){
  const src = slotCtx.key;
  const body = `<p class="muted" style="font-size:14px;margin:0 0 12px">Touche la case où mettre ce repas. S'il y a déjà un plat, les deux sont échangés.<br><b>Astuce :</b> dans le planning, garde le doigt appuyé sur un repas puis fais-le glisser (sur ordi, glisse-le à la souris).</p>
    <div class="mgrid" style="grid-template-columns:52px repeat(${SLOTS.length},minmax(0,1fr))"><span></span>${SLOTS.map(s=>`<span class="mh" style="${slotStyle(s)}">${ico(s.icon,16)}</span>`).join("")}
    ${DAYS.map((dn,i)=>`<b class="md">${dn.slice(0,3)}</b>`+SLOTS.map(s=>{ const k=i+"-"+s.k; const x=entryOf(W().plan[k]); return k===src ? `<span class="mc self" style="${slotStyle(s)}">${esc(x?x.name:"")}</span>` : `<button class="mc ${x?"full":""}" style="${slotStyle(s)}" data-act="moveTo" data-k="${k}">${x?esc(x.name):"+"}</button>`; }).join("")).join("")}</div>`;
  openModal({title:"Déplacer le repas", icon:"swap", style:slotStyle(slotByKey(slotCtx.sk)), body});
}

/* Idées pour la semaine */
function openIdeas(){
  const body = `<p class="muted" style="font-size:14px;margin:0 0 12px">Je remplis les cases vides avec tes recettes, en privilégiant tes favoris et ce que tu n'as pas fait depuis longtemps. Tu pourras changer ou tout annuler.</p>
    <label class="lbl" style="margin-top:0">Quels repas ?</label>
    <button class="toggle on" id="ideaSeason" data-act="toggleOn" style="margin:0 0 14px"><span class="tx"><b>Seulement des plats de saison</b><span>Rien qui demande des produits introuvables en ${MONTHS[weekMonth()-1]}</span></span><span class="sw"></span></button>
    <div class="seg" id="ideaSlots">${SLOTS.map(s=>{ const n=recipesFor(s).length; const on = n && (s.k==="midi"||s.k==="soir"); return `<button data-act="ideaSlot" data-k="${s.k}" class="${on?"on":""}" style="${slotStyle(s)}" ${n?"":"disabled"}>${s.label}${n?"":" (aucune recette)"}</button>`; }).join("")}</div>`;
  openModal({title:"Idées pour la semaine", icon:"sparkle", style:"--c:#c98a06", body,
    foot:`<button class="btn ghost" data-act="close">Annuler</button><button class="btn" data-act="runIdeas">${ico("sparkle",18)}Proposer</button>`});
}
function runIdeas(){
  const keys = [...document.querySelectorAll("#ideaSlots button.on")].map(b=>b.dataset.k);
  if(!keys.length){ toast("Choisis au moins un repas"); return; }
  const before = snap(), st = recipeStats();
  const onlySeason = $("#ideaSeason")?.classList.contains("on");
  let skipped = 0;
  const used = new Set(Object.values(W().plan).map(e=>e.rid).filter(Boolean));
  let n = 0;
  DAYS.forEach((_,i)=>keys.forEach(k=>{
    const key = i+"-"+k; if(entryOf(W().plan[key])) return;
    const s = slotByKey(k); let all = recipesFor(s);
    if(onlySeason){ const ok = all.filter(r=>inSeason(r)); if(!ok.length && all.length){ skipped++; return; } all = ok; }
    if(!all.length) return;
    const today = new Set(ALL_SLOTS.map(x=>W().plan[i+"-"+x.k]?.rid).filter(Boolean));
    const fresh = all.filter(r=>!used.has(r.id));
    const notToday = all.filter(r=>!today.has(r.id));
    const r = pickWeighted(fresh.length ? fresh : notToday.length ? notToday : all, st);
    used.add(r.id); W().plan[key] = {rid:r.id, p: defPers(i, k, r)}; n++;
  }));
  save(); closeModal(); render();
  n ? toastUndo(`${plural(n,"repas proposé","repas proposés")}${skipped?` · ${skipped} laissés vides (rien de saison)`:""}`, before) : toast(skipped ? "Aucune de tes recettes n'est de saison pour ces repas" : "Aucune case vide à remplir");
}

function slotListHtml(){
  const s = slotByKey(slotCtx.sk);
  const e = W().plan[slotCtx.key];
  const q = norm(slotCtx.q);
  let list = state.recipes.slice().sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  if(!slotCtx.showAll && !q) list = list.filter(r=>r.cat===s.cat);
  if(q) list = list.filter(r=>norm(r.name).includes(q));
  if(!list.length) return `<div class="empty" style="padding:24px 10px">${q?"Aucune recette trouvée.":`Pas encore de recette « ${s.cat} ».<br><button class="btn ghost sm" style="margin-top:10px" data-act="slotAll" data-v="1">Voir toutes les recettes</button>`}</div>`;
  return list.map(r=>`<button class="pick ${e&&e.rid===r.id?"cur":""}" data-act="pick" data-id="${r.id}" style="${catStyle(r.cat)}"><span class="bd"><div class="t">${esc(r.name)}</div><div class="m">${esc(r.cat)} · ${r.portions} pers.${r.rating?` · ★ ${r.rating}`:""}</div>${seasonBadge(r)}${avoidBadge(r)}</span><span class="pill">Choisir</span></button>`).join("");
}

/* --- Fiche recette (lecture + planifier) --- */
function viewRecipe(id, pers){
  const r = getRecipe(id); if(!r) return;
  const cs = CATS[r.cat] || CATS.Autre;
  const p = pers || r.portions, f = p / (r.portions || 1);
  const defSlot = (SLOTS.find(s=>s.cat===r.cat) || SLOTS.find(s=>s.k==="midi") || SLOTS[0]).k;
  const x = recipeStats()[r.id];
  const pic = photoSrc(r.id);
  const body = `${pic?`<img class="vimg" src="${pic}" alt="Photo de ${esc(r.name)}">`:""}
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><span class="pill">${esc(r.cat)}</span>${r.prep?`<span class="tchip">${ico("clock",13)} Prépa ${fmtTime(+r.prep)}</span>`:""}${r.cook?`<span class="tchip">${ico("clock",13)} Cuisson ${fmtTime(+r.cook)}</span>`:""}${(r.tags||[]).map(t=>`<span class="tchip">#${esc(t)}</span>`).join("")}</div>
    <p class="muted" style="font-size:13.5px;margin:0 0 12px">${r.rating?`<span class="rate">${"★".repeat(r.rating)}</span> · `:""}${r.verdict==="refaire"?"À refaire · ":r.verdict==="bof"?"Bof · ":""}${lastLabel(x)}${(()=>{ const c = recipeCost(r, p); return c.known ? ` · ${ico("euro",13)} ≈ ${fmtEur(c.sum/p)} / pers.${c.known<c.total?" (prix partiels)":""}` : ""; })()}</p>
    ${(()=>{ const si = seasonInfo(r); if(si.always) return ""; const ok = si.months.includes(weekMonth()); return `<div class="sealine ${ok?"on":"off"}">${ico("leaf",16)}<span>${ok?"De saison":"Hors saison en "+MONTHS[weekMonth()-1]} · ${si.manual?"choisi à la main : ":"d'après "+esc(si.items.map(i=>i.n).join(", "))+" : "}${monthsLabel(si.months)}</span></div>`; })()}
    ${avoidHits(r).length?`<div class="banner" style="padding:10px 14px"><div class="bt">${ico("alert")}<b>Contient : ${esc(avoidHits(r).join(", "))}</b></div></div>`:""}
    ${r.tip?`<div class="tipbox">${ico("sparkle",16)}<span><b>Ta remarque :</b> ${esc(r.tip)}</span></div>`:""}
    ${remindOf(r).length?`<div class="tipbox">${ico("clock",16)}<span><b>À prévoir :</b> ${esc(remindOf(r).join(" · "))}</span></div>`:""}
    <button class="btn" style="width:100%;margin-bottom:8px" data-act="cook" data-id="${r.id}" data-p="${p}">${ico("chef",18)}Cuisiner (mode pas à pas)</button>
    <div class="three" style="margin-bottom:12px"><button class="btn ghost sm ${r.fav?"favon":""}" data-act="fav" data-id="${r.id}" data-view="1">${ico("star",18)}${r.fav?"Favori":"Favori"}</button><button class="btn ghost sm" data-act="shareRecipe" data-id="${r.id}" data-p="${p}">${ico("share",18)}Partager</button><button class="btn ghost sm" data-act="dupRecipe" data-id="${r.id}">${ico("copy",18)}Dupliquer</button></div>
    <div class="panel"><div class="cur-row" style="margin:0 0 6px"><b>Ingrédients</b><div class="stepper"><button data-act="viewPers" data-id="${r.id}" data-p="${Math.max(1,p-1)}" aria-label="Moins">−</button><b>${p}</b><button data-act="viewPers" data-id="${r.id}" data-p="${p+1}" aria-label="Plus">+</button></div></div>
    ${p!==r.portions?`<p class="muted" style="font-size:13px;margin:0 0 4px">Quantités recalculées pour ${p} (recette prévue pour ${r.portions})</p>`:""}
    <ul class="ings">${r.ingredients.map((i,k)=>{ const q=num(i.q); const sb=subsFor(i.n); return `<li><span class="q">${q!==null?fmtQty(q*f, i.u||""):"—"}</span><span>${esc(i.n)}</span>${sb?`<button class="swapb" data-act="subs" data-k="${k}" aria-expanded="false" aria-label="Par quoi remplacer ${esc(i.n)} ?" title="Par quoi le remplacer ?">${ico("swap",15)}</button>`:""}</li>${sb?`<li class="subs" id="subs-${k}" hidden>${sb.map(([n,fac,u,note])=>`<div class="sb2"><span>ou <b>${q!==null?fmtQty(q*f*fac, u ?? (i.u||""))+" ":""}${esc((q!==null && q*f*fac>1 && n.includes("|")) ? n.split("|")[1] : n.split("|")[0])}</b></span>${note?`<small>${esc(note)}</small>`:""}</div>`).join("")}</li>`:""}`; }).join("") || "<li class='muted'>Aucun ingrédient</li>"}</ul></div>
    ${r.notes?`<label class="lbl">Étapes et notes</label><div class="panel" style="white-space:pre-wrap">${esc(r.notes)}</div>`:""}
    <label class="lbl">Ton avis</label><div class="panel">${reviewHtml(r)}<button class="btn ghost sm" style="width:100%;margin-top:8px" data-act="saveTip" data-id="${r.id}">Enregistrer la remarque</button></div>
    <label class="lbl">Ajouter au planning (${weekName().toLowerCase()})</label>
    <div class="panel" id="planBox"><div class="two"><select class="inp" id="planDay" aria-label="Jour">${DAYS.map((d,i)=>`<option value="${i}" ${i===(weekOffset?0:todayIdx())?"selected":""}>${d} ${dayDate(i).getDate()}</option>`).join("")}</select><select class="inp" id="planSlot" aria-label="Repas">${SLOTS.map(s=>`<option value="${s.k}" ${s.k===defSlot?"selected":""}>${s.label}</option>`).join("")}</select></div>
    <button class="btn" style="width:100%;margin-top:8px" data-act="planIt" data-id="${r.id}">${ico("cal",18)}Ajouter</button></div>`;
  openModal({title:esc(r.name), icon:cs.icon, style:catStyle(r.cat), body,
    foot:`<button class="btn ghost" data-act="editRecipe" data-id="${r.id}">${ico("edit",18)}Modifier</button><button class="btn" data-act="toPlan">${ico("cal",18)}Au planning</button>`});
}

/* --- Créer / modifier une recette --- */
function ingRowHtml(i={q:"",u:"g",n:""}){
  const q = num(i.q)===null ? "" : fmtNum(num(i.q));
  return `<div class="irow"><input class="in" placeholder="Ex : farine" value="${esc(i.n)}" list="ingNames" enterkeyhint="next" aria-label="Ingrédient"><input class="iq" inputmode="decimal" placeholder="Qté" value="${esc(q)}" aria-label="Quantité"><select class="iu" aria-label="Unité">${UNITS.map(u=>`<option value="${esc(u)}" ${u===(i.u??"")?"selected":""}>${u===""?"—":esc(u)}</option>`).join("")}</select><button class="rm" data-act="delIng" aria-label="Retirer l'ingrédient">${ico("x",18)}</button></div>`;
}
function openRecipe(id, fromSlot){
  const r = id ? getRecipe(id) : null;
  const defCat = fromSlot && slotCtx ? slotByKey(slotCtx.sk).cat : (recFilter.cat!=="Toutes" ? recFilter.cat : "Plat");
  edit = {id: id||null, cat: r ? r.cat : defCat, fromSlot: !!fromSlot};
  const names = [...new Set(state.recipes.flatMap(x=>x.ingredients.map(i=>i.n?.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,"fr"));
  const ings = r && r.ingredients.length ? r.ingredients : [{q:"",u:"g",n:""},{q:"",u:"g",n:""},{q:"",u:"g",n:""}];
  edit.tags = r ? [...(r.tags||[])] : []; edit.photo = undefined; edit.seasons = r ? [...(r.seasons||[])] : [];
  const pic = r ? photoSrc(r.id) : "";
  const body = `${id?"":`<p class="lbl" style="margin-top:0">Gagner du temps</p><div class="imp3">${IMPORT_URL?`<button data-act="linkOpen">${ico("share",20)}<b>Lien</b><small>Marmiton, blog…</small></button>`:""}<button data-act="pasteOpen">${ico("paste",20)}<b>Coller</b><small>un texte</small></button><button data-act="ocrOpen">${ico("camera",20)}<b>Photo</b><small>livre, fiche</small></button></div>`}${id||!IMPORT_URL?"":`<div id="linkBox" hidden><div class="addbar" style="margin:0 0 8px"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="linkInput" type="url" placeholder="https://www.marmiton.org/recettes/…" autocomplete="off"></label><button class="btn" data-act="linkRun">Importer</button></div></div>`}${id?"":`<div id="pasteBox" hidden><textarea class="inp" id="pasteText" style="min-height:150px;margin-top:8px" placeholder="Colle ici le texte complet de la recette : titre, ingrédients, étapes…"></textarea><button class="btn" style="width:100%;margin-top:8px" data-act="pasteRun">${ico("sparkle",18)}Remplir automatiquement</button></div>
    <input type="file" id="ocrFile" accept="image/*" hidden><p id="ocrMsg" class="muted" style="font-size:13.5px;margin:8px 2px 0" role="status" hidden></p>`}
    <label class="lbl" style="margin-top:${id?4:16}px">Nom du plat</label><input class="inp big" id="rName" value="${esc(r?r.name:"")}" placeholder="Ex : Lasagnes" autocomplete="off">
    <label class="lbl">Photo</label><div class="phbox" id="phBox">${photoEditHtml(pic)}</div>
    <input type="file" id="phFile" accept="image/*" hidden>
    <label class="lbl">Catégorie</label><div class="seg" id="rCat">${catSegHtml()}</div>
    <label class="lbl">Pour combien de personnes ?</label><div class="stepper"><button data-act="rPers" data-v="-1" aria-label="Moins">−</button><b id="rPers">${r?r.portions:4}</b><button data-act="rPers" data-v="1" aria-label="Plus">+</button></div>
    <div class="two"><div><label class="lbl">Préparation (min)</label><input class="inp" id="rPrep" inputmode="numeric" placeholder="Ex : 15" value="${r&&r.prep?r.prep:""}"></div><div><label class="lbl">Cuisson (min)</label><input class="inp" id="rCook" inputmode="numeric" placeholder="Ex : 30" value="${r&&r.cook?r.cook:""}"></div></div>
    <label class="lbl">Saison <span style="font-weight:500">(« Auto » la devine d'après les fruits et légumes)</span></label><div class="seg" id="rSeasons">${seasonSegHtml()}</div>
    <label class="lbl">Étiquettes</label><div class="seg" id="rTags">${tagSegHtml()}</div>
    <div class="addbar" style="margin:8px 0 0"><label class="search" style="box-shadow:inset 0 0 0 1.5px var(--line);margin:0"><input id="tagInput" placeholder="Autre étiquette…" autocomplete="off"></label><button class="btn" data-act="addTag" aria-label="Ajouter l'étiquette">${ico("plus")}</button></div>
    <label class="lbl">Ingrédients</label>
    <div class="ihead"><span>Ingrédient</span><span>Qté</span><span>Unité</span><span></span></div>
    <div id="ings">${ings.map(ingRowHtml).join("")}</div>
    <datalist id="ingNames">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
    <button class="addrow" data-act="addIng">${ico("plus",18)}Ajouter un ingrédient</button>
    <label class="lbl">Étapes et notes <span style="font-weight:500">(une étape par ligne, pour le mode cuisine)</span></label><textarea class="inp" id="rNotes" style="min-height:130px" placeholder="1. Mélanger la farine et les œufs&#10;2. Ajouter le lait petit à petit&#10;3. Laisser reposer 1 h">${esc(r?r.notes:"")}</textarea>
    <label class="lbl">À prévoir avant <span style="font-weight:500">(rappel la veille)</span></label><input class="inp" id="rRemind" value="${esc(r?.remind||"")}" placeholder="Ex : faire mariner la viande · vide = je devine d'après les étapes" autocomplete="off">
    ${id?`<button class="btn danger" style="width:100%;margin-top:18px" data-act="delRecipe">${ico("trash",18)}Supprimer cette recette</button>`:""}`;
  openModal({title: id ? "Modifier la recette" : "Nouvelle recette", body,
    foot:`<button class="btn ghost" data-act="close">Annuler</button><button class="btn" data-act="saveRecipe">Enregistrer</button>`, sticky:true});
  if(!id && isDesk()) setTimeout(()=>$("#rName")?.focus(), 80);
}
const tagSegHtml = () => [...new Set([...TAGS, ...state.recipes.flatMap(r=>r.tags||[]), ...(edit.tags||[])])].map(t=>`<button data-act="pickTag" data-tag="${esc(t)}" class="${edit.tags.includes(t)?"on":""}" style="--c:#6b5a4c">#${esc(t)}</button>`).join("");
const photoEditHtml = pic => pic
  ? `<img src="${pic}" alt=""><div class="phact"><button class="btn ghost sm" data-act="phPick">${ico("camera",18)}Changer</button><button class="btn danger sm" data-act="phDel">${ico("trash",18)}Retirer</button></div>`
  : `<button class="addrow" data-act="phPick">${ico("camera",18)}Ajouter une photo du plat</button>`;
const catSegHtml = () => CAT_NAMES.map(c=>`<button data-act="pickCat" data-cat="${c}" class="${edit.cat===c?"on":""}" style="${catStyle(c)}">${c}</button>`).join("");
function saveRecipe(){
  const name = $("#rName").value.trim();
  if(!name){ toast("Donne un nom au plat"); $("#rName").focus(); return; }
  const ingredients = [...document.querySelectorAll("#ings .irow")].map(row=>({
    q: num(row.querySelector(".iq").value), u: row.querySelector(".iu").value, n: row.querySelector(".in").value.trim()
  })).filter(i=>i.n);
  const prep = parseInt($("#rPrep").value)||0, cook = parseInt($("#rCook").value)||0;
  const data = {name, cat:edit.cat, portions: parseInt($("#rPers").textContent)||1, notes:$("#rNotes").value.trim(), ingredients, prep, cook, tags:[...edit.tags], seasons:[...edit.seasons], remind: ($("#rRemind")?.value||"").trim()};
  let rid = edit.id;
  if(edit.id && !getRecipe(edit.id)){ state.recipes.push({id:edit.id, createdAt:Date.now()}); }
  if(edit.id){ const r = getRecipe(edit.id); Object.assign(r, data); if(!prep) delete r.prep; if(!cook) delete r.cook; if(!r.tags.length) delete r.tags; if(!r.seasons.length) delete r.seasons; if(!r.remind) delete r.remind; toast("Recette modifiée"); }
  else {
    const r = {id:uid(), createdAt:Date.now(), ...data}; if(!prep) delete r.prep; if(!cook) delete r.cook; if(!r.tags.length) delete r.tags; if(!r.seasons.length) delete r.seasons; if(!r.remind) delete r.remind; state.recipes.push(r); rid = r.id;
    if(edit.fromSlot && slotCtx){ W().plan[slotCtx.key] = {rid:r.id, p: defPers(slotCtx.d, slotCtx.sk, r)}; toast("Ajoutée et placée au planning"); }
    else toast("Recette ajoutée");
  }
  if(edit.photo !== undefined) savePhoto(rid, edit.photo);
  save(); closeModal(); render();
}

/* --- Réglages / sauvegarde --- */
function renderAccount(){
  const st = recipeStats();
  const top = state.recipes.filter(r=>st[r.id]?.n).sort((a,b)=>st[b.id].n-st[a.id].n).slice(0,3);
  const SECS = [["Compte","accountBox"],["Repas","s-repas"],["Personnes","s-pers"],["Placard","s-placard"],["À éviter","s-eviter"],["Rayons","s-rayons"],["Recettes de départ","s-depart"],["Chaque semaine","s-recur"],["Livre","s-livre"],["Sauvegarde","s-save"],["Chiffres","s-chiffres"]];
  return `<div class="chips accnav">${SECS.map(([l,id])=>`<button class="chip" data-act="accJump" data-id="${id}">${l}</button>`).join("")}</div><div class="acc">
    <div class="panel" id="accountBox">${accountHtml()}</div>
    ${!standalone() && (deferredPrompt||isIOS||isAndroid) ? `<div class="panel"><div class="pt">Installer l'appli</div><p class="muted ps">${deferredPrompt?"Ajoute-la sur ton écran d'accueil comme une vraie appli.":isIOS?"Dans Safari : bouton Partager, puis « Sur l'écran d'accueil ».":"Menu du navigateur (⋮ ou ≡), puis « Installer l'application »."}</p>${deferredPrompt?`<button class="btn" style="width:100%" data-act="install">${ico("phone",18)}Installer</button>`:""}</div>` : ""}
    <div class="panel" id="s-repas"><div class="pt">Repas affichés</div><p class="muted ps">Choisis les repas à prévoir dans la semaine.</p><div class="seg">${ALL_SLOTS.map(s=>`<button data-act="toggleSlot" data-k="${s.k}" class="${slotOn(s)?"on":""}" style="${slotStyle(s)}">${s.label}</button>`).join("")}</div></div>
    <div class="panel" id="s-pers"><div class="pt">Nous sommes…</div><p class="muted ps">Le nombre de personnes mis d'office quand tu choisis un plat. Sinon, l'appli reprend celui de la recette ou ton dernier choix.</p>
      <button class="toggle ${state.persDef?.on?"on":""}" data-act="persOn" aria-pressed="${!!state.persDef?.on}"><span class="tx"><b>Toujours le même nombre</b><span>Tu peux le changer repas par repas</span></span><span class="sw"></span></button>
      ${state.persDef?.on?[["wk","En semaine"],["we","Le week-end"]].map(([k,l])=>`<div class="cur-row"><span style="font-weight:600">${l}</span><div class="stepper"><button data-act="persSet" data-k="${k}" data-v="-1" aria-label="Moins">−</button><b>${state.persDef[k]}</b><button data-act="persSet" data-k="${k}" data-v="1" aria-label="Plus">+</button></div></div>`).join(""):""}</div>
    <div class="panel" id="s-placard"><div class="pt">Toujours à la maison</div><p class="muted ps">Ces ingrédients ne sont jamais ajoutés aux courses.</p><div id="pantryBox">${pantryHtml()}</div>
      <div class="addbar" style="margin:10px 0 0"><label class="search" style="box-shadow:inset 0 0 0 1.5px var(--line)"><input id="pantryInput" placeholder="Ex : huile d'olive" autocomplete="off"></label><button class="btn" data-act="addPantry" aria-label="Ajouter">${ico("plus")}</button></div></div>
    <div class="panel" id="s-eviter"><div class="pt">À éviter</div><p class="muted ps">Ingrédients que l'un de vous n'aime pas ou ne supporte pas. Les recettes concernées sont signalées et écartées des idées.</p><div id="avoidBox">${avoidHtml()}</div>
      <div class="addbar" style="margin:10px 0 0"><label class="search" style="box-shadow:inset 0 0 0 1.5px var(--line)"><input id="avoidInput" placeholder="Ex : champignons" autocomplete="off"></label><button class="btn" data-act="addAvoid" aria-label="Ajouter">${ico("plus")}</button></div></div>
    <div class="panel" id="s-rayons"><div class="pt">Ordre des rayons</div><p class="muted ps">Dans l'ordre de ton parcours au magasin.</p><div class="rorder">${rayonList().map((r,i,a)=>`<div class="ro"><span>${i+1}. ${r}</span><button data-act="rayUp" data-r="${r}" ${i?"":"disabled"} aria-label="Monter ${r}">${ico("up",16)}</button><button data-act="rayDown" data-r="${r}" ${i<a.length-1?"":"disabled"} aria-label="Descendre ${r}">${ico("down",16)}</button></div>`).join("")}</div></div>
    <div class="panel" id="s-depart"><div class="pt">Recettes de départ</div><p class="muted ps">${Object.values(PACKS).reduce((n,p)=>n+p.recipes.length,0)} recettes toutes prêtes en 5 thèmes : classiques, végé, express, de saison, douceurs.</p><button class="btn ghost" style="width:100%" data-act="packs">${ico("book",18)}Voir les recettes de départ</button></div>
    <div class="panel" id="s-recur"><div class="pt">Achats de chaque semaine</div><p class="muted ps">Ajoutés automatiquement à chaque liste de courses. Pour en ajouter un, touche ${ico("repeat",14)} sur un article ajouté à la main dans les courses.</p>${(state.recurring||[]).length?`<div class="chips" style="flex-wrap:wrap">${state.recurring.map(r=>`<button class="chip" data-act="recDel" data-id="${r.id}">${esc(r.text)} <span>✕</span></button>`).join("")}</div>`:`<p class="muted" style="font-size:14px;margin:0">Aucun pour l'instant.</p>`}</div>
    ${cloud.user?`<div class="panel"><div class="pt">Partager mon carnet en lecture seule</div><p class="muted ps">Un lien pour la famille ou les amis : ils voient tes recettes et peuvent copier celles qui leur plaisent dans leur carnet. Ils ne voient ni ton planning ni tes courses. Les photos ne sont pas partagées.</p>${myShareId()?`<div class="two"><button class="btn" data-act="publishShare">${ico("share",18)}Mettre à jour et partager</button><button class="btn danger" data-act="stopShare">Arrêter le partage</button></div>`:`<button class="btn ghost" style="width:100%" data-act="publishShare">${ico("share",18)}Créer le lien de partage</button>`}</div>`:""}
    <div class="panel" id="s-livre"><div class="pt">Mon livre de recettes</div><p class="muted ps">Toutes tes recettes mises en page, avec les photos. Choisis « Enregistrer en PDF » dans la fenêtre d'impression.</p><button class="btn ghost" style="width:100%" data-act="printBook">${ico("print",18)}Imprimer ou créer le PDF</button></div>
    ${Object.keys(state.trash||{}).length?`<div class="panel"><div class="pt">Corbeille</div><p class="muted ps">Les recettes supprimées restent 30 jours ici.</p>${Object.values(state.trash).sort((a,b)=>b.deletedAt-a.deletedAt).map(t=>`<div class="ro"><span>${esc(t.name)}<small class="muted"> · il y a ${Math.max(0,Math.floor((Date.now()-t.deletedAt)/864e5))} j</small></span><button data-act="restore" data-id="${t.id}" aria-label="Restaurer">${ico("up",16)}</button><button data-act="purge" data-id="${t.id}" aria-label="Supprimer définitivement">${ico("trash",16)}</button></div>`).join("")}</div>`:""}
    <div class="panel" id="s-save"><div class="pt">Sauvegarde dans un fichier</div><p class="muted ps">${cloud.user?"Tes recettes sont déjà sauvegardées en ligne. Tu peux aussi garder une copie dans un fichier.":"Tes recettes sont enregistrées sur cet appareil. Fais une sauvegarde de temps en temps, et surtout avant de changer de téléphone."}</p>
      <div class="two"><button class="btn ghost" data-act="export">${ico("down",18)}Sauvegarder</button><button class="btn ghost" data-act="import">${ico("up",18)}Restaurer</button></div>
      <input type="file" id="importFile" accept=".json,application/json" hidden></div>
    <div class="panel" id="s-chiffres"><div class="pt">En chiffres</div><button class="btn ghost sm" style="width:100%;margin:0 0 12px" data-act="history">${ico("cal",18)}Ce qu'on a mangé, mois par mois</button><div class="stats"><div><b>${state.recipes.length}</b><span>recettes</span></div><div><b>${state.recipes.filter(r=>r.fav).length}</b><span>favoris</span></div><div><b>${Object.values(state.weeks).reduce((n,w)=>n+Object.keys(w.plan||{}).length,0)}</b><span>repas prévus</span></div></div>
      ${top.length?`<p class="muted ps" style="margin:10px 0 0">Les plus faites : ${top.map(r=>`<b style="color:var(--ink)">${esc(r.name)}</b> (${st[r.id].n})`).join(", ")}</p>`:""}</div>
  </div><p class="ver">Mes recettes · version ${APP_VERSION}</p>`;
}
function bindImport(){
  const inp = $("#importFile"); if(!inp) return;
  inp.onchange = e=>{
    const f = e.target.files[0]; if(!f) return;
    const rd = new FileReader();
    rd.onload = ()=>{
      try{
        const d = JSON.parse(rd.result);
        if(!Array.isArray(d.recipes)) throw 0;
        askConfirm(`Remplacer tes données par cette sauvegarde (${plural(d.recipes.length,"recette","recettes")}) ?`, "Restaurer", ()=>{
          const keep = {lastBackup:state.lastBackup, installSnooze:state.installSnooze, cloudSnooze:state.cloudSnooze};
          state = Object.assign(migrate(d), keep, {seenHint:true});
          save(); render(); toast("Sauvegarde restaurée");
        });
      }catch(err){ toast("Ce fichier n'est pas une sauvegarde valide"); }
    };
    rd.readAsText(f);
  };
}
const avoidHtml = () => (state.avoid||[]).length
  ? `<div class="chips" style="flex-wrap:wrap">${state.avoid.map(p=>`<button class="chip" data-act="delAvoid" data-nk="${esc(p)}">${esc(p.charAt(0).toUpperCase()+p.slice(1))} <span>✕</span></button>`).join("")}</div>`
  : `<p class="muted" style="font-size:14px;margin:0">Rien pour l'instant.</p>`;
const pantryHtml = () => state.pantry.length
  ? `<div class="chips" style="flex-wrap:wrap">${state.pantry.map(p=>`<button class="chip" data-act="delPantry" data-nk="${esc(p)}">${esc(p.charAt(0).toUpperCase()+p.slice(1))} <span>✕</span></button>`).join("")}</div>`
  : `<p class="muted" style="font-size:14px;margin:0">Rien pour l'instant.</p>`;
function exportData(){
  state.lastBackup = Date.now(); save();
  const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
  const d = new Date(); const p = n=>String(n).padStart(2,"0");
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `mes-recettes-sauvegarde-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
  toast("Sauvegarde téléchargée");
}

/* --- Partager la liste --- */
async function shareList(){
  const items = computeList().filter(i=>!i.pantry && !W().checked[i.key]);
  let text = `🛒 Courses · ${weekName().toLowerCase()} (${weekRange()})\n`;
  const groups = {}; items.forEach(i=>(groups[i.rayon] ||= []).push(i));
  rayonList().forEach(r=>{ if(groups[r]) text += `\n${r}\n` + groups[r].map(i=>`- ${qtyLabel(i)?qtyLabel(i)+" ":""}${i.name}`).join("\n") + "\n"; });
  const ex = W().extras.filter(x=>!x.done); if(ex.length) text += `\nAjouts\n` + ex.map(x=>`- ${x.text}`).join("\n");
  try{ if(navigator.share){ await navigator.share({text}); return; } }catch(e){ if(e && e.name==="AbortError") return; }
  try{ await navigator.clipboard.writeText(text); toast("Liste copiée"); }
  catch(e){ openModal({title:"Ta liste", body:`<textarea class="inp" style="min-height:300px">${esc(text)}</textarea>`}); }
}
