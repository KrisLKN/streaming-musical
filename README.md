# Le streaming musical en chiffres

Tableau de bord statique du streaming musical, en cinq pages :

- `index.html` : le marché : revenus mondiaux, parts des plateformes, prix, rémunération par écoute, France
- `artistes.html` : recherche d'un artiste : écoutes Spotify, vues YouTube, profil Deezer en direct
- `artiste.html` : fiche complète d'un artiste, plateforme par plateforme, avec discographie et artistes proches
- `classements.html` : titres en tête du jour sur Spotify, Apple Music et Deezer
- `spotify.html` : les comptes de Spotify
- `sources.html` : inventaire des sources et méthode

Site indépendant, sans lien avec les plateformes citées. Aucune dépendance, aucune clé d'API, aucun serveur : il s'ouvre par double-clic et s'héberge gratuitement sur GitHub Pages.

## Mise à jour des données

| Données | Fichier | Fréquence |
| --- | --- | --- |
| Écoutes par artiste, titres les plus écoutés, classements du jour, fiches détaillées | `data/live/live.js`, `data/artistes/` | chaque jour, automatiquement (GitHub Actions, `.github/workflows/update-data.yml`) |
| Profil Deezer d'un artiste | lu en direct par le navigateur | à chaque recherche |
| Marché, plateformes, prix, France, comptes Spotify | `data/*.csv` puis `data.js` | à la main, à chaque nouveau rapport |

Lancer la mise à jour soi-même (Node 18 ou plus) :

    node scripts/update.js          # tout
    node scripts/update.js --csv    # seulement data.js après modification d'un CSV

## Mise en ligne

1. Pousser ce dossier dans un dépôt GitHub public.
2. Settings › Pages › Deploy from a branch › `main`, dossier `/ (root)`.
3. Settings › Actions › General › Workflow permissions › « Read and write permissions ».

## Sources

IFPI (Global Music Report 2026), MIDiA Research, SNEP, résultats trimestriels de Spotify, Deezer, Tencent Music et Alphabet, rapport Loud & Clear, DemandSage, Similarweb, Kworb, API Deezer. Le détail et les corrections apportées sont sur la page Sources.
