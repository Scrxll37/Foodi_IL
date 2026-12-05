# RAPPORT DE PROJET WEB

## Foodi

**Application de commande et de livraison de repas**

| Information | Détails |
|---|---|
| Établissement | Université Ibn Zohr — Faculté des Sciences d’Agadir |
| Filière et semestre | IL — S5 |
| Module | Programmation Web Dynamique |
| Réalisé par | Faical Benouchen |
| Travail réalisé | Projet individuel |
| Année | 2026 |
| Dépôt GitHub | [Scrxll37/Foodi_IL](https://github.com/Scrxll37/Foodi_IL) |

**Centre d’excellence IT**

---

## Résumé

Foodi est une application web de commande et de livraison de repas. Elle met en relation des clients, des restaurants partenaires, des livreurs et un administrateur au moyen d’une interface React et d’une API développée avec Laravel. L’application permet notamment de consulter des restaurants et leurs menus, de créer et suivre des commandes, de gérer des profils selon leur rôle et de produire certains documents PDF.

Le backend expose des routes API protégées par authentification et contrôle de rôle. Les données métier sont organisées autour des utilisateurs, restaurants, menus, commandes, livraisons et adresses. L’application est conçue pour une base relationnelle MySQL. Les tests du backend et la compilation de production du frontend ont été vérifiés.

## Sommaire

1. Introduction
2. Contexte et objectifs
3. Analyse des besoins
4. Modélisation UML
5. Architecture et technologies
6. Conception de la base de données
7. Réalisation du frontend
8. Réalisation du backend
9. Communication entre React et Laravel
10. Fonctionnalités réalisées
11. Tests et vérifications
12. Démonstration du projet
13. Réalisation individuelle et gestion de versions
14. Difficultés rencontrées et solutions
15. Limites et perspectives
16. Conclusion
17. Captures de l’application

## 1. Introduction

Les services numériques ont simplifié la recherche de restaurants et la commande de repas. Un tel service doit toutefois coordonner plusieurs utilisateurs et plusieurs étapes : choix du restaurant, préparation de la commande, livraison et suivi.

Dans le cadre du module Programmation Web Dynamique, nous avons conçu Foodi, une application web qui illustre ce parcours. Le projet applique une architecture séparant l’interface utilisateur, l’API métier et la persistance relationnelle. Le présent rapport décrit les besoins, la modélisation, les choix techniques et les fonctionnalités effectivement présentes dans le code.

## 2. Contexte et objectifs

### 2.1 Contexte

Foodi propose un parcours de commande en ligne pour des restaurants, avec des espaces distincts pour les clients, les restaurants, les livreurs et l’administration. Le périmètre couvre aussi le traitement des candidatures de partenaires et plusieurs documents générés au format PDF.

### 2.2 Problématique

Comment proposer une application web qui centralise la consultation des menus, la gestion des commandes et leur livraison, tout en séparant les responsabilités des différents profils et en protégeant les opérations réservées aux utilisateurs authentifiés ?

### 2.3 Objectifs

- Développer une interface web dynamique avec React et TypeScript.
- Concevoir une API backend avec Laravel.
- Structurer les données dans une base relationnelle.
- Authentifier les utilisateurs et restreindre les fonctionnalités selon leur rôle.
- Mettre en œuvre les principales opérations de gestion nécessaires au parcours d’une commande.
- Modéliser le système à l’aide de diagrammes UML.
- Gérer les versions du projet avec Git et GitHub.
- Vérifier le fonctionnement du projet par des tests automatisés et une compilation de production.

### 2.4 Identité visuelle

Planche de présentation de l’identité visuelle Foodi.

**Figure 1 — Identité visuelle Foodi**

![Planche de branding Foodi : logo, palette, typographies et exemples d’application](brand.png)

## 3. Analyse des besoins

### 3.1 Acteurs

| Acteur | Besoins principaux |
|---|---|
| Visiteur | Découvrir l’application et accéder à la création d’un compte ou à la connexion. |
| Client | Consulter les restaurants et les menus, gérer ses adresses, passer une commande, suivre son état et consulter les commandes passées. |
| Restaurant partenaire | Gérer les informations du restaurant et traiter les commandes reçues. |
| Livreur | Consulter les propositions de livraison, mettre à jour sa disponibilité et l’état d’une livraison. |
| Administrateur | Consulter les utilisateurs, gérer certains comptes et traiter les candidatures des partenaires. |

### 3.2 Besoins fonctionnels

1. Créer un compte, se connecter et fermer sa session.
2. Vérifier l’adresse électronique par code et demander la réinitialisation d’un mot de passe.
3. Protéger les espaces privés et appliquer des autorisations selon le rôle.
4. Créer, consulter et modifier les données nécessaires aux parcours client, restaurant et livreur.
5. Annuler ou supprimer une commande en attente lorsque le parcours le permet.
6. Consulter les restaurants, leurs catégories et leurs plats.
7. Enregistrer des adresses de livraison et transmettre une commande.
8. Consulter et suivre les commandes et traiter les étapes de livraison.
9. Gérer des candidatures de livreurs et de restaurants, et produire certains documents PDF.

Les quatre opérations CRUD sont appliquées selon les entités concernées ; toutes les données ne disposent pas nécessairement d’une suppression générique.

### 3.3 Besoins non fonctionnels

- **Sécurité :** contrôler l’identité et le rôle de l’utilisateur côté serveur ; limiter certaines requêtes sensibles.
- **Maintenabilité :** séparer les routes, les contrôleurs, les modèles, les middlewares et les composants d’interface.
- **Utilisabilité :** fournir une interface organisée par parcours et par rôle.
- **Cohérence :** utiliser une base relationnelle et des identifiants pour relier les entités métier.
- **Compatibilité :** exposer les fonctionnalités backend au frontend au moyen d’une API HTTP JSON.

## 4. Modélisation UML

Les diagrammes suivants accompagnent l’analyse et la conception. Les diagrammes de cas d’utilisation, de classes, de données et de séquence sont fournis avec le projet.

### 4.1 Diagramme de cas d’utilisation

Ce diagramme présente les acteurs (client, restaurant, livreur et administrateur) et les actions auxquelles chacun peut accéder.

**Figure 2 — Diagramme de cas d’utilisation**

![Diagramme de cas d’utilisation de Foodi](diag/cas-utilisation.png)

Le cas « Évaluer une commande » apparaît dans la modélisation, mais l’évaluation n’est pas présentée comme une fonctionnalité finalisée dans la démonstration.

### 4.2 Diagramme de classes

Le diagramme de classes représente les principales entités du domaine, leurs attributs importants et les associations entre utilisateurs, restaurants, menus, commandes et livraisons.

**Figure 3 — Diagramme de classes**

![Diagramme de classes de Foodi](diag/classes.png)

### 4.3 Diagramme de séquence : commande

Ce diagramme décrit un scénario représentatif : le client choisit un restaurant et des plats, transmet sa commande, puis le système enregistre la demande et permet d’en consulter le suivi.

**Figure 4 — Diagramme de séquence du passage d’une commande**

![Séquence de passage d’une commande](diag/sequence-commande.png)

### 4.4 Modèle de données

Le modèle de données visualise les tables et leurs relations, en particulier les liens entre utilisateurs, adresses, restaurants, menus, commandes, détails de commande et livraisons.

**Figure 5 — Modèle relationnel de la base de données**

![Modèle relationnel de la base de données](diag/modele-donnees.png)

### 4.5 Diagramme de séquence : connexion

Ce diagramme représente la vérification des identifiants, le contrôle éventuel par code OTP et la création du jeton d’accès.

**Figure 6 — Diagramme de séquence de la connexion**

![Séquence d’authentification avec vérification OTP](diag/sequence-connexion.png)

## 5. Architecture et technologies

### 5.1 Architecture générale

Foodi suit une architecture en trois parties :

1. **Frontend :** application monopage React qui affiche les pages, gère les interactions et appelle l’API.
2. **Backend :** API Laravel qui valide les demandes, applique les règles métier, contrôle l’accès et renvoie des réponses JSON.
3. **Base de données :** base relationnelle qui conserve les utilisateurs et les données de commande, restaurant et livraison.

Les requêtes API passent par HTTP. Les fonctionnalités privées nécessitent un jeton d’authentification ; le serveur contrôle également le rôle autorisé pour chaque groupe de routes.

### 5.2 Technologies utilisées

| Partie | Technologies et outils |
|---|---|
| Interface | React 19, TypeScript, React Router |
| Styles et composants | Tailwind CSS, Lucide React |
| Cartographie | Leaflet |
| Outil frontend | Vite |
| Backend | PHP 8.3, Laravel 13 |
| Authentification API | Laravel Sanctum |
| Génération de PDF | DomPDF |
| Base de données prévue | MySQL |
| Tests backend | PHPUnit via la commande Laravel `artisan test` |
| Gestion de versions | Git et GitHub |

## 6. Conception de la base de données

La base de données organise les informations autour des entités métier principales. Les tables et relations sont créées ou complétées par les migrations Laravel. Le modèle `User` déclare notamment des relations avec les adresses, commandes, livraisons, candidatures/profils de livreur, restaurants gérés, avis, notifications et points de fidélité.

| Groupe | Entités représentatives | Rôle |
|---|---|---|
| Comptes et accès | `users`, `personal_access_tokens`, `email_verification_codes` | Comptes, rôles, statuts, jetons API et vérification par code. |
| Restaurants et menus | `restaurants`, `restaurant_managers`, `cuisine_types`, `menu_categories`, `menu_items` | Informations des restaurants, gestionnaires, catégories et plats. |
| Clients | `customer_addresses`, `cart_items`, `favorite_restaurants` | Adresses et éléments associés au parcours client. |
| Commandes | `orders`, `order_items`, `order_status_logs`, `payments` | Commande, lignes de commande, historique et informations de paiement. |
| Livraison | `driver_profiles`, `deliveries`, `delivery_offers`, `driver_location_logs` | Profil du livreur, propositions, livraison et données de localisation. |
| Administration et suivi | `platform_settings`, `notifications`, `activity_logs`, `daily_platform_metrics` | Paramètres de la plateforme, notifications et suivi de l’activité. |

Une commande référence son client et son restaurant, et contient une ou plusieurs lignes. Une livraison est associée à une commande et peut être attribuée à un livreur. Un restaurant possède des catégories et des plats ; un utilisateur peut gérer un ou plusieurs restaurants selon les associations prévues.

Les environnements de développement, de test et de déploiement doivent utiliser une configuration de base de données adaptée. Les migrations doivent être vérifiées par rapport au schéma réellement déployé avant toute exécution sur une base contenant des données importantes.

## 7. Réalisation du frontend

Le frontend est développé avec React et TypeScript. Les pages sont organisées par parcours : accueil, authentification, liste et détail des restaurants, adresses, commandes, suivi, candidature et tableaux de bord.

Le routage est centralisé dans `App.tsx`. Des composants de contrôle redirigent les visiteurs non connectés vers la connexion et empêchent un rôle d’accéder aux espaces réservés aux autres rôles. Les éléments d’interface réutilisables (fenêtre du panier, notifications, cartes et formulaires) sont séparés dans des composants.

Les appels HTTP sont regroupés dans un service API, tandis que le contexte applicatif partage les informations de session et d’utilisateur entre les pages. Cette séparation évite de mélanger toute la logique de navigation, de présentation et d’accès au backend dans un seul composant.

Les espaces principaux sont :

- **Client :** découverte des restaurants, consultation des menus, panier, adresses et commandes.
- **Restaurant :** tableau de bord partenaire et gestion des commandes.
- **Livreur :** tableau de bord, offres de livraison et étapes de prise en charge.
- **Administration :** gestion des utilisateurs, des restaurants et des candidatures.

## 8. Réalisation du backend

Le backend est une application Laravel qui expose ses fonctionnalités sous forme de routes API. Les routes regroupent les opérations publiques, les opérations accessibles à tout utilisateur connecté et les opérations réservées à un rôle précis.

Les contrôleurs API traitent des domaines tels que l’authentification, les restaurants, les commandes, les adresses, les notifications, les candidatures et la livraison. Les modèles Eloquent représentent les données et leurs relations. Le middleware de rôle complète l’authentification Sanctum pour restreindre les routes selon le profil.

L’API comprend également des opérations de production de documents PDF : reçus de commande, documents de candidature et rapports/statistiques de restaurant ou de livreur. Les routes correspondantes sont protégées par authentification et contrôle de rôle.

## 9. Communication entre React et Laravel

Le frontend envoie des requêtes HTTP vers les routes de l’API Laravel et reçoit des réponses JSON. Pour les opérations authentifiées, le jeton Sanctum est transmis avec la requête. Le backend identifie l’utilisateur à partir de ce jeton, vérifie son rôle, valide les données reçues et renvoie le résultat ou une erreur exploitable par l’interface.

Le parcours d’une commande suit les étapes générales suivantes :

1. Le client choisit un restaurant et les plats souhaités.
2. Le frontend transmet les informations de commande à l’API.
3. Laravel vérifie la demande et enregistre la commande et ses lignes.
4. Le restaurant et le livreur traitent les étapes qui leur sont accessibles.
5. Le client consulte le statut de sa commande à l’aide de l’espace de suivi.
6. Un reçu PDF peut être téléchargé lorsque la route correspondante est autorisée.

Les échanges représentés dans les figures 4 et 6 illustrent respectivement le passage d’une commande et l’authentification entre le frontend, l’API et les services concernés.

## 10. Fonctionnalités réalisées

Les fonctionnalités ci-dessous sont recensées à partir des routes backend et des pages/composants présents dans le projet. Leur démonstration doit être faite avec un compte et un environnement opérationnels.

| Domaine | Fonctionnalités présentes dans le projet |
|---|---|
| Authentification | Inscription, connexion, déconnexion, profil courant, changement et réinitialisation du mot de passe, vérification par code e-mail. |
| Accès | Routes protégées par Sanctum et contrôle de rôle (client, livreur, restaurant, administrateur). |
| Restaurants | Consultation des restaurants, cuisines et détails, mise à jour des informations par les rôles autorisés. |
| Commandes | Création et consultation des commandes, changement de statut, suivi par jeton et accès à un reçu PDF. |
| Client | Gestion des adresses et consultation de ses commandes. |
| Livraison | Mise à jour de la position, consultation et acceptation/refus d’offres, confirmation d’étapes de livraison. |
| Partenaires | Candidature comme livreur ou restaurant et traitement administratif des demandes. |
| Administration | Consultation de comptes et de candidatures, approbation ou refus, suspension ou mise à jour de certains comptes. |
| Documents | Génération de reçus et de plusieurs rapports PDF selon le profil autorisé. |

Les fonctionnalités d’évaluation/avis ne sont pas présentées comme une fonctionnalité validée dans ce rapport ni dans la démonstration. Un parcours ou une interface non finalisés ne doivent pas être décrits comme pleinement opérationnels.

## 11. Tests et vérifications

Les vérifications suivantes ont été exécutées pendant la préparation de ce rapport :

| Vérification | Résultat observé |
|---|---|
| Tests automatisés Laravel (`php artisan test`) | 4 tests réussis, 9 assertions. |
| Compilation frontend (`npm run build`) | Compilation TypeScript et génération Vite réussies. |

Les tests d’authentification couvrent notamment la connexion d’un client et l’accès à son profil, ainsi qu’un scénario où un identifiant utilisateur transmis dans un en-tête ne doit pas permettre d’usurper une session. Le nombre de tests automatisés reste limité : il ne constitue pas à lui seul une validation complète de tous les parcours ou de toutes les intégrations.

La compilation frontend a signalé un avertissement : un fichier JavaScript généré dépasse 500 kB après minification. L’application se compile, mais une séparation du code en plusieurs modules pourrait réduire la taille du chargement initial.

Les tests automatisés ne remplacent pas une démonstration manuelle avec la base, les comptes et les services nécessaires. Les scénarios présentés oralement doivent être exécutés à nouveau dans l’environnement de démonstration avant la remise.

## 12. Démonstration du projet

La démonstration se déroule directement dans l’application en fonctionnement, et non sous la forme d’une présentation détaillée du code. Elle doit montrer uniquement les scénarios qui ont été vérifiés et sont opérationnels au moment de la présentation.

Scénario principal : se connecter comme client, consulter un restaurant et son menu, préparer une commande, puis afficher son suivi. Selon la disponibilité des comptes de démonstration, il est également possible de montrer le traitement d’une commande dans l’espace restaurant, la gestion d’un restaurant dans l’espace administrateur et le téléchargement d’un reçu PDF.

## 13. Réalisation individuelle et gestion de versions

Le dépôt sépare le code frontend et backend dans deux dossiers principaux. Git permet de conserver l’historique des modifications, de revenir sur une version précédente et de travailler sur des changements successifs. GitHub sert à héberger et partager le dépôt.

Le projet est disponible à l’adresse suivante : [https://github.com/Scrxll37/Foodi_IL](https://github.com/Scrxll37/Foodi_IL). La capture ci-dessous montre la page du dépôt et l’aperçu de son historique de commits sur la branche principale.

**Figure 7 — Dépôt Foodi sur GitHub et aperçu de l’historique**

![Dépôt GitHub Foodi_IL et historique visible sur la page du projet](Capture d'écran 2026-12-04 202015.png)

Le projet a été réalisé individuellement par Faical Benouchen : analyse, conception, développement du frontend et du backend, intégration et vérifications.

Les commits permettent de suivre les principales modifications apportées au dépôt.

## 14. Difficultés rencontrées et solutions

La première difficulté concerne les droits différents des clients, restaurants, livreurs et administrateurs. Le contrôle visuel des routes React ne suffit pas à protéger les données ; les routes privées sont donc vérifiées par Laravel avec Sanctum et un middleware de rôle. Les tests d’authentification vérifient également qu’un identifiant transmis dans un en-tête ne permet pas de se faire passer pour un autre utilisateur.

Une autre difficulté est la coordination des informations d’une commande entre le client, le restaurant et le livreur. La séparation entre les contrôleurs API, les modèles et les composants React, ainsi que les relations entre les entités, permet de traiter chaque étape à sa place.

Enfin, le schéma de la base existante et les migrations du projet doivent être comparés avant toute modification. La solution retenue est de vérifier les modèles et migrations et d’éviter d’exécuter des changements globaux sur une base existante sans validation préalable.

## 15. Limites et perspectives

Les améliorations suivantes peuvent être envisagées après le périmètre actuel :

- Réduire la taille du bundle frontend en séparant le code chargé selon les pages.
- Ajouter des tests automatisés pour les commandes, les autorisations par rôle et le parcours de livraison.
- Vérifier l’ensemble des migrations sur une base MySQL/MariaDB de test représentative de l’environnement final.
- Compléter les parcours non finalisés, dont l’évaluation des commandes, avant de les présenter comme opérationnels.
- Étudier l’intégration d’un paiement en ligne si elle est demandée et réellement implémentée.
- Améliorer la documentation d’installation, de configuration et de préparation de la démonstration.
- Évaluer des notifications plus rapides pour le suivi des commandes si le besoin est confirmé.

Ces pistes sont des perspectives et ne sont pas présentées comme des fonctions déjà réalisées.

## 16. Conclusion

Foodi met en pratique les principaux éléments d’une application web dynamique : une interface React, une API Laravel, une authentification, des rôles et des entités relationnelles liées aux restaurants, aux commandes et aux livraisons. Le projet comprend aussi plusieurs espaces adaptés aux acteurs du système et des fonctions de génération de documents.

Les tests automatisés du backend et la compilation de production du frontend ont réussi lors de la préparation de ce rapport. Le projet peut encore être renforcé par une couverture de tests plus large, une validation complète sur une base de déploiement représentative et une réduction du bundle frontend. La démonstration finale doit rester limitée aux scénarios effectivement opérationnels.

## 17. Captures de l’application

Les captures suivantes illustrent les principaux parcours présentés dans le rapport. Les informations visibles sont des données de démonstration.

### 17.1 Accueil et consultation du menu

**Figure 8 — Accueil et liste des restaurants**

![Accueil Foodi avec les restaurants proposés](capture/Capture d'écran 2026-12-04 192743.png)

**Figure 9 — Menu d’un restaurant**

![Consultation du menu KFC](capture/Capture d'écran 2026-12-04 193010.png)

### 17.2 Authentification

**Figure 10 — Connexion**

![Formulaire de connexion Foodi](capture/Capture d'écran 2026-12-04 193200.png)

**Figure 11 — Vérification de l’adresse e-mail par code OTP**

![Écran de vérification par code OTP](capture/Capture d'écran 2026-12-04 193248.png)

### 17.3 Commande et suivi

**Figure 12 — Vérification du panier et confirmation de la commande**

![Récapitulatif de commande avant confirmation](capture/Capture d'écran 2026-12-04 193311.png)

**Figure 13 — Suivi de la commande**

![Carte et étapes de suivi d’une commande](capture/Capture d'écran 2026-12-04 193414.png)

### 17.4 Espaces partenaire et administration

**Figure 14 — Commandes en direct dans l’espace restaurant**

![Tableau de bord partenaire et commande en cours](capture/Capture d'écran 2026-12-04 193450.png)

**Figure 15 — Gestion des restaurants dans l’espace administrateur**

![Liste des restaurants dans le tableau de bord administrateur](capture/Capture d'écran 2026-12-04 193557.png)

### 17.5 Documents générés

**Figure 16 — Reçu de commande**

![Exemple de reçu PDF d’une commande](capture/Capture d'écran 2026-12-04 193657.png)

**Figure 17 — Accusé de réception d’une candidature de livreur**

![Exemple de PDF d’accusé de réception d’une candidature](capture/Capture d'écran 2026-12-04 193729.png)

Les captures de la section « Revenus & Avis » et les images sans lien direct avec l’application ne sont pas incluses. L’évaluation des commandes n’est pas présentée comme une fonctionnalité terminée.
