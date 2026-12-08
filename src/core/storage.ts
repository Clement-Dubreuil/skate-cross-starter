export type Locale = 'fr' | 'en';
export type Theme = 'light' | 'dark';

export interface UserPreferences {
    locale: Locale;
    theme: Theme;
    loopEnabled: boolean;
    loopDelaySec: number;
}

const STORAGE_KEY = 'skatecross-starter:prefs:v1';
export const MIN_LOOP_DELAY_SEC = 5;
export const MAX_LOOP_DELAY_SEC = 120;
export const DEFAULT_LOOP_DELAY_SEC = 15;

export function detectSystemLocale(): Locale {
    const lang = navigator.language?.toLowerCase() ?? 'en';
    return lang.startsWith('fr') ? 'fr' : 'en';
}

export function detectSystemTheme(): Theme {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function clampLoopDelay(value: number): number {
    if (!Number.isFinite(value)) return DEFAULT_LOOP_DELAY_SEC;
    return Math.min(MAX_LOOP_DELAY_SEC, Math.max(MIN_LOOP_DELAY_SEC, Math.round(value)));
}

export function loadPreferences(): UserPreferences {
    const defaults: UserPreferences = {
        locale: detectSystemLocale(),
        theme: detectSystemTheme(),
        loopEnabled: false,
        loopDelaySec: DEFAULT_LOOP_DELAY_SEC,
    };

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw) as Partial<UserPreferences>;
        return {
            locale: parsed.locale === 'fr' || parsed.locale === 'en' ? parsed.locale : defaults.locale,
            theme: parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : defaults.theme,
            loopEnabled: typeof parsed.loopEnabled === 'boolean' ? parsed.loopEnabled : defaults.loopEnabled,
            loopDelaySec:
                typeof parsed.loopDelaySec === 'number'
                    ? clampLoopDelay(parsed.loopDelaySec)
                    : defaults.loopDelaySec,
        };
    } catch {
        return defaults;
    }
}

export function savePreferences(prefs: UserPreferences): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
        // Stockage désactivé (mode navigation privée restrictif)
    }
}