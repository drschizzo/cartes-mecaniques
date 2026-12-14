# Lieux : idées et adaptations

Quand l'utilisateur n'a pas d'idée, propose 4 à 6 lieux variés (types, continents, matières), en une ligne chacun, avec
ce qui ferait leur spectacle. Pour chaque type ci-dessous, l'adaptation du langage mécanique est indiquée.

## Par type

| Type | Exemples | Plan et mécanisme | Le clou |
|---|---|---|---|
| **Tour isolée** | tour de Pise, Big Ben, tour Eiffel, phare d'Alexandrie (état antique documenté), minaret de Djam | puits rond, diaphragme, crémaillères, croix de Malte qui sort les étages un à un | inclinaison, horloge qui sonne, lanterne qui s'allume |
| **Ensemble religieux** | place des Miracles, Angkor Vat, Borobudur, Kinkaku-ji, Sainte-Sophie | plusieurs puits, une longue chaîne qui les relie | toits qui se rabattent, coupole qui se pose, terrasses qui montent par niveaux |
| **Cathédrale** | Notre-Dame de Paris, Chartres, Cologne, Sagrada Família | trappe rectangulaire, vis-mères, toits rabattus par vérins, flèches en fuseaux (`umbrella`) | rosace éclairée de l'intérieur (`glowMat`), flèche qui pousse |
| **Ville fortifiée** | Carcassonne, Dubrovnik, Avila | enceinte qui se relève en vague (`instanceWave.fold`), tours rondes à diaphragme | ponts-levis, herses |
| **Île, rocher habité** | Mont-Saint-Michel, Saint-Michael's Mount, Rocher de Monaco, Hydra | le rocher entier sur un plateau (relief polaire, village sur une rue, remparts au pied), rideau vers la terre | marée qui monte sur la grève, bateaux échoués qui se redressent |
| **Ville sur l'eau** | Venise, Amsterdam, Saint-Pétersbourg | îles sur plateaux, canaux qui se remplissent | lagune qui monte, ponts qui pivotent |
| **Site antique** | Acropole, Colisée, Gizeh, Petra, Machu Picchu | gradins et terrasses par assises, colonnades qui se dressent | colonnes qui se lèvent une à une, soleil qui se lève dans un axe |
| **Région** | Toscane, Cappadoce, fjords de Norvège, baie d'Halong, Loire et ses châteaux | 4 à 8 petits sites, un relief fort, une chaîne qui court sur la carte | fleuve qui se remplit, montgolfières, bateaux sur des rails |
| **Pont, ouvrage d'art** | Golden Gate, pont du Gard, Tower Bridge, viaduc de Millau | piles qui montent, tablier qui se déroule, câbles tendus | pont qui s'ouvre, train qui passe |
| **Montagne, volcan** | Mont Fuji, Vésuve et Pompéi, Mont Blanc, Kilimandjaro | relief poussé par des vérins, cône qui monte | neige qui se pose, lave qui coule |

## Échelles et compromis

- Les distances réelles ne tiennent pas : comprime les espaces vides et garde l'**ordre** et l'**orientation** justes.
- Garde les proportions du bâtiment lui-même (hauteur/largeur, nombre d'étages et de baies), qui font sa
  reconnaissance.
- Un monument de 300 m (la tour Eiffel) et une église de 30 m peuvent avoir à peu près la même taille à l'écran s'ils
  sont dans deux films différents. Dans un même film, garde la hiérarchie.
- Pour une région, réduis chaque site à sa silhouette signature (2 à 4 volumes et un détail), et donne le spectacle au
  relief et à l'eau.

## Lieux déjà faits

- `tour-de-pise` : Pise, la place des Miracles (tour, baptistère, cathédrale, Camposanto), dans la plaine de l'Arno ;
  tour sortie étage par étage par une croix de Malte à 8 fentes, cathédrale sur vis-mères, toits rabattus par vérins,
  flèche du baptistère en fuseaux.
- `mont-saint-michel` : le Mont et Tombelaine dans la baie, la marée, le Couesnon et son barrage, Avranches,
  Granville, Cancale ; abbaye à flèche télescopique et saint Michel doré ;
  barillet et croix de Malte à 6 fentes, toits articulés, arcs-boutants qui basculent, remparts relevés en vague.
