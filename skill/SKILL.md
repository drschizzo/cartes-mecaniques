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

**Les scènes de référence** : `lieux/tour-de-pise/scene.js` (la place des Miracles : tour, baptistère, cathédrale,
Camposanto ; bâtiments déployables, trappes, ville et fleuve) et `lieux/mont-saint-michel/scene.js` (un rocher habité
qui sort de la grève : relief de monument, village sur une rue, rideau, marée, bateaux échoués). Lis celle qui ressemble
le plus à ton lieu avant d'écrire une nouvelle scène ; elles montrent chaque technique dans un vrai contexte.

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

**Un monument s'assemble, il ne sort pas tout fait.** Si une partie monte ou se déploie, montre le mécanisme qui la
pousse, et fais-la arriver au moment où ce mécanisme travaille. Une pièce qui s'élève déjà finie, sans organe visible
qui l'entraîne, fait « effet spécial » : c'est exactement ce qui trahit la maquette. Varie les organes d'un lieu à
l'autre et dans un même lieu (au moins trois sortes par scène, en plus des roues dentées) :

| geste | organe (`mecanique.js`, `architecture.js`, `carte.js`) |
|---|---|
| une tour sort étage par étage, chaque étage se déploie à l'arrêt | croix de Malte `genevaDrive` + `genevaSteps` (un cran par tour de manivelle) |
| un bâtiment monte ou descend lentement | vis-mères `leadScrew` (elles tournent avec la levée) |
| un toit se rabat, un pan bascule | `foldingRoof` (pans articulés à l'égout) poussés par des vérins `jackBetween` |
| une coupole ou une flèche se referme | `umbrella` (fuseaux en tulipe, vis centrale, vérins) |
| un mur d'enceinte se dresse, un village surgit | vagues d'instances `instanceWave` (`.fold`, `.rise`, `.grow`) en balayage |
| un arc-boutant, un bras, un pont | pivot sur une chape, mené par un petit vérin `jackBetween`, dans le sens qui ne traverse rien |
| ce qui bat la mesure | balancier, régulateur à boules, cloches |

**Chaque mouvement a sa cause, et l'audit le vérifie.** `audit` rejoue la boucle tous les 0,1 s et repère tout ce qui
bouge (position, rotation, instances). Une pièce mobile doit déclarer ce qui la mène, sur elle-même, un de ses enfants
fixes ou un parent fixe jusqu'à la pièce mobile suivante :
- `userData.moteur = [organes]` : les pièces qui la poussent (vis, écrou, vérin, pignon, tiges de poussée). Elles doivent
  **travailler** pendant au moins 80 % du temps où la pièce bouge, sinon c'est une erreur. `rackPinions` et
  `jackBetween` le déclarent tout seuls sur le plateau ou la pièce qu'ils mènent ; les colonnades `RingColonnade` et
  `LineArcade` (hors `fixed: true`) ont leurs tiges de poussée ;
- `userData.moteur = 'vent'` (ou `'marée'`…) : une cause naturelle (ailes d'un moulin, bateaux) ;
- `userData.mecanisme = true` : la pièce *est* un organe (roues, vis, vérins, cadrans, treuils) : elle n'a pas à se justifier.
- **Rien ne grandit** : un changement d'échelle (hors instances) est toujours une erreur. Une pièce sort de son logement,
  se déplie ou pivote ; un pinacle ne « pousse » pas.
- Une colonnade engagée dans un mur ou une tour (`RingColonnade` / `LineArcade` posées contre un noyau) reste fixe
  (`fixed: true`) : rien ne pourrait la sortir.
- Un mécanisme caché est admis quand il est plausible (vis pendue sous une tour, écrou tournant dans les cryptes,
  treuils dans la tour pour les tronçons d'une flèche), mais préfère ce qui se voit : vis-mères autour d'un bâtiment
  qui monte, vérins sous les pans d'un toit, tige filetée et volant d'une vanne, moyeu au dos d'une statue articulée.

**Un seul moteur.** Tout le train tourne d'un même mouvement, à vitesse constante : une manivelle (souvent celle de la
croix de Malte) dont le nombre de tours suit un profil trapèze (`trap(t, a, b, r)` du modèle : démarrage et arrêt en
r s, vitesse constante entre les deux). θ du train se déduit des tours de manivelle (`thetaFor(u)` du modèle). Les
roues tournent quand quelque chose se construit, et s'arrêtent toutes ensemble quand tout est en place. Évite une somme
de progressions à des vitesses différentes : le train accélère et freine sans cesse.

**Vitesse des roues** : au plus 0,35 unité/s au primitif (vitesse tangentielle ω·r). Au-delà, ça « mouline » ; au-delà
de 0,6, `audit` le compte comme une erreur. Une roue de rayon 0,3 fait donc au plus un tour en 5 s.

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
5. **Animation**, puis **lumière et caméra** :
   - **Soleil** : direction fixe (seule la couleur varie avec le temps). Un soleil qui tourne fait onduler et sauter les
     ombres fines. Le cadre d'ombre est ajusté une fois pour toutes sur la scène, aligné sur ses texels.
   - **Caméra** : clés `orbitKey(cible, azimut°, élévation°, distance)` toutes les 4 à 6 s, interpolées par
     `flight(CAM, D, { blur: 1.2 })`. Un mouvement d'ensemble dans un seul sens (une orbite complète, ou un lent
     aller-retour), autour de 5 à 8 °/s (une orbite complète en 45 s fait 8 °/s), en se rapprochant pour les gros plans. Jamais deux clés qui imposent un
     demi-tour à la caméra ou qui la font passer au-dessus de sa cible : elle « virevolte ». La cible bouge peu et
     lentement d'une clé à l'autre.

### 5. Contrôler, puis se relire en images

**D'abord les contrôles automatiques**, à relancer après chaque modification de géométrie ou d'animation :

```bash
node outils/capture.mjs audit <nom> --n 16                     # géométrie sur 16 instants de la boucle
node outils/capture.mjs zcheck <nom> --debug raw --n 8         # z-fighting (images zcheck-*.png, zones en rouge)
```

- **`audit`** signale :
  - les engrenages qui se chevauchent, passent au-dessus d'une ouverture ou s'enfoncent dans le relief ;
  - les objets qui flottent (rien à leur base, ni pièce de leur unité qui les touche) ;
  - ce qui traverse la carte hors d'une ouverture ;
  - les interpénétrations entre unités (deux monuments, un monument et une roue, une roue et un cadre…) ;
  - dans une même unité, les pièces **qui bougent l'une par rapport à l'autre** : un toit qui se rabat dans une tour, un
    vérin qui traverse un toit, une galerie qui sort à travers une arcature. Les pièces d'un même organe (tige dans son
    corps de vérin, dents d'une roue) et les pièces rangées par conception (colonnes repliées dans un noyau) sont
    exemptées par le moteur (`userData.organe`, `userData.range`) ;
  - les maisons, arbres et remparts posés sur la mécanique ou dans une ouverture.

  Chaque défaut est donné avec son nom, sa position et ses instants. Il faut **nommer** les enfants directs de
  `world` (`obj.name = 'tour'`) pour que le rapport se lise. Le code de sortie est 1 s'il reste une erreur.
- **`audit`** finit par une ligne `mouvement` :
  - la vitesse max des roues au primitif (avertissement au-delà de 0,35 u/s, erreur au-delà de 0,6) ;
  - la vitesse du regard (avertissement au-delà de 9 °/s) ;
  - l'orbite autour de la cible (avertissement au-delà de 8,5 °/s) ;
  - les à-coups de caméra (avertissement au-delà de 25 °/s²).
- **`eval`** évalue une expression dans la page, pour sonder un détail :
  `node outils/capture.mjs eval <nom> --expr "window.cartes.poseAt(12), …"`.
  `window.cartes` donne `world`, `scene`, `camera`, `poseAt` et `THREE`.
- **`zcheck`** rend deux fois l'image brute avec un plan proche légèrement différent. Les pixels ne bougent pas, seul
  l'arrondi de la profondeur change : ce qui change est un conflit de profondeur. Au-delà de 0,02 % des pixels, il y a
  un défaut : regarde où sont les zones rouges.

Un défaut signalé se corrige dans la scène, jamais en désactivant le contrôle. Audite **densément** (une trentaine
d'instants avec `--times`, dont chaque phase de pliage et la fin de boucle) : un défaut qui ne dure qu'une étape passe
entre douze instants. Les exemptions, à utiliser
seulement quand le contact est voulu :
- `userData.ancre = true` : objet planté dans le sol ou l'eau (pont, bateau, puits) ;
- `userData.libre = true` : objet volant (oiseau, nuage) ;
- `userData.solide = true` : pièce à contrôler aussi contre le reste de sa propre unité ;
- `userData.organe = true` (sur un groupe) : ses pièces glissent les unes dans les autres par conception (vérin,
  coulisse, statue aux ailes articulées) ; deux pièces qui partagent un organe, à n'importe quel niveau, sont exemptées ;
- `userData.range = true` : pièce qui se loge dans **ce qui la porte** (colonnade repliée dans son noyau). Elle reste
  contrôlée contre les pièces qui bougent indépendamment d'elle : une colonnade qui se replie là où une chambre des
  cloches est déjà rangée est un vrai défaut. `userData.range = [a, b]` : logée seulement dans ces pièces (et leurs
  enfants), par exemple le pied d'un arc-boutant dans la tête de sa culée. La marque vaut aussi pour les enfants ;
- `a.userData.contact = b` (ou `[b, c…]`) : a (et tout son sous-arbre) est fixé sur b ou l'un de ses descendants (les arcs posés sur leurs colonnes, une vis dans son écrou), contact voulu.
  L'œil haut d'un vérin `jackBetween` est déjà déclaré logé dans la pièce qu'il mène.

**Puis les images** :

```bash
node outils/capture.mjs sheet <nom> --n 12 --w 640 --h 360            # planche contact sur toute la boucle
node outils/capture.mjs stills <nom> --times 8,14.5 --w 1280 --h 720   # instants précis
node outils/capture.mjs stills <nom> --times 10 --cam 2,1.2,3,0,0.6,0  # caméra fixe pour inspecter un détail
node outils/capture.mjs stills <nom> --times 10 --debug coc            # carte du flou de profondeur (noir = net)
```

Regarde **toujours** les images produites, avec l'outil de lecture d'images ; ne conclus jamais sans les avoir vues.
Vérifie en particulier, **en gros plan** (`--cam`), chaque moment où quelque chose bouge :

- **la géométrie** : rien ne flotte, rien ne traverse, même pendant les mouvements (un toit qui se rabat ne passe pas
  dans une coupole, un bras qui sort ne traverse pas un mur), les toits sont dans le bon sens ;
- **les engrenages** : les dents engrènent, sans recouvrement ni jour, et les roues ne passent pas sur un puits ;
- **la netteté** : les plans larges sont nets d'un bout à l'autre ; seuls les gros plans ont un arrière-plan flou ;
- **les arêtes** : elles accrochent la lumière (biseaux), et rien n'a l'air facetté ;
- **les matières** : rien de plastique ni de miroir. Le laiton brille sans éblouir, et une ligne blanche continue est un
  reflet parasite à traquer ;
- **la ressemblance** : comparée aux photos du lieu, la silhouette se reconnaît en vignette ;
- **le rythme** : chaque image de la planche montre quelque chose de différent, sans temps morts ;
- **la boucle** : les images à t = 0 et t = D − 0,1 sont identiques ;
- **la lumière** : pas de zones noires bouchées, pas de blancs brûlés, du relief sur les métaux.

**Zéro défaut visible.** Une interpénétration, un scintillement, un grain qui grouille ou un reflet blanc suffit à faire
« petite démo 3D » : rien de tout cela ne se laisse passer. Relis en 1280 × 720 et **agrandis** les zones suspectes
(recadre l'image ×2 ou ×3 avec PIL avant de la regarder) : à 480 px, ces défauts ne se voient pas. Pour en trouver la
cause :

```bash
node outils/capture.mjs pick <nom> --times 30 --at 712,176                 # qui est sous ce pixel (matière, rugosité)
node outils/capture.mjs stills <nom> --times 28 --cam … --debug raw --tag a  # avant post-production
node outils/capture.mjs stills <nom> --times 28 --cam … --url "look=gi:0,ao:0" --tag b   # un effet coupé
node outils/capture.mjs stills <nom> --times 28 --cam … --url "shadow=1" --tag c          # sans ombre portée
```

- un défaut présent en `raw` vient de la scène (géométrie, matière, ombre) ; absent en `raw`, de la post-production ;
- `look=` coupe un effet (`gi`, `ao`, `ssr`, `grain`, `bloom`, `motionBlur`…) : celui dont l'arrêt fait disparaître
  le défaut en est la cause ;
- ombres : `shadow=` (taille de la carte), `sbias=`, `snb=` (biais normal), `srad=` (flou) ;
- un **rectangle ou une ligne blanche** sur du métal est un reflet : rends la face plus mate, ou brosse la pièce dans
  sa longueur (voir `api-moteur.md`, pièges).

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

## Règles de construction (ce qui trahit la maquette 3D)

- **Biseauter tout ce qui a une arête** : `stoneBox` et `bevelBox` (arêtes arrondies de quelques millimètres),
  `bevelCylinder` (plateaux, socles), les profils de `lathe` avec un petit chanfrein, `plate()` pour les pièces
  découpées. Une arête vive à 90° ne prend jamais la lumière et fait « démo low poly ». N'utilise pas
  `THREE.BoxGeometry` pour un objet visible.
- **Pas de facettes** : pas de `flatShading`, assez de segments sur ce qui est rond (≥ 48 pour un tambour, ≥ 16 pour
  une colonnette), un léger bruit sur les formes organiques (arbres, rochers).
- **Jamais deux surfaces coplanaires** : décale d'au moins 1 mm (0,001), ou fais une seule pièce. Un feutre, un dallage
  ou un tapis est un volume posé dessus (extrusion de 3 à 5 mm, découpée autour des ouvertures), pas un plan à
  0,002 au-dessus de la carte.
- **Tout repose sur quelque chose** : une maison descend jusqu'au point bas de son emprise (soubassement), une cloche
  pend à un joug, une roue surélevée a son pilier ou son axe, une statue a son socle.
- **Les mouvements ne traversent rien** : ce qui se déploie le fait dans le puits avant d'affleurer, ou par charnière
  (toits, pans, volets), ou en se dressant (`scale.y` depuis sa base). Une pièce mobile qui sortirait d'un mur
  traverse ce mur. Un toit qui se rabat s'arrête à la coupole : coupe-le en tronçons.
- **Espace pour la mécanique** : un plateau de levage est plus petit que l'ouverture de sa couronne
  (`rIn = r − 0,05`, plateau `r − 0,07`) et laisse passer les crémaillères. Les lames d'un diaphragme reculent sous la
  carte jusqu'à 2 r autour du puits : ne mets rien d'autre dans cette zone, et garde-y le relief à niveau (au bord de
  l'eau, prends un `shutter` qui part vers la terre, ou un banc à niveau autour du puits). Le vantail d'une trappe
  ouverte ne doit pas atteindre une autre ouverture. Les chaînes d'engrenages passent loin des cadres de trappe.
- **Le relief d'un monument naturel** (rocher, colline, île) se modèle comme une petite carte : relief polaire, teintes
  par pente (herbe sur les replats, roche nue dans les pentes), blocs rocheux instanciés à bruit doux (pas de bruit
  « ridged » sur un bloc : il crée des facettes), puis village, bois et remparts posés par les fonctions de la carte.
- **Mise au point** : la profondeur de champ suit une lentille mince (`LOOK.bokeh`, `aperture`, ou `focus` par clé
  de caméra). Mets la cible de la caméra sur le sujet : c'est là que se fait le point.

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
