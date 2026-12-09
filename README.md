# BREACH

Jeu de tir tactique en VR pour Meta Quest, inspiré de Rainbow Six : vous libérez un otage avec une équipe de trois agents… que vous jouez tous, l'un après l'autre.

- Chaque agent est enregistré puis rejoué par son **fantôme** ; les **Go codes** synchronisent l'assaut.
- Alpha et Bravo préparent le terrain face à des ennemis prévisibles ; Charlie mène l'**assaut final** face à des patrouilles décalées et des renforts imprévus.
- Style **hologramme tactique** : murs transparents pendant la préparation, opaques pendant l'enregistrement, rediffusion vue d'en haut.

## Jouer

Le jeu tient dans un seul fichier : `docs/index.html` (three.js + WebXR). Il doit être servi en **HTTPS** pour que « ENTER VR » apparaisse dans le navigateur du Quest — par exemple via GitHub Pages (Settings → Pages → branche `main`, dossier `/docs`).

**Quest** : stick gauche se déplacer · stick droit tourner · gâchette droite tirer (rechargement automatique à vide, grip droit pour recharger avant) · gâchette gauche maintenue puis relâchée : flash · A en position / GO · X agent suivant · Y recommencer (maintenu 1,5 s : tout effacer) · clic stick gauche : afficher/masquer l'aide des manettes.

**Ordinateur** : ZQSD/WASD + souris · clic tirer · E recharger · F flash · C s'accroupir · G en position / GO · N agent suivant · R recommencer · Retour arrière tout effacer.

## Développer

```bash
npm install
npm run build   # src/main.js + template.html → docs/index.html
```

- `src/main.js` : tout le jeu (simulation à pas fixe de 1/60 s, déterministe, pour que les fantômes rejouent à l'identique ; l'imprévu de l'assaut final utilise une graine enregistrée).
- `template.html` : page, écran d'intro, HUD.
- `test/` : tests Playwright (victoire scriptée, rediffusion identique, flash, renforts).

## État

Prototype jouable, testé sur ordinateur, pas encore dans le casque. Prochaines étapes : test Quest, réglage de la difficulté, vidéo de 20 secondes.
