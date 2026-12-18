// Mes recettes & ma semaine — Navigation (bouton retour, onglets, raccourcis), gestion des clics, et démarrage de l'appli.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Démarrage : chargement des données ================= */
state = migrate(load() || seed());
save();
try{ navigator.storage?.persist?.(); }catch(e){}

/* ================= Navigation : bouton retour, onglets, défilement ================= */
// Chaque fenêtre ouverte (recette, repas, mode cuisine…) ajoute une étape à l'historique :
// le bouton retour du téléphone la ferme au lieu de quitter l'appli.
let skipPop = 0;
const TABS = ["semaine","recettes","courses","compte"];
const scrollMem = {};
function layerOpen(){ if(!(history.state && history.state.layer)) history.pushState({layer:1, tab}, "", location.pathname + "#" + tab); }
function layerClose(){ if(history.state && history.state.layer){ skipPop++; history.back(); } }
function goTab(t, fromPop){
  if(!TABS.includes(t)) t = "semaine";
  if(t === tab){ window.scrollTo({top:0, behavior:"smooth"}); return; }
  scrollMem[tab] = window.scrollY;
  const prev = tab; tab = t; $("#toast").classList.remove("on","undo"); render();
  const mm=$("#main"); mm.classList.remove("tabin"); void mm.offsetWidth; mm.classList.add("tabin"); clearTimeout(goTab._t); goTab._t=setTimeout(()=>mm.classList.remove("tabin"),260);
  window.scrollTo({top: scrollMem[t] || 0, behavior:"instant"});
  if(fromPop) return;
  // depuis Semaine : une étape d'historique (retour = revenir à Semaine) ; entre les autres onglets : on la remplace
  if(prev === "semaine" && t !== "semaine") history.pushState({tab:t}, "", location.pathname + "#" + t);
  else history.replaceState({tab:t}, "", location.pathname + "#" + t);
}
addEventListener("popstate", e=>{
  if(skipPop > 0){ skipPop--; return; }
  const o = $("#overlay");
  if(o){
    if(o.dataset.sticky){ history.pushState({layer:1, tab}, "", location.pathname + "#" + tab); toast("Touche « Annuler » ou « Enregistrer » pour quitter"); return; }
    closeModal(false, true); return;
  }
  if($("#cook")){ closeCook(true); return; }
  if($("#store")){ closeStore(true); return; }
  if($("#viewer")){ closeViewer(true); return; }
  goTab((e.state && e.state.tab) || "semaine", true);
});

/* Raccourcis clavier (ordi) : 1 à 4 = onglets, / = chercher, N = nouvelle recette, ← → = semaines */
document.addEventListener("keydown", e=>{
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  if(document.activeElement?.matches?.("input, textarea, select") || $("#overlay") || $("#cook") || $("#store") || $("#viewer")) return;
  if(/^[1-4]$/.test(e.key)){ goTab(TABS[+e.key-1]); e.preventDefault(); }
  else if(e.key === "/"){ e.preventDefault(); if(tab !== "recettes") goTab("recettes"); setTimeout(()=>$("#recSearch")?.focus(), 30); }
  else if(e.key === "n" || e.key === "N"){ e.preventDefault(); openRecipe(null, false); }
  else if((e.key === "ArrowLeft" || e.key === "ArrowRight") && (tab === "semaine" || tab === "courses")){ weekOffset += e.key === "ArrowLeft" ? -1 : 1; render(); }
});

/* Glisser sur la barre des jours ou sur la semaine pour changer de semaine (téléphone) */
let swipe = null;
document.addEventListener("touchstart", e=>{ const z = e.target.closest(".strip, .wnav"); swipe = z ? {x:e.touches[0].clientX, y:e.touches[0].clientY} : null; }, {passive:true});
document.addEventListener("touchend", e=>{
  if(!swipe) return; const t = e.changedTouches[0]; const dx = t.clientX - swipe.x, dy = t.clientY - swipe.y; swipe = null;
  if(Math.abs(dx) > 70 && Math.abs(dy) < 40){ weekOffset += dx < 0 ? 1 : -1; render(); toast(weekName()); }
}, {passive:true});

/* ================= Événements ================= */
function addExtra(){
  const i = $("#extraInput"); const v = i.value.trim(); if(!v) return;
  W().extras.push({id:uid(), text:v, done:false, ...(myName()?{add:myName()}:{})}); save(); render();
  setTimeout(()=>$("#extraInput")?.focus(),0);
}
document.addEventListener("click", e=>{
  const t = e.target.closest("[data-tab],[data-act]"); if(!t) return;
  if(t.dataset.tab){ goTab(t.dataset.tab); return; }
  const a = t.dataset.act;
  switch(a){
    case "close": closeModal(); break;
    case "toPlan": { const b=$("#planBox"); b?.scrollIntoView({behavior:"smooth",block:"center"}); setTimeout(()=>$("#planDay")?.focus({preventScroll:true}),350); break; }
    case "settings": goTab("compte"); break;
    case "hideHint": state.seenHint = true; save(); render(); break;
    case "jump": document.getElementById("day-"+t.dataset.d)?.scrollIntoView({behavior:"smooth",block:"start"}); break;
    case "clearWeek": closeModal(); askConfirm(`Vider le planning (${weekName().toLowerCase()}) ?`, "Vider", ()=>{ const b = snap(); W().plan = {}; W().checked = {}; save(); render(); toastUndo("Semaine vidée", b); }); break;
    case "slot": slotCtx = null; openSlot(+t.dataset.d, t.dataset.s); break;
    case "slotAll": slotCtx.showAll = t.dataset.v==="1"; slotCtx.q=""; openSlot(slotCtx.d, slotCtx.sk); break;
    case "pick": {
      const r = getRecipe(t.dataset.id); const prev = W().plan[slotCtx.key];
      W().plan[slotCtx.key] = {rid:r.id, p: prev && prev.p ? prev.p : (defPers(slotCtx.d, slotCtx.sk, r))};
      save(); closeModal(); render(); toast(`${r.name} · ${DAYS[slotCtx.d]} ${slotByKey(slotCtx.sk).label.toLowerCase()}`); break;
    }
    case "pers": {
      const p = W().plan[slotCtx.key]; p.p = Math.max(1, p.p + (+t.dataset.v));
      state.lastPers[slotCtx.sk] = p.p; save(); render(); openSlot(slotCtx.d, slotCtx.sk); break;
    }
    case "removeSlot": { const b = snap(); delete W().plan[slotCtx.key]; save(); closeModal(); render(); toastUndo("Plat retiré", b); break; }
    case "viewRecipe": viewRecipe(t.dataset.id); break;
    case "planIt": {
      const r = getRecipe(t.dataset.id); const d = +$("#planDay").value, k = $("#planSlot").value;
      const key = d+"-"+k, had = W().plan[key];
      W().plan[key] = {rid:r.id, p: had && had.p ? had.p : defPers(d, k, r)};
      save(); closeModal(); render(); toast(`Ajouté : ${DAYS[d]} ${slotByKey(k).label.toLowerCase()}`); break;
    }
    case "newRecipe": openRecipe(null, !!$("#slotList")); break;
    case "editRecipe": openRecipe(t.dataset.id, false); break;
    case "pickCat": edit.cat = t.dataset.cat; $("#rCat").innerHTML = catSegHtml(); break;
    case "recCat": recFilter.cat = t.dataset.cat; render(); break;
    case "addIng": { $("#ings").insertAdjacentHTML("beforeend", ingRowHtml()); const rows=document.querySelectorAll("#ings .irow"); rows[rows.length-1].querySelector(".in").focus(); break; }
    case "delIng": t.closest(".irow").remove(); break;
    case "rPers": { const b=$("#rPers"); b.textContent = Math.max(1,(parseInt(b.textContent)||1)+(+t.dataset.v)); break; }
    case "saveRecipe": saveRecipe(); break;
    case "delRecipe": {
      const r = getRecipe(edit.id);
      const b = snap(); askConfirm(`Mettre « ${esc(r.name)} » à la corbeille ?`, "Supprimer", ()=>{
        trashRecipe(r);
        save(); render(); toastUndo("Recette mise à la corbeille", b);
      }); break;
    }
    case "check": { const k=t.dataset.key; if(W().checked[k]) delete W().checked[k]; else { W().checked[k]=myName()||true; buzz(); } save(); render(); break; }
    case "uncheckAll": W().checked = {}; W().extras.forEach(x=>x.done=false); save(); render(); break;
    case "addExtra": addExtra(); break;
    case "checkExtra": { const x=W().extras.find(x=>x.id===t.dataset.id); x.done=!x.done; if(x.done && myName()) x.by=myName(); else delete x.by; save(); render(); break; }
    case "delExtra": { const b = snap(); const dx = W().extras.find(x=>x.id===t.dataset.id); if(dx && dx.rec){ W().recSkip = [...(W().recSkip||[]), dx.rec]; } W().extras = W().extras.filter(x=>x.id!==t.dataset.id); save(); render(); toastUndo("Article retiré", b); break; }
    case "share": shareList(); break;
    case "week": weekOffset += +t.dataset.v; render(); break;
    case "week0": weekOffset = 0; render(); break;
    case "install": if(deferredPrompt){ deferredPrompt.prompt(); deferredPrompt.userChoice.finally(()=>{ deferredPrompt = null; render(); }); } break;
    case "snoozeInstall": state.installSnooze = Date.now() + 14*864e5; save(); render(); break;
    case "snoozeBackup": state.backupSnooze = Date.now() + 7*864e5; save(); render(); break;
    case "copyPrev": {
      const prev = weekAt(weekOffset-1); if(!prev) break;
      W().plan = JSON.parse(JSON.stringify(prev.plan)); save(); render(); toast("Planning repris"); break;
    }
    case "toggleLeft": { const p = W().plan[slotCtx.key]; p.left = !p.left; if(!p.left) delete p.left; save(); render(); openSlot(slotCtx.d, slotCtx.sk); break; }
    case "pickSpecial": { W().plan[slotCtx.key] = {sp:t.dataset.sp}; save(); closeModal(); render(); toast(SPECIALS[t.dataset.sp].label); break; }
    case "pickRandom": {
      const s = slotByKey(slotCtx.sk); let list = slotCtx.showAll ? state.recipes : recipesFor(s); if(!list.length) list = state.recipes;
      const cur = W().plan[slotCtx.key]; const pool = list.filter(r=>!cur || r.id!==cur.rid);
      const r = pickWeighted(pool.length?pool:list, recipeStats()); const prev = W().plan[slotCtx.key];
      W().plan[slotCtx.key] = {rid:r.id, p: prev && prev.p ? prev.p : (defPers(slotCtx.d, slotCtx.sk, r))};
      save(); render(); openSlot(slotCtx.d, slotCtx.sk); toast(`Au hasard : ${r.name}`); break;
    }
    case "moveSlot": openMove(); break;
    case "persOn": state.persDef = {wk:2, we:2, ...(state.persDef||{}), on: !state.persDef?.on}; save(); render(); break;
    case "persSet": { const p = state.persDef; p[t.dataset.k] = Math.max(1, Math.min(30, (p[t.dataset.k]||2) + +t.dataset.v)); save(); render(); break; }
    case "history": openHistory(); break;
    case "remindOk": try{ localStorage.setItem(REMIND_KEY, remindSig()); }catch(e){} render(); break;
    case "subs": { const b = $("#subs-"+t.dataset.k); if(b){ b.hidden = !b.hidden; t.setAttribute("aria-expanded", String(!b.hidden)); } break; }
    case "dictate": dictate(t); break;
    case "ocrOpen": $("#ocrFile")?.click(); break;
    case "moveTo": {
      const b = snap(), src = slotCtx.key, dst = t.dataset.k, A = W().plan[src], B = W().plan[dst];
      if(B) W().plan[src] = B; else delete W().plan[src];
      W().plan[dst] = A; save(); closeModal(); render();
      const [dd,kk] = dst.split("-"); toastUndo(B ? "Repas échangés" : `Déplacé : ${DAYS[+dd]} ${slotByKey(kk).label.toLowerCase()}`, b); break;
    }
    case "ideas": openIdeas(); break;
    case "goNotes": openNotes(); break;
    case "packs": openPacks(); break;
    case "accJump": document.getElementById(t.dataset.id)?.scrollIntoView({behavior:"smooth", block:"start"}); break;
    case "addPack": { const n = addPack(t.dataset.k); save(); render(); openPacks(); toast(n ? `${plural(n,"recette ajoutée","recettes ajoutées")}` : "Déjà dans ton carnet"); break; }
    case "stockOpen": openStockItem(t.dataset.id); break;
    case "stockSave": {
      const x = state.stock.find(x=>x.id===t.dataset.id); if(!x) break;
      x.name = $("#skName").value.trim() || x.name; x.where = $("#skWhere").value; const ex = $("#skExp").value; if(ex) x.exp = ex; else delete x.exp;
      if($("#skSoon").classList.contains("on")) x.soon = true; else delete x.soon;
      save(); closeModal(); render(); break;
    }
    case "scan": openScan(); break;
    case "scanManual": lookupCode($("#scanCode").value); break;
    case "stockAddScanned": {
      const n = $("#skName").value.trim(); if(!n){ toast("Donne un nom au produit"); break; }
      const x = {id:uid(), name:n.charAt(0).toUpperCase()+n.slice(1), where:$("#skWhere").value}; const ex = $("#skExp").value; if(ex) x.exp = ex;
      state.stock = state.stock || []; state.stock.push(x); save(); closeModal(); shopView = "stock"; render(); toast(`${x.name} ajouté`); break;
    }
    case "toggleRec": {
      const x = W().extras.find(x=>x.id===t.dataset.id); if(!x) break; state.recurring = state.recurring || [];
      if(x.rec){ state.recurring = state.recurring.filter(r=>r.id!==x.rec); delete x.rec; toast("Plus ajouté chaque semaine"); }
      else { const r = {id:uid(), text:x.text}; state.recurring.push(r); x.rec = r.id; toast("Ajouté à chaque liste de courses"); }
      save(); render(); break;
    }
    case "recDel": state.recurring = (state.recurring||[]).filter(r=>r.id!==t.dataset.id); save(); render(); break;
    case "setQty": { const v = $("#qtyInput").value.trim(); W().qtyFix = W().qtyFix || {}; if(v) W().qtyFix[t.dataset.key] = v; else delete W().qtyFix[t.dataset.key]; save(); closeModal(); render(); break; }
    case "resetQty": { if(W().qtyFix) delete W().qtyFix[t.dataset.key]; save(); closeModal(); render(); break; }
    case "templates": openTemplates(); break;
    case "tplSave": {
      const n = ($("#tplName").value||"").trim() || weekName(); state.templates = state.templates || [];
      state.templates.push({id:uid(), name:n, plan:JSON.parse(JSON.stringify(W().plan))}); save(); openTemplates(); toast("Semaine type enregistrée"); break;
    }
    case "tplApply": {
      const tp = (state.templates||[]).find(x=>x.id===t.dataset.id); if(!tp) break; const b = snap(); let n = 0;
      for(const [k,e] of Object.entries(tp.plan)){ if(entryOf(W().plan[k])) continue; if(e.rid && !getRecipe(e.rid)) continue; W().plan[k] = JSON.parse(JSON.stringify(e)); n++; }
      save(); closeModal(); render(); toastUndo(`${plural(n,"repas ajouté","repas ajoutés")} depuis « ${tp.name} »`, b); break;
    }
    case "tplDel": state.templates = (state.templates||[]).filter(x=>x.id!==t.dataset.id); save(); openTemplates(); break;
    case "batch": openBatch(); break;
    case "batchOnly": openBatch($("#overlay")?.dataset.batch !== "1"); break;
    case "noteAdd": addNote(); break;
    case "noteDel": W().notes = (W().notes||[]).filter(x=>x.id!==t.dataset.id); save(); render(); if($("#overlay")?.dataset.notes) openNotes(); break;
    case "saveNote": { const p = W().plan[slotCtx.key]; if(!p) break; const v = $("#mealNote").value.trim(); if(v) p.note = v; else delete p.note; save(); render(); openSlot(slotCtx.d, slotCtx.sk); toast("Note enregistrée"); break; }
    case "voice": toggleVoice(); break;
    case "emailLink": sendEmailLink(); break;
    case "emailConfirm": { const em = ($("#emailConfirm").value||"").trim(); try{ localStorage.setItem(EMAIL_KEY, em); }catch(e){} closeModal(); finishEmailLink(); break; }
    case "publishShare": publishShare(); break;
    case "stopShare": askConfirm("Arrêter le partage ? Le lien ne marchera plus.", "Arrêter", ()=>stopShare()); break;
    case "closeViewer": closeViewer(); break;
    case "vwOpen": vwOpen(+t.dataset.i); break;
    case "vwAdd": vwAdd(+t.dataset.i); break;
    case "calendar": exportCalendar(); break;
    case "shopView": shopView = t.dataset.v; render(); break;
    case "addStock": addStock(); break;
    case "stockSoon": { const x = state.stock.find(x=>x.id===t.dataset.id); x.soon = !x.soon; if(!x.soon) delete x.soon; save(); render(); break; }
    case "stockDel": { const b = snap(); state.stock = state.stock.filter(x=>x.id!==t.dataset.id); save(); render(); toastUndo("Retiré du frigo", b); break; }
    case "store": openStore(); break;
    case "closeStore": closeStore(); break;
    case "storeCheck": storeTick(t, ()=>{ W().checked[t.dataset.key] = myName() || true; }); break;
    case "storeExtra": storeTick(t, ()=>{ const x = W().extras.find(x=>x.id===t.dataset.id); if(x){ x.done = true; if(myName()) x.by = myName(); } }); break;
    case "setPrice": {
      const v = num($("#priceInput").value); state.prices = state.prices || {};
      if(v===null || v<=0) delete state.prices[t.dataset.nk]; else state.prices[t.dataset.nk] = {p:v, u:t.dataset.u};
      save(); closeModal(); render(); toast(v ? `Prix enregistré : ${fmtEur(v)} / ${t.dataset.u}` : "Prix retiré"); break;
    }
    case "haveToggle": recFilter.haveOn = !recFilter.haveOn; render(); if(recFilter.haveOn) $("#haveInput")?.focus(); break;
    case "rate": {
      const r = getRecipe(t.dataset.id); const v = +t.dataset.v; r.rating = r.rating===v ? 0 : v; if(!r.rating) delete r.rating; save();
      t.closest(".stars").outerHTML = starsHtml(r.id, r.rating); render(); break;
    }
    case "verdict": {
      const r = getRecipe(t.dataset.id); r.verdict = r.verdict===t.dataset.v ? "" : t.dataset.v; if(!r.verdict) delete r.verdict; save();
      t.parentElement.querySelectorAll("button").forEach(b=>b.classList.toggle("pickon", b.dataset.v===r.verdict)); render(); break;
    }
    case "saveTip": {
      const r = getRecipe(t.dataset.id); const v = ($("#rTip")?.value || "").trim(); if(v) r.tip = v; else delete r.tip; save(); render();
      if(t.dataset.close) closeModal(); toast("Avis enregistré"); break;
    }
    case "cookDone": { const id = cookCtx.id; closeCook(true); openRate(id); break; }
    case "shareRecipe": shareRecipe(t.dataset.id, +t.dataset.p); break;
    case "printBook": printBook(); break;
    case "restore": restoreRecipe(t.dataset.id); save(); render(); toast("Recette restaurée"); break;
    case "purge": askConfirm("Supprimer définitivement cette recette ? Elle ne pourra plus être récupérée.", "Supprimer", ()=>{ purgeTrash(t.dataset.id); save(); render(); toast("Supprimée définitivement"); }); break;
    case "addAvoid": addAvoid(); break;
    case "delAvoid": state.avoid = state.avoid.filter(p=>p!==t.dataset.nk); save(); render(); break;
    case "rayUp": case "rayDown": {
      const l = rayonList(); const i = l.indexOf(t.dataset.r); const j = a==="rayUp" ? i-1 : i+1;
      if(j>=0 && j<l.length){ [l[i], l[j]] = [l[j], l[i]]; state.rayonOrder = l; save(); render(); }
      break;
    }
    case "print": printWeek(); break;
    case "toggleSlot": {
      const s = slotByKey(t.dataset.k); state.slotsOn = {...state.slotsOn, [s.k]: !slotOn(s)};
      refreshSlots(); if(!SLOTS.length || (SLOTS.length===1 && !slotOn(SLOTS[0]))){ state.slotsOn[s.k] = true; toast("Garde au moins un repas"); }
      save(); render(); break;
    }
    case "cook": openCook(t.dataset.id, +t.dataset.p); break;
    case "closeCook": closeCook(); break;
    case "cookStep": { const n = splitSteps(getRecipe(cookCtx.id).notes).length; cookCtx.step = Math.max(-1, Math.min(Math.max(n-1,0), cookCtx.step + (+t.dataset.v))); drawCook(); $("#cook .ck-body")?.scrollTo(0,0); if(voice) speak(currentStepText()); break; }
    case "cookPers": cookCtx.p = Math.max(1, cookCtx.p + (+t.dataset.v)); drawCook(); break;
    case "cookTick": cookCtx.ticked[t.dataset.k] = !cookCtx.ticked[t.dataset.k]; drawCook(); break;
    case "startTimer": startTimer(+t.dataset.min, t.dataset.label); break;
    case "stopTimer": { const i = timers.findIndex(x=>x.id===t.dataset.id); if(i>=0) timers.splice(i,1); tickTimers(); break; }
    case "pasteOpen": { const b = $("#pasteBox"); b.hidden = !b.hidden; if(!b.hidden) $("#pasteText").focus(); break; }
    case "pasteRun": fillFromPaste(); break;
    case "linkOpen": { const b = $("#linkBox"); b.hidden = !b.hidden; if(!b.hidden) $("#linkInput").focus(); break; }
    case "linkRun": importFromLink(); break;
    case "pickTag": { const g = t.dataset.tag; edit.tags = edit.tags.includes(g) ? edit.tags.filter(x=>x!==g) : [...edit.tags, g]; $("#rTags").innerHTML = tagSegHtml(); break; }
    case "addTag": addTag(); break;
    case "phPick": $("#phFile").click(); break;
    case "phDel": edit.photo = null; $("#phBox").innerHTML = photoEditHtml(""); break;
    case "ideaSlot": t.classList.toggle("on"); break;
    case "runIdeas": runIdeas(); break;
    case "pickLeft": {
      const r = getRecipe(t.dataset.id); const prev = W().plan[slotCtx.key];
      W().plan[slotCtx.key] = {rid:r.id, p: prev && prev.p ? prev.p : (defPers(slotCtx.d, slotCtx.sk, r)), left:true};
      save(); closeModal(); render(); toast(`Restes de ${r.name}`); break;
    }
    case "itemMenu": openItemMenu(t.dataset.key); break;
    case "togglePantry": {
      const nk = t.dataset.nk; const i = state.pantry.indexOf(nk);
      if(i>=0) state.pantry.splice(i,1); else state.pantry.push(nk);
      save(); render(); closeModal(); toast(i>=0 ? "Remis dans les courses" : "Rangé au placard"); break;
    }
    case "setRayon": state.rayonFix[t.dataset.nk] = t.dataset.r; save(); render(); closeModal(); toast(`Rangé dans ${t.dataset.r}`); break;
    case "delPantry": state.pantry = state.pantry.filter(p=>p!==t.dataset.nk); save(); $("#pantryBox").innerHTML = pantryHtml(); render(); break;
    case "addPantry": addPantry(); break;
    case "fav": {
      const r = getRecipe(t.dataset.id); r.fav = !r.fav; if(!r.fav) delete r.fav; save();
      if(t.dataset.view) viewRecipe(r.id); render(); toast(r.fav ? "Ajoutée aux favoris" : "Retirée des favoris"); break;
    }
    case "viewPers": viewRecipe(t.dataset.id, +t.dataset.p); break;
    case "dupRecipe": {
      const o = getRecipe(t.dataset.id);
      const c = JSON.parse(JSON.stringify(o)); c.id = uid(); c.createdAt = Date.now(); c.name = o.name + " (copie)"; delete c.fav; delete c.photoV;
      state.recipes.push(c); if(photoSrc(o.id)) savePhoto(c.id, photos[o.id].d); save(); render(); openRecipe(c.id, false); toast("Copie créée, modifie-la"); break;
    }
    case "copyTo": {
      const src = W().plan[slotCtx.key]; const k = t.dataset.day + "-" + slotCtx.sk; const o = W().plan[k];
      const same = o && (src.sp ? o.sp===src.sp : o.rid===src.rid);
      if(same) delete W().plan[k]; else W().plan[k] = src.sp ? {sp:src.sp} : {rid:src.rid, p:src.p};
      save(); render(); openSlot(slotCtx.d, slotCtx.sk); break;
    }
    case "clearSearch": recFilter.q = ""; render(); $("#recSearch")?.focus(); break;
    case "resetFilters": recFilter = {q:"", cat:"Toutes", sort:recFilter.sort, tag:"", quick:false, season:false}; render(); break;
    case "recQuick": recFilter.quick = !recFilter.quick; render(); break;
    case "recSeason": recFilter.season = !recFilter.season; render(); break;
    case "toggleOn": t.classList.toggle("on"); break;
    case "pickSeason": { const k = t.dataset.s; edit.seasons = !k ? [] : edit.seasons.includes(k) ? edit.seasons.filter(x=>x!==k) : [...edit.seasons, k]; $("#rSeasons").innerHTML = seasonSegHtml(); break; }
    case "recTag": recFilter.tag = recFilter.tag===t.dataset.tag ? "" : t.dataset.tag; render(); break;
    case "clearDoneExtras": { const b = snap(); W().extras = W().extras.filter(x=>!x.done); save(); render(); toastUndo("Ajouts cochés retirés", b); break; }
    case "signIn": signIn(); break;
    case "signOut": askConfirm("Se déconnecter ? Tes recettes restent sur ce téléphone, mais ne seront plus synchronisées.", "Se déconnecter", ()=>signOutCloud()); break;
    case "invite": invite(); break;
    case "cancelJoin": setPendingJoin(null); render(); break;
    case "snoozeCloud": state.cloudSnooze = Date.now() + 14*864e5; saveLocal(); render(); break;
    case "export": exportData(); break;
    case "import": $("#importFile").click(); break;
  }
});
function addNote(){
  const inM = $("#overlay")?.dataset.notes; const i = inM ? $("#noteInputM") : $("#noteInput"); const v = i.value.trim(); if(!v) return;
  W().notes = W().notes || []; W().notes.push({id:uid(), text:v, by:myName()||"", at:Date.now()});
  save(); render(); if(inM){ openNotes(); setTimeout(()=>$("#noteInputM")?.focus(), 0); } else setTimeout(()=>$("#noteInput")?.focus(), 0);
}
function addStock(){
  const i = $("#stockInput"); const v = i.value.trim(); if(!v) return;
  state.stock = state.stock || [];
  v.split(/[,;]+/).map(x=>x.trim()).filter(Boolean).forEach(n=>state.stock.push({id:uid(), name:n.charAt(0).toUpperCase()+n.slice(1), where:$("#stockWhere").value}));
  save(); render(); setTimeout(()=>$("#stockInput")?.focus(), 0);
}
function addAvoid(){
  const i = $("#avoidInput"); const v = norm(i.value); if(!v) return;
  state.avoid = state.avoid || []; if(!state.avoid.includes(v)) state.avoid.push(v);
  save(); render();
}
function addTag(){
  const i = $("#tagInput"); const v = i.value.trim().replace(/^#/, ""); if(!v) return;
  const g = v.charAt(0).toUpperCase() + v.slice(1);
  if(!edit.tags.includes(g)) edit.tags.push(g); i.value = ""; $("#rTags").innerHTML = tagSegHtml();
}
function fillFromPaste(){
  const p = parseRecipeText($("#pasteText").value || "");
  if(!p.ingredients.length && !p.steps.length && !p.name){ toast("Je n'ai rien reconnu dans ce texte"); return; }
  if(p.name && !$("#rName").value.trim()) $("#rName").value = p.name;
  if(p.portions) $("#rPers").textContent = p.portions;
  if(p.prep) $("#rPrep").value = p.prep;
  if(p.cook) $("#rCook").value = p.cook;
  if(p.ingredients.length){
    const box = $("#ings");
    [...box.querySelectorAll(".irow")].forEach(r=>{ if(!r.querySelector(".in").value.trim()) r.remove(); });
    box.insertAdjacentHTML("beforeend", p.ingredients.map(ingRowHtml).join(""));
  }
  if(p.steps.length){ const n = $("#rNotes"); n.value = (n.value.trim() ? n.value.trim()+"\n" : "") + p.steps.map((x,i)=>`${i+1}. ${x}`).join("\n"); }
  $("#pasteBox").hidden = true; $("#pasteText").value = "";
  toast(`Rempli : ${plural(p.ingredients.length,"ingrédient","ingrédients")}, ${plural(p.steps.length,"étape","étapes")}. Vérifie avant d'enregistrer.`);
}
function addPantry(){
  const i = $("#pantryInput"); const v = norm(i.value); if(!v) return;
  if(!state.pantry.includes(v)) state.pantry.push(v);
  i.value = ""; save(); $("#pantryBox").innerHTML = pantryHtml(); render();
}
document.addEventListener("change", async e=>{
  if(e.target.id==="phFile" && e.target.files[0]){
    try{ edit.photo = await shrinkImage(e.target.files[0]); $("#phBox").innerHTML = photoEditHtml(edit.photo); }
    catch(err){ toast("Impossible de lire cette image"); }
    e.target.value = "";
  }
  if(e.target.id==="recSort"){ recFilter.sort = e.target.value; render(); }
});
document.addEventListener("input", e=>{
  if(e.target.id==="recSearch"){
    recFilter.q = e.target.value; const pos = e.target.selectionStart; render();
    const s=$("#recSearch"); s.focus(); s.setSelectionRange(pos,pos);
  }
  if(e.target.id==="vwSearch" && viewer){ viewer.q = e.target.value; const pos = e.target.selectionStart; drawViewer(); const s2 = $("#vwSearch"); s2.focus(); s2.setSelectionRange(pos,pos); }
  if(e.target.id==="haveInput"){
    recFilter.have = e.target.value; const pos = e.target.selectionStart; render();
    const s = $("#haveInput"); s.focus(); s.setSelectionRange(pos,pos);
  }
  if(e.target.id==="slotSearch"){ slotCtx.q = e.target.value; $("#slotList").innerHTML = slotListHtml(); }
});
document.addEventListener("keydown", e=>{
  if(e.key==="Enter" && e.target.id==="extraInput"){ e.preventDefault(); addExtra(); }
  if(e.key==="Enter" && e.target.id==="pantryInput"){ e.preventDefault(); addPantry(); }
  if(e.key==="Enter" && e.target.id==="tagInput"){ e.preventDefault(); addTag(); }
  if(e.key==="Enter" && e.target.id==="stockInput"){ e.preventDefault(); addStock(); }
  if(e.key==="Enter" && e.target.id==="linkInput"){ e.preventDefault(); importFromLink(); }
  if(e.key==="Enter" && (e.target.id==="noteInput" || e.target.id==="noteInputM")){ e.preventDefault(); addNote(); }
  if(e.key==="Enter" && e.target.id==="scanCode"){ e.preventDefault(); lookupCode(e.target.value); }
  if(e.key==="Enter" && e.target.id==="emailInput"){ e.preventDefault(); sendEmailLink(); }
  if(e.key==="Enter" && e.target.id==="qtyInput"){ e.preventDefault(); document.querySelector('[data-act="setQty"]')?.click(); }
  if(e.key==="Enter" && e.target.id==="avoidInput"){ e.preventDefault(); addAvoid(); }
  if(e.key==="Enter" && e.target.id==="priceInput"){ e.preventDefault(); document.querySelector('[data-act="setPrice"]')?.click(); }
  if(e.key==="Enter" && e.target.classList.contains("in")){
    e.preventDefault();
    const row = e.target.closest(".irow"); const next = row.nextElementSibling;
    if(next) next.querySelector(".in").focus();
    else { $("#ings").insertAdjacentHTML("beforeend", ingRowHtml()); row.nextElementSibling.querySelector(".in").focus(); }
  }
  if(storeOn && e.key==="Escape"){ closeStore(); return; }
  if(viewer && !$("#overlay") && e.key==="Escape"){ closeViewer(); return; }
  if(cookCtx && !$("#overlay")){
    if(e.key==="ArrowRight") document.querySelector('#cook [data-act=cookStep][data-v="1"]')?.click();
    if(e.key==="ArrowLeft") document.querySelector('#cook [data-act=cookStep][data-v="-1"]')?.click();
    if(e.key==="Escape") closeCook();
    return;
  }
  if(e.key==="Escape" && !$("#overlay")?.dataset.sticky) closeModal();
});
try{ history.scrollRestoration = "manual"; }catch(e){}
try{ if("serviceWorker" in navigator && isSecureContext){
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then(reg=>{ setInterval(()=>reg.update().catch(()=>{}), 30*60e3); document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) reg.update().catch(()=>{}); }); }).catch(()=>{});
  // nouvelle version installée : on propose de recharger (sans couper ce qu'elle est en train de faire)
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{
    if(!hadCtrl) return;
    const t = $("#toast"); t.innerHTML = `<span>Nouvelle version prête</span><button id="undoBtn">Mettre à jour</button>`; t.classList.add("on","undo");
    clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove("on","undo"), 12000);
    $("#undoBtn").onclick = ()=>location.reload();
  });
} }catch(e){}
const netUpd = ()=>document.body.classList.toggle("offline", !navigator.onLine);
addEventListener("online", ()=>{ netUpd(); toast("De retour en ligne"); }); addEventListener("offline", ()=>{ netUpd(); toast("Hors ligne : tout reste utilisable"); }); netUpd();
addEventListener("resize", ()=>document.documentElement.style.setProperty("--hh", document.querySelector("header").offsetHeight + "px"));

// Raccourcis de l'icône (?go=courses, ?go=magasin, ?go=recette, ?go=aujourdhui)
if(wasSignedIn() || pendingJoin() || EMAIL_LINK) loadFb().then(()=>{ if(EMAIL_LINK) finishEmailLink(); }).catch(()=>{});

try{
  const go = new URLSearchParams(location.search).get("go");
  const hashTab = location.hash.slice(1);
  if(TABS.includes(hashTab)) tab = hashTab;
  if(go){ tab = go==="courses"||go==="magasin" ? "courses" : go==="recette" ? "recettes" : "semaine"; }
  history.replaceState({tab}, "", location.pathname + (tab!=="semaine" ? "#"+tab : ""));
  render(); loadPhotos(); setTimeout(remindNotify, 1500);
  if(go==="magasin") openStore();
  const carnet = new URLSearchParams(location.search).get("carnet");
  if(carnet && /^[a-z0-9]{10,40}$/.test(carnet)){ history.replaceState(null, "", location.pathname); openViewer(carnet); }
  if(go==="recette") openRecipe(null, false);
}catch(e){ render(); loadPhotos(); }

