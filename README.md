# Agendoux

Le site de l'app iPhone Agendoux : https://louisipro.github.io/agendoux/

| Page | Adresse |
|---|---|
| Accueil | `index.html` |
| Politique de confidentialité | `confidentialite.html` |
| Assistance | `assistance.html` |
| Mentions légales | `mentions-legales.html` |

## Activer le lien App Store

Quand l'app est en ligne, ouvre `index.html` et mets son numéro Apple dans `data-app-id` :

```html
<span id="app-store" class="bouton" data-app-id="1234567890">
```

Le numéro se trouve dans App Store Connect : ton app, « Informations sur l'app », « Identifiant Apple ». Le bouton passe alors de « Bientôt » à « Disponible sur l'App Store » et devient un vrai lien.

L'anneau en 3D de l'accueil est dessiné par `anneau.js`, sans bibliothèque.

La police M PLUS Rounded 1c est sous licence SIL Open Font License (`assets/LICENCE-police.txt`).
