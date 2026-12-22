# VracConform

VracConform est une application locale de contrôle des bons de lavage et certificats ECD pour les transports de vrac alimentaire. Elle compare le produit précédent, le produit déclaré et le protocole de lavage avec les référentiels activés, puis produit une décision **conforme**, **sous réserve** ou **refusée**.

## Démarrage

Prérequis : Node.js 20 ou une version plus récente.

```bash
npm install
npm run dev
```

L’application est ensuite disponible à l’adresse indiquée par Vite, généralement `http://localhost:3000`.

Pour vérifier le projet avant livraison :

```bash
npm run lint
npm run build
```

## PWA et mode hors connexion

Après une première ouverture en ligne, l’application peut être installée sur une tablette ou un téléphone depuis le menu du navigateur (**Installer l’application** ou **Ajouter à l’écran d’accueil**). Le service worker met en cache l’interface et les ressources de l’application afin de permettre l’ouverture hors connexion.

Les contrôles et les pièces jointes restent disponibles hors connexion grâce au stockage local du navigateur. La veille ICRT / IDTF nécessite une connexion pour actualiser ses données ; elle conserve toutefois son dernier cache local.

## Publication GitHub Pages

Le workflow `.github/workflows/deploy-pages.yml` construit et publie automatiquement l’application à chaque push sur `main`.

Dans les réglages du dépôt GitHub, choisir **Settings → Pages → Source: GitHub Actions**. Après le premier déploiement, l’URL sera de la forme `https://<compte>.github.io/<nom-du-repo>/`.

## Utilisation au quai

### Contrôle express — pré-contrôle rapide

1. Ouvrir **Vérifier un bon**. Le mode **Contrôle express** est sélectionné par défaut.
2. Choisir le produit précédent (N-1), le produit déclaré (N) et le type de contenant.
3. Sélectionner le niveau de lavage réellement indiqué sur le bon.
4. Vérifier l’état du compartiment si le contexte de lavage le nécessite.
5. Lire le pré-contrôle en haut de l’écran. En cas de blocage, ne pas réceptionner ; sinon ouvrir **Vérification complète** pour prendre la décision finale et archiver le contrôle.

Le pré-contrôle est recalculé immédiatement. Il valide uniquement la compatibilité produit/protocole ; il ne remplace pas l’audit des contrôles terrain, des codes EFTCO, des documents, des scellés ou des allergènes.

### Règle de séquence utilisée

Pour un précédent **LR4** :

- compartiment propre après déchargement : aucun lavage humide ;
- résidus après déchargement : **A** ;
- résidus restant après nettoyage à sec : **B** ;
- résidus ou odeur après lavage à l’eau : **C**.

Cette table vient de l’[Annexe 9 du Guide de bonnes pratiques d’hygiène Céréales, Oléagineux et Protéagineux](https://agriculture.gouv.fr/sites/default/files/documents/pdf/gph_cereales_oleagineux_proteagineux_20145931_0001_p000_cle01f51c.pdf#page=127). Les régimes IDTF sont des minima et doivent être vérifiés dans la [base officielle ICRT/IDTF](https://www.icrt-idtf.com/), qui précise que les exigences peuvent évoluer.

### Vérification complète

Utiliser **Vérification complète** lorsque la réception nécessite une traçabilité détaillée. Ce mode permet de renseigner :

- les référentiels applicables ;
- l’état du compartiment, la station de lavage, l’eau et le certificat ECD ;
- les codes EFTCO présents sur le certificat ;
- la requalification LR1 et les contrôles allergènes ;
- le chauffeur, le transporteur, les scellés, le contrôleur et les observations.

Le panneau **Résultat de l’audit contradictoire** explique chaque écart et affiche les étapes techniques attendues.

## Fonctions complémentaires

- **Archive locale** : retrouver les contrôles enregistrés, rouvrir une vérification, exporter une sauvegarde JSON ou importer une sauvegarde.
- **Veille ICRT / IDTF** : consulter les actualités mises en cache et ajouter des produits IDTF locaux.
- **Techniques & EFTCO** : retrouver les repères opérationnels de lavage et de séchage.
- **Base LR / IDTF** : consulter le catalogue des produits et les régimes associés.
- **Allergènes & PDF** : accéder aux ressources documentaires disponibles dans l’application.

## Données et confidentialité

Les contrôles et les pièces jointes sont conservés dans le navigateur utilisé, notamment via le stockage local et IndexedDB. Ils ne sont pas envoyés vers un serveur externe par défaut. Une sauvegarde JSON régulière est recommandée avant de vider les données du navigateur ou de changer d’appareil.

## Structure du projet

- `src/App.tsx` : navigation et composition de l’application.
- `src/components/VerifyCertificateView.tsx` : parcours express et vérification complète.
- `src/lib/validationEngine.ts` : calcul du régime requis et audit du certificat.
- `src/hooks/` : archive locale et synchronisation de la veille IDTF.
- `src/data/referenceData.ts` : référentiels et données de base.
