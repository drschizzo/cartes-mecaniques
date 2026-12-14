# Cartes mécaniques

Courts films en boucle, rendus en temps réel avec Three.js. Un lieu réel se lève d'une carte en relief gravée, porté par
des mécanismes d'horlogerie : un diaphragme de laiton s'ouvre, des engrenages s'entraînent, le monument monte de son puits
et se déploie. Tout est procédural : géométrie, textures (laiton brossé, marbre, parchemin gravé, noyer) et animation.

État : **preuve de concept**, avec une seule scène, la tour de Pise. Le moteur, la skill Claude et la bibliothèque viendront
ensuite. Ils reprendront ce qui marche dans [diorama](https://github.com/drschizzo/diorama).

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

Les images vont dans `lieux/<lieu>/frames/`. Chrome est cherché aux emplacements habituels (macOS, Linux) ; sinon, utilise
`CHROME=/chemin/vers/chrome`. Sur macOS, le rendu passe par Metal (GPU) ; sur Linux sans GPU, par SwiftShader, qui est lent.

## Arborescence

```
moteur/engine.js          moteur : temps et boucle, bruit, textures procédurales, matériaux, engrenages à développante,
                          chaînes cinématiques, lumière, post-production (GTAO, profondeur de champ, bloom, SMAA, grain)
lieux/<lieu>/scene.js     une scène : carte, mécanismes, monument, animation, caméra
lieux/<lieu>/index.html   lecteur (importmap vers three et le moteur)
outils/capture.mjs        serveur local, images fixes, planche contact, vidéo
```

## Principes

- `renderAt(t)` est pur et déterministe (`t` modulo la durée) : la capture image par image et la boucle parfaite en dépendent.
- Les engrenages engrènent vraiment : les angles se calculent par la chaîne (`GearTrain`), à partir du nombre de dents.
- Seulement des lieux réels, documentés. Le style s'inspire des génériques « carte mécanique », sans en reprendre aucun
  univers.
