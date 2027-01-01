# SansAgents

Vendre, louer ou acheter entre particuliers, sans agence.

## Qui nous sommes

SansAgents met en relation directe un propriétaire et un acheteur ou un locataire. Le site doit donner une impression : **c'est simple, c'est clair, je peux le faire seul.** Chaque page répond à une question et propose une action.

## Comment on écrit

- On dit **vous**. Des phrases courtes, des mots de tous les jours.
- On commence par l'information utile, pas par une promesse. « Publiez gratuitement » plutôt que « Découvrez notre solution ».
- On donne des chiffres exacts et vérifiables : « 0 % de commission pour toute annonce publiée avant le 1er juin 2028 ».
- Un bouton dit ce qu'il fait : « Publier mon avis », « Déposer une annonce ». Jamais « Valider » ou « OK ».
- Une erreur dit quoi faire : « Écrivez au moins 10 caractères. »
- Pas de point d'exclamation dans les titres, pas d'émoji, pas de faux avis, pas de faux chiffres.

## Le logo

Une clé blanche sur un carré rouge arrondi, suivie de **Sans** (encre) et **Agents** (rouge). Sur fond marine, « Sans » devient blanc. Le carré seul sert d'icône d'onglet et de téléphone. On ne change ni les couleurs ni l'ordre, et on laisse autour un vide égal à la moitié du carré.

## Les couleurs

- **Le rouge sert à agir.** Une action principale par écran. Si tout est rouge, plus rien ne ressort.
- **Le marine ouvre et ferme les pages** : bandeau du haut, pied de page.
- **Trois gris pour le texte, pas un de plus** : `ink`, `body`, `muted`. Un gris plus clair devient illisible.
- Vert, ambre et rouge foncé annoncent un état, toujours avec un mot ou une icône. Le bleu est réservé à la carte.
- Le rouge du logo (`brand`) est un peu trop clair sous du texte blanc. Les boutons utilisent `action`, presque identique mais lisible.

## Le texte

Une seule police : **Figtree**. Texte courant à 15 px, secondaire à 14, aides à 13, étiquettes à 12. Les champs restent à 16 px sur téléphone : en dessous, l'iPhone zoome tout seul. Une ligne de lecture ne dépasse pas 860 px.

## La mise en page

- L'en-tête et le contenu partagent les **mêmes bords** : 1560 px, 40 px de marge. Sur téléphone : 16 à 18 px.
- Une page large se remplit avec des colonnes, jamais en étirant le texte.
- **Une seule largeur sur toutes les pages** (`sa-page.css`). Un formulaire a une colonne d'aide à côté. Un texte long a son sommaire à gauche et ses titres à côté du texte. Des cartes se rangent par trois. Jamais de colonne étroite seule au milieu.
- Le menu et le pied de page sont les mêmes partout. Le pied de page est écrit une seule fois, dans `sa-shared.js`.
- On parle d'abord de ce que la personne garde (« 12 500 € gardés »), ensuite de la preuve, puis d'une seule action.
- Sur téléphone, tout passe sur une colonne et chaque bouton fait au moins 44 px de haut.

## Les formes

Trois arrondis : 6 pour les étiquettes, 10 pour les boutons et champs, 16 pour les cartes et photos. Une bordure fine suffit ; l'ombre est réservée à ce qui flotte (menu, carte de contact, fenêtre).

## Les icônes

Tabler, version trait. Pleines pour les étoiles et les favoris choisis. Une icône accompagne un mot, elle ne le remplace pas, sauf fermer, zoomer et favori.

## Les photos

De vraies photos du bien, à la lumière du jour, cadrées droit. Jamais de photo d'agence ni de filigrane.

## Avant de mettre une page en ligne

1. Comprend-on en cinq secondes à quoi sert la page ?
2. Y a-t-il une seule action rouge ?
3. Toutes les couleurs et tailles sont-elles dans cette charte ?
4. Le contenu est-il aligné avec le logo ?
5. Est-ce lisible sur un téléphone, sans zoom ni défilement de côté ?

## Valeurs

| Nom | Valeur | Usage |
|---|---|---|
| brand | #E84533 | Rouge du logo, et seulement du logo. Aussi les grands aplats sans texte. |
| action | #D93B29 | Fond du bouton principal, avec texte blanc. Une seule action principale par écran. |
| action-text | #C93A2A | Liens, icônes et texte rouge sur fond clair. Aussi le survol du bouton principal. |
| brand-on-dark | #FF7A68 | Mot mis en avant dans un titre, sur fond marine uniquement. |
| brand-tint | #FFF0EE | Fond de pastille rouge ou de bloc à remarquer. Texte en action-text. |
| brand-line | #FFD8D3 | Bordure des blocs sur brand-tint. |
| navy | #0C1622 | Bandeau en haut de page et pied de page. Texte blanc. |
| navy-2 | #1C2E44 | Fin du dégradé marine du bandeau, cartes posées sur le marine. |
| ink | #16181D | Titres, prix, texte saisi dans les champs. |
| body | #3A3E46 | Texte courant. |
| muted | #5F646D | Texte secondaire, légendes, aides. Le gris le plus clair permis pour du texte sur fond blanc. |
| muted-on-dark | #A9AEB7 | Texte secondaire sur fond marine ou noir. |
| disabled | #B9BDC5 | Étoiles vides et éléments décoratifs. Jamais pour du texte à lire. |
| line | #E6E7EA | Bordure des cartes et séparateurs. |
| line-strong | #CFD2D8 | Bordure des champs et boutons neutres. |
| surface | #FFFFFF | Fond de page et de carte. |
| surface-2 | #F6F7F9 | Fond des blocs secondaires et des pages de formulaire. |
| surface-3 | #EEEFF1 | Puces, éléments inactifs. |
| success | #15803D | Gratuit, vérifié, terminé. |
| success-tint | #EAF7EF | Fond des messages de succès, texte en success. |
| warning | #8A5A00 | Attention, document à prévoir. |
| warning-tint | #FBF3DA | Fond des alertes, texte en warning. |
| error | #B42318 | Erreur de saisie ou échec. Toujours accompagné d'une phrase. |
| info | #1D4ED8 | Carte : trajets, zones de temps, focus clavier. Jamais pour un bouton principal. |
| star | #F59E0B | Étoiles de notation pleines, rien d'autre. |
