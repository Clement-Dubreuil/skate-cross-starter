import './style.css';
import { WebAudioEngine } from './core/audioEngine';
import { ScreenWakeLock } from './core/wakeLock';
import { StarterMachine, type StarterSnapshot } from './core/starterMachine';
import {
    loadPreferences,
    savePreferences,
    MIN_LOOP_DELAY_SEC,
    MAX_LOOP_DELAY_SEC,
    type UserPreferences,
} from './core/storage';
import { getTranslations } from './i18n';

const audioEngine = new WebAudioEngine();
const wakeLock = new ScreenWakeLock();
let prefs: UserPreferences = loadPreferences();

const machine = new StarterMachine({
    audio: audioEngine,
    wakeLock,
    loopEnabled: prefs.loopEnabled,
    loopDelaySec: prefs.loopDelaySec,
});

let audioStatus: 'loading' | 'ready' | 'error' = 'loading';
let snapshot: StarterSnapshot = machine.getSnapshot();

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Élément #app introuvable.');

function applyDocumentPreferences(): void {
    document.documentElement.lang = prefs.locale;
    document.documentElement.dataset.theme = prefs.theme;
}

function renderStatusIcon(state: StarterSnapshot['state'], remaining: number | null): string {
    if (state === 'LOOP_WAIT' && remaining !== null) {
        return `<span>${remaining}s</span>`;
    }
    switch (state) {
        case 'IDLE':
            return `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
        case 'MARKS':
            return `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>`;
        case 'SET':
            return `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>`;
        case 'GO_GRACE':
            return `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
        case 'FALSE_START':
            return `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
        default:
            return '';
    }
}

function mountShell(): void {
    app!.innerHTML = `
    <div class="app-shell">
      <header class="app-header">
        <div class="brand">
          <h1 id="app-title"></h1>
          <p id="app-subtitle"></p>
        </div>
        <div class="toolbar">
          <button type="button" id="lang-btn" class="icon-btn"></button>
          <button type="button" id="theme-btn" class="icon-btn"></button>
        </div>
      </header>

      <div id="audio-error" class="alert-error" role="alert" hidden></div>

      <main class="status-card" id="status-card" data-state="IDLE" role="status" aria-live="polite">
        <div class="status-ring" id="status-ring"></div>
        <p class="status-label" id="status-label"></p>
        <p class="status-hint" id="status-hint"></p>
      </main>

      <button type="button" id="primary-btn" class="primary-btn"></button>

      <fieldset id="settings-panel" class="settings-panel">
        <div class="setting-row">
          <label for="loop-toggle" id="loop-label"></label>
          <label class="switch">
            <input type="checkbox" id="loop-toggle" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <label for="delay-input" id="delay-label"></label>
          <div class="stepper">
            <button type="button" id="delay-minus">−</button>
            <input
              type="number"
              id="delay-input"
              min="${MIN_LOOP_DELAY_SEC}"
              max="${MAX_LOOP_DELAY_SEC}"
              step="1"
            />
            <button type="button" id="delay-plus">+</button>
          </div>
        </div>
      </fieldset>

      <p class="footer-hint" id="keyboard-hint"></p>
    </div>
  `;
}

mountShell();

const els = {
    title: document.getElementById('app-title') as HTMLHeadingElement,
    subtitle: document.getElementById('app-subtitle') as HTMLParagraphElement,
    langBtn: document.getElementById('lang-btn') as HTMLButtonElement,
    themeBtn: document.getElementById('theme-btn') as HTMLButtonElement,
    audioError: document.getElementById('audio-error') as HTMLDivElement,
    statusCard: document.getElementById('status-card') as HTMLElement,
    statusRing: document.getElementById('status-ring') as HTMLDivElement,
    statusLabel: document.getElementById('status-label') as HTMLParagraphElement,
    statusHint: document.getElementById('status-hint') as HTMLParagraphElement,
    primaryBtn: document.getElementById('primary-btn') as HTMLButtonElement,
    settingsPanel: document.getElementById('settings-panel') as HTMLFieldSetElement,
    loopLabel: document.getElementById('loop-label') as HTMLLabelElement,
    loopToggle: document.getElementById('loop-toggle') as HTMLInputElement,
    delayLabel: document.getElementById('delay-label') as HTMLLabelElement,
    delayInput: document.getElementById('delay-input') as HTMLInputElement,
    delayMinus: document.getElementById('delay-minus') as HTMLButtonElement,
    delayPlus: document.getElementById('delay-plus') as HTMLButtonElement,
    keyboardHint: document.getElementById('keyboard-hint') as HTMLParagraphElement,
};

function render(): void {
    const t = getTranslations(prefs.locale);
    const isIdle = snapshot.state === 'IDLE';
    const canFalseStart =
        snapshot.state === 'MARKS' || snapshot.state === 'SET' || snapshot.state === 'GO_GRACE';

    els.title.textContent = t.appTitle;
    els.subtitle.textContent = t.subtitle;

    els.langBtn.textContent = prefs.locale.toUpperCase();
    els.langBtn.setAttribute('aria-label', `${t.controls.languageLabel} (${prefs.locale.toUpperCase()})`);
    els.langBtn.disabled = !isIdle;

    const isDark = prefs.theme === 'dark';
    els.themeBtn.setAttribute(
        'aria-label',
        isDark ? t.controls.switchThemeToLight : t.controls.switchThemeToDark,
    );
    els.themeBtn.innerHTML = isDark
        ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
        : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

    els.audioError.hidden = audioStatus !== 'error';
    els.audioError.textContent = t.audioError;

    els.statusCard.dataset.state = snapshot.state;
    els.statusRing.innerHTML = renderStatusIcon(snapshot.state, snapshot.loopRemainingSec);
    els.statusLabel.textContent = t.states[snapshot.state];
    els.statusHint.textContent =
        snapshot.state === 'LOOP_WAIT' && snapshot.loopRemainingSec !== null
            ? t.hints.LOOP_WAIT(snapshot.loopRemainingSec)
            : t.hints[snapshot.state === 'LOOP_WAIT' ? 'IDLE' : snapshot.state];

    // Bouton principal
    if (audioStatus === 'loading') {
        els.primaryBtn.textContent = t.loadingAudio;
        els.primaryBtn.disabled = true;
        els.primaryBtn.dataset.variant = 'primary';
    } else if (audioStatus === 'error') {
        els.primaryBtn.textContent = t.actions.start;
        els.primaryBtn.disabled = true;
        els.primaryBtn.dataset.variant = 'primary';
    } else if (isIdle) {
        els.primaryBtn.textContent = snapshot.loopEnabled ? t.actions.startLoop : t.actions.start;
        els.primaryBtn.disabled = false;
        els.primaryBtn.dataset.variant = 'primary';
    } else if (canFalseStart) {
        els.primaryBtn.textContent = t.actions.falseStart;
        els.primaryBtn.disabled = false;
        els.primaryBtn.dataset.variant = 'danger';
    } else if (snapshot.state === 'FALSE_START') {
        els.primaryBtn.textContent = t.actions.falseStart;
        els.primaryBtn.disabled = true;
        els.primaryBtn.dataset.variant = 'danger';
    } else {
        els.primaryBtn.textContent = t.actions.stopLoop;
        els.primaryBtn.disabled = false;
        els.primaryBtn.dataset.variant = 'stop';
    }

    // Panneau réglages (verrouillé hors IDLE)
    els.settingsPanel.disabled = !isIdle;
    els.loopLabel.textContent = t.settings.loopLabel;
    els.loopToggle.checked = snapshot.loopEnabled;
    els.delayLabel.textContent = `${t.settings.delayLabel} (${t.settings.secondsUnit})`;
    els.delayInput.value = String(snapshot.loopDelaySec);
    els.delayInput.disabled = !isIdle || !snapshot.loopEnabled;
    els.delayMinus.disabled = !isIdle || !snapshot.loopEnabled;
    els.delayPlus.disabled = !isIdle || !snapshot.loopEnabled;
    els.delayMinus.setAttribute('aria-label', t.settings.decreaseDelay);
    els.delayPlus.setAttribute('aria-label', t.settings.increaseDelay);

    els.keyboardHint.textContent = t.controls.keyboardShortcut;
}

function handlePrimaryAction(): void {
    if (audioStatus !== 'ready') return;
    if (snapshot.state === 'IDLE') {
        machine.start();
    } else if (
        snapshot.state === 'MARKS' ||
        snapshot.state === 'SET' ||
        snapshot.state === 'GO_GRACE'
    ) {
        machine.triggerFalseStart();
    } else if (snapshot.state === 'LOOP_WAIT') {
        machine.stopLoop();
    }
}

function updateLoopDelay(nextDelay: number): void {
    machine.setLoopDelaySec(nextDelay);
    prefs = { ...prefs, loopDelaySec: machine.getSnapshot().loopDelaySec };
    savePreferences(prefs);
}

// Événements UI
els.primaryBtn.addEventListener('click', handlePrimaryAction);

els.langBtn.addEventListener('click', () => {
    if (snapshot.state !== 'IDLE') return;
    prefs = { ...prefs, locale: prefs.locale === 'fr' ? 'en' : 'fr' };
    savePreferences(prefs);
    applyDocumentPreferences();
    render();
});

els.themeBtn.addEventListener('click', () => {
    prefs = { ...prefs, theme: prefs.theme === 'dark' ? 'light' : 'dark' };
    savePreferences(prefs);
    applyDocumentPreferences();
    render();
});

els.loopToggle.addEventListener('change', () => {
    machine.setLoopEnabled(els.loopToggle.checked);
    prefs = { ...prefs, loopEnabled: machine.getSnapshot().loopEnabled };
    savePreferences(prefs);
});

els.delayInput.addEventListener('change', () => {
    updateLoopDelay(Number(els.delayInput.value));
});

els.delayMinus.addEventListener('click', () => {
    updateLoopDelay(snapshot.loopDelaySec - 5);
});

els.delayPlus.addEventListener('click', () => {
    updateLoopDelay(snapshot.loopDelaySec + 5);
});

// Raccourci clavier Espace (protégé contre la répétition et les conflits de focus)
window.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || event.repeat) return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'SELECT' || tag === 'TEXTAREA') {
        return;
    }
    event.preventDefault();
    handlePrimaryAction();
});

// Abonnement machine à états + préchargement audio
applyDocumentPreferences();
machine.subscribe((next) => {
    snapshot = next;
    render();
});

audioEngine
    .preload()
    .then(() => {
        audioStatus = 'ready';
        render();
    })
    .catch(() => {
        audioStatus = 'error';
        render();
    });