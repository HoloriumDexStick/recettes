// Mes recettes & ma semaine — Affichage des 4 onglets : Semaine, Recettes, Courses (et calcul de la liste de courses).
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Rendu général ================= */
let deferredPrompt = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const isAndroid = /android/i.test(navigator.userAgent);
addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); deferredPrompt = e; if(tab==="semaine") render(); });
addEventListener("appinstalled", ()=>{ deferredPrompt = null; toast("Appli installée"); render(); });

function render(){
  refreshSlots();
  const dot = cloud.user ? `<i class="sdot" style="background:${(STATUS[cloud.status]||STATUS.ok)[1]}"></i>` : "";
  $("#tabs").innerHTML = [["semaine","cal","Semaine"],["recettes","book","Recettes"],["courses","cart","Courses"],["compte","user","Compte"]]
    .map(([k,i,l],n)=>`<button data-tab="${k}" class="${tab===k?"on":""}" aria-current="${tab===k}" title="${l} (touche ${n+1})"><span class="ti">${ico(i)}${k==="compte"?dot:""}</span>${l}</button>`).join("");
  const planned = Object.keys(W().plan).filter(k=>slotOn(slotByKey(k.split("-")[1])||{}) && entryOf(W().plan[k])).length;
  const shop = computeList();
  const toBuy = shop.filter(i=>!i.pantry && !W().checked[i.key]).length + W().extras.filter(x=>!x.done).length;
  const T = {
    semaine:["Ma semaine", planned ? `${plural(planned,"repas prévu","repas prévus")} sur ${7*SLOTS.length}` : "Touche une case pour choisir un plat"],
    recettes:["Mes recettes", plural(state.recipes.length,"recette","recettes")],
    courses:["Mes courses", toBuy ? `${plural(toBuy,"article","articles")} à acheter` : "Rien à acheter pour l'instant"],
    compte:["Mon compte", cloud.user ? (STATUS[cloud.status]||STATUS.ok)[0] : "Réglages et sauvegarde"]
  }[tab];
  $("#title").textContent = T[0]; $("#sub").textContent = T[1];
  const m = $("#main");
  m.innerHTML = tab==="semaine" ? renderWeek() : tab==="recettes" ? renderRecipes() : tab==="courses" ? renderShopping(shop) : renderAccount();
  if(tab==="compte") bindImport();
  document.querySelector(".fab")?.remove(); document.body.classList.toggle("hasfab", tab==="recettes");
  if(tab==="recettes"){ document.body.insertAdjacentHTML("beforeend", `<button class="fab" data-act="newRecipe">${ico("plus",22)}Recette</button>`); }
  document.documentElement.style.setProperty("--hh", document.querySelector("header").offsetHeight + "px");
  if(tab==="semaine" && !didAutoScroll){
    didAutoScroll = true;
    const t = todayIdx();
    if(t>0 && weekOffset===0 && innerWidth<760 && !document.querySelector("#main .banner, #main .hint")) requestAnimationFrame(()=>document.getElementById("day-"+t)?.scrollIntoView({behavior:"instant",block:"start"}));
  }
}

function weekNav(){
  return `<div class="wnav"><button class="wbtn" data-act="week" data-v="-1" aria-label="Semaine précédente">${ico("left")}</button>
    <button class="wl" data-act="week0" ${weekOffset?"":"disabled"}><b>${weekName()}</b><span>${weekRange()}${weekOffset?" · revenir à aujourd'hui":""}</span></button>
    <button class="wbtn" data-act="week" data-v="1" aria-label="Semaine suivante">${ico("right")}</button></div>`;
}

function banners(){
  const list = []; let h = "";
  const now = Date.now();
  if(pendingJoin() && !cloud.user){
    list.push(`<div class="banner"><div class="bt">${ico("user")}<b>On t'invite à partager un carnet de recettes</b></div><p>Connecte-toi avec Google pour le rejoindre. Tes recettes actuelles y seront ajoutées.</p>
      <div class="ba"><button class="btn sm" data-act="signIn">Se connecter avec Google</button><button class="btn ghost sm" data-act="cancelJoin">Non merci</button></div></div>`);
  } else if(state.seenHint && !cloud.user && (cloud.ready || !wasSignedIn()) && !(state.cloudSnooze > now)){
    list.push(`<div class="banner"><div class="bt">${ico("user")}<b>Sauvegarde tes recettes en ligne</b></div><p>Connecte-toi avec Google pour ne jamais les perdre, les retrouver sur tous tes appareils et partager le carnet.</p>
      <div class="ba"><button class="btn sm" data-act="signIn">Se connecter avec Google</button><button class="btn ghost sm" data-act="snoozeCloud">Plus tard</button></div></div>`);
  }
  if(!standalone() && !(state.installSnooze > now) && (deferredPrompt || isIOS || isAndroid)){
    const how = deferredPrompt ? "" : isIOS
      ? `<br><b>Dans Safari :</b> touche le bouton Partager (le carré avec une flèche), puis « Sur l'écran d'accueil ».`
      : `<br><b>Dans le navigateur :</b> ouvre le menu (⋮ ou ≡), puis « Installer l'application » ou « Ajouter à → Écran d'accueil ».`;
    list.push(`<div class="banner"><div class="bt">${ico("phone")}<b>Installe l'appli sur ton téléphone</b></div><p>Elle aura sa propre icône, marchera sans réseau au magasin, et tes recettes seront mieux protégées.${how}</p>
      <div class="ba">${deferredPrompt?`<button class="btn sm" data-act="install">Installer</button>`:""}<button class="btn ghost sm" data-act="snoozeInstall">Plus tard</button></div></div>`);
  }
  const last = state.lastBackup || state.createdAt;
  const days = Math.floor((now - last) / 864e5);
  if(!cloud.user && state.recipes.length && days >= 21 && !(state.backupSnooze > now)){
    list.push(`<div class="banner"><div class="bt">${ico("down")}<b>Pense à sauvegarder tes recettes</b></div><p>${state.lastBackup?`Dernière sauvegarde il y a ${days} jours.`:"Tu n'as encore jamais fait de sauvegarde."} Garde le fichier quelque part (mail, Drive…) pour ne jamais perdre ton carnet.</p>
      <div class="ba"><button class="btn sm" data-act="export">Sauvegarder</button><button class="btn ghost sm" data-act="snoozeBackup">Plus tard</button></div></div>`);
  }
  return list[0] || "";
}

/* ================= Semaine ================= */
function badgeOf(e){ return e.sp ? "" : e.left ? "Restes" : (e.p || getRecipe(e.rid)?.portions || "?") + " pers."; }
function mealHtml(i, s){
  const e = W().plan[i+"-"+s.k]; const x = entryOf(e);
  const a = `data-act="slot" data-d="${i}" data-s="${s.k}" style="${slotStyle(s)}"`;
  if(!x) return `<button class="meal" ${a}><span class="mi">${ico(s.icon)}</span><span class="mt"><small>${s.label}</small><span class="ph">Ajouter un plat</span></span><span class="plus">${ico("plus")}</span></button>`;
  const pic = x.r && photoSrc(x.r.id);
  return `<button class="meal filled ${x.sp?"special":""}" ${a}><span class="mi">${pic?`<img src="${pic}" alt="">`:ico(x.sp?x.icon:s.icon)}</span><span class="mt"><small>${s.label}</small><b>${esc(x.name)}</b>${e.note?`<span class="mnote">${ico("edit",12)} ${esc(e.note)}</span>`:""}</span>${badgeOf(e)?`<span class="pp">${badgeOf(e)}</span>`:""}</button>`;
}
function renderWeek(){
  const today = weekOffset===0 ? todayIdx() : -1;
  let h = "";
  if(!state.seenHint){
    h += `<div class="hint"><h2>Bienvenue dans ta cuisine 👋</h2>Touche un repas pour choisir un plat. Tes plats se rangent dans <b>Recettes</b>, et la liste se remplit toute seule dans <b>Courses</b>. Trois recettes d'exemple sont là pour essayer : modifie-les ou supprime-les.<br><div class="ba" style="margin-top:10px"><button class="btn sm" data-act="packs">${ico("book",18)}Ajouter des recettes toutes prêtes</button><button class="btn ghost sm" data-act="hideHint">C'est parti</button></div></div>`;
  }
  h += banners();
  h += remindHtml();
  h += weekNav();
  const plannedHere = Object.keys(W().plan).length;
  const free = DAYS.length*SLOTS.length - SLOTS.reduce((n,s)=>n+DAYS.filter((_,i)=>entryOf(W().plan[i+"-"+s.k])).length,0);
  const prev = weekAt(weekOffset-1);
  if(!plannedHere && prev && Object.keys(prev.plan||{}).length){
    h += `<div class="banner soft"><p style="margin:0 0 8px">Ta semaine est vide. Tu veux repartir du planning de la semaine d'avant ?</p><button class="btn sm ghost" data-act="copyPrev">${ico("copy",18)}Reprendre la semaine d'avant</button></div>`;
  }
  const nNotes = (W().notes||[]).length;
  h += `<div class="tools">${free && state.recipes.length?`<button class="tl main" data-act="ideas">${ico("sparkle",17)}Idées</button>`:""}${plannedHere?`<button class="tl" data-act="batch">${ico("chef",17)}Préparation</button>`:""}<button class="tl" data-act="templates">${ico("copy",17)}Semaines types</button><button class="tl" data-act="goNotes">${ico("edit",17)}Notes${nNotes?` <b>${nNotes}</b>`:""}</button><button class="tl" data-act="history">${ico("book",17)}Historique</button><button class="tl" data-act="calendar">${ico("cal",17)}Agenda</button><button class="tl" data-act="print">${ico("print",17)}Imprimer</button></div>`;
  // Barre des jours (téléphone)
  h += `<div class="strip">` + DAYS.map((d,i)=>`<button class="sd ${i===today?"today":""}" data-act="jump" data-d="${i}" aria-label="Aller à ${d}">${d.slice(0,3)}<small>${dayDate(i).getDate()}</small><span class="dots">${SLOTS.filter(s=>entryOf(W().plan[i+"-"+s.k])).map(s=>`<i style="background:${s.c}"></i>`).join("")}</span></button>`).join("") + `</div>`;
  // Cartes jour (téléphone)
  h += `<div class="days">` + DAYS.map((d,i)=>{
    const n = SLOTS.filter(s=>entryOf(W().plan[i+"-"+s.k])).length;
    return `<section class="day" id="day-${i}"><div class="dhead"><h2>${d} <span class="dd">${dayDate(i).getDate()}</span></h2>${i===today?`<span class="badge">Aujourd'hui</span>`:""}<span class="cnt">${n}/${SLOTS.length}</span></div><div class="meals">${SLOTS.map(s=>mealHtml(i,s)).join("")}</div></section>`;
  }).join("") + `</div>`;
  // Grille planning (ordi / tablette)
  h += `<div class="plan"><div class="corner"></div>`;
  h += SLOTS.map((s,j)=>`<div class="sh" style="--s:${j};${slotStyle(s)}"><span class="mi">${ico(s.icon,18)}</span>${s.label}</div>`).join("");
  DAYS.forEach((d,i)=>{
    h += `<div class="dh ${i===today?"today":""}" style="--d:${i}">${d} <span class="dd">${dayDate(i).getDate()}</span></div>`;
    SLOTS.forEach((s,j)=>{
      const e = W().plan[i+"-"+s.k]; const x = entryOf(e);
      const a = `style="--d:${i};--s:${j};${slotStyle(s)}" data-act="slot" data-d="${i}" data-s="${s.k}"`;
      h += x ? `<button class="cell filled ${x.sp?"special":""}" ${a} aria-label="${d} ${s.label} : ${esc(x.name)}">${x.sp?`<span class="spi">${ico(x.icon,18)}</span>`:""}<span class="name">${esc(x.name)}</span>${badgeOf(e)?`<span class="pp">${badgeOf(e)}</span>`:""}</button>`
             : `<button class="cell ${i===today?"today":""}" ${a} aria-label="${d} ${s.label} : ajouter un plat"><span class="plus">${ico("plus",22)}</span></button>`;
    });
  });
  h += `</div>`;
  h += `<div class="wextra" id="wextra">${balanceHtml()}${notesHtml()}</div>`;
  if(plannedHere) h += `<div style="text-align:center;margin-top:16px"><button class="btn ghost sm" data-act="clearWeek">${ico("trash",18)}Vider cette semaine</button></div>`;
  return h;
}

/* ================= Recettes ================= */
const totalTime = r => (+r.prep||0) + (+r.cook||0);
const fmtTime = m => m>=60 ? `${Math.floor(m/60)} h${m%60?" "+String(m%60).padStart(2,"0"):""}` : `${m} min`;
const createdOf = r => r.createdAt || parseInt(String(r.id).slice(0,8),36) || 0;
function recipeStats(){
  const st = {};
  for(const [wk,w] of Object.entries(state.weeks)) for(const [k,e] of Object.entries(w.plan||{})){
    if(e.left) continue;
    const d = new Date(wk+"T12:00:00"); d.setDate(d.getDate() + (+k.split("-")[0]));
    const x = st[e.rid] ||= {n:0, last:0}; x.n++; if(d.getTime() > x.last) x.last = d.getTime();
  }
  return st;
}
const SORTS = [["az","A → Z"],["recent","Ajoutées récemment"],["often","Les plus faites"],["best","Les mieux notées"],["forgot","Pas faites depuis longtemps"]];
function lastLabel(x){
  if(!x || !x.n) return "Jamais prévue";
  const days = Math.round((Date.now() - x.last) / 864e5);
  const when = days < 0 ? "prévue bientôt" : days === 0 ? "aujourd'hui" : days === 1 ? "hier" : `il y a ${days} jours`;
  return `${plural(x.n,"fois","fois")} · ${when}`;
}
function renderRecipes(){
  const q = norm(recFilter.q);
  const st = recipeStats();
  let list = state.recipes.slice();
  const counts = {}; state.recipes.forEach(r=>counts[r.cat]=(counts[r.cat]||0)+1);
  const favs = state.recipes.filter(r=>r.fav).length;
  if(recFilter.cat==="fav") list = list.filter(r=>r.fav);
  else if(recFilter.cat!=="Toutes") list = list.filter(r=>r.cat===recFilter.cat);
  if(recFilter.quick) list = list.filter(r=>totalTime(r) && totalTime(r)<=30);
  if(recFilter.season) list = list.filter(r=>inSeason(r));
  if(recFilter.tag) list = list.filter(r=>(r.tags||[]).includes(recFilter.tag));
  if(q) list = list.filter(r => norm(r.name).includes(q) || norm(r.cat).includes(q) || (r.tags||[]).some(t=>norm(t).includes(q)) || r.ingredients.some(i=>norm(i.n).includes(q)));
  const az = (a,b)=>a.name.localeCompare(b.name,"fr");
  const sorters = {
    az, recent:(a,b)=>createdOf(b)-createdOf(a),
    often:(a,b)=>((st[b.id]?.n||0)-(st[a.id]?.n||0)) || az(a,b),
    forgot:(a,b)=>((st[a.id]?.last||0)-(st[b.id]?.last||0)) || az(a,b),
    best:(a,b)=>((b.rating||0)-(a.rating||0)) || az(a,b)
  };
  list.sort(sorters[recFilter.sort] || az);
  // « Avec ce que j'ai » : on classe par ingrédients disponibles
  let have = null;
  if(recFilter.haveOn){
    const terms = haveTerms();
    have = {};
    list.forEach(r=>have[r.id] = haveScore(r, terms));
    list = terms.length ? list.filter(r=>have[r.id].got.length).sort((a,b)=>(have[b.id].soon.length-have[a.id].soon.length) || (have[b.id].got.length-have[a.id].got.length) || (have[a.id].miss.length-have[b.id].miss.length)) : [];
  }
  let h = `<div class="rsearch"><label class="search">${ico("search")}<input id="recSearch" type="search" placeholder="Chercher un plat, un ingrédient…" value="${esc(recFilter.q)}" autocomplete="off" enterkeyhint="search">${recFilter.q?`<button class="clr" data-act="clearSearch" aria-label="Effacer la recherche">${ico("x",18)}</button>`:""}</label></div><div class="rtools">`;
  h += `<button class="havebtn ${recFilter.haveOn?"on":""}" data-act="haveToggle">${ico("fridge",18)}${recFilter.haveOn?"Fermer « Avec ce que j'ai »":"Qu'est-ce que je fais avec ce que j'ai ?"}</button>`;
  if(recFilter.haveOn){
    const ns = (state.stock||[]).length;
    h += `<div class="haveBox"><label class="search" style="margin:0">${ico("search")}<input id="haveInput" placeholder="Ex : courgettes, feta, œufs" value="${esc(recFilter.have||"")}" autocomplete="off"></label><p class="muted" style="font-size:13px;margin:6px 2px 0">${ns?`Ton frigo et ton congélo (${ns}) sont pris en compte.`:"Sépare les ingrédients par des virgules."}</p></div>`;
  }
  h += `<div class="chips"><button class="chip ${recFilter.cat==="Toutes"?"on":""}" data-act="recCat" data-cat="Toutes">Toutes<span>${state.recipes.length}</span></button>` +
       (favs?`<button class="chip ${recFilter.cat==="fav"?"on":""}" data-act="recCat" data-cat="fav">★ Favoris<span>${favs}</span></button>`:"") +
       CAT_NAMES.filter(c=>counts[c]).map(c=>`<button class="chip ${recFilter.cat===c?"on":""}" data-act="recCat" data-cat="${c}">${c}<span>${counts[c]}</span></button>`).join("") + `</div>`;
  const usedTags = [...new Set(state.recipes.flatMap(r=>r.tags||[]))].sort((a,b)=>a.localeCompare(b,"fr"));
  const hasQuick = state.recipes.some(r=>totalTime(r) && totalTime(r)<=30);
  h += `<div class="chips small"><button class="chip ${recFilter.season?"on":""}" data-act="recSeason">${ico("leaf",14)} De saison (${MONTHS[weekMonth()-1]})</button>${hasQuick?`<button class="chip ${recFilter.quick?"on":""}" data-act="recQuick">${ico("clock",14)} 30 min max</button>`:""}${usedTags.map(t=>`<button class="chip ${recFilter.tag===t?"on":""}" data-act="recTag" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}</div>`;
  h += `<div class="sortrow"><span class="muted">${list.length!==state.recipes.length?plural(list.length,"résultat","résultats"):""}${state.recipes.length < 20 ? `${list.length!==state.recipes.length?" · ":""}<button class="link" data-act="packs" style="min-height:0;padding:0">+ recettes toutes prêtes</button>` : ""}</span><label class="sortsel">${ico("sort",16)}<select id="recSort" aria-label="Trier">${SORTS.map(([k,l])=>`<option value="${k}" ${recFilter.sort===k?"selected":""}>${l}</option>`).join("")}</select></label></div></div>`;
  if(!state.recipes.length) return h + `<div class="empty"><b>Ton carnet est vide.</b><br>Touche <b>+ Recette</b> en bas pour ajouter ton premier plat, ou pars de recettes toutes prêtes.<br><button class="btn sm" style="margin-top:12px" data-act="packs">${ico("book",18)}Recettes de départ</button></div>`;
  if(have && !list.length) return h + `<div class="empty">${haveTerms().length?"Aucune recette n'utilise ces ingrédients.":"Tape un ou plusieurs ingrédients ci-dessus."}</div>`;
  if(!list.length) return h + `<div class="empty">Aucune recette ne correspond.<br><button class="btn ghost sm" style="margin-top:10px" data-act="resetFilters">Tout afficher</button></div>`;
  return h + `<div class="rgrid">` + list.map(r=>{
    const cs = CATS[r.cat] || CATS.Autre;
    const ingr = r.ingredients.map(i=>i.n).filter(Boolean);
    const pic = photoSrc(r.id), tt = totalTime(r);
    return `<div class="rcard" style="${catStyle(r.cat)}"><button class="rmain" data-act="viewRecipe" data-id="${r.id}"><span class="ic ${pic?"pic":""}">${pic?`<img src="${pic}" alt="" loading="lazy">`:ico(cs.icon,22)}</span><span class="bd"><div class="rt">${esc(r.name)}</div><div class="rm"><span class="pill">${esc(r.cat)}</span>${tt?`<span class="rtime">${ico("clock",13)} ${fmtTime(tt)}</span>`:""}${r.rating?`<span class="rate">★ ${r.rating}</span>`:""}</div><div class="rx">${r.portions} pers. · ${lastLabel(st[r.id])}</div>${have ? `<div class="ri have">✓ ${esc(have[r.id].got.map(g=>g.n).join(", "))}${have[r.id].miss.length?` · <span class="miss">manque : ${esc(have[r.id].miss.map(g=>g.n).join(", "))}</span>`:" · rien ne manque !"}</div>` : ingr.length?`<div class="ri">${esc(ingr.join(", "))}</div>`:""}${seasonBadge(r)}${avoidBadge(r)}</span></button><button class="fav ${r.fav?"on":""}" data-act="fav" data-id="${r.id}" aria-label="${r.fav?"Retirer des favoris":"Ajouter aux favoris"}" aria-pressed="${!!r.fav}">${ico("star",20)}</button></div>`;
  }).join("") + `</div>`;
}

/* ================= Courses ================= */
function computeList(week){
  week ||= W();
  const map = {};
  for(const [pk,e] of Object.entries(week.plan)){
    if(!slotOn(slotByKey(pk.split("-")[1]) || {})) continue;  // repas masqué
    const r = getRecipe(e.rid); if(!r || e.left || e.sp) continue;   // restes et repas spéciaux : rien à acheter
    const factor = (e.p || r.portions) / (r.portions || 1);
    for(const ing of r.ingredients){
      if(!ing.n || !ing.n.trim()) continue;
      const b = toBase(ing.u||"", num(ing.q));
      const nk = norm(ing.n);
      const k = nk + "|" + b.u;
      const it = map[k] ||= {key:k, nk, name:ing.n.trim(), u:b.u, q:null, from:new Set(), rayon: state.rayonFix[nk] || rayonOf(ing.n), pantry: state.pantry.includes(nk)};
      if(b.q!==null) it.q = (it.q||0) + b.q*factor;
      it.from.add(r.name);
    }
  }
  return joinSameName(mergeUnits(Object.values(map))).sort((a,b)=>a.name.localeCompare(b.name,"fr"));
}
// Même ingrédient avec des unités qu'on ne peut pas additionner (ex : 3 kg et 9 pommes de terre) : une seule ligne « 3 kg + 9 »
function joinSameName(items){
  const by = {}; items.forEach(i=>(by[i.nk] ||= []).push(i));
  return Object.values(by).map(g=>{
    if(g.length < 2) return g[0];
    const parts = g.filter(i=>i.q!==null).sort((a,b)=>(a.u===""||a.u==="pièce") - (b.u===""||b.u==="pièce"));
    const from = new Set(); g.forEach(i=>i.from.forEach(f=>from.add(f)));
    return {...g[0], key: g[0].nk + "|" + g.map(i=>i.u).sort().join("+"), q:null, u:"", parts, from};
  });
}
// Additionne cuillères, grammes et millilitres d'un même ingrédient (ex : 2 c. à soupe de sucre + 200 g = 225 g)
const SPOON = {"c. à soupe":15, "c. à café":5, "ml":1};
const DENSITY = [["sucre glace",.5],["sucre",.85],["farine",.55],["maizena",.6],["fecule",.6],["cacao",.45],["sel",1.2],["beurre",.95],["huile",.92],["miel",1.4],["levure",.9],["creme",1],["lait",1.03],["eau",1]];
const densityOf = nk => (DENSITY.find(([k])=>nk.includes(k)) || [0,1])[1];
function mergeUnits(items){
  const groups = {};
  items.forEach(i=>{ if(i.q!==null && (i.u==="g" || i.u in SPOON)) (groups[i.nk] ||= []).push(i); });
  for(const [nk, g] of Object.entries(groups)){
    if(g.length < 2) continue;
    const target = g.some(i=>i.u==="g") ? "g" : g.some(i=>i.u==="ml") ? "ml" : "c. à soupe";
    const d = densityOf(nk);
    const out = {...g[0], key:nk+"|"+target, u:target, q:0, from:new Set()};
    g.forEach(i=>{
      const ml = i.u==="g" ? i.q/d : i.q*SPOON[i.u];
      out.q += target==="g" ? ml*d : target==="ml" ? ml : ml/15;
      i.from.forEach(f=>out.from.add(f));
    });
    if(target==="g" && out.q >= 50) out.q = Math.round(out.q/5)*5;
    items = items.filter(i=>!g.includes(i)); items.push(out);
  }
  return items;
}
const myName = () => cloud.user ? (cloud.user.displayName || cloud.user.email || "").split(/[ @]/)[0] : "";
let shopView = "list";
function renderShopping(all){
  if(ensureRecurring()) save();
  let h = weekNav();
  const nStock = (state.stock||[]).length;
  h += `<div class="segtabs"><button class="${shopView==="list"?"on":""}" data-act="shopView" data-v="list">${ico("cart",18)}Liste de courses</button><button class="${shopView==="stock"?"on":""}" data-act="shopView" data-v="stock">${ico("fridge",18)}Frigo & congélo${nStock?` <span>${nStock}</span>`:""}</button></div>`;
  if(shopView==="stock") return h + renderStock();
  const items = all.filter(i=>!i.pantry), pantry = all.filter(i=>i.pantry);
  const inStock = items.filter(i=>stockFor(i.nk) && !W().checked[i.key]);
  const buy = items.filter(i=>!inStock.includes(i));
  const extrasTodo = W().extras.filter(x=>!x.done), extrasDone = W().extras.filter(x=>x.done);
  const todo = buy.filter(i=>!W().checked[i.key]), done = buy.filter(i=>W().checked[i.key]);
  const total = buy.length + W().extras.length, got = done.length + extrasDone.length;
  h += `<div class="addbar"><label class="search">${ico("plus")}<input id="extraInput" placeholder="Ajouter un article (éponges…)" aria-label="Ajouter un article" autocomplete="off" enterkeyhint="done"></label><button class="btn" data-act="addExtra" aria-label="Ajouter">${ico("check")}</button>${(window.SpeechRecognition||window.webkitSpeechRecognition)?`<button class="btn ghost micb" data-act="dictate" aria-label="Dicter des articles" title="Dicter des articles">${ico("mic")}</button>`:""}</div>`;
  if(!total && !pantry.length && !inStock.length) return h + `<div class="empty"><b>Ta liste est vide.</b><br>Choisis des plats dans <b>Semaine</b> : les ingrédients arrivent ici automatiquement, additionnés et rangés par rayon.</div>`;
  // Budget
  let cost = 0, priced = 0;
  todo.forEach(i=>{ const c = i.parts ? i.parts.reduce((s,p)=>{ const x = costOf(p.nk, p.u, p.q); return s===null||x===null ? null : s+x; }, 0) : costOf(i.nk, i.u, i.q); if(c!==null){ cost += c; priced++; } });
  if(total){
    h += `<div class="sum"><div class="row"><div style="flex:1"><div class="big">${total-got}</div><div class="muted" style="font-size:14px">à acheter · ${got} déjà là${priced?` · <b class="eur">≈ ${fmtEur(cost)}</b>${priced<todo.length?` <span title="prix connus pour ${priced} articles sur ${todo.length}">(${priced}/${todo.length} prix)</span>`:""}`:""}</div></div><button class="btn sm" data-act="share">${ico("share",18)}Partager</button></div>
      <div class="bar"><i style="width:${Math.round(got/total*100)}%"></i></div>
      <div class="ba" style="margin-top:12px"><button class="btn sm" data-act="store">${ico("bag",18)}Mode magasin</button>${got?`<button class="btn ghost sm" data-act="uncheckAll">${ico("x",16)}Tout décocher</button>`:""}${extrasDone.length?`<button class="btn ghost sm" data-act="clearDoneExtras">${ico("trash",16)}Retirer les ajouts cochés</button>`:""}</div>
      <p class="tip">Coche ce que tu as déjà ou ce que tu mets dans le caddie. Touche ${ico("dots",14)} sur un article pour son prix, son rayon ou le ranger au placard.</p></div>`;
  }
  const groups = {};
  todo.forEach(i=>(groups[i.rayon] ||= []).push(i));
  rayonList().forEach(r=>{ if(groups[r]) h += `<div class="sec">${r}<small>${groups[r].length}</small></div><div class="shop">${groups[r].map(itemHtml).join("")}</div>`; });
  if(extrasTodo.length) h += `<div class="sec">Ajouts<small>${extrasTodo.length}</small></div><div class="shop">${extrasTodo.map(extraHtml).join("")}</div>`;
  if(inStock.length) h += `<div class="sec">${ico("fridge",18)}Peut-être déjà à la maison<small>${inStock.length}</small></div><p class="muted" style="font-size:13px;margin:-4px 2px 8px">Noté dans ton frigo ou ton congélo : vérifie la quantité, et coche si tu en as assez.</p><div class="shop">${inStock.map(itemHtml).join("")}</div>`;
  if(done.length || extrasDone.length) h += `<div class="sec">Déjà là ou dans le caddie<small>${got}</small></div><div class="shop">${done.map(itemHtml).join("")}${extrasDone.map(extraHtml).join("")}</div>`;
  if(pantry.length) h += `<details class="pantry"><summary>${ico("home",18)}Au placard, toujours à la maison<small>${pantry.length}</small></summary><div class="shop">${pantry.map(itemHtml).join("")}</div></details>`;
  return h;
}
function renderStock(){
  const st = state.stock || [];
  let h = `<div class="addbar"><label class="search">${ico("plus")}<input id="stockInput" placeholder="Ex : 3 courgettes, poulet…" autocomplete="off" enterkeyhint="done"></label><select class="inp" id="stockWhere" style="width:auto;flex:none" aria-label="Où ?">${Object.entries(WHERE).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select><button class="btn" data-act="addStock" aria-label="Ajouter">${ico("check")}</button></div>
    <button class="btn ghost sm" style="width:100%;margin-bottom:12px" data-act="scan">${ico("camera",18)}Scanner un code-barres</button>`;
  if(!st.length) return h + `<div class="empty"><b>Rien de noté pour l'instant.</b><br>Note ce qu'il y a dans ton frigo et ton congélo : l'appli te propose les recettes qui les utilisent, les signale dans les courses, et te rappelle de sortir les surgelés la veille (export agenda).</div>`;
  const soon = st.filter(isSoon);
  if(soon.length){
    const terms = soon.map(x=>norm(x.name));
    const ideas = state.recipes.map(r=>({r, n: r.ingredients.filter(i=>i.n && terms.some(t=>termHit(norm(i.n), t))).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n).slice(0,4);
    h += `<div class="banner soft"><div class="bt">${ico("alert")}<b>À finir vite : ${esc(soon.map(x=>x.name).join(", "))}</b></div>${ideas.length?`<p>Recettes qui les utilisent :</p><div class="chips" style="flex-wrap:wrap">${ideas.map(x=>`<button class="chip" data-act="viewRecipe" data-id="${x.r.id}">${esc(x.r.name)}</button>`).join("")}</div>`:`<p>Aucune de tes recettes ne les utilise encore.</p>`}</div>`;
  }
  Object.entries(WHERE).forEach(([k,v])=>{
    const l = st.filter(x=>x.where===k).sort((a,b)=>(daysLeft(a)??999)-(daysLeft(b)??999)); if(!l.length) return;
    h += `<div class="sec">${v}<small>${l.length}</small></div><div class="shop">${l.map(x=>`<div class="si"><button class="sb" data-act="stockOpen" data-id="${x.id}"><span class="tx"><span class="nm">${esc(x.name)}</span>${(x.soon||x.exp)?`<div class="fr">${[x.soon?`<b class="soon">À finir vite</b>`:"", expLabel(x)].filter(Boolean).join(" · ")}</div>`:""}</span></button><button class="del ${isSoon(x)?"soonon":""}" data-act="stockSoon" data-id="${x.id}" aria-label="À finir vite" aria-pressed="${!!x.soon}">${ico("alert",18)}</button><button class="del" data-act="stockDel" data-id="${x.id}" aria-label="Retirer">${ico("x",18)}</button></div>`).join("")}</div>`;
  });
  return h;
}
function itemHtml(i){
  const d = !i.pantry && !!W().checked[i.key];
  return `<div class="si ${d?"done":""} ${i.pantry?"pan":""}"><button class="sb" ${i.pantry?"disabled":`data-act="check" data-key="${esc(i.key)}" aria-pressed="${d}"`}><span class="box">${d?ico("check"):i.pantry?ico("home",15):""}</span><span class="tx"><span class="nm">${qtyLabel(i)?`<span class="q">${esc(qtyLabel(i))}</span>`:""}${esc(itemName(i))}</span><div class="fr">${(W().qtyFix||{})[i.key]?"Quantité modifiée · ":""}${esc([...i.from].join(" · "))}${(()=>{ const c = !d && !i.pantry ? costOf(i.nk,i.u,i.q) : null; return c!==null ? ` · ≈ ${fmtEur(c)}` : ""; })()}${d && typeof W().checked[i.key]==="string" ? ` · <b class="by">✓ ${esc(W().checked[i.key])}</b>` : ""}</div></span></button><button class="del" data-act="itemMenu" data-key="${esc(i.key)}" aria-label="Options pour ${esc(i.name)}">${ico("dots",18)}</button></div>`;
}
function extraHtml(x){
  return `<div class="si ${x.done?"done":""}"><button class="sb" data-act="checkExtra" data-id="${x.id}" aria-pressed="${x.done}"><span class="box">${x.done?ico("check"):""}</span><span class="tx"><span class="nm">${esc(x.text)}</span>${x.done&&x.by?`<div class="fr"><b class="by">✓ ${esc(x.by)}</b></div>`:x.add?`<div class="fr">Ajouté par ${esc(x.add)}</div>`:""}</span></button><button class="del ${x.rec?"recon":""}" data-act="toggleRec" data-id="${x.id}" aria-label="${x.rec?"Ne plus acheter chaque semaine":"Acheter chaque semaine"}" aria-pressed="${!!x.rec}" title="Chaque semaine">${ico("repeat",18)}</button><button class="del" data-act="delExtra" data-id="${x.id}" aria-label="Supprimer">${ico("x",18)}</button></div>`;
}
function openItemMenu(key){
  const it = computeList().find(i=>i.key===key); if(!it) return;
  const pu = priceUnitOf(it.u); const pr = (state.prices||{})[it.nk];
  const priceBox = pu ? `<label class="lbl">Prix ${ico("euro",14)}</label><div class="addbar" style="margin:0"><label class="search" style="box-shadow:inset 0 0 0 1.5px var(--line);margin:0"><input id="priceInput" inputmode="decimal" placeholder="Ex : 2,50" value="${pr && pr.u===pu ? fmtNum(pr.p) : ""}" autocomplete="off"><span style="white-space:nowrap">€ / ${pu}</span></label><button class="btn" data-act="setPrice" data-nk="${esc(it.nk)}" data-u="${pu}">OK</button></div>${it.q!==null && pr && pr.u===pu ? `<p class="muted" style="font-size:13px;margin:6px 2px 0">Cette semaine : ≈ ${fmtEur(costOf(it.nk,it.u,it.q))}</p>`:""}` : "";
  const qBox = `<label class="lbl" style="margin-top:0">Quantité à acheter</label><div class="addbar" style="margin:0 0 4px"><label class="search" style="box-shadow:inset 0 0 0 1.5px var(--line);margin:0"><input id="qtyInput" value="${esc(qtyLabel(it))}" placeholder="Ex : 1 kg" autocomplete="off"></label><button class="btn" data-act="setQty" data-key="${esc(it.key)}">OK</button></div>${(W().qtyFix||{})[it.key]?`<button class="link" data-act="resetQty" data-key="${esc(it.key)}">Revenir au calcul automatique (${it.q!==null?fmtQty(it.q,it.u):"sans quantité"})</button>`:""}`;
  const body = `${qBox}${priceBox}<div class="panel" style="margin-top:14px"><button class="toggle ${it.pantry?"on":""}" data-act="togglePantry" data-nk="${esc(it.nk)}"><span class="tx"><b>Toujours à la maison</b><span>Ne plus le mettre dans les courses (sel, huile, farine…)</span></span><span class="sw"></span></button></div>
    <label class="lbl">Rayon</label><div class="seg">${rayonList().map(r=>`<button data-act="setRayon" data-nk="${esc(it.nk)}" data-r="${r}" class="${it.rayon===r?"on":""}" style="--c:var(--ink)">${r}</button>`).join("")}</div>`;
  openModal({title:esc(it.name), body, foot:`<button class="btn" data-act="close">OK</button>`});
}
