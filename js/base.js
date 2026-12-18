// Mes recettes & ma semaine — Base : icônes, constantes (repas, catégories, unités, rayons), chargement/sauvegarde des données, petits utilitaires.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Icônes ================= */
const ICONS = {
  cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  book:'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  cart:'<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.2"/><circle cx="17" cy="20.5" r="1.2"/>',
  set:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  share:'<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  sunrise:'<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 5v4M5 10.5l2 1.5M19 10.5l-2 1.5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  cake:'<path d="M4 21h16v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1.5 3.8 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.5 1.5 3.3 1.5 5.3 0M12 11V7"/><path d="M12 3c.9 1 .9 2 0 2.8-.9-.8-.9-1.8 0-2.8z"/>',
  bowl:'<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5"/>',
  leaf:'<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19 13 11"/>',
  dots:'<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  down:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  up:'<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  fork:'<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 3c-2 2-2.5 5-2.5 8h2.5v10"/>',
  bag:'<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  cookie:'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r="1"/><circle cx="14.5" cy="10" r="1"/><circle cx="10" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>',
  shuffle:'<path d="M3 7h3c4 0 6 10 10 10h5M18 14l3 3-3 3M3 17h3c1.5 0 2.7-1.4 3.7-3M14 8.6C15 7.6 15.7 7 17 7h4M18 4l3 3-3 3"/>',
  swap:'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  chef:'<path d="M7 14a4 4 0 0 1-.6-7.9A5 5 0 0 1 16 5.3 4 4 0 0 1 17 13v7H7z"/><path d="M7 17h10"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  print:'<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/>',
  paste:'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h4"/>',
  play:'<path d="M7 4v16l13-8z"/>',
  sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  repeat:'<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
  fridge:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M5 10h14M8 6v2M8 13v3"/>',
  euro:'<path d="M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9"/>',
  star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  sort:'<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  phone:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18h2"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  home:'<path d="M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M10 20.5V15h4v5.5"/>'
};
const ico = (n, s=20) => `<svg class="i" viewBox="0 0 24 24" style="width:${s}px;height:${s}px" aria-hidden="true">${ICONS[n]||""}</svg>`;

/* ================= Constantes ================= */
const DAYS = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
const ALL_SLOTS = [
  {k:"matin", label:"Matin", icon:"sunrise", cat:"Petit-déj", c:"#c98a06", def:true},
  {k:"midi", label:"Midi", icon:"sun", cat:"Plat", c:"#e0482e", def:true},
  {k:"gouter", label:"Goûter", icon:"cookie", cat:"Pâtisserie", c:"#8a5a2b", def:false},
  {k:"soir", label:"Soir", icon:"moon", cat:"Plat", c:"#3e4fa3", def:true},
  {k:"patisserie", label:"Pâtisserie", icon:"cake", cat:"Pâtisserie", c:"#bf3f7a", def:true}
];
// Les repas affichés (réglables dans Compte)
let SLOTS = ALL_SLOTS;
const slotOn = s => (state.slotsOn && s.k in state.slotsOn) ? state.slotsOn[s.k] : s.def;
function refreshSlots(){ SLOTS = ALL_SLOTS.filter(slotOn); if(!SLOTS.length) SLOTS = [ALL_SLOTS[1]]; }
const slotByKey = k => ALL_SLOTS.find(x=>x.k===k);
const slotIdx = k => ALL_SLOTS.findIndex(x=>x.k===k);
const SPECIALS = {
  resto:{label:"Resto", icon:"fork"}, amis:{label:"Chez des amis", icon:"home"},
  dehors:{label:"Repas dehors", icon:"bag"}, rien:{label:"Pas de repas", icon:"x"}
};
// Ce qu'il y a dans une case : une recette, ou un repas spécial
function entryOf(e){
  if(!e) return null;
  if(e.sp) return {sp:e.sp, name:(SPECIALS[e.sp]||{}).label || "Repas spécial", icon:(SPECIALS[e.sp]||{}).icon || "dots"};
  const r = getRecipe(e.rid); return r ? {r, name:r.name} : null;
}
const TAGS = ["Rapide","Végé","Batch cooking","Léger","Gourmand","Été","Hiver","Enfants","Invités"];
const CATS = {
  "Petit-déj": {c:"#c98a06", icon:"sunrise"},
  "Entrée": {c:"#2e7d57", icon:"leaf"},
  "Plat": {c:"#e0482e", icon:"bowl"},
  "Pâtisserie": {c:"#bf3f7a", icon:"cake"},
  "Autre": {c:"#7a6c60", icon:"dots"}
};
const CAT_NAMES = Object.keys(CATS);
const UNITS = ["","g","kg","ml","cl","L","pièce","c. à soupe","c. à café","pincée","sachet","boîte","tranche","gousse","botte","pot","verre"];
const APP_VERSION = "2026.12.18b";
const UNIT_PL = {"pincée":"pincées","sachet":"sachets","boîte":"boîtes","tranche":"tranches","gousse":"gousses","botte":"bottes","pot":"pots","verre":"verres"};
const COUNTABLE = new Set(["","pièce","sachet","boîte","tranche","gousse","botte","pot","verre"]);
const KEY = "mes-recettes-v1";
const catStyle = c => `--c:${(CATS[c] || CATS.Autre).c}`;
const slotStyle = s => `--c:${s.c}`;

/* Rayons du supermarché (ordre de test → le plus précis d'abord) */
const RAYONS = [
  ["Crèmerie & frais", ["pate feuilletee","pate brisee","pate sablee","pate a pizza","creme fraiche","lait de coco|Épicerie","bouillon|Épicerie","haricot rouge|Épicerie","pois chiche|Épicerie","tomate pelee|Épicerie","concentre|Épicerie","coulis|Épicerie","pousse de soja","surgele|Surgelés"]],
  ["Fruits & légumes", ["tomate cerise","pomme de terre","patate","tomate","oignon","ail","echalote","carotte","courgette","poivron","salade","laitue","roquette","citron","pomme","banane","poire","fraise","framboise","myrtille","orange","clementine","champignon","epinard","poireau","brocoli","chou","aubergine","concombre","avocat","persil","basilic","coriandre","ciboulette","menthe","aneth","thym","romarin","laurier","gingembre","potiron","courge","butternut","haricot vert","petit poi","radis","mangue","ananas","kiwi","raisin","cerise","peche","abricot","celeri","betterave","navet","endive","artichaut","asperge","fenouil","fruit","legume","herbe"]],
  ["Viandes & poissons", ["poulet","boeuf","porc","veau","agneau","dinde","jambon","lardon","saucisse","chorizo","steak","viande","hache","saumon","thon","cabillaud","colin","poisson","crevette","moule","bacon","canard","escalope","filet mignon","merguez","jambon"]],
  ["Crèmerie & frais", ["lait","beurre","creme","oeuf","fromage","parmesan","mozzarella","gruyere","emmental","comte","yaourt","feta","ricotta","mascarpone","chevre","cheddar","raclette","reblochon","skyr","faisselle"]],
  ["Boulangerie", ["pain","baguette","brioche","wrap","tortilla","burger"]],
  ["Épicerie", ["farine","sucre","sel","poivre","huile","vinaigre","pate","spaghetti","tagliatelle","penne","fusilli","lasagne","nouille","riz","levure","chocolat","cacao","vanille","miel","confiture","moutarde","ketchup","mayonnaise","sauce","bouillon","epice","cumin","curry","paprika","cannelle","muscade","conserve","lentille","pois chiche","semoule","quinoa","boulgour","amande","noisette","noix","cereale","flocon","avoine","cafe","the","maizena","fecule","sirop","biscuit","coulis","concentre","pelee","olive","cornichon","capre","pepite","gelatine","arome","coco"]],
  ["Surgelés", ["surgele","glace"]],
  ["Boissons", ["eau","jus","vin","biere","soda","limonade"]]
];
const RAYON_ORDER = ["Fruits & légumes","Crèmerie & frais","Viandes & poissons","Boulangerie","Épicerie","Surgelés","Boissons","Autres"];

/* ================= Données ================= */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
function seed(){
  const g = (q,u,n)=>({q,u,n});
  return {
    recipes:[
      {id:uid(),name:"Crêpes",cat:"Petit-déj",portions:4,notes:"Laisser reposer la pâte 1h.",ingredients:[g(250,"g","Farine"),g(4,"pièce","Œufs"),g(50,"cl","Lait"),g(2,"c. à soupe","Sucre"),g(50,"g","Beurre")]},
      {id:uid(),name:"Pâtes carbonara",cat:"Plat",portions:4,notes:"",ingredients:[g(400,"g","Spaghetti"),g(200,"g","Lardons"),g(3,"pièce","Œufs"),g(80,"g","Parmesan"),g(null,"","Poivre")]},
      {id:uid(),name:"Gâteau au yaourt",cat:"Pâtisserie",portions:8,notes:"Four à 180°C, 35 min.",ingredients:[g(1,"pot","Yaourt nature"),g(200,"g","Sucre"),g(250,"g","Farine"),g(3,"pièce","Œufs"),g(10,"cl","Huile"),g(1,"sachet","Levure chimique")]}
    ],
    weeks:{}, seenHint:false, lastPers:{}
  };
}

/* Semaines : chaque semaine (clé = date du lundi) a son planning, ses cases cochées et ses ajouts */
const pad = n => String(n).padStart(2,"0");
function mondayOf(date){ const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); d.setDate(d.getDate() - (d.getDay()+6)%7); return d; }
const wkey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
let weekOffset = 0;
function curMonday(){ const m = mondayOf(new Date()); m.setDate(m.getDate() + 7*weekOffset); return m; }
function weekAt(off){ const m = mondayOf(new Date()); m.setDate(m.getDate() + 7*off); return state.weeks[wkey(m)]; }
function W(){ return state.weeks[wkey(curMonday())] ||= {plan:{}, checked:{}, extras:[]}; }
const dayDate = i => { const d = curMonday(); d.setDate(d.getDate()+i); return d; };
const shortDate = d => d.toLocaleDateString("fr-FR", {day:"numeric", month:"short"}).replace(".","");
function weekName(){
  const names = {"-1":"Semaine dernière","0":"Cette semaine","1":"Semaine prochaine"};
  return names[weekOffset] || `Semaine du ${shortDate(curMonday())}`;
}
const weekRange = () => `${dayDate(0).getDate()} – ${shortDate(dayDate(6))}`;

/* Remet d'aplomb des données anciennes ou importées */
function migrate(s){
  s.recipes ||= []; s.weeks ||= {}; s.lastPers ||= {}; s.rayonFix ||= {};
  if(!Array.isArray(s.pantry)) s.pantry = ["sel","poivre"];
  s.slotsOn ||= {}; s.stock ||= []; s.prices ||= {}; s.avoid ||= []; s.trash ||= {}; s.rayonOrder ||= []; s.recurring ||= []; s.templates ||= [];
  s.createdAt ||= Date.now();
  if(s.plan || s.checked || s.extras){
    const k = wkey(mondayOf(new Date()));
    const w = s.weeks[k] ||= {plan:{}, checked:{}, extras:[]};
    Object.assign(w.plan, s.plan||{}); Object.assign(w.checked, s.checked||{}); w.extras = (w.extras||[]).concat(s.extras||[]);
    delete s.plan; delete s.checked; delete s.extras;
  }
  return s;
}
function load(){ try{ const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; }catch(e){ return null; } }
function save(){
  // ménage : semaines vides ou de plus d'un an ; on ne garde que le menu des semaines passées
  const limit = mondayOf(new Date()); limit.setDate(limit.getDate() - 371);
  const past = mondayOf(new Date()); past.setDate(past.getDate() - 14);
  try{ purgeTrash(false); }catch(e){}
  for(const [k,w] of Object.entries(state.weeks)){
    const old = new Date(k+"T12:00:00") < limit;
    if(new Date(k+"T12:00:00") < past && (Object.keys(w.checked||{}).length || (w.extras||[]).length)){ w.checked = {}; w.extras = []; }
    const empty = !Object.keys(w.plan||{}).length && !(w.extras||[]).length;
    if(old || (empty && k!==wkey(curMonday()))) delete state.weeks[k];
  }
  saveLocal();
  try{ if(cloud.hid) schedulePush(); }catch(e){}   // (pas encore prêt au tout premier chargement)
}
function saveLocal(){ try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){} }
let state = null; // rempli au démarrage (voir app.js), une fois tous les fichiers chargés

let tab = "semaine";
let recFilter = {q:"", cat:"Toutes", sort:"az", tag:"", quick:false, season:false};
let didAutoScroll = false;
let slotCtx = null;      // case du planning en cours d'édition
let edit = null;         // recette en cours d'édition

/* ================= Utilitaires ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const getRecipe = id => state.recipes.find(r => r.id === id);
const flat = s => String(s||"").trim().toLowerCase().replace(/œ/g,"oe").replace(/æ/g,"ae").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\s+/g," ");
const norm = s => flat(s).split(" ").map(w=>w.length>3?w.replace(/(s|x)$/,""):w).join(" ");
const num = v => { if(v===null||v===undefined||v==="") return null; const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
const fmtNum = n => String(Math.round(n*100)/100).replace(".", ",");
const todayIdx = () => (new Date().getDay()+6)%7;
const plural = (n, a, b) => n + " " + (n>1 ? b : a);
const isDesk = () => matchMedia("(hover:hover) and (pointer:fine)").matches && !("ontouchstart" in window);
function buzz(){ try{ navigator.vibrate?.(12); }catch(e){} }
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.remove("undo"); t.classList.add("on"); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove("on"),1900); }
const snap = () => JSON.stringify(state);
function toastUndo(msg, before){
  const t = $("#toast"); t.innerHTML = `<span>${esc(msg)}</span><button id="undoBtn">Annuler</button>`; t.classList.add("on","undo");
  clearTimeout(toast._t); toast._t = setTimeout(()=>t.classList.remove("on","undo"), 5000);
  $("#undoBtn").onclick = ()=>{ state = JSON.parse(before); save(); render(); toast("C'est annulé"); };
}
function toBase(u,q){
  if(q===null) return {u, q:null};
  if(u==="kg") return {u:"g", q:q*1000};
  if(u==="cl") return {u:"ml", q:q*10};
  if(u==="L") return {u:"ml", q:q*1000};
  return {u, q};
}
function fmtQty(q,u){
  if(q===null) return "";
  if(u==="g" && q>=1000){ q/=1000; u="kg"; }
  else if(u==="ml" && q>=1000){ q/=1000; u="L"; }
  if(COUNTABLE.has(u)) q = Math.ceil(q - 1e-9);
  if(q>=2 && UNIT_PL[u]) u = UNIT_PL[u];
  return fmtNum(q) + ((u===""||u==="pièce") ? "" : " " + u);
}
function rayonOf(name){
  const n = " " + norm(name) + " ";
  for(const [ray, kws] of RAYONS){
    for(const kw of kws){
      const [k, override] = kw.split("|");
      if(n.includes(" "+norm(k))) return override || ray;
    }
  }
  return "Autres";
}
