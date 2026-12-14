---
name: cartes-mecaniques
description: Crée un court film en boucle, rendu en temps réel avec Three.js (WebGPU), où un lieu réel se lève d'une carte en relief gravée, porté par des mécanismes d'horlogerie en laiton. Diaphragmes et trappes s'ouvrent, des trains d'engrenages qui engrènent vraiment s'entraînent, et les monuments montent de leurs puits puis se déploient (galeries, toits, coupoles). Tout est procédural et vise le photoréalisme (SSGI, SSR, TRAA, profondeur de champ). Fonctionne pour n'importe quelle région, ville, site ou bâtiment emblématique du monde réel. À utiliser quand l'utilisateur demande une carte mécanique, un générique de carte animée, une maquette d'horlogerie d'un lieu, une animation « monument qui sort de la carte », ou tape /cartes-mecaniques.
---

# Cartes mécaniques

Le résultat attendu est un **film en boucle de 30 à 60 s**, lisible dans une page web et capturable en vidéo. Il doit
ressembler à une maquette d'horloger hors de prix, filmée en macro sous une lumière d'atelier :

- une **carte ancienne en relief** (parchemin gravé, mer hachurée, fleuves, routes, écritures latines ou locales,
  cartouche, rose des vents) posée dans un cadre de noyer ;
- des **mécanismes de laiton, de cuivre et d'acier bleui** : couronnes dentées gravées autour de chaque monument, trains
  d'engrenages, diaphragmes, trappes coulissantes, crémaillères, vis ;
- **le lieu se construit** : les ouvertures s'ouvrent, le monument monte de son puits porté par des pignons sur
  crémaillères, puis ses parties se déploient (colonnades qui sortent, toits qui se rabattent, coupoles qui se posent,
  flèches qui s'élèvent). Ensuite tout se range et la boucle se referme sans saut ;
- une caméra **lente et continue**, en survols et en gros plans à faible profondeur de champ.

Seulement des **lieux réels**, documentés. Le style s'inspire des génériques « carte mécanique » en général, sans
reprendre aucun univers de fiction (ni noms, ni blasons, ni lieux inventés d'une franchise, ni musique). Si on demande
un lieu de fiction protégé, propose à la place un lieu réel qui en a l'esprit, et dis-le.

## Le projet

La skill vit dans le dossier `skill/` du dépôt `cartes-mecaniques`, que l'on note `<projet>` ci-dessous. Pour
l'installer : `ln -s <projet>/skill ~/.claude/skills/cartes-mecaniques`. On retrouve alors `<projet>` avec
`dirname "$(readlink ~/.claude/skills/cartes-mecaniques)"`. Dans une session ouverte sur le dépôt, `<projet>` est
simplement le dossier courant.

```
<projet>/
  moteur/engine.js        point d'entrée (import 'cartes') : réexporte THREE et les modules ci-dessous
  moteur/temps.js         interpolations, boucles, hasard déterministe, bruits
  moteur/matieres.js      textures procédurales et matériaux (métaux brossés, marbres, toits, bois, feutre)
  moteur/mecanique.js     engrenages à développante, GearTrain, couronnes gravées, diaphragmes, trappes, puits, crémaillères
  moteur/carte.js         carte en relief, cadre, villes, arbres, remparts
  moteur/architecture.js  colonnades et arcatures déployables, toits, coupoles, pierre à UV métriques, instances
  moteur/rendu.js         WebGPURenderer, lumière, post-production, caméra, boucle
  outils/nouveau.mjs      crée lieux/<nom>/ depuis skill/template/
  outils/capture.mjs      serveur, images fixes, planche contact, vidéo
  lieux/<nom>/            un lieu : index.html + scene.js (+ frames/ non versionné)
  skill/                  cette skill : SKILL.md, references/, template/
```

**La scène de référence** est `lieux/tour-de-pise/scene.js` : la place des Miracles, avec la tour, le baptistère et la
cathédrale. Lis-la avant d'écrire une nouvelle scène ; elle montre chaque technique dans un vrai contexte.

À lire selon le besoin :

- `references/api-moteur.md` : l'API complète, avec les pièges ;
- `references/direction-artistique.md` : le style, la lumière, la caméra et la grammaire des mécanismes ;
- `references/lieux.md` : des idées de lieux, et comment adapter le langage mécanique à chaque type.

## Déroulé

### 1. Choisir le lieu

Si l'utilisateur ne donne pas de lieu, propose-en 4 à 6, variés en type et en continent (voir
`references/lieux.md`), en une ligne chacun, avec ce qui en ferait le spectacle. S'il en donne un, confirme le
**cadrage** :

- **un bâtiment** (une cathédrale, un phare) : la carte couvre la ville et ses environs ;
- **un ensemble** (une place, un monastère, une acropole) : 2 à 4 monuments, chacun dans son puits ;
- **une région** (une vallée, une île, un archipel) : 4 à 8 sites plus petits, reliés par une longue chaîne
  d'engrenages qui parcourt la carte.

Fixe l'époque montrée : aujourd'hui, ou un état historique daté (le Parthénon au V<sup>e</sup> siècle av. J.-C., par exemple).

### 2. Se documenter

Rien de visible ne s'invente. Cherche, et note en tête de `scene.js` (bloc `DOCUMENTATION`), avec les chiffres :

- **chaque monument** : plan (rond, rectangulaire, en croix), dimensions (hauteur, diamètre, longueur), étages et
  ordonnance (nombre d'arcs, de colonnes, de baies), matériaux et couleurs (pierre, brique, marbre à bandes, toits de
  tuiles, de plomb, de cuivre vert-de-grisé, d'ardoise), éléments signature (inclinaison, coupole, flèche, minarets) ;
- **l'implantation** : orientation (nord = −z, est = +x) et positions relatives, avec un plan ou une vue satellite ;
- **la géographie** : côte, fleuves, reliefs, villes voisines et leur direction, toponymes anciens pour les écritures ;
- **les libertés** : échelles comprimées, relief stylisé. Le mécanisme est imaginaire, et on le dit.

Si tu as un outil de recherche web, utilise-le (Wikipédia dans plusieurs langues, sites officiels, relevés
d'architecture). Si tu travailles de mémoire, tiens-t'en à ce dont tu es sûr et préviens l'utilisateur.

### 3. Écrire le synopsis

Dans le bloc `BOUCLE` en tête de `scene.js`, seconde par seconde, sur une durée D de 30 à 60 s :

1. **Ouverture** (0 à 3 s) : survol de la carte fermée, les engrenages au repos.
2. **Levers échelonnés** : chaque monument a sa fenêtre. Ouverture du puits (1 à 1,5 s), montée (3 à 5 s), puis
   déploiement des parties (1 à 3 s). Décale les monuments de 3 à 6 s, pour qu'il se passe toujours quelque chose.
3. **Le clou** : un geste propre au lieu, qui le signe (la tour qui prend son inclinaison, des cloches qui sonnent, un
   phare qui s'allume, une marée qui monte, un pont qui se déploie).
4. **Gros plans** : la caméra passe au ras des mécanismes et des façades.
5. **Rangement** : tout redescend, dans l'ordre inverse ou dans un autre ordre, et la dernière image rejoint la première.

Chaque mouvement mécanique fait tourner le train d'engrenages : `train.set(θ)`, avec θ égal à une somme pondérée des
progressions. Ainsi les roues tournent quand quelque chose bouge, et s'arrêtent quand tout est en place.

### 4. Créer le lieu

```bash
node outils/nouveau.mjs <nom-en-kebab> --titre "Le Mont-Saint-Michel" --sous-titre "la baie à marée haute" \
  --cartouche "Mons Sancti Michaelis" --lieu "Mont-Saint-Michel" --devise "In periculo maris"
```

Ces commandes créent `lieux/<nom>/index.html` et `lieux/<nom>/scene.js`. Le modèle tourne tel quel : un phare et un
entrepôt sur une côte imaginaire. Remplace ensuite ses blocs un à un, dans cet ordre, en vérifiant l'image entre
chaque étape :

1. **Implantation** : positions et rayons (ou emprises) des puits ; la carte fait 20 à 26 unités de large, un monument
   principal 0,8 à 1,6 de haut.
2. **Carte** : `terrain(x, z)` (côte, relief, fleuves, forêts), routes, écritures, villes, arbres, remparts.
3. **Engrenages** : une couronne gravée par monument rond, des satellites et des chaînes (`route`, puis `link` pour
   fermer sur une roue posée). Garde le même module `MOD` partout.
4. **Monuments** : construis-les en groupes que l'animation déplace (montée, déploiement), en utilisant les briques de
   `architecture.js`.
5. **Animation**, puis **lumière et caméra**.

### 5. Se relire en images

```bash
node outils/capture.mjs sheet <nom> --n 12 --w 640 --h 360            # planche contact sur toute la boucle
node outils/capture.mjs stills <nom> --times 8,14.5 --w 1280 --h 720   # instants précis
node outils/capture.mjs stills <nom> --times 10 --cam 2,1.2,3,0,0.6,0  # caméra fixe pour inspecter un détail
```

Regarde **toujours** les images produites, avec l'outil de lecture d'images ; ne conclus jamais sans les avoir vues.
Vérifie :

- **la géométrie** : rien ne flotte, rien ne traverse (sauf sous la carte), les toits sont dans le bon sens et les
  arcatures sur leurs façades ;
- **les engrenages** : les dents engrènent, sans recouvrement ni jour, et les roues ne passent pas sur un puits ;
- **la ressemblance** : comparée aux photos du lieu, la silhouette se reconnaît en vignette ;
- **le rythme** : chaque image de la planche montre quelque chose de différent, sans temps morts ;
- **la boucle** : les images à t = 0 et t = D − 0,1 sont identiques ;
- **la lumière** : pas de zones noires bouchées, pas de blancs brûlés, du relief sur les métaux.

Corrige, et capture à nouveau. Compte 3 à 6 tours de relecture. Dans un conteneur sans GPU, une image prend environ
5 s et le chargement environ 30 s : relis avec des planches de 8 à 12 images à 480 ou 640 px, et garde la haute
définition pour la fin.

### 6. Livrer

```bash
node outils/capture.mjs video <nom> --w 1920 --h 1080 --fps 30
```

Sans GPU, la vidéo est lente (environ 5 s par image). Propose-la plutôt à l'utilisateur sur sa machine (Mac avec
Metal : WebGPU natif). Termine en donnant :

- la commande pour voir le lieu : `npm run serve -- <nom>`, puis http://localhost:8790/lieux/<nom>/ ;
- ce qui est fidèle et ce qui est stylisé ;
- les points qui restent faibles.

## Niveau d'exigence

- **Rendu** : chaque surface a sa matière, et aucun matériau n'est uni. Utilise les matériaux procéduraux du moteur
  (métaux brossés à anisotropie, marbres à veines et assises, toits de tuiles ou de plomb) ; une couleur plate ne
  passe que pour un objet minuscule.
- **Détail** : à 1080p, un gros plan doit tenir. Les corniches, les colonnes, les vis des couronnes et les gravures
  sont modélisées, jamais suggérées par une texture seule.
- **Mécanique crédible** : tout ce qui bouge est entraîné par quelque chose (pignon sur crémaillère, vis, bras,
  charnière). Les engrenages engrènent exactement : `GearTrain` calcule les angles, ne les règle pas à la main.
- **Déterminisme** : tout dépend de `t` (via `onUpdate(t)`), sans `Date.now()` ni `Math.random()` (utilise `seed`
  puis `rnd`/`R`/`pick`). La boucle est parfaite.
- **Performance** : instancie tout ce qui se répète (colonnes, maisons, arbres, rivets) ; la scène doit rester fluide
  sur une machine avec GPU.
