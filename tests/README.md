# Tests automatiques

Les tests ouvrent l'appli dans un vrai navigateur (Chrome, via Playwright), en taille téléphone et en taille ordi,
et vérifient les parcours importants : onglets, liste de courses, bouton retour, clavier, glisser-déposer
(souris et doigt), personnes par défaut, rappels, historique, remplacements, dictée, lecture d'une photo,
fonctionnement hors ligne et accessibilité (contraste, libellés…) en clair et en sombre.

## Première fois

```
pip install pytest playwright pillow
python -m playwright install chromium
cd tests && npm install
```

`npm install` sert seulement à deux tests (accessibilité et lecture de photo). Sans lui, ces deux tests sont sautés.

## Lancer

```
tests/run.sh                 # tous les tests (environ 1 min 30)
tests/run.sh -k courses      # seulement ceux dont le nom contient « courses »
```

Pour utiliser un Chrome déjà installé : `CHROME=/usr/bin/google-chrome tests/run.sh`.

Chaque test démarre sur une appli vide (comme un premier lancement) et échoue aussi si une erreur JavaScript apparaît.
