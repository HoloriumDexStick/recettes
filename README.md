# Mes recettes & ma semaine

Carnet de recettes, planning de la semaine (matin, midi, soir, pâtisserie, goûter en option) et liste de courses qui se remplit toute seule.
Appli web installable sur téléphone (PWA), qui marche aussi sans réseau. En ligne : https://holoriumdexstick.github.io/recettes/

## Comment c'est construit

Pas d'outil de compilation : ce sont de simples fichiers HTML, CSS et JavaScript servis tels quels par GitHub Pages.
Pour modifier l'appli, on modifie un fichier puis on le pousse sur la branche `main`.

```
index.html            la page : en-tête, zones vides remplies par le JavaScript, liste des scripts
css/app.css           tous les styles (clair, sombre, téléphone, ordi, impression)
js/                   le code, découpé par thème (chargé dans cet ordre)
  base.js             icônes, constantes (repas, catégories, unités, rayons), lecture/écriture des données, utilitaires
  recettes-depart.js  les packs de recettes proposés au premier lancement
  vues.js             affichage des 4 onglets : Semaine, Recettes, Courses (dont le calcul de la liste)
  fenetres.js         les fenêtres : choisir un plat, voir/modifier une recette, idées de repas…
  semaine.js          outils du planning : personnes par défaut, rappels, glisser-déposer, historique,
                      agenda (.ics), semaines types, préparation, équilibre, notes, impression
  recettes.js         outils des recettes : photos, import (lien, texte collé, photo), saisons, avis,
                      corbeille, partage, livre PDF, remplacements d'ingrédients
  courses.js          outils des courses : rayons, frigo/congélo/placard, budget, mode magasin,
                      dictée, péremption, code-barres, achats réguliers
  cuisine.js          mode cuisine pas à pas, minuteurs, commande à la voix
  compte.js           compte Google / e-mail et synchronisation Firebase, carnet en lecture seule
  app.js              démarrage, navigation (bouton retour, onglets, raccourcis) et gestion des clics
sw.js                 service worker : copie locale pour marcher hors ligne
manifest.webmanifest  nom, icônes et raccourcis de l'appli installée
worker/               petit relais Cloudflare pour importer une recette depuis un lien
tests/                tests automatiques (voir tests/README.md)
```

Les fichiers de `js/` sont des scripts classiques chargés avec `defer`, dans l'ordre de `index.html`.
Ils partagent les mêmes variables globales : une fonction écrite dans `vues.js` peut être appelée depuis `app.js`.
Règle à respecter : le code qui s'exécute **au chargement** (en dehors d'une fonction) ne doit utiliser
que ce qui est défini dans les fichiers précédents. Le démarrage proprement dit se fait à la fin de `app.js`.

### Le principe

- Tout l'état de l'appli est dans une seule variable `state`, enregistrée dans le `localStorage` du navigateur.
- Après chaque changement : on modifie `state`, on appelle `save()` puis `render()`, qui redessine l'onglet affiché.
- Les clics sont gérés à un seul endroit (`app.js`) grâce aux attributs `data-act="…"` des boutons.

### Les données (`state`)

| Clé | Contenu |
|---|---|
| `recipes` | les recettes : nom, catégorie, personnes, temps, ingrédients `{q, u, n}`, étapes (`notes`), tags, saisons, rappel… |
| `weeks` | une entrée par semaine (clé = date du lundi `AAAA-MM-JJ`) : `plan` (`"jour-repas"` → recette et personnes), articles cochés, articles ajoutés, notes |
| `stock` | frigo, congélo, placard (avec dates de péremption) |
| `pantry`, `avoid`, `recurring`, `templates`, `prices`, `rayonOrder`, `rayonFix`, `persDef`… | réglages et listes de l'onglet Compte |

Les photos des plats sont à part, dans IndexedDB (et dans Firestore pour les comptes).
Les semaines de plus d'un an sont supprimées automatiquement.

### Compte et synchronisation (Firebase)

- Projet Firebase `recettes-fb2aa` (offre gratuite). Connexion Google ou lien par e-mail.
- Base Firestore (serveurs à Paris) : un document `households/{id}` par foyer, partagé par ses membres (2 à 5 personnes).
  Les photos sont dans `households/{id}/photos`, et les carnets partagés en lecture seule dans `shared/{id}`.
- Seuls les changements sont envoyés, et les modifications faites à deux en même temps sont fusionnées.
- Les règles de sécurité Firestore (console Firebase) n'autorisent chaque foyer qu'à ses membres.

### Mettre en ligne une modification

1. Modifier les fichiers, puis lancer les tests (`tests/run.sh`).
2. **Changer le numéro `CACHE` dans `sw.js`** (par exemple `recettes-v20` → `recettes-v21`) :
   sinon les téléphones gardent l'ancienne version hors ligne. Si on ajoute un fichier, l'ajouter aussi dans `SHELL`.
3. Changer `APP_VERSION` dans `js/base.js` (affiché en bas de l'onglet Compte).
4. Pousser sur `main` : GitHub Pages publie en une minute environ. L'appli propose alors « Mettre à jour ».

### Relais d'import par lien

`worker/import-recette.js` tourne sur Cloudflare Workers (offre gratuite) : il récupère une page de recette
(Marmiton, 750g, blogs…), lit la recette décrite dans la page (format schema.org) et la renvoie à l'appli.
Il n'accepte que les demandes venant de l'appli.
