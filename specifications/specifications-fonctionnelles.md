# Spécifications Fonctionnelles — SkateCross Starter

- **Version :** 1.1
- **Statut :** Validé
- **Référentiels sportifs :** World Skate (*Skate Cross General Regulations*, art. 8.3.6 & 8.3.7) et FFRS (commission *Roller Inline Freestyle*)

---

## 1. Contexte et objectifs

**SkateCross Starter** est une application web destinée aux juges de départ, entraîneurs et clubs pour déclencher la séquence officielle de départ des courses de Skatecross.

Objectifs principaux :
- Reproduire fidèlement la chronologie officielle (temps réglementaires et délai aléatoire) ;
- Garantir un fonctionnement fiable sur **ordinateur et smartphone** en bord de piste ;
- Assurer une utilisation **100 % hors-ligne** une fois la page chargée ;
- Respecter la vie privée avec un fonctionnement **exclusivement local** (aucun stockage externe au navigateur).

---

## 2. Périmètre fonctionnel (v1)

### Inclus
- Déclenchement de la séquence officielle avec les temps réglementaires ;
- Mode boucle avec temporisation paramétrable ;
- Déclenchement d'un faux départ pendant la séquence et pendant 1 seconde après le bip ;
- Lecture de 4 fichiers audio pré-enregistrés en anglais ;
- Interface simple, moderne, accessible et responsive (desktop + mobile) ;
- Thèmes Clair et Sombre (détection système + choix manuel sauvegardé) ;
- Internationalisation de l'interface en Français et Anglais (détection système + choix manuel sauvegardé) ;
- Maintien de l'écran actif pendant l'exécution d'une boucle.

### Exclus (hors périmètre v1)
- Gestion des 4 couloirs / dossards (Rouge, Jaune, Vert, Bleu) et suivi individuel des avertissements de faux départ ;
- Mode entraînement à durées personnalisées (hors temps réglementaires) ;
- Installation sous forme d'application native (App Store / Google Play) ;
- Compte utilisateur, base de données distante, suivi statistique ou analytique externe.

---

## 3. Séquence officielle et machine à états

L'application fonctionne selon une machine à états stricte dans laquelle **un seul état est actif à un instant donné**. Toutes les durées sont calculées à partir du déclenchement de la piste audio correspondante.

| État | Déclencheur / Instant | Durée | Audio joué (anglais) | Retour visuel & Actions disponibles |
| :--- | :--- | :--- | :--- | :--- |
| **`IDLE`** (Repos) | Ouverture, fin de cycle hors boucle ou arrêt | — | Silence | Indicateur au repos. Bouton principal **Lancer** (ou **Lancer la boucle**). Réglages déverrouillés. |
| **`MARKS`** (Placement) | Clic sur *Lancer* ($t = 0\text{ ms}$) | **3 000 ms** fixes dès le début de l'audio | `on-your-marks` | Indicateur sobre « Placement ». Le bouton principal devient **Faux départ**. Réglages verrouillés. |
| **`SET`** (Immobilisation) | $t = 3\,000\text{ ms}$ | **Aléatoire** $d \in [1\,000\text{ ms},\; 3\,000\text{ ms}]$ | `set` | Indicateur sobre « Immobilisation ». Bouton **Faux départ** actif. |
| **`GO_GRACE`** (Départ + grâce) | $t = 3\,000\text{ ms} + d$ | **1 000 ms** fixes | `go-beep` | Indicateur sobre « Top départ ». Bouton **Faux départ** maintenu actif pendant 1 seconde (temps de réaction du starter). |
| **`FALSE_START`** (Faux départ) | Clic sur *Faux départ* pendant `MARKS`, `SET` ou `GO_GRACE` | **2 000 ms** d'affichage | Coupure immédiate + `false-start` | Indicateur « Faux départ ». **Coupe la séquence et la boucle**, puis retour automatique à `IDLE`. |
| **`LOOP_WAIT`** (Attente boucle) | Fin de `GO_GRACE` si le mode boucle est activé | **$X$ secondes** (paramétrable) | Silence | Compte à rebours discret avant relance automatique vers `MARKS`. Bouton principal **Stopper la boucle** ($\rightarrow$ `IDLE`). |

---

## 4. Règles métier détaillées

### 4.1 Bouton « Faux départ »
- **Visibilité conditionnelle :** le bouton *Faux départ* n'est affiché qu'une fois la séquence lancée (états `MARKS`, `SET` et `GO_GRACE`), en remplacement du bouton principal, afin d'éviter toute erreur de manipulation au repos.
- **Ergonomie :** zone tactile large permettant un déclenchement instantané sans quitter la piste des yeux.
- **Fenêtre de grâce :** reste cliquable exactement **1 000 ms** après l'émission du bip de départ pour couvrir le temps de réaction humain lorsqu'un patineur anticipe le signal.
- **Effet :** coupe instantanément le son en cours, joue le signal `false-start` et interrompt la séquence.

### 4.2 Mode boucle
- **Activation :** interrupteur simple (*Activé / Désactivé*).
- **Intervalle paramétrable :** durée en secondes comprise entre **5 s** et **120 s** (valeur par défaut : **15 s**), avec saisie numérique et boutons d'incrémentation rapide (`-5 s` / `+5 s`). L'intervalle correspond au temps d'attente entre la fin de `GO_GRACE` et le lancement du cycle suivant.
- **Comportement en cas de faux départ :** un faux départ **coupe complètement la boucle** (retour à `IDLE` après affichage de l'état `FALSE_START`), afin d'éviter qu'un nouveau départ ne se déclenche pendant que les patineurs remontent la rampe. L'interrupteur *Mode boucle* et la durée paramétrée restent toutefois conservés pour permettre une relance en un clic.
- **Arrêt manuel :** pendant `LOOP_WAIT`, un clic sur *Stopper la boucle* annule le compte à rebours et ramène immédiatement à `IDLE` sans modifier les réglages.

### 4.3 Verrouillage des contrôles en cours de séquence
- Dès que l'application quitte l'état `IDLE`, les réglages susceptibles de perturber le déroulement (activation de la boucle, intervalle, changement de langue) sont désactivés jusqu'au retour à `IDLE`.

### 4.4 Audio et internationalisation (i18n)
- **Dissociation audio / texte :** les annonces audio de la séquence restent **toujours en anglais**, quelle que soit la langue d'affichage choisie, conformément aux pratiques internationales et nationales FFRS.
- **Langues d'interface supportées (v1) :** Français (`fr`) et Anglais (`en`).
- **Détection et persistance :** détection automatique de la langue du navigateur lors de la première visite (repli sur l'anglais si la langue système n'est pas prise en charge). L'utilisateur peut changer la langue manuellement ; son choix est sauvegardé dans le navigateur.

---

## 5. Expérience utilisateur, design et thèmes

- **Design :** interface épurée, entre simple et moderne, centrée *mobile-first* (usage confortable à une main sur smartphone) et adaptée aux écrans d'ordinateur.
- **Indicateur d'état sobre :** anneau/badge central présentant une couleur dédiée, une icône explicite et un libellé textuel court pour chaque phase (pas de clignotement agressif plein écran).
- **Thèmes Clair et Sombre :**
  - Détection automatique de la préférence système au premier chargement ;
  - Bascule manuelle accessible depuis l'en-tête et mémorisée dans le navigateur ;
  - Contraste élevé en mode clair pour préserver la lisibilité en plein soleil sur piste extérieure.
- **Prévention de la mise en veille :** tant qu'une session en mode boucle est active, l'application empêche l'écran de se mettre en veille (lorsque l'appareil le permet).

---

## 6. Exigences d'accessibilité (RGAA / WCAG AA)

- **Équivalence visuelle de l'audio :** chaque événement sonore est doublé d'un indicateur visuel clair (changement de couleur, icône dédiée et texte descriptif).
- **Navigation clavier intégrale :** tous les boutons, interrupteurs et champs sont atteignables au clavier avec un indicateur de focus nettement visible.
- **Raccourci principal :** la touche `Espace` permet de déclencher l'action principale (*Lancer*, *Faux départ*, *Stopper la boucle*) avec :
  - protection contre la répétition automatique si la touche reste enfoncée ;
  - neutralisation du raccourci lorsque le focus clavier se trouve sur un champ de saisie ou un bouton dédié.
- **Technologies d'assistance :** structure HTML5 sémantique, annonces dynamiques des changements d'état (`aria-live="polite"`, `role="status"`), alerte d'erreur explicite (`role="alert"`), et libellés accessibles (`aria-label`) sur les boutons icônes.
- **Animations :** respect automatique de la préférence système de réduction des mouvements (`prefers-reduced-motion`).

---

## 7. Stockage des données et confidentialité

- Aucune donnée n'est transmise à un serveur externe.
- Aucun cookie de suivi ni service tiers n'est utilisé.
- Seules les 4 préférences utilisateur suivantes sont enregistrées localement dans le navigateur (`localStorage`) :
  - langue de l'interface ;
  - thème d'affichage (clair/sombre) ;
  - activation du mode boucle ;
  - intervalle de la boucle en secondes.