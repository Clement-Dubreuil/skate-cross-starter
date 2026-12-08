export interface Translations {
    appTitle: string;
    subtitle: string;
    loadingAudio: string;
    audioError: string;
    states: {
        IDLE: string;
        MARKS: string;
        SET: string;
        GO_GRACE: string;
        FALSE_START: string;
        LOOP_WAIT: string;
    };
    hints: {
        IDLE: string;
        MARKS: string;
        SET: string;
        GO_GRACE: string;
        FALSE_START: string;
        LOOP_WAIT: (seconds: number) => string;
    };
    actions: {
        start: string;
        startLoop: string;
        falseStart: string;
        stopLoop: string;
    };
    settings: {
        loopLabel: string;
        delayLabel: string;
        secondsUnit: string;
        decreaseDelay: string;
        increaseDelay: string;
    };
    controls: {
        switchThemeToLight: string;
        switchThemeToDark: string;
        languageLabel: string;
        keyboardShortcut: string;
    };
}