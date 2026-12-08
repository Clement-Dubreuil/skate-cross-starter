import type { Translations } from './types';

export const en: Translations = {
    appTitle: 'SkateCross Starter',
    subtitle: 'Official World Skate / FFRS sequence',
    loadingAudio: 'Loading audio files…',
    audioError: 'Audio files missing in /audio/. Please check the 4 audio tracks.',
    states: {
        IDLE: 'Ready',
        MARKS: 'On your marks',
        SET: 'Set',
        GO_GRACE: 'Go!',
        FALSE_START: 'False start',
        LOOP_WAIT: 'Next start',
    },
    hints: {
        IDLE: 'Press Start to trigger the official sequence.',
        MARKS: 'Audio: “On your marks” (3 s)',
        SET: 'Audio: “Set” (random 1–3 s delay)',
        GO_GRACE: 'Beep triggered — false start active for 1 s',
        FALSE_START: 'Sequence and loop stopped.',
        LOOP_WAIT: (s) => `Next sequence in ${s} s`,
    },
    actions: {
        start: 'Start',
        startLoop: 'Start loop',
        falseStart: 'False start',
        stopLoop: 'Stop loop',
    },
    settings: {
        loopLabel: 'Loop mode',
        delayLabel: 'Interval between starts',
        secondsUnit: 's',
        decreaseDelay: 'Decrease by 5 seconds',
        increaseDelay: 'Increase by 5 seconds',
    },
    controls: {
        switchThemeToLight: 'Switch to light mode',
        switchThemeToDark: 'Switch to dark mode',
        languageLabel: 'Interface language',
        keyboardShortcut: 'Keyboard shortcut: Space',
    },
};