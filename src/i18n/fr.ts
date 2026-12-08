import type { Translations } from './types';

export const fr: Translations = {
    appTitle: 'SkateCross Starter',
    subtitle: 'Séquence officielle World Skate / FFRS',
    loadingAudio: 'Chargement des sons…',
    audioError: 'Fichiers audio introuvables dans /audio/. Vérifiez la présence des 4 pistes.',
    states: {
        IDLE: 'Prêt',
        MARKS: 'À vos marques',
        SET: 'Immobilisation',
        GO_GRACE: 'Top départ !',
        FALSE_START: 'Faux départ',
        LOOP_WAIT: 'Prochain départ',
    },
    hints: {
        IDLE: 'Appuyez sur Lancer pour démarrer la séquence.',
        MARKS: 'Audio : « On your marks » (3 s)',
        SET: 'Audio : « Set » (délai aléatoire 1–3 s)',
        GO_GRACE: 'Bip envoyé — faux départ actif 1 s',
        FALSE_START: 'Séquence et boucle interrompues.',
        LOOP_WAIT: (s) => `Reprise automatique dans ${s} s`,
    },
    actions: {
        start: 'Lancer',
        startLoop: 'Lancer la boucle',
        falseStart: 'Faux départ',
        stopLoop: 'Stopper la boucle',
    },
    settings: {
        loopLabel: 'Mode boucle',
        delayLabel: 'Intervalle entre départs',
        secondsUnit: 's',
        decreaseDelay: 'Diminuer de 5 secondes',
        increaseDelay: 'Augmenter de 5 secondes',
    },
    controls: {
        switchThemeToLight: 'Passer en mode clair',
        switchThemeToDark: 'Passer en mode sombre',
        languageLabel: 'Langue de l’interface',
        keyboardShortcut: 'Raccourci clavier : Espace',
    },
};