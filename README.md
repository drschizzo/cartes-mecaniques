# Cartes mécaniques

Courts films en boucle, rendus en temps réel avec Three.js. Un lieu réel se lève d'une carte en relief gravée, porté par
des mécanismes d'horlogerie : un diaphragme de laiton s'ouvre, des engrenages s'entraînent, le monument monte de son puits
et se déploie. Tout est procédural : géométrie, textures (laiton brossé, marbre, parchemin gravé, noyer) et animation.

Rendu : `WebGPURenderer` de Three.js (repli WebGL2 automatique), avec SSGI (illumination globale et occlusion), SSR,
TRAA, flou de mouvement, profondeur de champ, bloom et tone mapping AgX.

Une scène de référence est fournie, `lieux/tour-de-pise` (la place des Miracles), avec une **skill Claude** qui crée
de nouveaux lieux (voir plus bas).

## Essayer

```bash
npm install
npm run serve -- tour-de-pise        # puis http://localhost:8790/lieux/tour-de-pise/
```

Dans le lecteur : `Espace` met en pause, `←` / `→` reculent ou avancent d'une seconde. `?t=18` démarre à 18 s, et
`?cam=x,y,z,tx,ty,tz` fixe la caméra.

## Capturer

```bash
node outils/capture.mjs stills tour-de-pise --times 6,12,18 [--w 1920 --h 1080 --pr 2] [--cam x,y,z,tx,ty,tz]
node outils/capture.mjs sheet  tour-de-pise --n 12
node outils/capture.mjs video  tour-de-pise --w 1920 --h 1080 --fps 30
```

Les images vont dans `lieux/<lieu>/frames/`. Options : `--settle n` (rendus par image fixe, pour la convergence du
TRAA), `--q haute|moyenne|basse`, `--webgl` / `--webgpu` (forcer le backend), `--debug raw|lit|aa|dof|coc|bloom`.

Chrome est cherché aux emplacements habituels (macOS, Linux) ; sinon, `CHROME=/chemin/vers/chrome`. Sur macOS le
rendu passe par Metal et WebGPU. Sur Linux sans GPU, la capture bascule d'elle-même sur WebGL2 avec SwiftShader
(lent : environ 5 s par image) ; avec un GPU, lance-la avec `GPU=1`.

Dans le lecteur : `?q=moyenne` allège la post-production, et `?webgl` force WebGL2.

## Contrôler

```bash
npm run audit  -- tour-de-pise --n 16      # interpénétrations, objets flottants, carte percée, engrenages
npm run zcheck -- tour-de-pise --n 6       # z-fighting : deux rendus à near différent, comparés pixel à pixel
node outils/capture.mjs eval tour-de-pise --expr "…"   # sonde une expression dans la page (window.cartes)
```

L'audit (`moteur/controle.js`) parcourt la scène à plusieurs instants et nomme les fautes, par exemple « Camposanto ↔
roue N18 », puis mesure le mouvement : vitesse des roues au primitif, vitesse et à-coups de la caméra. Le zcheck
écrit des images où les conflits de profondeur sont en rouge. Les deux renvoient un code d'erreur en cas de défaut.

## Arborescence

```
moteur/engine.js          point d'entrée (import 'cartes') : réexporte THREE (three/webgpu) et les modules
moteur/temps.js           interpolations, boucles, hasard déterministe, bruits
moteur/matieres.js        textures procédurales : métaux brossés (anisotropie), marbres, toits, noyer, feutre
moteur/mecanique.js       engrenages à développante, chaînes cinématiques, couronnes gravées, diaphragmes, trappes, puits
moteur/carte.js           carte en relief gravée, cadre, villes, arbres, remparts
moteur/architecture.js    colonnades et arcatures déployables, toits, coupoles, pierre à UV métriques
moteur/rendu.js           WebGPURenderer, lumière, post-production TSL, caméra, boucle
moteur/controle.js        audit géométrique automatique (pénétrations, flottants, z-fighting via capture)
lieux/<lieu>/             scene.js (la scène) + index.html (lecteur)
outils/capture.mjs        serveur local, images fixes, planche contact, vidéo, audit, zcheck
outils/nouveau.mjs        crée un lieu depuis le modèle de la skill
skill/                    la skill Claude : SKILL.md, references/, template/
```

## Créer un lieu avec Claude

La skill `skill/` décrit le déroulé complet : choix du lieu, documentation, synopsis, construction avec les briques du
moteur, relecture en planches contact, vidéo. Elle est déjà liée pour Claude Code dans ce dépôt
(`.claude/skills/cartes-mecaniques`). Pour l'avoir partout :

```bash
ln -s "$PWD/skill" ~/.claude/skills/cartes-mecaniques
```

Puis demande par exemple « une carte mécanique du Mont-Saint-Michel », ou tape `/cartes-mecaniques`. À la main :

```bash
npm run nouveau -- mont-saint-michel --titre "Le Mont-Saint-Michel" --cartouche "Mons Sancti Michaelis"
```

## Principes

- `renderAt(t)` est pur et déterministe (`t` modulo la durée) : la capture image par image et la boucle parfaite en dépendent.
- Les engrenages engrènent vraiment : les angles se calculent par la chaîne (`GearTrain`), à partir du nombre de dents.
- Seulement des lieux réels, documentés. Le style s'inspire des génériques « carte mécanique », sans en reprendre aucun
  univers.
