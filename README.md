# Le streaming musical en chiffres

**Visiter le site : https://krislkn.github.io/streaming-musical/**

Un tableau de bord public et gratuit qui réunit, au même endroit, les chiffres du streaming musical : le marché mondial, les plateformes, les artistes et les pays. Les données d'écoute sont relues automatiquement chaque jour. Le site est disponible en français et en anglais.

## Ce qu'on peut y faire

- **Chercher un artiste** parmi les 3 000 plus écoutés et ouvrir sa fiche complète : écoutes cumulées sur Spotify, vues YouTube, fans Deezer, catalogue Apple Music, titres et albums les plus écoutés, discographie, artistes proches.
- **Lire sa fiche d'identité** : naissance et âge, pays de naissance, décès s'il y a lieu, premier titre et premier album avec leur date.
- **Voir où un artiste est écouté** sur une carte du monde : écoutes cumulées par pays, écoutes du jour, part du pays.
- **Explorer un pays** : cliquer sur la carte pour voir ses dix premiers titres et ses artistes les plus écoutés du jour, sur 72 pays.
- **Suivre les classements du jour** sur Spotify, Apple Music et Deezer, et les 50 titres les plus écoutés de tous les temps.
- **Comprendre le marché** : revenus mondiaux, parts des plateformes, abonnés, prix en France, rémunération pour 1 000 écoutes, bilan du marché français.
- **Regarder Spotify de près** : utilisateurs, abonnés, chiffre d'affaires, redevances, effectifs.
- **Vérifier les sources** : chaque chiffre renvoie à son origine, avec ses limites écrites à côté.
- **Passer en anglais** avec le bouton EN du menu.

## Les pages

| Page | Contenu |
| --- | --- |
| [Marché](https://krislkn.github.io/streaming-musical/) | Revenus mondiaux, parts des plateformes, carte des écoutes, prix, rémunération, France |
| [Artistes](https://krislkn.github.io/streaming-musical/artistes.html) | Recherche et classement des 3 000 artistes les plus écoutés |
| Fiche artiste | Identité, chiffres cumulés par source, carte du monde, détail par plateforme, discographie |
| [Cartes](https://krislkn.github.io/streaming-musical/cartes.html) | Un artiste pays par pays, un pays titre par titre, artistes les plus internationaux |
| [Classements](https://krislkn.github.io/streaming-musical/classements.html) | Titres en tête du jour par plateforme et par pays |
| [Spotify](https://krislkn.github.io/streaming-musical/spotify.html) | Les comptes trimestriels du numéro un |
| [Sources](https://krislkn.github.io/streaming-musical/sources.html) | Inventaire des sources, méthode et limites |

## Comment c'est fait

Site statique indépendant, sans lien avec les plateformes citées. Aucune dépendance, aucune clé d'API, aucun serveur : il s'ouvre par double-clic et s'héberge gratuitement sur GitHub Pages. Un script Node.js, lancé chaque jour par GitHub Actions, relit les données et le site se republie. Les graphiques et les cartes sont dessinés en SVG et en HTML.

À savoir : les compteurs d'écoutes viennent d'une compilation non officielle (Kworb), les écoutes par pays ne comptent que les titres présents dans le top 200 de chaque pays, et Apple Music comme Deezer ne publient pas leurs nombres d'écoutes.

## Mise à jour des données

| Données | Fichier | Fréquence |
| --- | --- | --- |
| Écoutes par artiste, titres les plus écoutés, classements du jour, fiches détaillées, écoutes par pays | `data/live/live.js`, `data/live/geo.js`, `data/live/cumul.js`, `data/artistes/` | chaque jour, automatiquement (GitHub Actions, `.github/workflows/update-data.yml`) |
| Profil Deezer, catalogue Apple, biographie et état civil (Wikipédia, Wikidata) d'un artiste | lus en direct par le navigateur | à chaque visite |
| Marché, plateformes, prix, France, comptes Spotify | `data/*.csv` puis `data.js` | à la main, à chaque nouveau rapport |

Lancer la mise à jour soi-même (Node 18 ou plus) :

    node scripts/update.js          # tout
    node scripts/update.js --csv    # seulement data.js après modification d'un CSV

## Langues

Le site est en français ; le bouton EN du menu le passe en anglais. Les traductions sont dans `assets/en.js`, avec le texte français pour clé.

## Mise en ligne

1. Pousser ce dossier dans un dépôt GitHub public.
2. Settings › Pages › Deploy from a branch › `main`, dossier `/ (root)`.
3. Settings › Actions › General › Workflow permissions › « Read and write permissions ».

## Sources

IFPI (Global Music Report 2026), MIDiA Research, SNEP, résultats trimestriels de Spotify, Deezer, Tencent Music et Alphabet, rapport Loud & Clear, DemandSage, Similarweb, Kworb, API Deezer. Le détail et les corrections apportées sont sur la page Sources.
