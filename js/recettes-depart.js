// Mes recettes & ma semaine — Les packs de recettes de départ proposés au premier lancement.
// Les fichiers sont chargés dans l'ordre de index.html et partagent les mêmes variables.
"use strict";

/* ================= Recettes de départ ================= */
// Format d'un ingrédient : "quantité|unité|nom" (quantité vide = sans quantité)
const R = (name, cat, portions, prep, cook, tags, ings, steps) => ({name, cat, portions, prep, cook, tags, ingredients: ings.map(s=>{ const [q,u,n] = s.split("|"); return {q: q==="" ? null : +q, u, n}; }), notes: steps.map((x,i)=>`${i+1}. ${x}`).join("\n")});
const PACKS = {
  quotidien: {label:"Les classiques du quotidien", icon:"bowl", recipes:[
    R("Spaghetti bolognaise","Plat",4,15,45,["Enfants"],["400|g|Spaghetti","400|g|Bœuf haché","1|pièce|Oignon","1|pièce|Carotte","1|gousse|Ail","400|g|Tomates pelées","2|c. à soupe|Concentré de tomate","2|c. à soupe|Huile d'olive","||Parmesan"],["Émincer l'oignon, l'ail et la carotte, les faire revenir 5 min dans l'huile.","Ajouter le bœuf haché et le faire dorer.","Ajouter les tomates pelées et le concentré, saler, poivrer, laisser mijoter 30 min.","Cuire les spaghetti, servir avec la sauce et du parmesan."]),
    R("Poulet rôti et pommes de terre","Plat",4,15,75,["Invités"],["1|pièce|Poulet entier","800|g|Pommes de terre","4|gousse|Ail","2|c. à soupe|Huile d'olive","1|pincée|Thym"],["Préchauffer le four à 200°C.","Couper les pommes de terre en quartiers, les mélanger avec l'huile, l'ail et le thym.","Poser le poulet au milieu, saler, poivrer.","Enfourner 1 h 15 en arrosant de temps en temps."]),
    R("Hachis parmentier","Plat",4,25,30,["Enfants","Hiver"],["1|kg|Pommes de terre","500|g|Bœuf haché","1|pièce|Oignon","20|cl|Lait","40|g|Beurre","60|g|Gruyère râpé"],["Cuire les pommes de terre 20 min à l'eau salée, les écraser avec le lait et le beurre.","Faire revenir l'oignon puis la viande, saler, poivrer.","Mettre la viande dans un plat, couvrir de purée et de gruyère.","Gratiner 25 min à 200°C."]),
    R("Quiche lorraine","Plat",6,15,35,[],["1|pièce|Pâte brisée","200|g|Lardons","3|pièce|Œufs","20|cl|Crème fraîche","20|cl|Lait","1|pincée|Muscade"],["Préchauffer le four à 180°C et étaler la pâte dans un moule.","Faire dorer les lardons à la poêle.","Battre les œufs avec la crème, le lait et la muscade.","Répartir les lardons, verser l'appareil et cuire 35 min."]),
    R("Croque-monsieur","Plat",4,10,10,["Rapide","Enfants"],["8|tranche|Pain de mie","4|tranche|Jambon","8|tranche|Emmental","20|g|Beurre"],["Beurrer les tranches de pain.","Garnir de jambon et d'emmental, refermer.","Cuire 10 min au four à 200°C ou à la poêle."]),
    R("Riz cantonais","Plat",4,15,15,["Rapide"],["300|g|Riz","3|pièce|Œufs","150|g|Dés de jambon","150|g|Petits pois surgelés","2|c. à soupe|Sauce soja","1|c. à soupe|Huile"],["Cuire le riz et le laisser refroidir.","Faire une omelette fine, la couper en lanières.","Faire sauter le riz avec le jambon et les petits pois 5 min.","Ajouter l'omelette et la sauce soja."]),
    R("Escalopes à la crème et champignons","Plat",4,10,20,["Rapide"],["4|pièce|Escalopes de poulet","250|g|Champignons","20|cl|Crème fraîche","1|pièce|Échalote","1|c. à soupe|Huile"],["Dorer les escalopes 4 min de chaque côté, réserver.","Faire revenir l'échalote et les champignons émincés.","Ajouter la crème, remettre les escalopes et laisser mijoter 10 min."]),
    R("Saumon au four et riz","Plat",4,10,20,["Léger"],["4|pièce|Pavés de saumon","1|pièce|Citron","250|g|Riz","2|c. à soupe|Huile d'olive","||Aneth"],["Préchauffer le four à 200°C.","Poser le saumon dans un plat, arroser d'huile et de citron, saler, poivrer.","Cuire 15 min et servir avec le riz cuit et l'aneth."]),
    R("Chili con carne","Plat",6,15,45,["Batch cooking","Hiver"],["500|g|Bœuf haché","1|pièce|Oignon","1|pièce|Poivron","800|g|Tomates pelées","500|g|Haricots rouges en boîte","2|c. à café|Cumin","1|c. à café|Paprika"],["Faire revenir l'oignon et le poivron.","Ajouter la viande et les épices, faire dorer.","Ajouter tomates et haricots égouttés, mijoter 40 min.","Servir avec du riz."]),
    R("Omelette aux herbes","Plat",2,5,5,["Rapide","Végé","Léger"],["4|pièce|Œufs","1|c. à soupe|Ciboulette","1|c. à soupe|Persil","10|g|Beurre"],["Battre les œufs avec les herbes, saler, poivrer.","Faire fondre le beurre, verser les œufs et cuire 3 à 5 min."])
  ]},
  vege: {label:"Végé", icon:"leaf", recipes:[
    R("Curry de pois chiches","Plat",4,10,25,["Végé","Batch cooking"],["800|g|Pois chiches en boîte","40|cl|Lait de coco","400|g|Tomates pelées","1|pièce|Oignon","2|c. à café|Curry","200|g|Épinards"],["Faire revenir l'oignon avec le curry.","Ajouter pois chiches égouttés, tomates et lait de coco, mijoter 20 min.","Ajouter les épinards à la fin. Servir avec du riz."]),
    R("Dal de lentilles corail","Plat",4,10,25,["Végé","Batch cooking"],["250|g|Lentilles corail","40|cl|Lait de coco","1|pièce|Oignon","1|gousse|Ail","1|c. à café|Curcuma","1|c. à café|Cumin","1|c. à café|Gingembre"],["Faire revenir oignon, ail et épices.","Ajouter les lentilles rincées, le lait de coco et 50 cl d'eau.","Cuire 20 min en remuant. Servir avec du riz ou du pain naan."]),
    R("Risotto aux champignons","Plat",4,10,25,["Végé"],["300|g|Riz arborio","300|g|Champignons","1|pièce|Oignon","1|L|Bouillon de légumes","50|g|Parmesan","30|g|Beurre"],["Faire revenir l'oignon et les champignons.","Ajouter le riz, le nacrer 2 min.","Verser le bouillon louche par louche pendant 18 min en remuant.","Hors du feu, ajouter beurre et parmesan."]),
    R("Shakshuka","Plat",2,10,20,["Végé","Rapide"],["4|pièce|Œufs","400|g|Tomates pelées","1|pièce|Poivron","1|pièce|Oignon","1|c. à café|Cumin","1|c. à café|Paprika"],["Faire revenir oignon et poivron.","Ajouter tomates et épices, mijoter 10 min.","Casser les œufs dans la sauce, couvrir et cuire 6 à 8 min."]),
    R("Lasagnes épinards ricotta","Plat",6,20,40,["Végé","Batch cooking"],["12|pièce|Feuilles de lasagne","500|g|Épinards","250|g|Ricotta","600|g|Coulis de tomate","150|g|Mozzarella","50|g|Parmesan"],["Faire tomber les épinards, les mélanger à la ricotta.","Alterner dans un plat : sauce, lasagnes, épinards-ricotta.","Finir par sauce, mozzarella et parmesan.","Cuire 40 min à 180°C."]),
    R("Velouté de potimarron","Plat",4,15,25,["Végé","Léger","Hiver"],["1|pièce|Potimarron","1|pièce|Oignon","2|pièce|Pommes de terre","1|L|Bouillon de légumes","10|cl|Crème fraîche"],["Couper le potimarron (sans l'éplucher), l'oignon et les pommes de terre.","Cuire 25 min dans le bouillon.","Mixer avec la crème, saler, poivrer."]),
    R("Tarte tomate moutarde","Plat",6,15,35,["Végé","Été"],["1|pièce|Pâte brisée","5|pièce|Tomates","2|c. à soupe|Moutarde","100|g|Comté râpé","1|pincée|Herbes de Provence"],["Préchauffer le four à 200°C, étaler la pâte et la piquer.","Tartiner de moutarde, parsemer de comté.","Couvrir de rondelles de tomates et d'herbes.","Cuire 35 min."]),
    R("Buddha bowl","Plat",2,20,20,["Végé","Léger"],["150|g|Quinoa","400|g|Pois chiches en boîte","1|pièce|Avocat","2|pièce|Carottes","100|g|Chou rouge","2|c. à soupe|Sauce soja","1|c. à soupe|Huile de sésame"],["Cuire le quinoa.","Faire griller les pois chiches à la poêle.","Râper carottes et chou, couper l'avocat.","Assembler dans des bols, arroser de soja et sésame."])
  ]},
  express: {label:"Express (20 min max)", icon:"clock", recipes:[
    R("Pâtes au pesto","Plat",4,5,10,["Rapide","Végé"],["400|g|Pâtes","1|pot|Pesto","50|g|Parmesan","30|g|Pignons de pin"],["Cuire les pâtes.","Mélanger avec le pesto et un peu d'eau de cuisson.","Servir avec parmesan et pignons grillés."]),
    R("Wraps poulet crudités","Plat",4,15,5,["Rapide","Léger"],["8|pièce|Tortillas","2|pièce|Blancs de poulet","1|pièce|Salade","2|pièce|Tomates","4|c. à soupe|Fromage blanc"],["Cuire le poulet en lanières 5 min.","Garnir les tortillas de fromage blanc, salade, tomates et poulet.","Rouler et servir."]),
    R("Nouilles sautées aux légumes","Plat",4,10,10,["Rapide","Végé"],["300|g|Nouilles chinoises","1|pièce|Poivron","2|pièce|Carottes","150|g|Pousses de soja","3|c. à soupe|Sauce soja","1|c. à soupe|Huile"],["Cuire les nouilles.","Faire sauter les légumes émincés 5 min à feu vif.","Ajouter nouilles et sauce soja, mélanger 2 min."]),
    R("Gnocchis poêlés au parmesan","Plat",2,5,10,["Rapide","Végé","Enfants"],["500|g|Gnocchis","30|g|Beurre","40|g|Parmesan","1|gousse|Ail"],["Faire dorer les gnocchis au beurre 8 min.","Ajouter l'ail haché 1 min.","Servir avec le parmesan."]),
    R("Œufs brouillés et toasts","Petit-déj",2,5,5,["Rapide","Végé"],["4|pièce|Œufs","10|cl|Lait","4|tranche|Pain","10|g|Beurre"],["Battre les œufs avec le lait.","Cuire à feu doux en remuant sans cesse.","Servir sur les toasts beurrés."]),
    R("Salade de lentilles","Plat",4,10,20,["Rapide","Léger"],["250|g|Lentilles vertes","1|pièce|Échalote","2|pièce|Carottes","2|c. à soupe|Vinaigre","3|c. à soupe|Huile","1|c. à café|Moutarde"],["Cuire les lentilles 20 min.","Râper les carottes, émincer l'échalote.","Mélanger avec la vinaigrette moutarde."])
  ]},
  saison: {label:"De saison (été et hiver)", icon:"sun", recipes:[
    R("Pot-au-feu","Plat",6,30,180,["Hiver","Invités"],["1500|g|Bœuf pour pot-au-feu","6|pièce|Carottes","3|pièce|Poireaux","3|pièce|Navets","6|pièce|Pommes de terre","1|pièce|Oignon","1|pincée|Bouquet garni"],["Mettre la viande dans l'eau froide, porter à ébullition et écumer.","Ajouter oignon et bouquet garni, cuire 2 h à petit feu.","Ajouter les légumes et cuire encore 1 h."]),
    R("Soupe de légumes d'hiver","Plat",4,20,30,["Hiver","Végé","Batch cooking"],["2|pièce|Poireaux","3|pièce|Carottes","3|pièce|Pommes de terre","1|pièce|Navet","1|L|Bouillon de légumes"],["Éplucher et couper les légumes.","Cuire 30 min dans le bouillon.","Mixer, saler, poivrer."]),
    R("Endives au jambon","Plat",4,15,40,["Hiver","Enfants"],["8|pièce|Endives","8|tranche|Jambon","40|g|Beurre","40|g|Farine","50|cl|Lait","80|g|Gruyère râpé"],["Cuire les endives 15 min à la poêle avec un peu de beurre.","Préparer une béchamel avec beurre, farine et lait.","Rouler chaque endive dans une tranche de jambon, napper de béchamel et de gruyère.","Gratiner 25 min à 200°C."]),
    R("Gratin dauphinois","Plat",6,20,75,["Hiver","Invités"],["1500|g|Pommes de terre","50|cl|Crème fraîche","25|cl|Lait","2|gousse|Ail","1|pincée|Muscade"],["Préchauffer le four à 160°C.","Couper les pommes de terre en fines rondelles.","Les disposer dans un plat frotté à l'ail, couvrir de crème et lait muscadés.","Cuire 1 h 15."]),
    R("Ratatouille","Plat",6,25,45,["Été","Végé","Batch cooking"],["4|pièce|Tomates","2|pièce|Courgettes","1|pièce|Aubergine","1|pièce|Poivron","1|pièce|Oignon","3|c. à soupe|Huile d'olive"],["Couper tous les légumes en dés.","Faire revenir oignon et poivron, puis aubergine et courgettes.","Ajouter les tomates, couvrir et mijoter 40 min."]),
    R("Taboulé","Plat",4,20,0,["Été","Végé","Léger"],["250|g|Semoule","4|pièce|Tomates","1|pièce|Concombre","1|botte|Menthe","1|botte|Persil","2|pièce|Citrons","4|c. à soupe|Huile d'olive"],["Mouiller la semoule avec le jus de citron, l'huile et un peu d'eau.","Couper tomates et concombre en dés, ciseler les herbes.","Mélanger et laisser au frais 1 h."]),
    R("Salade niçoise","Plat",4,20,10,["Été","Léger"],["4|pièce|Tomates","200|g|Haricots verts","4|pièce|Œufs","1|boîte|Thon","100|g|Olives noires","1|pièce|Poivron"],["Cuire les œufs durs 10 min et les haricots verts.","Couper tomates et poivron.","Assembler avec le thon et les olives, assaisonner."]),
    R("Gaspacho","Entrée",4,15,0,["Été","Végé","Léger"],["1|kg|Tomates","1|pièce|Concombre","1|pièce|Poivron","1|gousse|Ail","3|c. à soupe|Huile d'olive","1|c. à soupe|Vinaigre"],["Couper tous les légumes.","Mixer avec l'huile, le vinaigre, sel et poivre.","Servir très frais."])
  ]},
  douceurs: {label:"Douceurs et petits-déj", icon:"cake", recipes:[
    R("Gâteau au chocolat","Pâtisserie",8,15,25,["Gourmand","Invités"],["200|g|Chocolat noir","150|g|Beurre","150|g|Sucre","4|pièce|Œufs","50|g|Farine"],["Préchauffer le four à 180°C.","Faire fondre chocolat et beurre.","Ajouter sucre, œufs puis farine.","Cuire 25 min."]),
    R("Crumble aux pommes","Pâtisserie",6,15,35,["Gourmand","Hiver"],["6|pièce|Pommes","100|g|Farine","80|g|Sucre","80|g|Beurre","1|c. à café|Cannelle"],["Couper les pommes en dés dans un plat, saupoudrer de cannelle.","Sabler farine, sucre et beurre du bout des doigts.","Recouvrir les pommes et cuire 35 min à 180°C."]),
    R("Cookies","Pâtisserie",15,15,12,["Gourmand","Enfants"],["125|g|Beurre","100|g|Sucre","1|pièce|Œufs","200|g|Farine","1|sachet|Levure chimique","150|g|Pépites de chocolat"],["Mélanger beurre mou et sucre, puis l'œuf.","Ajouter farine, levure et pépites.","Former des boules et cuire 12 min à 180°C."]),
    R("Banana bread","Pâtisserie",8,15,50,["Gourmand"],["3|pièce|Bananes","80|g|Beurre","100|g|Sucre","2|pièce|Œufs","220|g|Farine","1|sachet|Levure chimique"],["Écraser les bananes, ajouter beurre fondu, sucre et œufs.","Incorporer farine et levure.","Verser dans un moule à cake et cuire 50 min à 170°C."]),
    R("Pancakes","Petit-déj",4,10,15,["Enfants"],["250|g|Farine","2|pièce|Œufs","30|cl|Lait","30|g|Sucre","1|sachet|Levure chimique","30|g|Beurre"],["Mélanger farine, sucre et levure.","Ajouter œufs, lait et beurre fondu.","Cuire de petites louches 2 min de chaque côté."]),
    R("Porridge","Petit-déj",2,2,5,["Rapide","Léger"],["80|g|Flocons d'avoine","40|cl|Lait","1|pièce|Banane","1|c. à soupe|Miel"],["Cuire les flocons dans le lait 5 min en remuant.","Servir avec la banane en rondelles et le miel."])
  ]}
};
function addPack(key){
  const pack = PACKS[key]; if(!pack) return 0;
  const have = new Set(state.recipes.map(r=>norm(r.name)));
  let n = 0;
  pack.recipes.forEach(r=>{
    if(have.has(norm(r.name))) return;
    const c = JSON.parse(JSON.stringify(r)); c.id = uid(); c.createdAt = Date.now();
    if(!c.prep) delete c.prep; if(!c.cook) delete c.cook; if(!c.tags.length) delete c.tags;
    state.recipes.push(c); n++;
  });
  return n;
}
function openPacks(){
  const have = new Set(state.recipes.map(r=>norm(r.name)));
  const body = `<p class="muted" style="font-size:14px;margin:0 0 12px">Ajoute des recettes toutes prêtes à ton carnet : tu pourras les modifier ou les supprimer ensuite. Les recettes que tu as déjà ne sont pas ajoutées en double.</p>
    <div class="plist">${Object.entries(PACKS).map(([k,p])=>{ const nb = p.recipes.filter(r=>!have.has(norm(r.name))).length; return `<div class="pack"><span class="ic">${ico(p.icon,22)}</span><span class="bd"><b>${p.label}</b><small>${esc(p.recipes.map(r=>r.name).join(", "))}</small></span><button class="btn sm ${nb?"":"ghost"}" data-act="addPack" data-k="${k}" ${nb?"":"disabled"}>${nb?`+ ${nb}`:"Déjà là"}</button></div>`; }).join("")}</div>`;
  openModal({title:"Recettes de départ", icon:"book", style:"--c:var(--tomato)", body});
}
