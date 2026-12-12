# BREACH

Jeu de tir tactique en VR pour Meta Quest, inspiré de Rainbow Six : planifiez la libération d'un otage sur une maquette, puis jouez l'un des trois agents pendant que les autres exécutent votre plan.

- **Cinq niveaux** : seul dans une pièce, seul dans une grande salle avec alcôve, seul dans un couloir qui dessert quatre pièces, en binôme, en équipe de trois.
- **Le plan** : vue de haut (en VR, une maquette posée sur une table), vous tracez le chemin de chaque agent point par point, où il vise, où il attend le **GO** et où il lance sa **grenade flash**. Les cônes rouges montrent le champ de vision des ennemis. Un plan d'exemple est fourni.
- **L'assaut** : vous incarnez l'agent choisi ; les autres suivent le plan, ripostent seuls et attendent votre GO. Des renforts peuvent surgir. Mode **observateur** pour regarder le plan s'exécuter.
- **Rediffusion** vue d'en haut après chaque assaut (simulation déterministe).
- Style **hologramme tactique** pour le décor ; personnages **low poly** en **rendu mat et doux** (façon rendu Blender ; l'ancien style BD reste accessible avec `?style=toon`), animés (marche calée sur la vitesse, demi-tours lissés, tête et buste qui suivent la cible), Les preneurs d'otages (visage d'origine ; variante cagoule avec `?face=cagoule`) tiennent leur fusil à deux mains : arme basse au repos, crosse à l'épaule quand ils sont alertés, y compris en se déplaçant, avec recul à chaque tir ; une bulle « ? » ou « ! » indique s'ils doutent ou vous ont repéré. Les personnages éclatent en dizaines de morceaux quand ils sont touchés. Effets (ambiance « Max Payne ») : éclair en étoile et fumée qui traîne aux canons, sillage de fumée derrière chaque balle, poussière en suspension dans la pièce, douilles éjectées, étincelles et poussière sur les murs, boules de feu, braises et colonnes de fumée (particules en lots : 4 appels de dessin seulement, pensé pour le Quest).
- **Ennemis plus vivants** : ils entendent les pas rapides (marcher lentement passe inaperçu), se retournent vers l'origine d'un bruit, font des pas de côté au combat.
- **Décor destructible** : caisses (3 balles) et barils explosifs (rayon de 2,6 m).

## Jouer

Le jeu tient dans un seul fichier : `docs/index.html` (three.js + WebXR), publié sur GitHub Pages : https://fbonan-coder.github.io/breach/

**Ordinateur — plan** : 1 / 2 / 3 agent · 4 observer · clic : point de passage · clic droit : viser · G : attendre le GO · F : flash · Retour arrière : annuler · C : effacer · Entrée : lancer.
**Ordinateur — assaut** : ZQSD/WASD + souris · clic tirer · G : GO · F : flash · C : s'accroupir · R : retour au plan · N : revoir.

**Quest — plan** : gâchette droite : point · grip droit : viser · A : attendre le GO · B : flash · gâchette gauche : agent suivant · Y : annuler (maintenu : effacer) · X : lancer.
**Quest — assaut** : un pistolet dans chaque main · stick gauche/droit : se déplacer/tourner · gâchettes : tirer (rechargement automatique à vide, grip droit pour recharger les deux) · grip gauche maintenu puis relâché : flash · A : GO · Y : retour au plan · X : revoir. L'aide s'affiche au-dessus des manettes (clic stick gauche pour la masquer).

## Objectif, portes verrouillées, mines

- **Libérer l'otage** : rejoignez-le et touchez le bouton vert « LIBÉRER » (VR) ou appuyez sur L (écran). Un agent piloté par le plan le libère dès qu'il arrive à côté de lui. Neutraliser tous les ennemis ne suffit plus.
- **Portes verrouillées** (rouges, serrure à voyant) : une balle dans la serrure l'ouvre (bruyant, les deux pièces sont alertées), ou une charge (B / bouton X, 2 s) fait voler le battant en éclats, tue les ennemis collés derrière et aveugle ceux de la pièce. Les agents du plan posent une charge tout seuls s'ils butent sur une porte verrouillée.
- **Mines** : discrètes, au ras du sol, invisibles sur la maquette. Marcher dessus tue ; une balle les fait sauter de loin. Les agents du plan abattent celles qu'ils repèrent.
- **Niveaux 6 et 7** : l'entrepôt (seul, couloir miné, porte verrouillée) et la résidence (binôme, deux portes verrouillées et une chambre forte, cinq mines).

## Exfiltration (niveaux 8 à 10)

Une fois libéré, l'otage suit celui qui l'a libéré, à un mètre derrière lui et dans ses pas. Il faut le ramener vivant jusqu'à la zone d'extraction verte. En chemin, les ennemis peuvent le prendre pour cible (après les agents), il peut sauter sur une mine, et si son guide tombe il suit l'agent le plus proche. 8 : l'appartement (seul, sortie par l'entrée, renforts dans le dos) ; 9 : sortie de secours au nord, verrouillée ; 10 : l'ambassade, trois agents.

## Cachettes, otages multiples, maquette sans ennemis

- La maquette de préparation ne montre plus ni les ennemis ni les otages : on planifie sans savoir exactement où ils sont.
- Dans chaque niveau, l'otage (et son garde) est placé dans une cachette tirée au hasard à chaque partie parmi deux ou trois possibles (le tirage suit la graine de la partie, donc la rediffusion est identique).
- Des portes verrouillées ont été ajoutées sur des pièces qui ne contiennent pas forcément l'otage (niveaux 7 à 13).
- Niveaux 14 et 15 (plus durs) : deux otages, chacun avec son garde, cachés parmi cinq ou six pièces dont plusieurs verrouillées. 14 : la clinique (deux agents, libérer les deux) ; 15 : le casino (trois agents, exfiltrer les deux sous alarme, contre-attaque). Les otages libérés se suivent en file derrière leur libérateur.
- L'écran d'accueil ne contient plus d'instructions.

## Niveaux 16 à 18

16 : la banque (deux agents, deux otages parmi six cachettes, coffre-fort et sécurité verrouillés, exfiltration sous alarme, 5 arrivants). 17 : la prison (trois agents, huit cellules et pièces dont six verrouillées, deux otages, coursive mitraillée par 6 arrivants des deux bouts puis par la sortie). Ennemis plus vifs et gardes plus pressés (9 s puis 8 s).

18 : l’ambassade, le plus long et le plus dur. Trois agents, douze zones sur deux galeries (quatre pièces au nord, salle de bal, atrium et cuisine au centre, salon, hall et sécurité au sud), sept portes verrouillées, sept mines, 19 gardes fixes, deux rondes, deux otages parmi sept cachettes. Après la libération, l’alarme fait entrer 8 arrivants par les trois accès, en trois vagues. Ennemis les plus vifs du jeu (réaction 0,55 s). En revanche, ici les ennemis ne peuvent pas tuer les otages : pas d’exécution, et leurs balles ne les touchent pas pendant l’exfiltration. Seuls vos propres tirs, les mines et les barils restent dangereux pour eux.

## Alarme (niveaux 8 à 13)

Dans les niveaux d'exfiltration, libérer l'otage déclenche l'alarme : les lumières s'éteignent, des gyrophares rouges tournent dans chaque pièce (éclats et faisceaux qui balaient les murs, ombres qui tournent), la sirène hurle et tout le bâtiment passe en alerte. C'est l'alarme qui appelle les nouveaux ennemis (2 dans les niveaux 8 à 10, 3 à 6 dans les niveaux 11 à 13).

## Contre-attaque (niveaux 11 à 13)

Niveaux d'exfiltration où de nouveaux ennemis surgissent quelques secondes après la libération de l'otage, par des portes de service et sur un trajet fixé, souvent entre vous et la sortie (alerte « CONTRE-ATTAQUE »). 11 : la galerie d'art (seul, 3 arrivants) ; 12 : l'hôtel (binôme, embuscade dans le couloir, 4 arrivants) ; 13 : l'usine (trois agents, 6 arrivants par les deux flancs puis par la porte de sortie).

## Interface en VR

Pendant l'assaut, plus de panneau devant les yeux : une montre au poignet gauche (vie, munitions, flash, temps, alerte, distance de l'extraction) et une courte bulle en bas du champ de vision pour les messages importants (alerte, otage en danger, porte verrouillée, libération).

## Démarche des personnages

Cycles de marche et de course générés à partir de la pose de repos (les animations d'origine ne bougeaient que les cuisses) : bassin qui monte, descend, tourne et bascule ; genoux qui amortissent puis plient au passage de la jambe ; pieds qui se déroulent du talon à la pointe ; buste en contre-rotation ; bras qui balancent avec les coudes souples ; respiration et transfert du poids à l'arrêt. Versions « arme en main » (buste stable, légèrement fléchi) pour marcher ou courir en visant. La cadence suit la vitesse réelle (les pieds ne glissent pas) et on passe à la course au-delà de ~2,1 m/s.

## Murs et portes destructibles

Chaque cloison est découpée à la demande : chaque balle perce un trou de 15 cm (pluie de petits gravats, poussière, « CRAC ! ») et on voit et tire au travers ; à force, les trous s'agrandissent. Les balles ennemies percent aussi vos abris. Une porte, même verrouillée, vole en éclats après 8 balles. Les piliers et comptoirs restent indestructibles. Tout est remis à neuf à chaque nouvelle partie, et la rediffusion reproduit les mêmes trous.

## Mobilier destructible

Tables, chaises, bureaux (avec écran), canapés, bibliothèques et plantes dans tous les niveaux. Chaque meuble bloque les balles, la vue et le passage, et casse après quelques balles (chaise 2, table 3, bureau / canapé / bibliothèque 4, plante 1) en éclats à ses couleurs ; un baril qui explose les emporte aussi.

## Mode discret

Bouton B (VR) ou touche V : vous vissez un silencieux sur les deux pistolets. Le coup de feu n'alerte plus la pièce ; une balle qui frappe un mur fait seulement douter les ennemis proches, et un ennemi abattu ne donne l'alerte que si un camarade le voit tomber.

## Sons

Vrais sons (pack fourni par Fabrice, `assets/sounds/`) : pistolets, fusils ennemis, pas, impacts sur les corps, ricochets, bois, explosions, rechargement, chargeur vide. Ils sont placés en 3D (HRTF : on entend d'où vient un tir ou des pas), avec un léger écho de pièce. Si un son manque, le son synthétisé d'origine prend le relais.

## Développer

```bash
npm install
npm run build   # src/main.js + template.html → docs/index.html
```

- `src/main.js` : tout le jeu (simulation à pas fixe de 1/60 s, déterministe, pour que les fantômes rejouent à l'identique ; l'imprévu de l'assaut final utilise une graine enregistrée).
- `template.html` : page, écran d'intro, HUD.
- `assets/` : personnages et armes au format GLB (intégrés dans le HTML au build).
- `test/` : tests Playwright (plan, simulation du plan d'exemple, rediffusion identique, assaut joué).

## État

Prototype jouable. Prochaines étapes : test de la maquette dans le Quest, option « prendre la place » d'un agent pour enregistrer son passage, réglage de la difficulté.

## Niveaux 19 à 24 : des lieux variés

Pas de grands couloirs : les pièces donnent les unes sur les autres, et dans un même niveau aucune pièce ne se ressemble.

- 19 · La villa (seul) : salon, cuisine, garage, chambre, salle de bains, bureau, buanderie.
- 20 · Le club de jazz (deux agents) : salle de concert avec scène, bar, billard, cave à vin, loges.
- 21 · L’usine (trois agents, exfiltration) : atelier à piliers, entrepôt, quai de chargement, salle de pause, bureau, vestiaires.
- 22 · Le spa (seul, deux otages) : piscine, hammam, massage, salle de sport, vestiaires, accueil, salle de repos.
- 23 · L’école (deux agents, exfiltration) : classe, gymnase, cantine, préau, bureau du directeur, salle des profs, bibliothèque.
- 24 · Le yacht (trois agents, exfiltration par la plateforme arrière) : pont arrière avec bastingage, salon, salle à manger, cuisine, cabine, passerelle, sur l’eau.

Nouveautés : un revêtement de sol par pièce (parquet, carrelage, damier, moquette, béton, tôle, tomettes, marbre, lino, caoutchouc, teck…), des fenêtres vitrées (on voit et on tire au travers, la vitre éclate, on ne passe pas), et 21 nouveaux meubles destructibles : fauteuil, télé, frigo, cuisinière, billard, piano, baignoire, lavabo, établi, rayonnage, distributeur, banc, tonneau, machine, comptoir, tabouret, casiers, transat, tapis de course, tableau blanc.

## Caissettes, argent et boutique

Chaque niveau cache des caissettes dorées (de 1 à 8, le long des murs, toujours aux mêmes endroits pour un niveau donné). Il faut deux balles pour les casser (la première la fend). Chacune contient une seule chose, qui tombe par terre et qu’il faut aller ramasser en passant dessus :
- de l’argent (pièce dorée, 10 à 30 €) ;
- une vie (cœur rose ; elle reste par terre tant que personne n’est blessé) ;
- du temps (anneau bleu : +6 s sur le compte à rebours des gardes, tout de suite ou pour plus tard).

L’argent des caissettes et la prime de mission (40 € + 10 € par numéro de niveau, si l’otage est ramené) s’ajoutent à votre solde quand vous jouez un agent. Le solde et vos achats sont gardés dans le navigateur.

La boutique (bouton à côté de « Observer seulement ») montre en 3D, sur un présentoir tournant, l’arme, la peinture ou la tenue que vous survolez. Chaque arme a sa propre silhouette, aussi dans vos mains. Cinq onglets :
- Armes (10) : revolvers, pistolets-mitrailleurs, fusils à pompe, pistolets laser, lanceurs de paintball, magnums, canons sciés, micro-Uzis, pistolets à plasma, fusils à impulsion ;
- Peintures (9) des pistolets que vous tenez : noir mat, chrome, or, rose bonbon, vert camouflage, rouge carmin, vert néon, blanc arctique, violet galaxie ;
- Couleurs : toutes les teintes (42 couleurs, 30 € l’une) pour vos pistolets, la couleur principale de la tenue et ses liserés ;
- Équipement : gilet pare-balles (4 vies), chargeurs étendus (+50 %), grenade flash en plus ;
- Tenues (14) pour toute l’équipe : commando de nuit, camouflage, arctique, costume, néon, plaqué or, rouge pompier, bleu marine, désert, violet, corail, tout blanc, rose, kaki.

## Partout : ramener l’otage

Dans tous les niveaux, l’otage libéré doit être ramené à la zone d’extraction (sans zone prévue, c’est là où le premier agent est entré). L’alarme se déclenche à la libération.

## Niveaux 25 et 26 : les étages

Les étages sont des plateformes à 2,80 m, reliées au rez-de-chaussée par des escaliers. On monte en marchant, les agents et les ennemis aussi ; la dalle arrête les balles et les regards, et depuis une mezzanine ou une galerie on voit (et on tire) par-dessus le garde-corps.
- 25 · Le loft (seul) : entrée avec escalier, atelier, cuisine ; à l’étage, une mezzanine ouverte et un bureau qui domine la cuisine par une fenêtre intérieure.
- 26 · L’hôtel (deux agents) : restaurant, cuisine, réception ; à l’étage, une suite en galerie au-dessus de la réception et une chambre, avec un escalier de secours extérieur.

Limite : un étage ne peut pas se trouver exactement au-dessus d’une autre pièce (le jeu reste un plan vu de dessus).

Le niveau 24 (yacht) est maintenant amarré : un quai d’un côté, un ponton à l’arrière, l’eau seulement côté bâbord.
