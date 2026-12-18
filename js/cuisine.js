// Mes recettes & ma semaine — Mode cuisine pas à pas, minuteurs, commande à la voix.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Mode cuisine ================= */
let cookCtx = null, wakeLock = null;
const timers = [];
function splitSteps(notes){
  return String(notes||"").split("\n").map(l=>l.trim().replace(/^(\d+[.)-]|étape\s*\d+\s*[:.)-]?|[-•*])\s*/i, "")).filter(Boolean);
}
function findDurations(t){
  const out = [], re = /(\d+)\s*(h|heures?)\s*(\d+)?\s*(min)?|(\d+)\s*(min|mn|minutes?)\b/gi; let m;
  while((m = re.exec(t))){ const min = m[1] ? (+m[1])*60 + (+m[3]||0) : +m[5]; if(min>0 && min<=600) out.push(min); }
  return [...new Set(out)];
}
async function keepAwake(on){
  try{
    if(on && "wakeLock" in navigator){ wakeLock = await navigator.wakeLock.request("screen"); }
    else if(!on && wakeLock){ await wakeLock.release(); wakeLock = null; }
  }catch(e){}
}
document.addEventListener("visibilitychange", ()=>{ if(cookCtx && document.visibilityState==="visible") keepAwake(true); });
function openCook(id, pers){
  const r = getRecipe(id); if(!r) return;
  closeModal(true);   // on garde l'étape d'historique pour le mode cuisine
  cookCtx = {id, p: pers || r.portions, step: -1, ticked: {}};
  keepAwake(true); layerOpen();
  document.body.insertAdjacentHTML("beforeend", `<div id="cook" role="dialog" aria-modal="true" style="${catStyle(r.cat)}"></div>`);
  document.body.style.overflow = "hidden";
  drawCook();
}
function closeCook(fromPop){ if(!fromPop && $("#cook")) layerClose(); if(voice){ voice.on = false; try{ voice.rec.stop(); }catch(e){} voice = null; } $("#cook")?.remove(); cookCtx = null; keepAwake(false); document.body.style.overflow = ""; tickTimers(); }
function drawCook(){
  const el = $("#cook"); if(!el || !cookCtx) return;
  const r = getRecipe(cookCtx.id); const steps = splitSteps(r.notes); const n = steps.length;
  const f = cookCtx.p / (r.portions || 1); const i = cookCtx.step;
  let body;
  if(i < 0){
    const pic = photoSrc(r.id);
    body = `${pic?`<img class="cimg" src="${pic}" alt="">`:""}<div class="ck-l">Avant de commencer</div><h2 class="ck-t">Sors les ingrédients</h2>
      ${r.tip?`<div class="tipbox">${ico("sparkle",16)}<span><b>Ta remarque :</b> ${esc(r.tip)}</span></div>`:""}
    ${remindOf(r).length?`<div class="tipbox">${ico("clock",16)}<span><b>À prévoir :</b> ${esc(remindOf(r).join(" · "))}</span></div>`:""}
      <div class="cur-row" style="margin:0 0 10px"><span>Pour</span><div class="stepper"><button data-act="cookPers" data-v="-1" aria-label="Moins">−</button><b>${cookCtx.p}</b><button data-act="cookPers" data-v="1" aria-label="Plus">+</button></div></div>
      <div class="shop">${r.ingredients.map((g,k)=>{ const q=num(g.q); const on=cookCtx.ticked[k]; return `<button class="si ${on?"done":""}" data-act="cookTick" data-k="${k}" style="padding:0"><span class="sb"><span class="box">${on?ico("check"):""}</span><span class="tx"><span class="nm">${q!==null?`<span class="q">${fmtQty(q*f, g.u||"")}</span>`:""}${esc(g.n)}</span></span></span></button>`; }).join("") || `<p class="muted">Pas d'ingrédients.</p>`}</div>`;
  } else {
    const t = steps[i] || "";
    const durs = findDurations(t);
    body = `<div class="ck-l">Étape ${i+1} sur ${n}</div><p class="ck-step">${esc(t)}</p>
      ${durs.length?`<div class="ck-timers">${durs.map(m=>`<button class="btn" data-act="startTimer" data-min="${m}" data-label="Étape ${i+1}">${ico("clock",18)}Lancer ${fmtTime(m)}</button>`).join("")}</div>`:""}`;
  }
  const last = i >= n-1;
  el.innerHTML = `<div class="ck-top"><button class="xbtn" data-act="closeCook" aria-label="Quitter le mode cuisine">${ico("x")}</button><b>${esc(r.name)}</b>${SR?`<button class="xbtn ${voice?"von":""}" data-act="voice" aria-label="Mains libres" aria-pressed="${!!voice}">${ico("mic")}</button>`:`<span></span>`}</div>
    <div class="ck-bar"><i style="width:${n ? Math.max(0,(i+1)/n*100) : 0}%"></i></div>
    <div id="ckTimers">${timersHtml()}</div>
    <div class="ck-body">${body}${n===0 && i>=0 ? `<p class="muted">Aucune étape écrite pour cette recette. Ajoute-les dans « Notes, étapes ».</p>` : ""}</div>
    <div class="ck-foot">${i>=0?`<button class="btn ghost" data-act="cookStep" data-v="-1">${ico("left",18)}Précédent</button>`:`<span></span>`}
      ${i<0 ? `<button class="btn" data-act="cookStep" data-v="1">${n?"Commencer":"Voir les étapes"}${ico("right",18)}</button>` : last ? `<button class="btn" data-act="cookDone">${ico("check",18)}Terminé</button>` : `<button class="btn" data-act="cookStep" data-v="1">Suivant${ico("right",18)}</button>`}</div>`;
}
function timersHtml(){
  if(!timers.length) return "";
  return `<div class="tm-list">${timers.map(t=>{ const left = Math.max(0, Math.round((t.end - Date.now())/1000)); const done = left===0; return `<div class="tm ${done?"done":""}">${ico("clock",16)}<b>${done?"Terminé !":`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`}</b><span>${esc(t.label)}</span><button data-act="stopTimer" data-id="${t.id}" aria-label="Arrêter">${ico("x",16)}</button></div>`; }).join("")}</div>`;
}
let tmTick = null, audioCtx = null;
function startTimer(min, label){
  askNotif();
  try{ audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume?.(); }catch(e){}
  timers.push({id:uid(), end: Date.now() + min*60000, label: `${label} · ${fmtTime(min)}`, rang:false});
  if(!tmTick) tmTick = setInterval(tickTimers, 1000);
  tickTimers(); toast(`Minuteur lancé : ${fmtTime(min)}`);
}
function tickTimers(){
  timers.forEach(t=>{ if(!t.rang && Date.now() >= t.end){ t.rang = true; ring(); toast(`⏰ ${t.label} : terminé !`); notify("⏰ Minuteur terminé", t.label); if(voice) speak("Minuteur terminé"); } });
  const box = $("#ckTimers"); if(box) box.innerHTML = timersHtml();
  let g = $("#gTimers");
  if(!$("#cook") && timers.length){ if(!g){ g = document.createElement("div"); g.id = "gTimers"; document.body.appendChild(g); } g.innerHTML = timersHtml(); }
  else g?.remove();
  if(!timers.length){ clearInterval(tmTick); tmTick = null; }
}
function ring(){
  try{ navigator.vibrate?.([400,150,400,150,400]); }catch(e){}
  try{
    const a = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, .45, .9].forEach(t0=>{ const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination);
      g.gain.setValueAtTime(.0001, a.currentTime+t0); g.gain.exponentialRampToValueAtTime(.3, a.currentTime+t0+.02); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime+t0+.35);
      o.start(a.currentTime+t0); o.stop(a.currentTime+t0+.4); });
  }catch(e){}
}

/* ================= Mains libres (voix) ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let voice = null;
function speak(t){ try{ speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; speechSynthesis.speak(u); }catch(e){} }
function currentStepText(){ if(!cookCtx) return ""; const r = getRecipe(cookCtx.id); const st = splitSteps(r.notes); return cookCtx.step < 0 ? "Sors les ingrédients." : `Étape ${cookCtx.step+1}. ${st[cookCtx.step]||""}`; }
function toggleVoice(){
  if(voice){ voice.on = false; try{ voice.rec.stop(); }catch(e){} voice = null; drawCook(); toast("Mains libres désactivé"); return; }
  if(!SR){ toast("La commande vocale n'est pas disponible sur ce navigateur"); return; }
  const rec = new SR(); rec.lang = "fr-FR"; rec.continuous = true; rec.interimResults = false;
  voice = {rec, on:true};
  rec.onresult = ev=>{
    const t = flat(ev.results[ev.results.length-1][0].transcript);
    const click = sel => document.querySelector(`#cook ${sel}`)?.click();
    if(/suivant|apres|ensuite|next/.test(t)) click('[data-act=cookStep][data-v="1"]') || click('[data-act=cookDone]');
    else if(/precedent|retour|avant/.test(t)) click('[data-act=cookStep][data-v="-1"]');
    else if(/repete|relis|lis|redis/.test(t)) speak(currentStepText());
    else if(/minuteur|minute|chrono/.test(t)){ const m = t.match(/(\d+)\s*(heure|h)?/); if(m){ const n = m[2] ? (+m[1])*60 : +m[1]; startTimer(n, "À la voix"); speak(`Minuteur de ${fmtTime(n)} lancé`); } }
    else if(/termine|fini/.test(t)) click('[data-act=cookDone]');
    else if(/stop|arrete/.test(t)) toggleVoice();
  };
  rec.onend = ()=>{ if(voice && voice.on && cookCtx){ try{ rec.start(); }catch(e){} } };
  rec.onerror = e=>{ if(e.error==="not-allowed"){ toast("Autorise le micro pour utiliser les mains libres"); voice = null; drawCook(); } };
  try{ rec.start(); }catch(e){}
  drawCook(); speak("Mains libres activé. Dis suivant, précédent, répète, ou minuteur 10 minutes.");
}

/* ================= Notification de fin de minuteur ================= */
function askNotif(){ try{ if("Notification" in window && Notification.permission === "default") Notification.requestPermission(); }catch(e){} }
function notify(title, body){
  try{
    if(!("Notification" in window) || Notification.permission !== "granted") return;
    navigator.serviceWorker?.getRegistration().then(reg=>{ if(reg) reg.showNotification(title, {body, icon:"icon-192.png", badge:"icon-192.png", vibrate:[400,150,400], tag:"minuteur", renotify:true}); else new Notification(title, {body}); }).catch(()=>{ new Notification(title, {body}); });
  }catch(e){}
}
