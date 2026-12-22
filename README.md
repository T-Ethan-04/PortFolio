# Portfolio 3D — Ethan Tosic

Un salon en 3D : ton avatar joue à la console et le portfolio s'affiche sur la télé, façon menu de jeu.
Une **version simple** (`simple.html`), lisible partout et bien référencée, est générée à partir du même contenu.

```
/index.html          la scène 3D (un téléphone est d'abord envoyé vers la version simple, voir la partie 8)
/simple.html         la version simple et accessible (celle à envoyer aux recruteurs pressés)
/content.json        ← TOUT le texte du portfolio (le seul fichier à modifier au quotidien)
/js/main.js          caméra, intro, clavier/souris, passage du salon à la télé
/js/fichiers.js      la liste des fichiers du salon et leur téléchargement (version complète, ou allégée pour les téléphones)
/js/preparation.js   prépare la carte graphique pendant que les fichiers arrivent (ouverture plus rapide)
/js/rendu_ordinateur.js  l'image du salon sur ordinateur : effets, très haute définition, trois niveaux de qualité
/js/rendu_telephone.js   l'image du salon sur téléphone et tablette : finesse choisie selon l'appareil
/js/halos.js         le halo des lumières vives sur téléphone
/js/cinema.js        réglages de l'image communs aux deux (vignettage, grain, halo)
/js/tele_page.js     la télé en plein écran sur téléphone : le menu est affiché par la page, donc parfaitement net
/js/scene.js         le salon (meubles, lumières, ambiance) + ressources 3D
/js/avatar.js        l'avatar, sa pose assise (objet POSE), son visage (objet VISAGE) et la manette
/js/cheveux.js       la coupe de cheveux de l'avatar (objet COUPE)
/js/tvmenu.js        le menu de la télé : accueil en vignettes, écran de chaque section (réglages dans l'objet MENU)
/js/tvmenu_telephone.js  le même menu, redessiné en plus gros pour les téléphones
/js/dessin.js        les outils de dessin partagés par ces deux menus (textes, icônes)
/js/sound.js         les sons d'interface (synthétisés, aucun fichier audio)
/js/effects.js       le rendu « cinéma » de l'ordinateur (vignettage, grain, contours lissés)
/js/eclairage.js     la lumière selon l'heure et la météo (réglages dans l'objet ECLAIRAGE)
/js/meteo.js         journées qui défilent, météo, température, pluie/neige, thermostat (objet METEO)
/js/musique.js       les enceintes : lecteur et ambiances composées en direct (lo-fi, slow au saxo)
/js/content.js       lecture de content.json (partagé avec simple.html)
/js/icons.js         les icônes des sections
/assets/             ton avatar, le CV, les modèles 3D, textures, éclairage, images
/assets/telephone/   les mêmes modèles et textures, allégés pour les téléphones
```

---

## 1. Ton avatar

Pour l'instant, un **avatar réaliste** est assis à ta place (`assets/avatar.glb`) : un personnage de la bibliothèque
Microsoft Rocketbox (licence MIT, voir `assets/LICENCE-avatar.txt`), habillé d'un blazer gris, d'une chemise noire et d'un jean brut.
Pour mettre **ton** avatar, remplace simplement ce fichier : il sera posé sur le canapé, manette en main, animé.
(Si `avatar.glb` est absent, le mannequin blanc et noir `assets/mannequin.glb` prend sa place.)

1. Crée ton avatar à partir de tes photos sur **Avaturn** (avaturn.me) ou **MetaPerson** (metaperson.avatarsdk.com).
2. Exporte-le au format **GLB** (corps entier, avec squelette).
3. Renomme le fichier `avatar.glb` et place-le dans `assets/`.
4. Les téléphones utilisent une version allégée de l'ancien avatar : dans `js/fichiers.js`, à la ligne `'assets/avatar.glb'`,
   ne laisse que le premier nombre (par exemple `[2654]`). Ils prendront alors ton nouveau fichier.

Le site reconnaît les squelettes Avaturn, MetaPerson, Mixamo, 3ds Max « Biped » et les anciens fichiers Ready Player Me
(le service Ready Player Me a fermé en janvier 2026).
S'il dépasse 25 Mo, compresse-le avant de l'envoyer sur GitHub (outil en ligne comme [gltf.report](https://gltf.report), compression Draco ou Meshopt : le site sait les lire).

---

## 2. Modifier le contenu (`content.json`)

Ouvre le fichier avec un éditeur de texte (VS Code, Bloc-notes, ou directement sur GitHub, voir plus bas).
Change seulement le texte **entre guillemets**.

### Les 3 règles du format JSON
- Le texte est toujours entre guillemets droits : `"comme ceci"`.
- Une **virgule entre deux éléments**, mais **jamais après le dernier** d'une liste.
- Les apostrophes ne posent aucun problème : `"l'IA"`. Pour des guillemets à l'intérieur d'un texte, utilise « … ».

Si tu fais une erreur, le site affiche un message qui indique la ligne à vérifier.
Tu peux aussi coller ton fichier sur [jsonlint.com](https://jsonlint.com) pour le vérifier.

### Ajouter un élément dans une section
```json
"elements": [
  { "texte": "Premier élément", "detail": "Une phrase de détail" },
  { "texte": "Nouvel élément", "detail": "Ce qui s'affiche dans l'aperçu" }
]
```
- `texte` : le titre de l'élément (obligatoire)
- `detail` : le texte affiché sous le titre (facultatif)
- `lien` : une adresse ouverte au clic (`"https://…"`, `"mailto:…"`, ou un fichier du dossier `assets/` : PDF, vidéo…)
- `texteLien` : le texte écrit en bas de la carte à la place du texte automatique : « Ouvrir le PDF », « Voir le profil », « Ouvrir le lien »… (facultatif, par exemple `"Regarder la vidéo"`)

### Le menu de la télé : un accueil, puis un écran par section
Le menu fonctionne comme celui d'une console :
1. **L'accueil** n'affiche que les vignettes des sections, avec leur nom.
2. Quand on **lance** une section (Entrée ou clic), sa vignette grandit, remplit l'écran, puis la section s'ouvre sur **son propre écran**.
3. Un élément qui a une `"page"` s'ouvre en grand : c'est sa **fiche** (voir plus bas).
4. Un élément qui contient lui-même des `"elements"` est un **projet avec son propre écran** : il se lance comme une section, et Échap ramène à l'écran d'où l'on vient (voir plus bas).

Chaque section choisit la mise en page de son écran avec `"affichage"` :

| `"affichage"`  | Mise en page | Pensé pour |
|----------------|--------------|------------|
| `"profil"`     | carte d'identité à gauche (photo ou initiales, ce que tu recherches, ville), points clés à droite | Profil |
| `"cartes"`     | grandes cartes : titre, texte, et « Ouvrir la fiche » s'il y a une `"page"` (utilisé si rien n'est indiqué) | Projets |
| `"etiquettes"` | un titre et des étiquettes : le `detail` est découpé à chaque « · ». Les groupes forment une grille de trois par ligne, dans l'ordre du fichier : ceux d'une même ligne sont alignés et de même hauteur. La taille du texte s'adapte pour que tout tienne à l'écran, donc mieux vaut mettre sur la même ligne des groupes de taille proche | Compétences |
| `"frise"`      | frise chronologique : la date est la fin du `texte`, après le dernier « · » (ex. `"Vendeur · adidas · Étés 2020 – 2024"`) | Expériences, Formation |
| `"contact"`    | grandes touches avec une icône choisie d'après le `lien` (email, lien, PDF) | Contact |

- Sur un même écran, toutes les cartes ont la même taille de texte : la plus grande pour laquelle rien n'est coupé. Si un texte est vraiment trop long, il est coupé et « Lire la suite » ouvre le texte complet.
- S'il y a trop d'éléments pour l'écran, la section défile (flèches ou molette).
- Une section peut rester vide (`"elements": []`) : son écran n'affiche alors que son titre et son bouton.
- Tailles des vignettes, durée de l'animation de lancement et profondeur du fond animé : objet **`MENU`**, en haut de `js/tvmenu.js`.
- Les touches utiles sont écrites en bas à droite de la télé, sur ordinateur.

### Ajouter une fiche (texte long, image, lien)
```json
{
  "texte": "Serveur MCP · projet de groupe",
  "detail": "Résumé en une phrase",
  "page": {
    "titre": "Serveur MCP",
    "texte": ["Premier paragraphe…", "Deuxième paragraphe…"],
    "image": "assets/images/mcp.jpg",
    "lien": { "texte": "Voir sur GitHub", "url": "https://github.com/…" }
  }
}
```
Dépose les images dans `assets/images/` (JPG ou PNG, idéalement moins de 300 Ko, format paysage).

### Ajouter un projet qui a son propre écran
Dans l'onglet Projets, un élément peut contenir ses propres `"elements"` : il s'affiche alors comme une grande carte avec sa pastille (son icône sur ses couleurs) et, quand on l'ouvre, sa pastille grandit et il s'ouvre sur son écran, comme une section. C'est le cas de « Hackathon Brauman & K ».
```json
{
  "id": "mon-projet",
  "texte": "Nom du projet",
  "sousTitre": "La phrase affichée sous le nom",
  "detail": "Deux ou trois lignes de présentation, sur la carte",
  "icone": "trophy",
  "couleurs": ["#16307a", "#3d8bff"],
  "elements": [
    { "texte": "Première carte", "detail": "Résumé", "page": { "titre": "…", "texte": ["…"] } },
    { "texte": "Deuxième carte", "detail": "Résumé" }
  ],
  "bouton": { "texte": "Me contacter", "action": "section", "cible": "contact" }
}
```
- `"elements"` : les cartes de l'écran du projet. Elles s'écrivent comme celles d'une section (fiche, lien, image…).
- `"id"`, `"sousTitre"`, `"icone"`, `"couleurs"`, `"affichage"` et `"bouton"` sont facultatifs : sans eux, le projet reprend l'icône et les couleurs de sa section.
- Pour ajouter un projet, ajoute un bloc de ce type dans les `"elements"` de la section Projets : le premier de la liste s'affiche en premier. Seul, un projet occupe toute la largeur ; à partir de deux, ils se rangent deux par ligne, et l'écran défile au-delà de quatre.

### Ajouter ou retirer une section
- **Ajouter** : copie un bloc complet de section (de `{` à `}`), colle-le à l'endroit voulu, change son `"id"` (sans espace ni accent), son `"label"` (nom de la vignette) et son contenu.
- **Retirer** : supprime le bloc, ou ajoute `"masquer": true` dans la section pour la cacher sans la perdre.
- Le menu de la télé et la version simple s'adaptent tout seuls. Au-delà de 6 sections, les vignettes défilent (réglable avec `"vignettesVisibles"` dans `"reglages"`).

### Le bouton d'une section
| `action`    | Effet                                    | Exemple |
|-------------|------------------------------------------|---------|
| `"cv"`      | ouvre `assets/cv.pdf`                    | `{ "texte": "Voir mon CV", "action": "cv" }` |
| `"email"`   | ouvre la messagerie vers ton adresse     | `{ "texte": "M'écrire", "action": "email" }` |
| `"lien"`    | ouvre une adresse dans un nouvel onglet  | `{ "texte": "LinkedIn", "action": "lien", "cible": "https://…" }` |
| `"section"` | va vers une autre section                | `{ "texte": "Me contacter", "action": "section", "cible": "contact" }` |

### Icônes, couleurs, photo, son
- `"icone"` : `user`, `route`, `school`, `briefcase`, `folder`, `star`, `file`, `mail`, `code`, `chart`, `trophy`, `heart`, `globe`, `link`, `book`, `gamepad`, `phone`, `bulb`.
- `"couleurs"` : deux couleurs pour le dégradé, par ex. `["#3d8bff", "#7c5cff"]` (choisis-les sur [coolors.co](https://coolors.co)). Le fond animé de la télé, le rétroéclairage du mur et la lumière de la manette prennent la couleur de la section affichée. Une couleur claire (jaune, orange, vert…) convient aussi : en plein écran, le fond l'assombrit pour que les textes blancs restent faciles à lire (réglage `clarte` de l'objet `MENU`).
- `"photo"` (dans `profil`) : chemin d'une photo carrée, ex. `"assets/images/photo.jpg"`. Elle remplace tes initiales en haut de la télé et dans l'onglet Profil, et s'affiche à côté de ton nom dans la version simple. Laisse `""` tant que tu n'en as pas.
- `"son"` (dans `reglages`) : `true` = sons d'interface activés par défaut. Le visiteur peut toujours les couper (bouton haut-parleur ou touche **M**).
- `"liens"` : laisse `"github": ""` vide pour masquer le bouton GitHub. `"afficherTelephone": true` affiche ton numéro dans la version simple.

---

## 3. Tester sur ton ordinateur

Un double-clic sur `index.html` **ne suffit pas** : le navigateur bloque la lecture de `content.json` depuis le disque.
Deux solutions simples :

- **VS Code** : installe l'extension *Live Server*, fais un clic droit sur `index.html` → *Open with Live Server*.
- **Python** (s'il est installé) : dans un terminal ouvert dans le dossier du site, tape
  `python3 -m http.server 8000`, puis ouvre <http://localhost:8000>.

Il faut une connexion Internet (Three.js et la police sont chargés depuis un CDN).

---

## 4. Publier gratuitement sur GitHub Pages (pas à pas)

### Première publication
1. Crée un compte sur [github.com](https://github.com) (gratuit).
2. En haut à droite, clique sur **+** → **New repository**.
   - Nom : `portfolio` (ton site sera à `https://TON-PSEUDO.github.io/portfolio/`).
     Astuce : si tu nommes le dépôt exactement `TON-PSEUDO.github.io`, l'adresse sera `https://TON-PSEUDO.github.io/`.
   - Coche **Public**, puis **Create repository**.
3. Sur la page du dépôt, clique sur **uploading an existing file**.
4. Ouvre le dossier du site sur ton ordinateur, **sélectionne tout son contenu** (pas le dossier lui-même : `index.html`, `simple.html`, `content.json`, `README.md`, les dossiers `js` et `assets`) et glisse-le dans la page.
   Attends que tous les fichiers apparaissent dans la liste.
5. En bas, clique sur **Commit changes**.
6. Va dans **Settings** (onglet du dépôt) → **Pages** (menu de gauche).
   Sous *Build and deployment* : *Source* = **Deploy from a branch**, *Branch* = **main** et **/ (root)** → **Save**.
7. Attends 1 à 2 minutes, recharge la page : l'adresse de ton site s'affiche en haut (*Your site is live at…*).

> Limite : l'envoi par le site GitHub accepte des fichiers jusqu'à 25 Mo (voir la partie 1 pour compresser l'avatar).

### Mettre à jour le contenu ensuite
1. Sur GitHub, ouvre `content.json`, clique sur le **crayon** (Edit).
2. Modifie, puis **Commit changes**.
3. Le site se met à jour en 1 minute environ. S'il n'a pas changé : recharge avec **Ctrl + F5** (ou **Cmd + Maj + R** sur Mac).

Pour remplacer un fichier (CV, avatar, image) : ouvre le dossier sur GitHub → **Add file** → **Upload files** → glisse le nouveau fichier avec **le même nom** → **Commit changes**.

### Bel aperçu quand tu partages le lien (LinkedIn, WhatsApp…)
Une fois le site en ligne, ouvre `index.html` et `simple.html` sur GitHub (crayon) et remplace, dans la ligne `og:image`,
`assets/images/apercu.jpg` par l'adresse complète, par exemple
`https://TON-PSEUDO.github.io/portfolio/assets/images/apercu.jpg`. LinkedIn affichera alors l'image du salon sous ton lien.

---

## 5. Ajuster la pose de l'avatar

Tout est dans l'objet **`POSE`**, en haut de `js/avatar.js` (angles en degrés, distances en mètres).
Ajoute `?pose&intro=0` à l'adresse (ex. `http://localhost:8000/?pose&intro=0`) pour figer l'animation pendant tes réglages.

La hauteur d'assise et la distance au dossier sont **détectées automatiquement** sur le canapé.

| Réglage | Effet |
|---------|-------|
| `placement.x` | décale l'avatar vers la gauche ou la droite du canapé |
| `placement.assise` | monte/descend l'avatar sur le coussin (s'il s'enfonce ou flotte) |
| `placement.distanceDossier` | avance/recule l'avatar par rapport au dossier |
| `placement.hauteurBassin`, `placement.z` | valeurs fixes (en mètres) à la place de la détection automatique |
| `placement.tailleCible` | force une taille (ex. `1.78`) si l'avatar paraît trop grand ou petit |
| `bassin.bascule`, `dos.inclinaison` | avachi dans le canapé ↔ penché vers l'écran |
| `tete.inclinaison`, `tete.rotation` | direction du regard |
| `jambes.piedsAvant`, `piedsEcart`, `genouxEcart` | position des pieds et ouverture des genoux (cuisses et genoux suivent automatiquement) |
| `manette.avant`, `hauteur`, `inclinaison` | position et inclinaison de la manette (bras, mains et doigts viennent la saisir) |
| `coudes.ecart`, `coudes.arriere` | coudes plus ou moins écartés du corps |
| `prise2.long`, `D`, `N`, `recul` | place des paumes sur les poignées et orientation des mains (réglés par optimisation : pouces au centre des joysticks, index sur les gâchettes, aucun doigt qui traverse la coque) |
| `prise2.serrage` | doigts plus ou moins resserrés les uns contre les autres |
| `prise2.rayonDoigt`, `rayonPouce` | épaisseur des doigts : les doigts se referment jusqu'à toucher la coque |
| `animation` | respiration, mouvements de tête, jeu des pouces et des gâchettes, sursauts (mettre `0` ou `false` pour couper) |

**La manette** (`js/manette.js`, forme dans `js/manette_forme.js`) est un design original : coque lisse générée à partir d'une forme mathématique (`assets/models/manette.glb`), joysticks qui s'inclinent sous les pouces, gâchettes qui s'enfoncent sous les index, anneau lumineux à la couleur de la section. Couleurs dans l'objet `MANETTE`. La même forme sert à poser chaque doigt exactement sur la surface.

**Le rendu de la peau** (`RENDU_PEAU` dans `js/avatar.js`) : lumière diffusée sous la peau (ombres douces et chaudes), pores, léger film brillant, duvet, silhouettes arrondies (subdivision). **Les yeux** (`RENDU_YEUX`) : cornée qui accroche les reflets, clignements naturels, petits mouvements du regard.
**Les cheveux** (`js/cheveux.js`, objet `COUPE`) : une vraie coupe en volume, mi-long dégradé. Environ 13 000 mèches sont posées sur le crâne : longues et coiffées vers l'arrière sur le dessus, courtes et dégradées sur les côtés et la nuque, sans pattes devant les oreilles (la photo de la tête est retouchée au chargement : la peau voisine remplace les cheveux peints à cet endroit). Derrière la tête, les cheveux raccourcissent régulièrement du dessus jusqu'à la nuque (pas de « marche ») et descendent un peu plus bas au milieu ; tout en bas, on voit la coupe courte et la nuque naturelle de la photo, ombrée sous les cheveux longs pour que le passage des mèches à la photo ne se voie pas. Tout se règle dans `COUPE` : longueurs (`devant`, `dessus`, `couronne`, `cotes`…), hauteur du dégradé (`ligne`), arrière de la tête (`dosHaut`, `dosBas`, `creuxNuque`, `nuque`, `nuqueFondu`, `calmeDos`), dégradé vers la photo (`photo`, `degrade`, `ombre`), `pattes` (`null` pour les garder), couleur (`clarte`, `gris`), reflet (`reflet`), nombre de mèches (`brins`). Si la coupe ne peut pas être créée (autre avatar, image illisible), les mèches du fichier restent en place (`RENDU_CHEVEUX`).
**Le visage** (`VISAGE` dans `js/avatar.js`) : léger sourire, paupières détendues, sourcils desserrés (0 partout = le visage du fichier). Au lancement, l'avatar regarde le visiteur un instant, puis retourne à son écran : part de la tête et des yeux dans `VISAGE.accueil`, instants dans `INTRO.regard` (`js/main.js`).

Si ton fichier GLB contient des animations, un menu **Animation** apparaît en haut à droite pour les essayer.
Si l'avatar n'apparaît pas alors que `avatar.glb` est bien présent, ouvre la console du navigateur (F12) : la liste des os trouvés y est affichée.

---

## 6. Le décor 3D (déjà inclus)

Le salon : grande **baie vitrée** sur une forêt de sapins dans la brume, mur de la télé en **enduit** (béton ciré),
**panneau à tasseaux** en noyer avec trois étagères noires, **meuble TV suspendu** (façades anthracite, plateau en chêne,
niche avec ampli), **bandeau LED** au plafond, la **console** debout sur le meuble, la **lampe arc** en laiton,
un grand tapis, une table basse noire, un pouf et un fauteuil.
À gauche de la télé, un **tableau** dans un cadre en noyer, éclairé par une liseuse en laiton qui suit l'heure.
Un clic dessus (ou un toucher) approche la caméra pour le voir de près ; un autre clic, `Échap` ou « Retour au salon » ramène au canapé.
Réglages : `PENCHER`, en haut de `js/main.js` (effet de profondeur quand la souris bouge) et `NETTETE_DE_PRES`, en haut de `js/scene.js`.

| Fichier | Contenu |
|---------|---------|
| `assets/models/canape.glb` | canapé en velours incurvé, recoloré en gris anthracite (remplace le canapé dessiné en code) |
| `assets/models/fauteuil.glb` | fauteuil en velours, recoloré en beige, près de la lampe |
| `assets/models/plante.glb` | plante en pot, à côté de la baie |
| `assets/images/tableau.jpg` | la toile du tableau (photo recadrée). Pour en changer : remplacer l'image, puis ajuster `rapport` (largeur ÷ hauteur) dans l'objet `TABLEAU` de `js/scene.js` |
| `assets/textures/parquet/` | parquet en chêne clair : `couleur.jpg`, `rugosite.jpg`, `normale.jpg` (relief) |
| `assets/textures/enduit/` | enduit du mur de la télé (couleur, brillance, relief) |
| `assets/textures/chene/` | chêne clair du plateau et de l'embrasure de la baie |
| `assets/textures/tapis/` | laine du tapis |
| `assets/textures/mur/`, `bois/`, `tissu/` | reliefs fins du plâtre, du bois et du tissu (`normale.jpg`) |
| `assets/hdri/salon.exr` | éclairage d'ambiance et reflets réalistes |
| `assets/telephone/` | les mêmes modèles et textures, en plus léger, pour les téléphones et les tablettes (3 Mo au lieu de 7,5) |
| `assets/images/apercu.jpg` | photo du salon, 1200 × 630 (version simple sur ordinateur, et image affichée quand on partage le lien) |
| `assets/images/salon-telephone.jpg` | photo du salon, en haut de la version simple sur téléphone. Ces deux photos sont à refaire si le salon, l'avatar ou l'accueil de la télé change |

Les couleurs des modèles se changent dans `"teintes"` (dans `OPTIONAL_ASSETS`, en haut de `js/scene.js`).
La forêt vue par la baie est dessinée en code et change avec l'heure (voir la partie 7).

Tout est **facultatif** : si un fichier manque, la version dessinée en code est utilisée.
Les fichiers du salon sont **listés dans `js/fichiers.js`** : un fichier ajouté ou renommé doit l'être aussi dans cette liste, avec son poids en Ko.
Le deuxième nombre d'une ligne est le poids de la version allégée des téléphones : si tu remplaces un fichier, efface ce nombre pour qu'ils prennent le nouveau.
Pour changer de décor, remplace un fichier en gardant son nom, ou modifie `OPTIONAL_ASSETS` en haut de `js/scene.js` :
`"remplace"` remplace un objet dessiné en code (`canape`, `plante` ou `lampe`), `"position": [x, z]` ajoute un objet,
`"rotation"` l'oriente (en degrés) et `"echelle"` règle sa taille (`1` = taille réelle, `"ajuster"` = taille de l'objet remplacé).
Ressources gratuites : [Poly Haven](https://polyhaven.com) (HDRI `.hdr`, textures, modèles), en version 1K pour rester léger.

---

## 7. Les journées défilent, avec la météo

Le salon vit sa propre journée : elle démarre à l'heure réelle du visiteur, puis **24 h passent en 4 minutes**
(aucun service externe). La lumière suit l'heure :

| Heure | Ambiance |
|-------|----------|
| 21 h – 6 h | nuit : forêt sombre sous les étoiles, clair de lune bleuté par la baie, lampes et bandeau LED allumés, la lueur de la télé éclaire l'avatar |
| 6 h – 8 h | aube : ciel orange et rose, soleil rasant et chaud par la baie (taches de lumière sur le mur de la télé), les lampes s'éteignent peu à peu |
| 8 h – 18 h | jour : soleil par la baie, la tache de lumière traverse la pièce jusqu'au tapis avec des ombres nettes (meubles, montant de la baie) |
| 18 h – 21 h | crépuscule : ciel orange puis violet, lumière dorée et basse sur le canapé, les lampes se rallument peu à peu |

**La météo** est tirée au hasard chaque jour (à 4 h du matin du salon) et change en douceur :

| Météo | Ce qu'on voit | Températures |
|-------|---------------|--------------|
| Grand soleil | ciel bleu pur, soleil plus fort, ombres franches ; la nuit, ciel étoilé | 12 à 30 °C |
| Nuageux | ciel gris, plus de soleil direct, lampes allumées | 7 à 18 °C |
| Pluie | pluie qui tombe dehors, rideau de pluie sur la forêt, gouttes et coulures sur la vitre | 5 à 14 °C |
| Neige | flocons, sapins enneigés, givre dans les coins de la vitre | −6 à 2 °C |

**Le thermostat** est accroché sur le mur de la télé, entre la baie et le tableau. Son écran affiche la température,
la météo et l'heure du salon. Un clic dessus (ou sur le bouton thermomètre en haut à droite) ouvre un petit panneau :
- en haut, la température, la météo, et la température la plus basse et la plus haute du jour ;
- **Météo** : Auto (au hasard) ou une météo au choix ;
- **Moment de la journée** : Matin, Midi, Soir ou Nuit. Le salon s'y rend et y reste ; avec **Auto**, les journées défilent de nouveau ;
- sous ces boutons, l'heure du salon sur une ligne aux couleurs du ciel : le soleil (ou la lune) se fait glisser pour choisir une heure précise.

Pour tester, ajoute à l'adresse :
- `?meteo=soleil`, `?meteo=nuageux`, `?meteo=pluie` ou `?meteo=neige` : météo forcée ;
- `?heure=7h30` : heure de départ du salon ; `?cycle=60` : une journée en 60 s ;
- `?cycle=0&heure=12` : heure figée ; `?cycle=0` seul : le salon suit l'heure réelle, comme avant.

Dans la console (F12) : `__portfolio.heure(19.5)`, `__portfolio.meteo('neige')` (ou `'auto'`).

**Les réglages** :
- durée d'une journée, chances de chaque météo, températures, quantité de pluie et de neige : objet **`METEO`**, en haut de `js/meteo.js` (l'heure de Matin, Midi, Soir et Nuit : `MOMENTS`, juste après) ;
- horaires, couleurs, intensités, course du soleil : objet **`ECLAIRAGE`**, en haut de `js/eclairage.js` ;
- position du thermostat : `THERMOSTAT`, en haut de `js/scene.js`.

---

### Musique (l'enceinte)

Deux enceintes sur pied encadrent le meuble TV. Un clic sur l'une d'elles, ou sur le bouton ♪ en haut à droite, lance la musique.
Rien ne démarre tout seul. Un petit lecteur apparaît en bas à droite (titre, précédent / suivant, pause, volume).
Un second clic referme le lecteur et coupe la musique ; la croix du lecteur et la touche `Échap` font pareil.
La musique baisse quand on navigue dans la télé, et le bouton son la coupe.

- **Par défaut**, l'enceinte joue 4 ambiances composées en direct par le navigateur (aucun fichier, aucun droit à payer) :
  « Lo-fi du salon », « Pluie sur la forêt », « Fin de soirée » et « Saxo de minuit », un slow années 80 au saxophone
  (mélodie et grille originales, écrites dans `STATIONS` en haut de `js/musique.js`).
- **Pour mettre tes morceaux** : copie tes MP3 dans `assets/musique/`, puis liste-les dans `content.json` :

```json
"musique": {
  "volume": 0.6,
  "pistes": [
    { "titre": "Nom du morceau", "artiste": "Nom de l'artiste", "fichier": "assets/musique/morceau.mp3" }
  ]
}
```

  Dès qu'un morceau est listé, il remplace les ambiances composées en direct.
- ⚠️ Uniquement des morceaux **libres de droits** (bibliothèque audio YouTube, Pixabay Music, Free Music Archive en licence CC…).
  Si la licence demande de citer l'artiste, ajoute-le dans la partie « Crédits ».
- Préfère des MP3 légers (128 à 192 kbit/s) : quelques Mo par morceau.

---

## 8. Qualité, performance et accessibilité

- **3 niveaux de qualité sur ordinateur** (`haute`, `moyenne`, `basse`) : ombres, occlusion ambiante, halo lumineux, rendu cinéma, poussière dans la lumière et résolution. Si l'image saccade, la qualité baisse toute seule d'un cran, et elle remonte dès que l'ordinateur suit de nouveau. Au plus bas, la version simple est proposée. Pour les téléphones, voir plus bas.
- **Image fine** : en qualité `haute`, le salon est calculé à la pleine finesse de l'écran (réglage `pixelRatio` dans `js/rendu_ordinateur.js`, 2 pixels par point au maximum) et ses contours sont lissés (`msaa`). Seul le dessin du salon est lissé, pas chaque effet (`PasseScene` dans `js/effects.js`) : la carte graphique travaille moins qu'avant pour une image plus nette.
- **Très haute définition** : sur un écran ordinaire (un pixel par point), le salon et la télé sont dessinés jusqu'à deux fois plus fins que l'écran, puis réduits : les contours, les textes et les photos sont nets même de loin. Le site chronomètre quelques images pendant le chargement et choisit la finesse que la carte graphique peut tenir (réglages `TRES_FIN` dans `js/rendu_ordinateur.js`). Un écran très fin (Retina) garde sa propre finesse. Sur un écran à 120 ou 144 images par seconde, le site en dessine une sur deux si besoin, toujours au même rythme.
- **Menu net** : quand la télé est en plein écran, l'image est calculée plus finement et le menu est dessiné à la taille exacte qu'il occupe à l'écran (réglages `pixelRatioTV` dans `js/rendu_ordinateur.js`). Si l'ordinateur peine, la très haute définition est abandonnée en premier, puis ce réglage, avant toute baisse de qualité.
- **Ouverture rapide** : tous les fichiers sont demandés dès la première seconde (`js/fichiers.js`), et la carte graphique prépare chaque objet dès qu'il arrive, sans attendre les autres (`js/preparation.js`).
- Paramètres utiles dans l'adresse : `?3d` (ouvre le salon sur téléphone, sans passer par la version simple), `?qualite=basse`, `?finesse=2` (force la très haute définition, de 1 à 2), `?auto=0` (aucun réglage automatique), `?intro=0` (sans intro), `?pose` (animation figée), `?heure=12` (heure du salon), `?meteo=pluie` (météo). Pour vérifier après une modification du code : `?verifier` (signale les erreurs graphiques dans la console), `?rendu=telephone` ou `?rendu=ordinateur` (force l'un des deux moteurs d'image), `?fichiers=complets` (le téléphone prend les fichiers de l'ordinateur).
- Pluie et neige sont animées par la carte graphique ; en qualité basse, il y a deux fois moins de gouttes et de flocons.
- **Sans WebGL** (vieux appareil) : redirection automatique vers `simple.html`.
- **Clavier** : `Entrée` ouvre la télé · sur l'accueil, `← →` choisissent une vignette et `Entrée` la lance · dans une section, `← → ↑ ↓` se déplacent, `Entrée` ouvre un élément (fiche ou lien) et `↑` depuis la première ligne atteint le bouton de la section · `Échap` revient en arrière (fiche → section → accueil → salon) · `M` coupe ou remet le son. `Échap` ramène aussi du tableau au salon, et ferme les panneaux du thermostat et de la musique. L'intro se passe avec `Échap` ou le bouton *Passer*.
- Le contenu de la télé est lu par les lecteurs d'écran, le lien **Version simple** est toujours visible, et les animations sont réduites si le visiteur l'a demandé dans son système.
- Poids : environ 8 Mo pour le salon sur ordinateur, 3,4 Mo sur téléphone, 0,3 Mo pour la version simple.

### Sur téléphone
- **On arrive sur la version simple**, bien plus légère. En haut, la photo du salon et le bouton « Entrer dans le salon 3D » ouvrent la scène 3D (`index.html?3d`). Les tablettes et les ordinateurs arrivent directement dans le salon.
- **L'image est aussi fine que l'écran** (`js/rendu_telephone.js`) : le salon est dessiné en une seule fois, à la finesse de l'écran si le téléphone suit. Le site chronomètre quelques images pendant le chargement pour choisir, puis corrige si le téléphone chauffe. Réglages : objet `REGLAGES`, en haut du fichier.
- **Le menu de la télé passe en gros** (`js/tvmenu_telephone.js`) : mêmes sections, mêmes textes, mais des lettres deux fois plus grandes et rien de coupé ; le contenu défile au doigt. En plein écran, c'est la page qui l'affiche (`js/tele_page.js`) : le texte est aussi net que sur n'importe quel site.
- **Téléphone tenu droit** : la télé s'affiche tournée, comme une vidéo, et un message invite à tourner le téléphone.
- **Le bouton ou le geste « retour »** remonte d'un écran (fiche → section → accueil → salon) au lieu de quitter le site.
- Réglages : objet **`TACTILE`**, en haut de `js/main.js` (taille à partir de laquelle le menu passe en gros, marge autour de la télé, élan du défilement).

---

## 9. Référencement (Google, LinkedIn)

Le titre et la description affichés par Google et lors d'un partage de lien sont dans les balises `<title>` et `<meta name="description">` au début de `index.html` et `simple.html`. Ce sont les seules lignes de HTML que tu pourrais vouloir changer (par exemple si ta recherche d'alternance évolue).
`simple.html` est la page la mieux lue par les moteurs de recherche : c'est elle qu'il vaut mieux envoyer aux recruteurs pressés.
L'image montrée lors d'un partage est `assets/images/apercu.jpg` (1200 × 630), annoncée par les balises `og:image` des deux pages.

---

## 10. Dépannage

| Problème | Solution |
|----------|----------|
| Message « Erreur de saisie dans content.json » | regarde la ligne indiquée (et celle juste au-dessus) : virgule manquante ou en trop, guillemet oublié |
| « Impossible de lire content.json » en local | ne pas ouvrir le fichier par double-clic : voir la partie 3 |
| Le mannequin reste à la place de ton avatar | `assets/avatar.glb` absent ou mal nommé (les majuscules comptent sur GitHub) ; sinon regarde la console (F12) |
| L'avatar flotte ou s'enfonce dans le canapé | ajuste `POSE.placement.assise` |
| Un fichier ajouté ou remplacé dans `assets/` n'apparaît pas (ou seulement sur ordinateur) | mets à jour sa ligne dans `js/fichiers.js` (voir la partie 6) |
| Mes changements n'apparaissent pas en ligne | attends 1 à 2 minutes puis recharge avec Ctrl + F5 |
| Le site est lent sur un vieil ordinateur | il règle sa qualité seul ; sinon ajoute `?qualite=basse` ou utilise `simple.html` |
| Pas de son | clique une fois dans la page (les navigateurs l'exigent), vérifie le bouton haut-parleur |

---

## Crédits

- Canapé « Glam Velvet Sofa » © 2021 Wayfair LLC — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Plante « Diffuse Transmission Plant » © 2024 Darmstadt Graphics Group — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Fauteuil « Sheen Chair » © 2020 Wayfair LLC — CC0
- (modèles issus des [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets), optimisés pour le web)
- Éclairage HDRI : Poly Haven (CC0), via [pmndrs/assets](https://github.com/pmndrs/assets) ; reliefs de matières : pmndrs/assets (CC0)
- Avatar : bibliothèque [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) © 2020 Microsoft — licence MIT (tenue retouchée pour ce projet)
- Mannequin « X Bot » : Adobe Mixamo
- Parquet, enduit, chêne et tapis : textures générées pour ce projet · Moteur 3D : [Three.js](https://threejs.org)
