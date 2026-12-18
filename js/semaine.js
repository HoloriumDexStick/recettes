// Mes recettes & ma semaine — Outils du planning : personnes par défaut, rappels, glisser-déposer, historique, agenda, semaines types, préparation, équilibre, notes, impression.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Nombre de personnes par défaut ================= */
function defPers(d, sk, r){ const pd = state.persDef; if(pd && pd.on) return +d >= 5 ? (pd.we||2) : (pd.wk||2); return state.lastPers[sk] ?? r.portions; }

/* ================= Rappels « à prévoir » ================= */
const REMIND_KEY = "mes-recettes-remind";
function remindOf(r){
  if(!r) return [];
  if(r.remind) return [r.remind];
  const n = flat(r.notes||"");
  if(/la veille|une nuit|toute la nuit|(12|24) ?h(eures)? (au frais|au frigo|au refrigerateur|de repos)/.test(n)) return ["à commencer la veille"];
  if(/marin(er|ade)/.test(n)) return ["faire mariner à l'avance"];
  if(/tremper/.test(n)) return ["mettre à tremper à l'avance"];
  if(/decongel/.test(n)) return ["penser à décongeler"];
  const m = n.match(/(repos|reposer|refrigerateur|frigo|au frais)[^.\n]{0,25}?(\d+)\s*h/);
  if(m) return [`prévoir ${m[2]} h de repos avant`];
  return [];
}
function remindersSoon(){
  if(weekOffset !== 0) return [];
  const t = todayIdx(), out = [];
  const add = (wk, d, when) => { if(!wk) return; for(const s of SLOTS){
    const e = wk.plan?.[d+"-"+s.k]; if(!e || e.sp || e.left) continue; const r = getRecipe(e.rid); if(!r) continue;
    let items = remindOf(r); if(when === "Aujourd'hui") items = items.filter(x=>x !== "à commencer la veille");
    const froz = [...new Set(r.ingredients.filter(g=>g.n).map(g=>stockFor(norm(g.n))).filter(x=>x && x.where==="congelo").map(x=>x.name))];
    if(froz.length) items = [...items, "sortir du congélo : " + froz.join(", ")];
    if(items.length) out.push({when, slot:s.label.toLowerCase(), name:r.name, items});
  } };
  add(weekAt(0), t, "Aujourd'hui");
  if(t < 6) add(weekAt(0), t+1, "Demain"); else add(weekAt(1), 0, "Demain");
  return out;
}
const remindSig = () => wkey(new Date()) + "|" + remindersSoon().map(x=>x.when+x.slot+x.name+x.items.join()).join(";");
function remindHtml(){
  const L = remindersSoon(); if(!L.length) return "";
  let seen = ""; try{ seen = localStorage.getItem(REMIND_KEY) || ""; }catch(e){}
  if(seen === remindSig()) return "";
  return `<div class="banner soft remind"><div class="bt">${ico("clock")}<b>À prévoir</b></div><ul>${L.map(x=>`<li><b>${x.when} ${x.slot} · ${esc(x.name)}</b> : ${esc(x.items.join(" · "))}</li>`).join("")}</ul><div class="ba"><button class="btn ghost sm" data-act="remindOk">C'est noté</button><button class="btn ghost sm" data-act="calendar">${ico("cal",16)}Rappels dans l'agenda</button></div></div>`;
}
// Notification le soir (si l'appli est ouverte après 17 h et que les notifications sont autorisées)
function remindNotify(){
  try{
    if(new Date().getHours() < 17 || !("Notification" in window) || Notification.permission !== "granted") return;
    const L = remindersSoon().filter(x=>x.when==="Demain"); if(!L.length) return;
    const k = "mes-recettes-remind-notif", today = wkey(new Date()); if(localStorage.getItem(k) === today) return;
    localStorage.setItem(k, today);
    notify("À prévoir pour demain", L.map(x=>`${x.name} : ${x.items.join(", ")}`).join("\n"));
  }catch(e){}
}

/* ================= Glisser-déposer un repas ================= */
let drag = null, dragBlock = false;
function moveMeal(src, dst){
  if(src === dst) return;
  const b = snap(), A = W().plan[src], B = W().plan[dst]; if(!A) return;
  if(B) W().plan[src] = B; else delete W().plan[src];
  W().plan[dst] = A; save(); render();
  const [dd,kk] = dst.split("-"); toastUndo(B ? "Repas échangés" : `Déplacé : ${DAYS[+dd]} ${slotByKey(kk).label.toLowerCase()}`, b);
}
function dragTarget(){
  const under = document.elementFromPoint(drag.x, drag.y);
  let t = under?.closest?.("#main [data-act=slot], #main .strip .sd"); if(t === drag.el) t = null;
  if(t && t.dataset.act === "jump" && +t.dataset.d === +drag.el.dataset.d) t = null;
  if(t !== drag.t){ drag.t?.classList.remove("dropon"); t?.classList.add("dropon"); drag.t = t; }
}
function dragMove(x, y){ drag.x = x; drag.y = y; drag.g.style.transform = `translate(${x-drag.dx}px,${y-drag.dy}px) rotate(-1.5deg) scale(1.03)`; dragTarget(); }
function dragStart(x, y){
  const el = drag.el; drag.on = true; buzz();
  const r = el.getBoundingClientRect(); drag.dx = x - r.left; drag.dy = y - r.top;
  const g = el.cloneNode(true); g.classList.add("dragghost"); g.removeAttribute("data-act"); g.removeAttribute("id");
  g.style.width = r.width + "px"; g.style.height = r.height + "px"; document.body.appendChild(g); drag.g = g;
  el.classList.add("dragsrc"); document.body.classList.add("dragging");
  dragMove(x, y);
  drag.loop = setInterval(()=>{ if(!drag || !drag.on) return; if(drag.y < 100) scrollBy(0, -14); else if(drag.y > innerHeight - 150) scrollBy(0, 14); dragTarget(); }, 30);
}
function dragEnd(drop){
  if(!drag) return; clearTimeout(drag.timer);
  const d = drag; drag = null;
  if(!d.on) return;
  clearInterval(d.loop); d.g.remove(); d.el.classList.remove("dragsrc"); d.t?.classList.remove("dropon"); document.body.classList.remove("dragging");
  dragBlock = true; setTimeout(()=>dragBlock = false, 400);
  if(!d.t && Math.hypot(d.x-d.x0, d.y-d.y0) < 12){ setTimeout(()=>{ dragBlock = false; d.el.isConnected && d.el.click(); }, 60); return; }
  if(drop && d.t){
    const src = d.el.dataset.d + "-" + d.el.dataset.s;
    const dst = d.t.dataset.act === "jump" ? d.t.dataset.d + "-" + d.el.dataset.s : d.t.dataset.d + "-" + d.t.dataset.s;
    moveMeal(src, dst);
  }
}
document.addEventListener("pointerdown", e=>{
  if(e.button > 0 || drag) return;
  const el = e.target.closest?.("#main .meal.filled[data-act=slot], #main .cell.filled[data-act=slot]"); if(!el) return;
  drag = {el, x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, touch: e.pointerType !== "mouse", on:false};
  if(drag.touch) drag.timer = setTimeout(()=>{ if(drag && !drag.on) dragStart(drag.x, drag.y); }, 380);
});
document.addEventListener("pointermove", e=>{
  if(!drag) return;
  if(!drag.on){
    const m = Math.hypot(e.clientX-drag.x0, e.clientY-drag.y0);
    if(drag.touch){ if(m > 10){ clearTimeout(drag.timer); drag = null; } return; }
    if(m < 6) return;
    dragStart(e.clientX, e.clientY);
  }
  dragMove(e.clientX, e.clientY);
});
document.addEventListener("pointerup", ()=>dragEnd(true));
document.addEventListener("pointercancel", ()=>dragEnd(false));
document.addEventListener("touchmove", e=>{ if(drag && drag.on) e.preventDefault(); }, {passive:false});
document.addEventListener("contextmenu", e=>{ if(drag || e.target.closest?.("#main .meal.filled, #main .cell.filled")) e.preventDefault(); });
document.addEventListener("click", e=>{ if(dragBlock){ e.preventDefault(); e.stopPropagation(); dragBlock = false; } }, true);
document.addEventListener("keydown", e=>{ if(e.key === "Escape" && drag && drag.on) dragEnd(false); });

/* ================= Ce qu'on a mangé ================= */
function openHistory(){
  const today = new Date(); today.setHours(23,59,0,0);
  const months = {};
  for(const [wk, w] of Object.entries(state.weeks||{})){
    const m0 = new Date(wk + "T12:00:00"); if(isNaN(m0)) continue;
    for(const [k, e] of Object.entries(w.plan||{})){
      const [d, sk] = k.split("-"); const r = e && !e.sp && getRecipe(e.rid); if(!r) continue;
      const day = new Date(m0); day.setDate(day.getDate() + +d); if(day > today) continue;
      const mk = `${day.getFullYear()}-${pad(day.getMonth()+1)}`;
      (months[mk] ||= []).push({day, sk, r, left: e.left});
    }
  }
  const keys = Object.keys(months).sort().reverse();
  const body = !keys.length ? `<div class="empty">Rien encore. Les repas prévus dans le planning apparaîtront ici une fois passés.</div>` : keys.map((mk, idx)=>{
    const L = months[mk].sort((a,b)=>b.day-a.day || ALL_SLOTS.findIndex(s=>s.k===a.sk) - ALL_SLOTS.findIndex(s=>s.k===b.sk));
    const cnt = {}; L.filter(x=>!x.left).forEach(x=>cnt[x.r.id] = (cnt[x.r.id]||0) + 1);
    const top = Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id,n])=>`${esc(getRecipe(id).name)}${n>1?` (${n})`:""}`);
    const byDay = {}; L.forEach(x=>{ const k = wkey(x.day); (byDay[k] ||= {day:x.day, list:[]}).list.push(x); });
    const [y, m] = mk.split("-");
    return `<details class="panel hm" ${idx===0?"open":""}><summary><b style="font:700 18px var(--serif)">${MONTHS[+m-1][0].toUpperCase()+MONTHS[+m-1].slice(1)} ${y}</b><span class="muted">· ${plural(L.length,"repas","repas")} · ${plural(Object.keys(cnt).length,"plat différent","plats différents")}</span></summary>
      ${top.length?`<p class="muted" style="font-size:13.5px;margin:8px 0">Les plus faits : <b style="color:var(--ink)">${top.join(", ")}</b></p>`:""}
      ${Object.values(byDay).map(g=>`<div class="hd"><b>${g.day.toLocaleDateString("fr-FR",{weekday:"short", day:"numeric"})}</b> ${g.list.map(x=>`${esc(x.r.name)}${x.left?" (restes)":""}`).join(" · ")}</div>`).join("")}</details>`;
  }).join("");
  openModal({title:"Ce qu'on a mangé", icon:"cal", style:"--c:#3e4fa3", body, foot:`<button class="btn" data-act="close">Fermer</button>`});
}

/* ================= Calendrier (.ics) ================= */
const SLOT_TIME = {matin:"0800", midi:"1230", gouter:"1630", soir:"1930", patisserie:"1500"};
function icsEsc(t){ return String(t).replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n"); }
function icsDate(d, hhmm){ return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${hhmm}00`; }
async function exportCalendar(){
  const ev = [], stamp = new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  DAYS.forEach((dn,i)=>SLOTS.forEach(s=>{
    const e = W().plan[i+"-"+s.k]; const x = entryOf(e); if(!x || e.sp==="rien") return;
    const d = dayDate(i), t = SLOT_TIME[s.k] || "1200";
    const end = String(+t.slice(0,2)+1).padStart(2,"0") + t.slice(2);
    const desc = x.r ? `${e.left ? "Restes" : `Pour ${e.p||x.r.portions} pers.`}\n` + x.r.ingredients.filter(g=>g.n).map(g=>`- ${g.n}`).join("\n") : "";
    ev.push(["BEGIN:VEVENT", `UID:${wkey(curMonday())}-${i}-${s.k}@mes-recettes`, `DTSTAMP:${stamp}`, `DTSTART:${icsDate(d,t)}`, `DTEND:${icsDate(d,end)}`, `SUMMARY:${icsEsc(`${s.label} : ${x.name}`)}`, desc?`DESCRIPTION:${icsEsc(desc)}`:"", "END:VEVENT"].filter(Boolean).join("\r\n"));
    if(x.r && !e.left && remindOf(x.r).length){
      const prev = new Date(d); prev.setDate(prev.getDate()-1);
      ev.push(["BEGIN:VEVENT", `UID:${wkey(curMonday())}-${i}-${s.k}-avant@mes-recettes`, `DTSTAMP:${stamp}`, `DTSTART:${icsDate(prev,"1900")}`, `DTEND:${icsDate(prev,"1915")}`,
        `SUMMARY:${icsEsc(`À prévoir pour demain : ${x.name}`)}`, `DESCRIPTION:${icsEsc(remindOf(x.r).join("\n"))}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(remindOf(x.r).join(" · "))}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"].join("\r\n"));
    }
    // Rappel la veille pour sortir un ingrédient du congélo
    if(x.r && !e.left){
      const froz = x.r.ingredients.filter(g=>g.n).map(g=>stockFor(norm(g.n))).filter(st=>st && st.where==="congelo");
      if(froz.length){
        const prev = new Date(d); prev.setDate(prev.getDate()-1);
        ev.push(["BEGIN:VEVENT", `UID:${wkey(curMonday())}-${i}-${s.k}-congelo@mes-recettes`, `DTSTAMP:${stamp}`, `DTSTART:${icsDate(prev,"2000")}`, `DTEND:${icsDate(prev,"2015")}`,
          `SUMMARY:${icsEsc(`Sortir du congélo : ${[...new Set(froz.map(f=>f.name))].join(", ")}`)}`, `DESCRIPTION:${icsEsc(`Pour ${x.name} demain (${s.label.toLowerCase()})`)}`,
          "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Sortir du congélo", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"].join("\r\n"));
      }
    }
  }));
  if(!ev.length){ toast("Rien à ajouter cette semaine"); return; }
  const ics = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Mes recettes//FR","CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n");
  const name = `menus-${wkey(curMonday())}.ics`;
  const file = new File([ics], name, {type:"text/calendar"});
  try{ if(navigator.canShare?.({files:[file]})){ await navigator.share({files:[file], title:"Menus de la semaine"}); return; } }catch(e){ if(e && e.name==="AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 3000);
  toast("Ouvre le fichier pour l'ajouter à ton agenda");
}

/* ================= Semaines types ================= */
function openTemplates(){
  const tp = state.templates || [];
  const body = `<p class="muted" style="font-size:14px;margin:0 0 10px">Enregistre une semaine qui marche bien pour la remettre en un clic. En l'appliquant, seules les cases vides sont remplies.</p>
    ${Object.keys(W().plan).length ? `<div class="addbar" style="margin:0 0 14px"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="tplName" placeholder="Nom (ex : Semaine rapide)" autocomplete="off"></label><button class="btn" data-act="tplSave">Enregistrer</button></div>` : `<p class="muted" style="font-size:14px">Remplis d'abord une semaine pour pouvoir l'enregistrer.</p>`}
    ${tp.length ? `<div class="plist">${tp.map(t=>`<div class="pack"><span class="ic">${ico("cal",20)}</span><span class="bd"><b>${esc(t.name)}</b><small>${plural(Object.keys(t.plan).length,"repas","repas")}</small></span><button class="btn sm" data-act="tplApply" data-id="${t.id}">Appliquer</button><button class="del" data-act="tplDel" data-id="${t.id}" aria-label="Supprimer">${ico("trash",18)}</button></div>`).join("")}</div>` : ""}`;
  openModal({title:"Semaines types", icon:"cal", style:"--c:var(--tomato)", body});
}

/* ================= Préparation (batch cooking) ================= */
function openBatch(onlyBatch){
  const ents = Object.entries(W().plan).filter(([k,e])=>slotOn(slotByKey(k.split("-")[1])||{}) && !e.left && !e.sp && getRecipe(e.rid));
  let recs = {}; ents.forEach(([k,e])=>{ const r = getRecipe(e.rid); const x = recs[r.id] ||= {r, p:0}; x.p += e.p || r.portions; });
  const anyBatch = Object.values(recs).some(x=>(x.r.tags||[]).includes("Batch cooking"));
  if(onlyBatch === undefined) onlyBatch = anyBatch;
  let list = Object.values(recs); if(onlyBatch) list = list.filter(x=>(x.r.tags||[]).includes("Batch cooking"));
  list.sort((a,b)=>(+b.r.cook||0)-(+a.r.cook||0));
  const names = new Set(list.map(x=>x.r.name));
  const veg = computeList().filter(i=>i.rayon==="Fruits & légumes" && [...i.from].some(f=>names.has(f)));
  const tot = list.reduce((n,x)=>n+(+x.r.prep||0),0);
  const body = `${anyBatch?`<button class="toggle ${onlyBatch?"on":""}" data-act="batchOnly" style="margin:0 0 12px"><span class="tx"><b>Seulement les recettes #Batch cooking</b><span>Sinon toutes les recettes de la semaine</span></span><span class="sw"></span></button>`:""}
    ${!list.length ? `<div class="empty">Aucune recette à préparer cette semaine.</div>` : `
    <div class="sec" style="margin-top:0">1. Tout éplucher et couper d'abord</div>
    <div class="panel">${veg.length ? veg.map(i=>`<p style="margin:4px 0">${qtyLabel(i)?`<b class="q2">${qtyLabel(i)}</b> `:""}${esc(itemName(i))} <small class="muted">· ${esc([...i.from].filter(f=>names.has(f)).join(", "))}</small></p>`).join("") : `<p class="muted">Pas de légumes à préparer.</p>`}</div>
    <div class="sec">2. Lancer les cuissons longues en premier</div>
    <div class="panel">${list.map((x,i)=>`<p style="margin:6px 0"><b>${i+1}. ${esc(x.r.name)}</b> <small class="muted">· pour ${x.p} · ${x.r.cook?`cuisson ${fmtTime(+x.r.cook)}`:"sans cuisson"}${x.r.prep?` · prépa ${fmtTime(+x.r.prep)}`:""}</small></p>`).join("")}${tot?`<p class="muted" style="font-size:13px;margin:8px 0 0">Temps de préparation cumulé : environ ${fmtTime(tot)}.</p>`:""}</div>
    <div class="sec">3. Les étapes de chaque recette</div>
    ${list.map(x=>`<details class="panel bstep"><summary><b>${esc(x.r.name)}</b></summary>${splitSteps(x.r.notes).length?`<ol>${splitSteps(x.r.notes).map(s=>`<li>${esc(s)}</li>`).join("")}</ol>`:`<p class="muted">Pas d'étapes écrites.</p>`}</details>`).join("")}`}`;
  openModal({title:"Préparation de la semaine", icon:"chef", style:"--c:#8a5a2b", body});
  $("#overlay").dataset.batch = onlyBatch ? "1" : "0";
}

/* ================= Équilibre de la semaine ================= */
const KW = {
  poisson:["saumon","thon","cabillaud","colin","poisson","crevette","moule","sardine","maquereau","truite","dorade","lieu"],
  rouge:["boeuf","veau","agneau","mouton","steak","merguez"],
  porc:["porc","lardon","jambon","saucisse","bacon","chorizo","filet mignon"],
  volaille:["poulet","dinde","canard","pintade"]
};
const NOT_VEG = ["oignon","ail","echalote","citron","persil","basilic","coriandre","ciboulette","menthe","aneth","thym","romarin","laurier","gingembre","herbe"];
function balance(){
  const c = {repas:0, vege:0, poisson:0, rouge:0, porc:0, volaille:0, legumes:0};
  Object.entries(W().plan).forEach(([k,e])=>{
    if(!slotOn(slotByKey(k.split("-")[1])||{}) || e.left || e.sp) return;
    const r = getRecipe(e.rid); if(!r || r.cat==="Pâtisserie" || r.cat==="Petit-déj") return;
    c.repas++;
    const nks = r.ingredients.filter(i=>i.n).map(i=>" "+norm(i.n));
    const has = l => nks.some(n=>l.some(w=>n.includes(" "+w)));
    let meat = false;
    for(const g of ["poisson","rouge","porc","volaille"]) if(has(KW[g])){ c[g]++; meat = true; }
    if(!meat) c.vege++;
    if(r.ingredients.some(i=>i.n && rayonOf(i.n)==="Fruits & légumes" && !NOT_VEG.some(w=>(" "+norm(i.n)).includes(" "+w)))) c.legumes++;
  });
  return c;
}
function balanceHtml(){
  const c = balance(); if(c.repas < 3) return "";
  const tips = [];
  if(!c.poisson && c.repas >= 6) tips.push("Pas de poisson cette semaine");
  if(c.rouge >= 4) tips.push("Beaucoup de viande rouge");
  if(c.legumes < c.repas/2) tips.push("Peu de légumes");
  if(c.vege >= 3) tips.push("Belle part de plats végé");
  const ch = (n, l) => `<span class="bal"><b>${n}</b> ${l}</span>`;
  return `<details class="panel baln"><summary><b>Équilibre de la semaine</b><small class="muted"> · ${plural(c.repas,"repas","repas")}${tips.length?` · ${esc(tips[0])}`:""}</small></summary>
    <div class="bals">${ch(c.legumes,"avec légumes")}${ch(c.vege,"végé")}${ch(c.poisson,"poisson")}${ch(c.volaille,"volaille")}${ch(c.rouge,"viande rouge")}${ch(c.porc,"porc")}</div>
    ${tips.length?`<p class="muted" style="font-size:13px;margin:8px 0 0">${esc(tips.join(" · "))}</p>`:""}</details>`;
}

/* ================= Notes de la semaine ================= */
function openNotes(){
  const n = W().notes || [];
  const body = `${n.length?n.map(x=>`<div class="note"><span><b>${esc(x.by||"Moi")}</b> · ${esc(x.text)}</span><button class="del" data-act="noteDel" data-id="${x.id}" aria-label="Supprimer">${ico("x",16)}</button></div>`).join(""):`<p class="muted" style="margin:0 0 10px">Un petit mot pour vous deux sur cette semaine : invités, un soir au resto, une course à ne pas oublier…</p>`}
    <div class="addbar" style="margin:10px 0 0"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="noteInputM" placeholder="Ex : on reçoit tes parents samedi" autocomplete="off" enterkeyhint="send" aria-label="Nouvelle note"></label><button class="btn" data-act="noteAdd" aria-label="Envoyer">${ico("check")}</button></div>`;
  const keep = $("#overlay")?.dataset.notes;
  if(keep){ $("#overlay .mbody").innerHTML = body; return; }
  openModal({title:"Notes de la semaine", icon:"edit", style:"--c:#c93d22", body});
  $("#overlay").dataset.notes = "1";
}
function notesHtml(){
  const n = W().notes || [];
  return `<details class="panel baln" ${n.length?"open":""}><summary><b>Notes de la semaine</b><small class="muted"> · ${n.length?plural(n.length,"message","messages"):"pour vous deux"}</small></summary>
    ${n.map(x=>`<div class="note"><span><b>${esc(x.by||"Moi")}</b> · ${esc(x.text)}</span><button class="del" data-act="noteDel" data-id="${x.id}" aria-label="Supprimer">${ico("x",16)}</button></div>`).join("")}
    <div class="addbar" style="margin:8px 0 0"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="noteInput" placeholder="Ex : on reçoit tes parents samedi" autocomplete="off" enterkeyhint="send"></label><button class="btn" data-act="noteAdd" aria-label="Envoyer">${ico("check")}</button></div></details>`;
}

/* ================= Imprimer ================= */
function printWeek(){
  const items = computeList().filter(i=>!i.pantry && !W().checked[i.key]);
  const groups = {}; items.forEach(i=>(groups[i.rayon] ||= []).push(i));
  const ex = W().extras.filter(x=>!x.done);
  const html = `<h1>${weekName()} · ${weekRange()}</h1>
    <table><thead><tr><th></th>${SLOTS.map(s=>`<th>${s.label}</th>`).join("")}</tr></thead><tbody>
    ${DAYS.map((d,i)=>`<tr><th>${d} ${dayDate(i).getDate()}</th>${SLOTS.map(s=>{ const e=W().plan[i+"-"+s.k]; const x=entryOf(e); return `<td>${x?`<b>${esc(x.name)}</b>${badgeOf(e)?`<small>${badgeOf(e)}</small>`:""}`:""}</td>`; }).join("")}</tr>`).join("")}
    </tbody></table>
    ${items.length||ex.length?`<h2>Liste de courses</h2><div class="pcols">${rayonList().filter(r=>groups[r]).map(r=>`<div><h3>${r}</h3>${groups[r].map(i=>`<p>☐ ${qtyLabel(i)?`<b>${esc(qtyLabel(i))}</b> `:""}${esc(i.name)}</p>`).join("")}</div>`).join("")}${ex.length?`<div><h3>Ajouts</h3>${ex.map(x=>`<p>☐ ${esc(x.text)}</p>`).join("")}</div>`:""}</div>`:""}`;
  let p = $("#print"); if(!p){ p = document.createElement("div"); p.id = "print"; document.body.appendChild(p); }
  p.innerHTML = html;
  try{ window.print(); }catch(e){ toast("Impression impossible ici"); }
}
