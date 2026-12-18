// Mes recettes & ma semaine — Compte Google/e-mail et synchronisation Firebase (partage du carnet à deux, lecture seule).
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Compte & synchronisation (Firebase) ================= */
const FB_CFG = {
  apiKey: "AIzaSyA1bBg4P9or4zp8FTpa-bJyDzBSsCRErDo",
  authDomain: "recettes-fb2aa.firebaseapp.com",
  projectId: "recettes-fb2aa",
  storageBucket: "recettes-fb2aa.firebasestorage.app",
  messagingSenderId: "105652604828",
  appId: "1:105652604828:web:280df515519dac8d8e0259"
};
const FBV = "13.4.0";
const FLAG = "mes-recettes-cloud", SYNC_KEY = "mes-recettes-sync", JOIN_KEY = "mes-recettes-join";
let fb = null, fbLoading = null;
const cloud = {user:null, hid:null, status:"off", members:[], unsub:null, ready:false};
const clone = x => JSON.parse(JSON.stringify(x ?? null));
const same = (a,b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
let base = (()=>{ try{ return JSON.parse(localStorage.getItem(SYNC_KEY)); }catch(e){ return null; } })();
function setBase(b){ base = b; try{ localStorage.setItem(SYNC_KEY, JSON.stringify(b)); }catch(e){} }
const pendingJoin = () => { try{ return localStorage.getItem(JOIN_KEY); }catch(e){ return null; } };
const setPendingJoin = v => { try{ v ? localStorage.setItem(JOIN_KEY, v) : localStorage.removeItem(JOIN_KEY); }catch(e){} };
const wasSignedIn = () => { try{ return localStorage.getItem(FLAG)==="1"; }catch(e){ return false; } };

// Lien d'invitation : ?join=IDENTIFIANT
try{
  const j = new URLSearchParams(location.search).get("join");
  if(j && /^[A-Za-z0-9]{10,40}$/.test(j)){ setPendingJoin(j); history.replaceState(null, "", location.pathname); }
}catch(e){}

function toRemote(s){
  return clone({recipes:Object.fromEntries(s.recipes.map(r=>[r.id,r])), weeks:s.weeks, pantry:s.pantry, rayonFix:s.rayonFix, lastPers:s.lastPers, slotsOn:s.slotsOn||{}, trash:s.trash||{}, stock:s.stock||[], rayonOrder:s.rayonOrder||[], prices:s.prices||{}, avoid:s.avoid||[], recurring:s.recurring||[], templates:s.templates||[]});
}
const cleanIds = o => Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>/^[a-z0-9]{4,40}$/i.test(k) && v && typeof v==="object" && v.id===k));
const shapeOf = d => clone({recipes:cleanIds(d.recipes), weeks:d.weeks||{}, pantry:d.pantry||[], rayonFix:d.rayonFix||{}, lastPers:d.lastPers||{}, slotsOn:d.slotsOn||{}, trash:cleanIds(d.trash), stock:Array.isArray(d.stock)?d.stock:[], rayonOrder:Array.isArray(d.rayonOrder)?d.rayonOrder:[], prices:d.prices||{}, avoid:Array.isArray(d.avoid)?d.avoid:[], recurring:Array.isArray(d.recurring)?d.recurring:[], templates:Array.isArray(d.templates)?d.templates:[]});

function loadFb(){
  if(fb) return Promise.resolve(fb);
  return fbLoading ||= Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-firestore.js`)
  ]).then(([app, A, F])=>{
    const a = app.initializeApp(FB_CFG);
    let db;
    try{ db = F.initializeFirestore(a, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})}); }
    catch(e){ db = F.getFirestore(a); }
    fb = {A, F, auth:A.getAuth(a), db};
    A.getRedirectResult(fb.auth).catch(e=>{ console.error("redirect", e.code, e.message); if(e.code && e.code!=="auth/no-auth-event") toast("Connexion impossible ("+e.code+")"); });
    A.onAuthStateChanged(fb.auth, u=>onUser(u).catch(e=>{ console.error(e); cloud.status="error"; refreshCloudUI(); }));
    return fb;
  }).catch(e=>{ fbLoading = null; cloud.status = "offline"; refreshCloudUI(); throw e; });
}

async function signIn(){
  try{ await loadFb(); }catch(e){ toast("Pas de connexion internet"); return; }
  const p = new fb.A.GoogleAuthProvider();
  p.setCustomParameters({prompt:"select_account"});
  try{ await fb.A.signInWithPopup(fb.auth, p); }
  catch(e){
    if(["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/web-storage-unsupported"].includes(e.code)){ try{ localStorage.setItem(FLAG,"1"); }catch(_){} await fb.A.signInWithRedirect(fb.auth, p); }
    else if(!["auth/popup-closed-by-user","auth/cancelled-popup-request"].includes(e.code)) toast("Connexion impossible, réessaie");
  }
}
async function signOutCloud(){
  cloud.unsub?.(); cloud.unsub = null;
  try{ localStorage.removeItem(FLAG); }catch(e){}
  setBase(null);
  if(fb) await fb.A.signOut(fb.auth);
}

async function onUser(u){
  cloud.user = u; cloud.ready = true;
  if(!u){ cloud.unsub?.(); cloud.unsub=null; cloud.hid=null; cloud.status="off"; refreshCloudUI(); return; }
  try{ localStorage.setItem(FLAG,"1"); }catch(e){}
  cloud.status = "sync"; refreshCloudUI();
  const {F, db} = fb;
  const uref = F.doc(db, "users", u.uid);
  const us = await F.getDoc(uref);
  let hid = us.data()?.hid || null;
  if(!hid && us.metadata.fromCache){ cloud.status = "offline"; refreshCloudUI(); return; }   // on réessaiera en ligne
  const join = pendingJoin();
  if(join && join !== hid){
    const ref = F.doc(db, "households", join);
    let ok = false;
    try{ await F.updateDoc(ref, {members: F.arrayUnion(u.uid)}); ok = true; }
    catch(e){ try{ ok = (await F.getDoc(ref)).exists(); }catch(_){} }   // déjà membre : la lecture passe
    if(ok){ hid = join; await F.setDoc(uref, {hid}); setBase(null); toast("Carnet partagé rejoint"); }
    else toast("Ce lien d'invitation ne marche pas");
    setPendingJoin(null);
  }
  if(!hid){
    const ref = F.doc(F.collection(db, "households"));
    const data = toRemote(state);
    await F.setDoc(ref, {members:[u.uid], ...data, updatedAt:F.serverTimestamp()});
    hid = ref.id; await F.setDoc(uref, {hid});
    setBase({hid, data});
  }
  if(base && base.hid !== hid) setBase(null);
  cloud.hid = hid;
  cloud.unsub?.();
  cloud.unsub = F.onSnapshot(F.doc(db, "households", hid), snap=>{
    if(!snap.exists() || snap.metadata.hasPendingWrites) return;
    const d = snap.data();
    cloud.members = d.members || [];
    applyRemote(shapeOf(d));
    fetchMissingPhotos(); uploadPhotos();
    cloud.status = navigator.onLine ? "ok" : "offline";
    refreshCloudUI();
  }, err=>{ console.error(err); cloud.status = "error"; refreshCloudUI(); });
}

// Fusionne ce qui vient du serveur avec les changements locaux pas encore envoyés
function applyRemote(remote){
  const local = toRemote(state);
  const first = !(base && base.hid === cloud.hid);
  const b = first ? null : base.data;
  const merged = clone(remote);
  for(const m of ["recipes","weeks","trash"]){
    const ids = new Set([...Object.keys(local[m]||{}), ...Object.keys(b ? b[m]||{} : {})]);
    for(const id of ids){
      const l = local[m]?.[id], bb = b ? b[m]?.[id] : undefined;
      if(same(l, bb)) continue;                       // pas de changement local
      if(l === undefined){ if(b) delete merged[m][id]; continue; }
      if(first && m==="weeks" && merged.weeks[id]){   // première synchro : on additionne les deux plannings
        const r = merged.weeks[id];
        const ex = [...(r.extras||[])]; (l.extras||[]).forEach(x=>{ if(!ex.some(y=>y.id===x.id)) ex.push(x); });
        merged.weeks[id] = {plan:{...r.plan, ...l.plan}, checked:{...r.checked, ...l.checked}, extras:ex};
      } else merged[m][id] = l;
    }
  }
  if(first){
    merged.pantry = [...new Set([...(remote.pantry||[]), ...(local.pantry||[])])];
    merged.rayonFix = {...remote.rayonFix, ...local.rayonFix};
    merged.lastPers = {...remote.lastPers, ...local.lastPers};
    merged.slotsOn = {...remote.slotsOn, ...local.slotsOn};
    merged.stock = [...(remote.stock||[]), ...(local.stock||[]).filter(x=>!(remote.stock||[]).some(y=>y.id===x.id))];
    merged.prices = {...remote.prices, ...local.prices};
    merged.avoid = [...new Set([...(remote.avoid||[]), ...(local.avoid||[])])];
    merged.rayonOrder = (local.rayonOrder||[]).length ? local.rayonOrder : (remote.rayonOrder||[]);
    const byId = (a,b) => [...(a||[]), ...(b||[]).filter(x=>!(a||[]).some(y=>y.id===x.id))];
    merged.recurring = byId(remote.recurring, local.recurring); merged.templates = byId(remote.templates, local.templates);
  } else {
    for(const k of ["pantry","rayonFix","lastPers","slotsOn","stock","rayonOrder","prices","avoid","recurring","templates","persDef"]) if(!same(local[k], b[k])) merged[k] = local[k];
  }
  setBase({hid:cloud.hid, data:remote});
  if(!same(merged, local)){
    state.recipes = Object.values(merged.recipes).sort((a,b)=>a.name.localeCompare(b.name,"fr"));
    state.weeks = merged.weeks; state.pantry = merged.pantry; state.rayonFix = merged.rayonFix; state.lastPers = merged.lastPers; state.slotsOn = merged.slotsOn || {};
    state.trash = merged.trash || {}; state.stock = merged.stock || []; state.rayonOrder = merged.rayonOrder || []; state.prices = merged.prices || {}; state.avoid = merged.avoid || []; state.recurring = merged.recurring || []; state.templates = merged.templates || [];
    saveLocal();
    if(!document.activeElement?.matches?.("input, textarea, select")) render();
  }
  if(!same(merged, remote)) schedulePush();
}

let pushTimer = null, pushing = false, pushAgain = false;
function schedulePush(){ if(!cloud.hid) return; clearTimeout(pushTimer); pushTimer = setTimeout(push, 700); }
async function push(){
  if(!cloud.hid || !fb || !base || base.hid !== cloud.hid) return;
  if(pushing){ pushAgain = true; return; }
  const local = toRemote(state), b = base.data, F = fb.F, up = {};
  for(const m of ["recipes","weeks","trash"]){
    const ids = new Set([...Object.keys(local[m]||{}), ...Object.keys(b[m]||{})]);
    for(const id of ids) if(!same(local[m][id], b[m]?.[id])) up[`${m}.${id}`] = local[m][id] === undefined ? F.deleteField() : local[m][id];
  }
  for(const k of ["pantry","rayonFix","lastPers","slotsOn","stock","rayonOrder","prices","avoid","recurring","templates","persDef"]) if(!same(local[k], b[k])) up[k] = local[k];
  if(!Object.keys(up).length) return;
  up.updatedAt = F.serverTimestamp();
  pushing = true; cloud.status = navigator.onLine ? "sync" : "offline"; refreshCloudUI();
  try{ await F.updateDoc(F.doc(fb.db, "households", cloud.hid), up); setBase({hid:cloud.hid, data:local}); cloud.status = "ok"; }
  catch(e){ console.error(e); cloud.status = "error"; }
  finally{ pushing = false; refreshCloudUI(); if(pushAgain){ pushAgain = false; schedulePush(); } }
}
addEventListener("online", ()=>{ if(cloud.user && !cloud.hid){ onUser(cloud.user).catch(()=>{}); return; } if(cloud.hid){ cloud.status="sync"; refreshCloudUI(); schedulePush(); } });
addEventListener("offline", ()=>{ if(cloud.hid){ cloud.status="offline"; refreshCloudUI(); } });

const STATUS = {
  ok:["Synchronisé","var(--herb)"], sync:["Synchronisation…","#c98a06"], offline:["Hors ligne : ce sera envoyé au retour du réseau","#c98a06"],
  error:["Problème de synchronisation, réessaie plus tard","#b8321c"], off:["Non connecté","var(--muted)"]
};
const inviteLink = () => `${location.origin}${location.pathname}?join=${cloud.hid}`;
function accountHtml(){
  if(!cloud.user){
    return `<div style="font-weight:700;font-size:16px">Compte</div><p class="muted" style="font-size:14px;margin:6px 0 12px">Connecte-toi avec Google : tes recettes sont sauvegardées en ligne, tu les retrouves sur tous tes appareils et tu peux partager le carnet avec quelqu'un.</p>
      <button class="btn" style="width:100%" data-act="signIn">${ico("user",18)}Se connecter avec Google</button>
      <p class="muted" style="font-size:13px;text-align:center;margin:12px 0 8px">ou recevoir un lien de connexion par e-mail</p>
      <div class="addbar" style="margin:0"><label class="search" style="margin:0;box-shadow:inset 0 0 0 1.5px var(--line)"><input id="emailInput" type="email" placeholder="ton@email.fr" autocomplete="email"></label><button class="btn ghost" data-act="emailLink">Envoyer</button></div>`;
  }
  const [txt, col] = STATUS[cloud.status] || STATUS.ok;
  const n = cloud.members.length;
  return `<div style="font-weight:700;font-size:16px">Compte</div>
    <p style="font-size:14px;margin:6px 0 2px">Connecté : <b>${esc(cloud.user.email || cloud.user.displayName || "")}</b></p>
    <p style="font-size:14px;margin:0 0 12px;color:${col};font-weight:600">● ${txt}</p>
    <p class="muted" style="font-size:14px;margin:0 0 8px">${n>1 ? `Carnet partagé entre ${n} personnes.` : "Pour partager ce carnet (recettes, planning et courses), envoie ce lien à l'autre personne :"}</p>
    <div class="two"><button class="btn" data-act="invite">${ico("share",18)}Inviter</button><button class="btn ghost" data-act="signOut">Se déconnecter</button></div>`;
}
function refreshCloudUI(){
  const box = $("#accountBox"); if(box) box.innerHTML = accountHtml();
  const typing = document.activeElement?.matches?.("input, textarea, select");
  if(!typing && !$("#overlay") && (tab==="semaine" || tab==="compte")) render();
  else { const n = document.querySelector('[data-tab="compte"] .ti'); if(n){ n.querySelector(".sdot")?.remove(); if(cloud.user) n.insertAdjacentHTML("beforeend", `<i class="sdot" style="background:${(STATUS[cloud.status]||STATUS.ok)[1]}"></i>`); } }
}
async function invite(){
  const link = inviteLink();
  const text = `Rejoins mon carnet de recettes : ${link}`;
  try{ if(navigator.share){ await navigator.share({title:"Mes recettes", text, url:link}); return; } }catch(e){ if(e && e.name==="AbortError") return; }
  try{ await navigator.clipboard.writeText(link); toast("Lien d'invitation copié"); }
  catch(e){ openModal({title:"Lien d'invitation", body:`<p class="muted" style="font-size:14px">Copie ce lien et envoie-le :</p><textarea class="inp" style="min-height:90px">${esc(link)}</textarea>`}); }
}

const EMAIL_LINK = /[?&](emaillink=1|oobCode=)/.test(location.search);
// (la connexion automatique au démarrage est lancée dans app.js)

/* ================= Carnet en lecture seule ================= */
const SHARE_KEY = "mes-recettes-share";
const myShareId = () => { try{ return localStorage.getItem(SHARE_KEY); }catch(e){ return null; } };
async function publishShare(){
  if(!cloud.user || !fb){ toast("Connecte-toi d'abord"); return; }
  let sid = myShareId(); if(!sid){ sid = Array.from(crypto.getRandomValues(new Uint8Array(15)), b=>"abcdefghijkmnpqrstuvwxyz23456789"[b%32]).join(""); }
  const recipes = state.recipes.map(r=>({name:r.name, cat:r.cat, portions:r.portions, prep:r.prep||0, cook:r.cook||0, tags:r.tags||[], ingredients:r.ingredients, notes:r.notes||""}));
  try{
    await fb.F.setDoc(fb.F.doc(fb.db, "shared", sid), {owner:cloud.user.uid, name:(cloud.user.displayName||"").split(" ")[0] || "Mon carnet", recipes, updatedAt:fb.F.serverTimestamp()});
    try{ localStorage.setItem(SHARE_KEY, sid); }catch(e){}
    const link = `${location.origin}${location.pathname}?carnet=${sid}`;
    try{ if(navigator.share){ await navigator.share({title:"Mes recettes", text:"Voici mon carnet de recettes :", url:link}); } else { await navigator.clipboard.writeText(link); toast("Lien copié"); } }catch(e){}
    render(); toast(`Carnet partagé (${plural(recipes.length,"recette","recettes")})`);
  }catch(e){ console.error(e); toast("Partage impossible pour le moment"); }
}
async function stopShare(){
  const sid = myShareId(); if(!sid || !fb) return;
  try{ await fb.F.deleteDoc(fb.F.doc(fb.db, "shared", sid)); localStorage.removeItem(SHARE_KEY); render(); toast("Partage arrêté : le lien ne marche plus"); }catch(e){ toast("Impossible d'arrêter le partage"); }
}
let viewer = null;
async function openViewer(sid){
  layerOpen();
  document.body.insertAdjacentHTML("beforeend", `<div id="viewer"><div class="ck-top"><button class="xbtn" data-act="closeViewer" aria-label="Fermer">${ico("x")}</button><b>Carnet partagé</b><span></span></div><div class="vw-body"><div class="empty">Chargement…</div></div></div>`);
  document.body.style.overflow = "hidden";
  try{
    await loadFb();
    const snap = await fb.F.getDoc(fb.F.doc(fb.db, "shared", sid));
    if(!snap.exists()) throw 0;
    viewer = {sid, data:snap.data(), q:""}; drawViewer();
  }catch(e){ $("#viewer .vw-body").innerHTML = `<div class="empty"><b>Ce carnet n'est plus partagé.</b><br>Le lien a peut-être été arrêté.</div>`; }
}
function drawViewer(){
  const el = $("#viewer"); if(!el || !viewer) return;
  const q = norm(viewer.q);
  const list = (viewer.data.recipes||[]).filter(r=>!q || norm(r.name).includes(q) || r.ingredients.some(i=>norm(i.n).includes(q))).sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  el.querySelector(".ck-top b").textContent = `Le carnet de ${viewer.data.name || "quelqu'un"}`;
  el.querySelector(".vw-body").innerHTML = `<p class="muted" style="font-size:14px">Tu peux consulter ces recettes et ajouter celles qui te plaisent à ton propre carnet.</p>
    <label class="search">${ico("search")}<input id="vwSearch" placeholder="Chercher…" value="${esc(viewer.q)}" autocomplete="off"></label>
    <div class="plist">${list.map(r=>{ const i = viewer.data.recipes.indexOf(r); return `<div class="pack" style="${catStyle(r.cat)}"><span class="ic">${ico((CATS[r.cat]||CATS.Autre).icon,20)}</span><button class="bd" data-act="vwOpen" data-i="${i}" style="text-align:left"><b>${esc(r.name)}</b><small>${esc(r.cat)} · ${r.portions} pers.${totalTime(r)?` · ${fmtTime(totalTime(r))}`:""}</small></button><button class="btn sm" data-act="vwAdd" data-i="${i}">+ Ajouter</button></div>`; }).join("")}</div>`;
}
function vwOpen(i){
  const r = viewer.data.recipes[i]; if(!r) return;
  openModal({title:esc(r.name), icon:(CATS[r.cat]||CATS.Autre).icon, style:catStyle(r.cat), body:`<p class="muted" style="font-size:14px">Pour ${r.portions} pers.${r.prep?` · Prépa ${fmtTime(+r.prep)}`:""}${r.cook?` · Cuisson ${fmtTime(+r.cook)}`:""}</p>
    <div class="panel"><ul class="ings">${r.ingredients.filter(g=>g.n).map(g=>{ const q=num(g.q); return `<li><span class="q">${q!==null?fmtQty(q,g.u||""):"—"}</span><span>${esc(g.n)}</span></li>`; }).join("")}</ul></div>
    ${r.notes?`<label class="lbl">Étapes</label><div class="panel" style="white-space:pre-wrap">${esc(r.notes)}</div>`:""}`,
    foot:`<button class="btn ghost" data-act="close">Fermer</button><button class="btn" data-act="vwAdd" data-i="${i}">+ Ajouter à mon carnet</button>`});
}
function vwAdd(i){
  const r = viewer.data.recipes[i]; if(!r) return;
  if(state.recipes.some(x=>norm(x.name)===norm(r.name))){ toast("Tu as déjà une recette avec ce nom"); return; }
  const c = {id:uid(), createdAt:Date.now(), name:String(r.name).slice(0,120), cat:CATS[r.cat]?r.cat:"Autre", portions:+r.portions||4, notes:String(r.notes||""), ingredients:(r.ingredients||[]).map(g=>({q:num(g.q), u:UNITS.includes(g.u)?g.u:"", n:String(g.n||"")})), ...(+r.prep?{prep:+r.prep}:{}), ...(+r.cook?{cook:+r.cook}:{}), ...((r.tags||[]).length?{tags:r.tags.map(String)}:{})};
  state.recipes.push(c); save(); closeModal(); toast(`« ${c.name} » ajoutée à ton carnet`);
}
function closeViewer(fromPop){ if(!fromPop && $("#viewer")) layerClose(); $("#viewer")?.remove(); viewer = null; document.body.style.overflow = ""; render(); }

/* ================= Connexion par e-mail ================= */
const EMAIL_KEY = "mes-recettes-email";
async function sendEmailLink(){
  const email = ($("#emailInput")?.value || "").trim();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast("Adresse e-mail invalide"); return; }
  try{ await loadFb(); }catch(e){ toast("Pas de connexion internet"); return; }
  try{
    await fb.A.sendSignInLinkToEmail(fb.auth, email, {url: `${location.origin}${location.pathname}?emaillink=1`, handleCodeInApp:true});
    try{ localStorage.setItem(EMAIL_KEY, email); }catch(e){}
    openModal({title:"Regarde tes e-mails", icon:"user", body:`<p>Un lien de connexion vient d'être envoyé à <b>${esc(email)}</b>. Ouvre-le <b>sur ce téléphone</b> pour te connecter.</p><p class="muted" style="font-size:14px">Pense à regarder dans les indésirables.</p>`, foot:`<button class="btn" data-act="close">OK</button>`});
  }catch(e){ console.error(e); toast("Envoi impossible ("+(e.code||"erreur")+")"); }
}
async function finishEmailLink(){
  if(!fb || !fb.A.isSignInWithEmailLink(fb.auth, location.href)) return;
  let email = null; try{ email = localStorage.getItem(EMAIL_KEY); }catch(e){}
  if(!email){
    openModal({title:"Confirme ton e-mail", icon:"user", body:`<p class="muted" style="font-size:14px">Le lien a été ouvert sur un autre appareil ou navigateur : retape ton adresse pour finir la connexion.</p><input class="inp" id="emailConfirm" type="email" autocomplete="email">`,
      foot:`<button class="btn" data-act="emailConfirm">Se connecter</button>`});
    return;
  }
  try{ await fb.A.signInWithEmailLink(fb.auth, email, location.href); localStorage.removeItem(EMAIL_KEY); toast("Connecté"); }
  catch(e){ toast("Ce lien a expiré : redemande-en un"); }
  history.replaceState(null, "", location.pathname);
}
