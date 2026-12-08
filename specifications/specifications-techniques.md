# Spécifications Techniques — SkateCross Starter

- **Version :** 1.1
- **Statut :** Validé
- **Type d'application :** Application web statique (100 % client-side)

---

## 1. Stack technologique et outillage

| Couche | Technologie retenue | Justification |
| :--- | :--- | :--- |
| **Build & Dev Server** | **Vite** | Configuration minimale, build statique rapide, gestion propre des assets dans `public/`. |
| **Langage** | **TypeScript (mode strict)** | Sécurisation de la machine à états, de la parité des traductions i18n et des API navigateur. |
| **Interface (UI)** | **TypeScript natif + CSS moderne** | Zéro dépendance runtime, bundle minimal pour mobile, maintenabilité long terme sans dette de framework. |
| **Tests** | **Vitest** | Intégration native à Vite, support natif des *fake timers* pour valider les délais au millimètre. |
| **Hébergement cible** | **GitHub Pages (HTTPS)** | Hébergement statique natif gratuit en HTTPS (requis pour la Screen Wake Lock API). |

---

## 2. Architecture logicielle

L'architecture impose un **découplage strict entre le cœur métier (`src/core/`) et la couche d'affichage (`src/main.ts`)**. Le cœur métier ne manipule jamais le DOM ; il expose une API de commandes et notifie l'interface par abonnement.

```text
skatecross-starter/
├── .github/
│   └── workflows/
│       └── deploy.yml              # CI/CD : tests Vitest + build + déploiement GitHub Pages
├── public/
│   └── audio/                      # 4 fichiers audio pré-enregistrés (anglais, minuscules)
│       ├── on-your-marks.mp3
│       ├── set.mp3
│       ├── go-beep.mp3
│       └── false-start.mp3
├── specifications/
│   ├── fonctionnelles/
│   └── techniques/
├── src/
│   ├── core/                       # Logique pure TypeScript (testable sans navigateur)
│   │   ├── audioEngine.ts          # Moteur Web Audio API (préchargement RAM + source unique)
│   │   ├── starterMachine.ts       # Machine à états, runId, délai aléatoire, boucle
│   │   ├── starterMachine.test.ts  # Suite de tests unitaires (Vitest + fake timers)
│   │   ├── storage.ts              # Persistance typée dans localStorage
│   │   └── wakeLock.ts             # Contrôleur Screen Wake Lock API
│   ├── i18n/                       # Dictionnaires typés
│   │   ├── types.ts
│   │   ├── fr.ts
│   │   ├── en.ts
│   │   └── index.ts
│   ├── main.ts                     # Montage DOM, événements, accessibilité, raccourcis clavier
│   └── style.css                   # Variables CSS, mode clair/sombre, responsive mobile-first
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 3. Moteur audio (Web Audio API)

Pour éliminer définitivement les blocages liés aux politiques *Autoplay* des navigateurs mobiles (notamment iOS Safari) ainsi que les chevauchements de pistes, le moteur n'utilise **pas** la balise `<audio>` (`HTMLAudioElement`), mais la **Web Audio API**.

### 3.1 Préchargement et mode hors-ligne
- Au chargement de la page, `WebAudioEngine.preload()` récupère les 4 fichiers via `fetch()` et les décode en mémoire vive via `AudioContext.decodeAudioData()` dans une `Map<SoundId, AudioBuffer>`.
- Tant que les 4 tampons ne sont pas prêts, le bouton principal affiche un état de chargement et reste désactivé.
- En cas d'échec de chargement (fichier manquant), une alerte accessible (`role="alert"`) est affichée et le lancement reste bloqué.
- Une fois les 4 `AudioBuffer` en RAM, l'application ne réalise plus aucun appel réseau et fonctionne **totalement hors-ligne**.

### 3.2 Contournement fiable de l'Autoplay Policy
- Une **instance unique** d'`AudioContext` est créée pour toute la durée de vie de la page.
- Lors du clic utilisateur sur *Lancer*, `audio.unlock()` est invoqué **de manière synchrone** dans le gestionnaire d'événement afin d'exécuter `audioContext.resume()` si le contexte est en état `suspended`.
- Une fois déverrouillé par ce geste initial, tous les sons programmés ultérieurement (`set`, `go-beep`, cycles suivants de la boucle) sont joués sans restriction.

### 3.3 Prévention des chevauchements audio
- Le moteur conserve une unique référence `currentSource: AudioBufferSourceNode | null`.
- La méthode `stop()` appelle `currentSource.stop()`, déconnecte le nœud (`disconnect()`) et réinitialise la référence à `null`.
- `play(sound)` appelle **systématiquement `stop()`** avant de créer et démarrer un nouveau `AudioBufferSourceNode`.

### 3.4 Contrat des assets audio
- Emplacement : `public/audio/`
- Identifiants et chemins relatifs (compatibles sous-dossier GitHub Pages) :
  - `on-your-marks` $\rightarrow$ `./audio/on-your-marks.mp3`
  - `set` $\rightarrow$ `./audio/set.mp3`
  - `go-beep` $\rightarrow$ `./audio/go-beep.mp3`
  - `false-start` $\rightarrow$ `./audio/false-start.mp3`
- **Contraintes impératives :**
  - Noms strictement en minuscules (sensibilité à la casse sur serveur Linux / GitHub Pages) ;
  - Durée de `on-your-marks` strictement inférieure à **3 000 ms** (le chrono démarre au lancement de la piste) ;
  - Durée de `set` strictement inférieure à **1 000 ms** (pour éviter toute coupure si le délai aléatoire vaut 1 000 ms).

---

## 4. Machine à états (`StarterMachine`)

### 4.1 Types et constantes
```ts
type StarterState =
  | 'IDLE'
  | 'MARKS'
  | 'SET'
  | 'GO_GRACE'
  | 'FALSE_START'
  | 'LOOP_WAIT';

const TIMINGS = {
  MARKS_MS: 3000,
  SET_MIN_MS: 1000,
  SET_MAX_MS: 3000,
  GO_GRACE_MS: 1000,
  FALSE_START_DISPLAY_MS: 2000,
} as const;
```

### 4.2 Isolation des cycles et absence de timers orphelins
- **Jeton d'exécution (`runId`) :** chaque démarrage de séquence, faux départ, arrêt de boucle ou destruction incrémente un compteur `runId`. Chaque callback de `setTimeout` / `setInterval` vérifie en première ligne `if (currentRun !== this.runId) return;`, rendant impossible l'exécution d'un événement issu d'un cycle annulé.
- **Nettoyage centralisé :** `clearTimers()` nettoie systématiquement `timeoutId` et `intervalId` avant chaque nouvelle transition temporelle.

### 4.3 Tirage aléatoire sans biais
- Le délai de la phase `SET` ($d \in [1\,000,\; 3\,000]$ ms) est tiré via `crypto.getRandomValues(new Uint32Array(1))` avec *rejection sampling* afin d'assurer une distribution uniforme sans biais modulo.
- Le générateur aléatoire est injectable par constructeur (`randomInt`) pour rendre les tests unitaires déterministes.

### 4.4 Communication avec l'UI
- Pattern Observer : `subscribe(listener)` diffuse un objet `StarterSnapshot` (`state`, `loopEnabled`, `loopDelaySec`, `loopRemainingSec`) à chaque changement d'état.

---

## 5. Maintien de l'écran actif (`ScreenWakeLock`)

- Utilise la **Screen Wake Lock API** (`navigator.wakeLock.request('screen')`).
- **Acquisition :** appelée uniquement lors d'un démarrage avec `loopEnabled === true`.
- **Libération :** appelée lors d'un faux départ (`triggerFalseStart`), d'un arrêt de boucle (`stopLoop`), d'une fin de cycle hors boucle ou à la destruction du contrôleur.
- **Reprise d'onglet :** écoute l'événement `document.visibilitychange` ; si la page redevient `visible` alors que la boucle est active, un nouveau verrou est demandé automatiquement.
- **Dégradation gracieuse :** toutes les erreurs (navigateur non compatible, mode économie d'énergie) sont interceptées silencieusement sans perturber le déroulement de la course.
- **Prérequis réseau :** nécessite un contexte sécurisé (`https://` en production ou `localhost` en développement).

---

## 6. Persistance locale et internationalisation

### 6.1 Stockage (`src/core/storage.ts`)
- Clé unique versionnée dans `localStorage` : `skatecross-starter:prefs:v1`.
- Schéma sérialisé :
  ```json
  {
    "locale": "fr",
    "theme": "dark",
    "loopEnabled": false,
    "loopDelaySec": 15
  }
  ```
- **Valeurs par défaut :** détection via `navigator.language` (`fr` si préfixe `fr`, sinon `en`), `window.matchMedia('(prefers-color-scheme: dark)')`, `loopEnabled: false`, `loopDelaySec: 15`.
- **Sécurisation :** validation de chaque champ à la lecture, bornage systématique de `loopDelaySec` dans `[5, 120]`, et encadrement `try / catch` pour rester fonctionnel si `localStorage` est bloqué par le navigateur.

### 6.2 Internationalisation (`src/i18n/`)
- Interface TypeScript `Translations` définissant l'exhaustivité des clés de l'interface.
- Chaque langue (`fr.ts`, `en.ts`) implémente strictement `Translations` : toute clé manquante bloque la compilation `tsc`.
- L'attribut `document.documentElement.lang` est synchronisé à chaque changement de langue pour les lecteurs d'écran.

---

## 7. Thématisation et accessibilité technique

- **Thèmes :** variables CSS définies sur `:root` (mode clair par défaut) et surchargées sous `[data-theme='dark']` appliqué sur `<html>`.
- **Focus & Clavier :** styles `:focus-visible` explicites (contour 3 px à fort contraste) ; gestion globale de la touche `Space` avec garde `event.repeat` et exclusion des éléments interactifs déjà focalisés (`INPUT`, `BUTTON`, `SELECT`, `TEXTAREA`).
- **Réduction des mouvements :** règle `@media (prefers-reduced-motion: reduce)` neutralisant les transitions CSS.

---

## 8. Stratégie de tests

### 8.1 Tests automatisés (Vitest)
Exécutés via `npm test` avec injection de mocks (`AudioPlayer`, `WakeLockController`, `randomInt`) et `vi.useFakeTimers()`. Scénarios couverts :
1. Enchaînement nominal hors boucle (`IDLE` $\rightarrow$ `MARKS` 3 000 ms $\rightarrow$ `SET` aléatoire $\rightarrow$ `GO_GRACE` 1 000 ms $\rightarrow$ `IDLE`) et déverrouillage audio ;
2. Déclenchement d'un faux départ pendant `MARKS`, `SET` et durant la fenêtre de grâce `GO_GRACE` (ex. à +500 ms) : coupure immédiate de l'audio, libération du Wake Lock, coupure de la boucle avec conservation des préférences, et vérification qu'aucun timer orphelin ne se déclenche après retour à `IDLE` ;
3. Enchaînement automatique des cycles en mode boucle avec décrémentation seconde par seconde puis arrêt propre via `stopLoop()`.

### 8.2 Recette manuelle recommandée avant mise en production
- **iOS Safari & Android Chrome :** vérifier le premier lancement audio, le maintien de l'audio sur 3 cycles consécutifs en mode boucle et l'absence de mise en veille écran ;
- **Test hors-ligne :** charger la page, activer le mode avion, puis lancer plusieurs séquences et faux départs ;
- **Accessibilité :** parcourir toute l'interface uniquement au clavier (`Tab` + `Espace` / `Entrée`) et vérifier la lisibilité en mode clair/sombre.

---

## 9. Build et déploiement (GitHub Pages)

### 9.1 Configuration Vite (`vite.config.ts`)
Utilisation impérative d'une base relative afin que l'application fonctionne aussi bien en sous-dossier (`https://<user>.github.io/<repo>/`) que sur un domaine personnalisé :

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
});
```

### 9.2 Pipeline CI/CD (`.github/workflows/deploy.yml`)
- Déclenchement sur `push` vers `main` (et lancement manuel via `workflow_dispatch`) ;
- Étapes bloquantes : `npm ci` $\rightarrow$ `npm test` $\rightarrow$ `npm run build` (`tsc && vite build`) ;
- Publication de l'artefact `dist/` via `actions/upload-pages-artifact` et `actions/deploy-pages` ;
- Configuration dépôt : **Settings $\rightarrow$ Pages $\rightarrow$ Source : GitHub Actions**.