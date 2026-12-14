# API du moteur

Tout s'importe depuis `'cartes'` (l'importmap de `index.html` pointe vers `moteur/engine.js`) :

```js
import { THREE, setup, run, onUpdate, cameraPath, sunPath, look, LOOK, /* … */ } from 'cartes';
```

`THREE` est `three/webgpu` (r187). Les matériaux sont des `MeshPhysicalMaterial` ou des `MeshStandardMaterial`
ordinaires, et le moteur ne demande aucun TSL. Repère : **y vers le haut, nord = −z, est = +x**, la surface de la carte
est en y ≈ 0 et 1 unité ≈ 1/24 de la largeur de la carte (mesure tout en unités de scène).

## Rendu et boucle (`rendu.js`)

| Appel | Rôle |
|---|---|
| `const { world, scene, camera, renderer } = await setup({ duration: D, background })` | crée le rendu (WebGPU, repli WebGL2), l'environnement d'atelier, le soleil (ombre 8192² en qualité haute, 4096² sinon, `?shadow=` pour forcer ; cadre ajusté une fois sur la sphère englobante de la scène et calé sur la grille des texels, donc stable) et la post-production. Ajoute tout à `world`. |
| `onUpdate(t => { … })` | pose la scène à l'instant `t ∈ [0, D)`. La fonction doit être **pure** : elle ne dépend que de `t`. Plusieurs sont permises. |
| `cameraPath(t => ({ pos, target, fov?, focus?, aperture?, bokeh? }))` | la caméra. La mise au point (`focus`) vaut par défaut la distance à `target` : vise le sujet. La profondeur de champ suit une lentille mince, donc les plans larges sont nets et les gros plans ont un fond flou. |
| `sunPath(t => ({ pos, target?, color?, power? }))` | le soleil, qui donne la seule ombre portée. Garde-le bas (élévation 0,4 à 0,6 rad) pour des ombres longues, et **garde sa direction fixe** (ne fais varier que `color`) : sinon les ombres fines ondulent et sautent. |
| `look(t => ({ exposure, … }))` | fait varier des réglages de `LOOK` dans la boucle. |
| `LOOK` | réglages d'image : `exposure, env, sunColor, sunPower, fill, fov, aperture, bokeh, sharpen, bloom, bloomThreshold, grain, vignette, ca, gi, ao, ssr, motionBlur`. Modifie-les avant `run()`. |
| `run({ duration })` | lance le lecteur (Espace pour la pause, ←/→ pour ±1 s) ; en capture, expose `window.renderAt`. |

Paramètres d'URL : `?t=12` (départ), `?q=haute|moyenne|basse`, `?webgl` (force WebGL2), `?w=&h=&pr=`, `?debug=raw|lit|aa|dof|coc|bloom`
(diagnostic : `?look=gi:0,ssr:0` force des réglages de `LOOK`, `?shadow=`, `?sbias=`, `?snb=`, `?srad=` règlent l'ombre,
`?nodenoise` coupe le débruitage du SSGI)
(étapes de la post-production ; `coc` affiche la carte du flou : noir = net). La scène lit elle-même `?cam=x,y,z,tx,ty,tz` (voir le modèle).

La chaîne de post-production est la suivante : passe MRT, puis écrêtage HDR, SSGI (occlusion et illumination
indirecte, débruitées par un filtre spatial qui respecte profondeur et normales), SSR, flou de mouvement, TRAA, profondeur de champ (32 échantillons), bloom, tone mapping AgX, et enfin
vignettage et grain. Un saut de temps de plus de 0,25 s remet à zéro l'historique du TRAA et coupe le flou de
mouvement pour cette image.

## Temps et hasard (`temps.js`)

- `clamp, lerp, mod, smooth, smoother`
- `prog(t, a, b)` : 0 à 1 sur [a, b], linéaire. `ease(t, a, b)` : adouci. `easeIn`, `easeOut` : départ ou arrivée lents.
- `hold(t, a, b, c, d)` : monte sur [a, b], tient, redescend sur [c, d]. **C'est la forme de presque toutes les
  animations.**
- `spring(t, a, b, wobble)` : arrivée avec un rebond amorti (un mécanisme qui se verrouille).
- `track(keys, t)` : images-clés avec un arrêt à chaque clé. `loopSpline(keys, t, D)` : spline périodique sans arrêt,
  faite pour la caméra ; la dernière clé est à `D` et égale à la première.
- `flight(keys, D, { blur = 1.1 })` : **la caméra**. `keys = [[t, [px, py, pz, tx, ty, tz]], …]`, la dernière à `D`
  égale à la première. L'interpolation se fait en coordonnées d'orbite (cible, azimut déroulé, élévation, log de la
  distance), par une spline périodique lissée dans le temps (`blur` en secondes) : la caméra ne coupe jamais au-dessus
  de sa cible et n'accélère pas brusquement. Renvoie `t → [px, py, pz, tx, ty, tz]`.
- `orbitKey(target, azDeg, elDeg, d)` : écrit une clé par sa cible, son azimut (0 = +x, 90 = +z… sens trigonométrique
  vu de dessus), son élévation et sa distance. Fais tourner l'azimut dans un seul sens sur la boucle (une orbite
  complète = 360° de plus à la dernière clé).
- `cyc(t, n, D)` : phase 0 à 1, avec n cycles entiers par boucle (pour les rotations continues qui doivent boucler).
- `seed(n)`, puis `rnd()`, `R(a, b)`, `pick(arr)` : hasard déterministe. **N'utilise jamais `Math.random`.**
- Bruits : `vnoise, fbm(x, y, octaves, s), ridged(...)` (relief montagneux), `voronoi(x, y, s) → { d1, d2, id }`,
  `hash2`. Distances : `segDist(x, z, ax, az, bx, bz)`, `polyDist(points, x, z)`.

## Matières (`matieres.js`)

- Métaux brossés avec anisotropie, ternissure et rayures : `brass, oldBrass, gilt, copper, steel, bluedSteel, bronze,
  iron` (`o` facultatif : `{ kind: 'circular' | 'linear', anisotropy, side, … }`). `circular` est fait pour les pièces
  tournantes, dont les UV sont centrés (engrenages, plateaux) ; `linear` pour les plaques et les barres.
- `metalMat({ color, tarnish, amount, kind, anisotropy, variant, matte })` : un métal sur mesure. `matte` (0 à 1) rend
  le métal plus mat. Une grande surface plate vue de dessus (plateau, cadre, trappe) en demande 0,3 à 0,6, sinon elle
  reflète le plafond de l'atelier comme un miroir. `oldBrass` est à 0,3 par défaut.
- `marbleMat({ color, vein, band, stripes, courses, blocks, joint, rough, repeat, s })` : marbre ou pierre de taille.
  `courses`/`blocks` donnent les assises et les joints par unité d'UV, `stripes` les bandes alternées (style pisan ou
  siennois), `s` la graine. Avec `stoneBox`/`stoneCylinder`, la taille des pierres reste constante.
- `graniteMat({ color, dark, courses, blocks, joint, repeat, rough, s })` : granit moucheté à lichens, appareillé ou brut
  (rochers, murs bretons et normands).
- `tileRoofMat({ color, repeat })`, `slateRoofMat({ color, repeat })` (ardoise en rangs décalés), `leadRoofMat({ repeat })`, `woodMat({ color, dark, repeat })`,
  `feltMat(color, repeat)`, `plasterMat()`, `glowMat(color, intensity)` (fenêtres, lanternes, lave).
- Bas niveau : `pixelTex(w, h, (u, v, px, py) => [r, g, b], { srgb, draw })`, `canvasTex`, `srgb`, `mix3`.
  Les textures sont mises en cache. Pour une couleur nouvelle (ardoise, cuivre vert-de-grisé, brique, tuile vernissée),
  écris une fonction sur le modèle de `tileRoofMat`.

## Mécanique (`mecanique.js`)

- `gear({ N, m, thick, hole, spokes, mat, hubMat, axle })` : roue à développante, posée sur y = 0, axe y. Ses
  `userData` portent `{ N, m, rp, ra }` (rayons primitif et de tête). **Garde le même module m partout.**
- `new GearTrain()`, avec les méthodes suivantes :
  - `add(g, { x, y, z })` : la roue motrice ;
  - `addMeshed(g, parent, beta, y)` : engrène `parent` à l'angle `beta` (radians, sens trigonométrique vu de dessus,
    0 = est) ;
  - `addCoaxial(g, parent, dy)` : même axe, même rotation (étage de réduction) ;
  - `route(from, x, z, { sizes, mats, maxGears, stopAt })` : une chaîne de roues qui va vers le point (x, z), et
    renvoie la liste des roues ;
  - `link(from, to, { side: 'north' | 'south', mat })` : calcule une roue intermédiaire qui engrène exactement `from`
    et une roue `to` déjà posée (une couronne lointaine, par exemple). C'est ainsi qu'on ferme une chaîne ;
  - `set(θ)` : calcule tous les angles, à appeler dans `onUpdate`.
  - Les roues ne sont **pas** ajoutées à la scène : `allGears.forEach(g => world.add(g))`.
- `crownGear({ N, m, rIn, mat, screws, S })` : couronne dentée autour d'un puits, vissée. Elle sert de roue motrice.
- `engravedBrass({ S, draw(g, K) })` : laiton gravé. On y dessine à l'encre sur un canvas centré, de rayon S, avec
  K pixels par unité. Les décors prêts à l'emploi sont `engrave.ring(g, K, r, w)`, `ticks(g, K, r, n, long, mid)`,
  `circleText(g, K, r, txt, size)`, `labels(g, K, r, list)` et `rose(g, K, r, points)`. Range `S` dans
  `mat.userData.S` pour que l'`iris` reprenne la même gravure (voir `art()` dans le modèle).
- `governor({ h })` : régulateur à boules. `.userData.set(angle, k)` : rotation de l'axe et écartement (0 à 1) ; fais
  dépendre `k` de la vitesse du train (différence finie de ta fonction d'entraînement).
- `balance({ r })` : balancier spiral sous son pont vissé. `.userData.set(phase)` avec `cyc(t, n, D)` (n entier : la
  boucle reste exacte).
- Chaque roue porte un rubis serti au centre de son moyeu. Pour poser une pièce coaxiale par-dessus (un régulateur, par
  exemple), crée la roue avec `axle: false`.
- `iris({ r, n, mat })` : diaphragme à lames sous la carte, ouvert avec `.userData.set(k)` (0 fermé, 1 ouvert). Ses lames
  reculent sous la carte jusqu'à 2 r du centre, juste sous la surface (y −0,004 à −0,02) : **le relief doit rester au
  niveau 0 dans tout ce disque**, sinon elles dépassent (une grève, une mer, une rivière basse autour du puits).
- `shutter({ w, d, mat, S, travel })` : rideau, une seule plaque gravée qui coulisse sous la carte (selon x local ; tourne
  le groupe pour la direction). Il ne demande un terrain à niveau que sur sa course : c'est le choix pour un puits au bord
  de l'eau, la plaque partant vers la terre. `.userData.set(k)`.
- `slidingDoors({ w, d, mat })` : trappe à deux vantaux, avec `.userData.set(k)`. Fais-la tourner (`rotation.y`) pour
  aligner l'ouverture.
- `well({ r } | { w, d }, depth)` : le puits (parois d'acier bleui), sans couvercle.
- `racks({ r, depth, angles })` : crémaillères le long d'un puits rond. `rackPinions({ r, angles, parent, y })` renvoie
  `{ set(dy) }` : les pignons du plateau roulent dessus quand le plateau monte. Ces pignons verticaux montent à
  y + 0,17 : sous un monument plus étroit que son plateau, passe `y: -0.26` pour qu'ils restent sous le plateau.
- **Organes qui assemblent un monument** (voir `SKILL.md`, « Un monument s'assemble ») :
  - `genevaDrive({ n, C, thick, mat, starMat, pinMat })` : croix de Malte, étoile à n fentes à la distance C de la
    manivelle (disque de verrouillage, bras, doigt). `.userData.set(u)` avec u = tours de manivelle. Pose-la sur l'axe
    d'un pignon qui engrène le train (y au-dessus des roues), tourne le groupe (`rotation.y`) pour envoyer l'étoile à
    l'écart des autres roues, et ajoute un pilier sous l'étoile.
  - `genevaSteps(u, n)` : nombre de crans avancés (continu : le cran se fait entre frac(u) ≈ 0,31 et 0,69 pour n = 8,
    0,33–0,67 pour n = 6). Un étage par cran ; le déploiement de l'étage j se fait juste après :
    `smooth((u - (j + 0.69)) / 0.5)`. `genevaAngle(u, n)` : l'angle de l'étoile.
  - `leadScrew({ r, h, pitch, mat })` : vis-mère verticale ; `.userData.set(lift)` la fait tourner de 2π·lift/pitch.
  - `jack({ dMin, dMax, r, mat, rodMat, eyeMat })` : vérin télescopique pour des écartements d'œil de dMin à dMax ;
    il prend autant de fourreaux que la course l'exige, et rien ne sort jamais par l'arrière du corps.
    `.userData.set(a, b)` (deux points locaux), `.userData.eyes` (les deux œils). L'ancienne forme `{ len, rodLen }`
    est acceptée.
  - `jackBetween(parent, A, anchor, pose, { r, samples })` : vérin entre un point fixe A (dans `parent`) et un
    `Object3D` d'ancrage porté par la pièce mobile ; il se dimensionne en échantillonnant `pose(k)` sur [0, 1].
    Renvoie `{ jack, update }` : appelle `update()` après avoir posé la pièce à chaque image.
  - `umbrella({ r0, r1, h, n, matFor, from, uv, screwMat })` : coupole ou flèche en fuseaux articulés à la base
    (droits « en tulipe » à 0, fermés à 1), vis centrale, collier et vérins ; `.userData.set(k)`, `.userData.top`.
- Bas niveau : `gearShape`, `plate(shape, depth, { S })` (extrusion couchée dans XZ, UV centrés), `screwHead`,
  `circlePath`.

## Carte (`carte.js`)

- `reliefMap({ size: [MW, MH], terrain, holes, roads, fields, palette, draw, grid, tex, segments })`, où
  `terrain(x, z)` renvoie `{ h, land, dc, water, forest }` :
  - `h` : la hauteur (0 = plaine ; 0,5 à 1,5 pour les montagnes ; −0,03 à −0,06 pour l'eau) ;
  - `land` : 0 en mer, 1 sur terre ;
  - `dc` : distance signée à la côte, positive à terre. Elle règle les lignes de rivage gravées ;
  - `water` (fleuves, lacs) et `forest` : entre 0 et 1.

  Les autres paramètres :
  - `holes` : `[{ x, z, r }]` pour un puits rond, `[{ x, z, w, d }]` pour un puits rectangulaire. La carte y est
    percée et mise à plat ;
  - `roads` : des polylignes `[[x, z], …]` ;
  - `draw(ctx, A)` : les écritures, avec `A.label(txt, x, z, size, { rot, italic, spacing, align })`,
    `A.cartouche(x, z, w, h, [[txt, size, opts], …])`, `A.compass(x, z, r)` et
    `A.scale(x, z, unités, légende)`.

  `reliefMap` renvoie `{ mesh, heightAt, landAt, waterAt, forestAt, inHole, size }`. Ajoute `map.mesh` au monde.
- `mapFrame([MW, MH])` : un cadre de noyer avec un filet de laiton, et la table.
- `scatterTowns(map, [{ x, z, r, n, rMin, church, ry }], { avoid, plaster, tiles, roof, scale, maxSlope, tall, seedN })` :
  maisons à fenêtres et volets, toits à deux pans ou en croupe, cheminées, tours (proportion `tall`), et une église à
  campanile par bourg (n ≥ 30, sauf `church: false`). Chaque maison descend au point bas de son emprise. `ry` aligne
  les maisons d'un bourg (une rue : une suite de petits bourgs le long d'une polyligne) ; `roof` remplace les tuiles
  (`slateRoofMat()`).
- `scatterTrees(map, { avoid, density, greens, tries, scale })` : cyprès, pins et chênes placés selon `forest`.
- `cityWall(map, points, { h, t, towerEvery, color, mat, closed, towerR, merlon, avoid })` : courtines biseautées et
  crénelées, tours rondes à couronne en encorbellement ; `closed: false` pour un front ouvert.
- **Une « carte » pour un monument** : ces trois fonctions n'utilisent de `map` que `size`, `heightAt`, `inHole`,
  `landAt`, `waterAt` et `forestAt`. Un objet qui les fournit pour un rocher, une colline ou un îlot (coordonnées
  locales au groupe du monument) y pose un village, un bois ou des remparts ; ajoute le groupe obtenu au plateau qui
  monte. L'audit ne contrôle ces groupes imbriqués que par leur unité (voir `lieux/mont-saint-michel`).
- Un `avoid(x, z)` qui exclut les puits (`map.inHole(x, z, pad)`) et les engrenages évite que les maisons traversent
  la mécanique.

## Architecture (`architecture.js`)

- `mesh(geo, mat, parent, { x, y, z, ry })` : un maillage avec ses ombres, ajouté à `parent`. `lathe(points, seg)` :
  un profil `[[r, y], …]` en révolution.
- **Biseaux** : `bevelBox(w, h, d, { r, unit })`, un pavé centré aux arêtes arrondies (r = 4 mm par défaut ; `unit` donne
  des UV métriques) ; `bevelCylinder(r, h, { b, seg, rTop })`, un disque ou tambour chanfreiné posé sur y = 0. **Ils
  remplacent `BoxGeometry` et `CylinderGeometry` pour tout objet visible.**
- `stoneBox(w, h, d, unit)` (biseauté), posé sur y = 0, et `stoneCylinder(r, h, { unit, thetaStart, thetaLength, rTop })` : leurs
  UV suivent les dimensions réelles, donc la taille des pierres est constante. `uvScale(geo, su, sv)`.
- `columnGeo(r, h)` : base, fût galbé et chapiteau. `archGeo(c, rise, thick, { pointed })` renvoie `{ g, H }`.
  `corniceGeo(rIn, rOut, h)`.
- `new RingColonnade({ parent, y0, n, rCol, colR, h, rise, thick, rIn, mat, phase, pointed })` : une galerie en anneau,
  instanciée. `.deploy(k)` : 0 cachée dans le noyau (rayon `rIn`), 1 en place. Un motif courant est de la déployer
  quand elle franchit la surface : `r.deploy(smooth((r.y0 + lift.position.y - 0.03) / 0.3))`.
- `new LineArcade({ parent, x0, y0, z0, length, n, colR, h, rise, thick, mat, depthIn, ry, ends })` : une arcature
  droite face à +z, avec `.deploy(k)`.
- `foldingRoof({ L, w, h, over, thick, mat, uvU })` : toit à deux pans articulés à l'égout (faîtage selon x, posé sur
  y = 0, sur l'arase des murs). `.userData.set(k)` : 0 pans dressés à la verticale, 1 toit fermé.
  `.userData.hinges` = `[[charnière, côté], …]` pour y accrocher les vérins (ancrage dans la charnière, voir le modèle).
- `gableRoofGeo(L, w, h)` : toit à deux pans, faîtage selon x, posé sur y = 0. `gableWallGeo(w, h, t)` : un pignon.
  `apseGeo(r, h)` renvoie `{ wall, cap }`. `domeGeo(r, h, { lantern })`. `pinnacleGeo(r, h)`.
- `instances(geo, mat, [[x, y, z, ry, sx, sy, sz], …], parent)` : toutes les répétitions (baies, merlons, statues,
  rivets).
- Dans `carte.js`, `instanceWave(im, key, place, { spread })` anime une vague sur un `InstancedMesh` (maisons, merlons,
  courtines) : `key(p, i)` donne l'instant de passage de chaque instance (de 0 à 1, par exemple l'angle autour du
  monument), `place` est `instanceWave.rise(depth)` (sort du sol), `.grow()` (se dresse) ou `.fold(hinge)` (se relève
  autour d'une charnière : `hinge(i) → { h, d, angle }`). Renvoie `set(k)`.
- `mergeGeometries` (de three) : fusionne les pièces statiques d'un même matériau.

## Pièges connus

- **WebGPU ignore `geometry.groups` quand le matériau est unique** : pour retirer une face, retire-la de l'index.
- Un **objet sous la carte reste invisible** tant qu'aucun puits n'est ouvert au-dessus : chaque monument a son
  `holes` et son `well`, et descend d'au moins sa hauteur plus 0,3 (`SINK`).
- Un **métal plat vu de dessus** reflète le plafond de l'atelier : donne-lui du relief (biseaux, vis, gravure) pour
  qu'il accroche la lumière.
- **Un plan d'eau mobile** (marée, crue, écluse) : une seule nappe (`ShapeGeometry` percée autour des puits, au rayon
  r + 0,115) qui monte et descend sur un estran en pente douce, avec `userData.ancre` et `libre`. Son niveau haut doit
  rester sous la terre ferme et au-dessus de l'estran d'au moins 6 mm, sinon les deux surfaces se battent
  (z-fighting). Les bateaux en dépendent : `y = max(fond, eau)`, gîte quand ils sont échoués.
- **Le brossage suit l'axe u des UV** (le x local d'un `bevelBox`) : modèle une barre selon x, puis tourne-la
  (`ry`). Une barre brossée en travers étire son reflet sur toute sa longueur, en une ligne blanche.
- **Le cadre d'ombre couvre toute la scène** (sphère englobante calculée au premier rendu) : une carte de 26 unités
  donne environ 3 mm par texel en 8192². Ne fais pas suivre la caméra au soleil : le cadre bougerait et les ombres
  scintilleraient.
- **`worldToLocal` ne met à jour que les parents** (`updateWorldMatrix(true, false)`) : avant de lire la matrice d'un
  ancrage porté par une pièce que tu viens de poser, appelle `racine.updateWorldMatrix(true, true)`, sinon tu lis la
  pose de l'image précédente (vérins de plusieurs unités de long).
- **Budget des cibles de rendu en WebGPU** : 8 octets par cible (même RGBA8), 32 au plus par défaut, soit 4 cibles.
  La passe MRT en utilise déjà 4 (couleur, albédo + métallicité, normale + rugosité, vitesse). N'ajoute pas de
  cible : range une nouvelle donnée dans un canal libre. WebGL2 n'a pas cette limite, donc une capture sans GPU ne
  révèle pas l'erreur.
- Le **rendu de capture sans GPU** passe par WebGL2 (SwiftShader). Le WebGPU natif ne s'y lance pas ; sur Mac avec
  Metal ou sur un PC avec GPU, le lecteur utilise WebGPU.
- **Un commentaire `//` en fin de ligne avale tout ce qui suit sur la ligne.** Le style compact du moteur met
  plusieurs instructions par ligne : un commentaire glissé au milieu a déjà fait disparaître un `duomo.add(hinge)`.
  Les toits n'étaient plus dans la scène, et les vérins visaient l'origine du monde. Mets le commentaire sur sa propre
  ligne, ou en `/* … */`.
- **Orientation des primitives** : `CylinderGeometry` part de +x (θ = 0), `SphereGeometry` de +z (φ = 0). `apseGeo`
  rend une abside ouverte vers −x, dont la paroi et la demi-coupole sont du côté +x. Pour un chevet en bout de nef
  (+x), ne la tourne pas.
- **Pan articulé contre un mur** : la charnière sur l'arête extérieure du mur fait plonger le pan dans l'arase (de
  l'épaisseur du mur fois la pente). Pose un chaperon en biseau sous le pan, ou lève la charnière. Aux angles d'un
  cloître, les pans se rejoignent en **noue** : coupe leurs bouts à 45° en plan (voir le Camposanto de Pise).
  Un pignon doit être un peu plus étroit que son toit, sinon les pans debout entament ses angles.
- Un **texte gravé** passe par la police `"Liberation Serif"` ; sur Mac, la police de repli est Times. Écris les
  inscriptions en capitales latines (V pour U) pour le style lapidaire.

## Contrôles (`controle.js`, via `outils/capture.mjs audit | zcheck`)

- Chaque enfant direct de `world` est une **unité**, à nommer (`.name`). Les unités ne doivent pas s'interpénétrer.
  Au sein d'une unité, les pièces peuvent se loger les unes dans les autres.
- Les drapeaux `userData` :
  - `ancre` : planté dans le sol ou l'eau, contact voulu (ponts, bateaux, puits) ;
  - `libre` : volant, exempté du contrôle des flottants ;
  - `solide` : contrôlé aussi contre sa propre unité ;
  - `porte` : porté par une autre instance, comme un toit sur une maison ;
  - `scatter` et `decor` : posés par le moteur sur les villes, arbres et remparts, et sur le cadre.
  - `moteur` : ce qui mène la pièce (liste d'organes ou cause naturelle) ; `mecanisme` : la pièce est un organe ;
  - `contact` : objet (ou liste) sur lequel la pièce est fixée, contact voulu avec lui et ses descendants.
- `motion(D, { dt })` (`window.motion()`) parcourt la boucle et mesure la vitesse au primitif des roues visibles,
  la vitesse du regard, l'orbite et les à-coups de la caméra (seuils dans `SKILL.md`). `audit` l'imprime en ligne
  `mouvement`.
- `causes(D, { dt })` (`window.causes()`, appelé par `audit`) : contrôle de causalité. Toute pièce dont la matrice
  change doit porter `userData.moteur` (liste d'organes qui travaillent ≥ 80 % du temps où elle bouge, ou une cause
  naturelle en texte), ou être sous un `userData.mecanisme`, une roue, du `scatter`/`decor`/`libre`. Un changement
  d'échelle non instancié est toujours une erreur.
- `window.audit([t…])` et `window.setNear(n)` sont exposés par `run()`. `audit(t)` et `summarize()` s'importent aussi
  depuis `'cartes'`.
