# Direction artistique

## L'objet

Le film montre un **objet réel et précieux** : une table d'horloger sur laquelle repose une carte gravée, sous laquelle
vivent des mécanismes. On ne voit jamais de ciel ni d'horizon : le fond est l'atelier, sombre et chaud. L'échelle est
celle d'une maquette, filmée en macro.

- **La carte** est en parchemin vieilli (taches, rousseurs, bords assombris), gravée à l'encre brune : hachures de mer,
  lignes de rivage concentriques, fleuves en double trait, routes, parcelles, forêts au pointillé. Les écritures sont
  en capitales espacées pour les mers et les régions, en italiques pour les villes et les fleuves, avec la toponymie
  ancienne ou locale (latin, italien, grec translittéré, arabe translittéré…). On y ajoute un cartouche avec titre et
  sous-titre, une rose des vents et une échelle.
- **Le relief** est réellement modelé : le relief y pousse les montagnes, et le relief des collines porte les villages.
- **Les monuments** sont en matière réelle (marbre, pierre de taille, brique, tuiles, plomb, cuivre) et non en laiton.
  C'est le contraste du film : des bâtiments de pierre fins et détaillés, portés par une mécanique de métal.
- **La mécanique** est en laiton (vieux et neuf), en cuivre, en acier et en acier bleui, avec des vis, des moyeux et
  des gravures. Chaque couronne porte le nom du monument en latin, des dates en chiffres romains, des graduations et
  une rose.

## La lumière

Un soleil d'atelier rasant (élévation 25° à 35°) et chaud (`#ffd9a8`) donne des ombres longues qui dessinent le
relief ; l'environnement apporte une boîte à lumière au plafond, une fenêtre chaude et un contre-jour froid. Le soleil
tourne lentement dans la boucle (de ±0,3 à ±0,6 rad en azimut) et sa couleur glisse vers l'orangé. Garde une
exposition modérée : les laitons doivent briller sans brûler (le bloom reste discret, 0,1 à 0,15).

Évite les zones bouchées : une ombre de 30 % de l'image doit garder du détail, ce que l'environnement et le SSGI
apportent.

## La caméra

- **Toujours en mouvement**, lent et continu (`flight` : jamais d'arrêt), sans coupe : un seul plan-séquence.
- **Mouvement de grue, pas de drone nerveux** : un déplacement d'ensemble dans un seul sens (une orbite lente, 5 à
  8 °/s), la cible qui glisse doucement d'un sujet au suivant, des rapprochements progressifs. Pas de demi-tours, pas
  de passage au-dessus de la cible, pas de changement de sens d'une clé à l'autre.
- Elle alterne survols (y = 4 à 7, toute la carte) et **gros plans** au ras des mécanismes (y = 0,5 à 1,5), en passant
  près des façades pendant qu'elles se déploient.
- Elle est **là où ça se passe** : la planche contact se lit comme un storyboard, et chaque monument est cadré pendant
  son lever.
- La profondeur de champ est faible en gros plan (macro) : `focalLength` de 3 à 4 et `bokeh` de 0,5 à 0,7 donnent un
  arrière-plan flou mais lisible. En survol, presque tout est net.
- La première et la dernière clé sont identiques (la boucle).

## La grammaire des mécanismes

Chaque lever suit le même enchaînement, qui doit se lire :

1. **les engrenages s'emballent** : le train démarre avant qu'on voie quoi que ce soit ;
2. **l'ouverture** : un diaphragme pour un plan rond, une trappe coulissante pour un plan rectangulaire, un cadre de
   laiton riveté autour ;
3. **la montée** : un plateau de laiton porte le monument (avec un tapis de feutre vert pour la pelouse ou d'une autre
   couleur pour un sol), les pignons roulent sur les crémaillères, ou des vis verticales tournent ;
4. **le déploiement** : ce qui était rentré sort. Les galeries sortent du noyau, les ailes coulissent, les toits se
   rabattent sur leurs charnières, la coupole se pose, la flèche se télescope, les pinacles poussent ;
5. **le verrouillage** : un petit rebond (`spring`), et le train ralentit.

Le rangement inverse ce geste, mais pas forcément dans le même ordre ni au même rythme.

Varie les mécanismes d'un lieu à l'autre : un pont-levis pour un pont, une marée qui monte par une vanne pour une
baie, des tours télescopiques pour un gratte-ciel, une rotation de plateau pour un temple circulaire, une vis
d'Archimède qui fait monter l'eau d'un canal, des pyramides qui montent par assises.

## Le clou

Chaque film a un geste propre, lié à ce qui rend le lieu célèbre :

- Pise : l'inclinaison de la tour, puis les cloches qui sonnent.
- Un phare : la lanterne qui s'allume, et son faisceau qui balaie la carte.
- Le Mont-Saint-Michel : la marée qui recouvre les grèves.
- Venise : la lagune qui monte entre les îles, et les gondoles.
- Les pyramides de Gizeh : les assises qui montent une à une, et le soleil qui passe.
- Un volcan : la lave (`glowMat`) qui coule dans les sillons gravés.

## Ce qu'on évite

- Tout univers de fiction reconnaissable : noms, blasons, cartes, typographies ou musiques d'une série ou d'un film.
- Les lieux inventés.
- Les couleurs plates et les matériaux sans texture.
- Les géométries qui flottent ou se traversent, les engrenages qui ne s'engrènent pas, les mouvements sans cause
  mécanique.
- Les sauts de caméra et les temps morts : il ne doit jamais rester plus de 2 s sans mouvement mécanique.
