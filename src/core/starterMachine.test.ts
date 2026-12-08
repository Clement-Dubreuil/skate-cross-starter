import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StarterMachine, TIMINGS } from './starterMachine';
import type { AudioPlayer, SoundId } from './audioEngine';
import type { WakeLockController } from './wakeLock';

function createMocks() {
    const played: SoundId[] = [];
    const audio: AudioPlayer = {
        unlock: vi.fn(),
        play: vi.fn((sound: SoundId) => played.push(sound)),
        stop: vi.fn(),
    };
    const wakeLock: WakeLockController = {
        acquire: vi.fn(async () => {}),
        release: vi.fn(async () => {}),
    };
    return { audio, wakeLock, played };
}

describe('StarterMachine', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('enchaîne la séquence officielle complète hors mode boucle', () => {
        const { audio, wakeLock, played } = createMocks();
        const machine = new StarterMachine({
            audio,
            wakeLock,
            loopEnabled: false,
            randomInt: () => 2200,
        });

        machine.start();
        expect(audio.unlock).toHaveBeenCalledTimes(1);
        expect(wakeLock.acquire).not.toHaveBeenCalled();
        expect(machine.getSnapshot().state).toBe('MARKS');
        expect(played).toEqual(['on-your-marks']);

        // Fin des 3 secondes de MARKS -> SET
        vi.advanceTimersByTime(TIMINGS.MARKS_MS);
        expect(machine.getSnapshot().state).toBe('SET');
        expect(played).toEqual(['on-your-marks', 'set']);

        // Fin du délai aléatoire (2200 ms) -> GO_GRACE
        vi.advanceTimersByTime(2200);
        expect(machine.getSnapshot().state).toBe('GO_GRACE');
        expect(played).toEqual(['on-your-marks', 'set', 'go-beep']);

        // Fin de la fenêtre de grâce (1000 ms) -> IDLE
        vi.advanceTimersByTime(TIMINGS.GO_GRACE_MS);
        expect(machine.getSnapshot().state).toBe('IDLE');
    });

    it('autorise le faux départ pendant la fenêtre de grâce de 1 seconde et coupe la boucle', () => {
        const { audio, wakeLock, played } = createMocks();
        const machine = new StarterMachine({
            audio,
            wakeLock,
            loopEnabled: true,
            loopDelaySec: 10,
            randomInt: () => 1500,
        });

        machine.start();
        expect(wakeLock.acquire).toHaveBeenCalledTimes(1);

        // On atteint GO_GRACE et on attend 500 ms (dans la fenêtre de 1 s)
        vi.advanceTimersByTime(TIMINGS.MARKS_MS + 1500 + 500);
        expect(machine.getSnapshot().state).toBe('GO_GRACE');

        machine.triggerFalseStart();
        expect(audio.stop).toHaveBeenCalled();
        expect(wakeLock.release).toHaveBeenCalled();
        expect(machine.getSnapshot().state).toBe('FALSE_START');
        expect(played[played.length - 1]).toBe('false-start');

        // Retour à IDLE après l'affichage du faux départ, boucle arrêtée mais option conservée
        vi.advanceTimersByTime(TIMINGS.FALSE_START_DISPLAY_MS);
        expect(machine.getSnapshot().state).toBe('IDLE');
        expect(machine.getSnapshot().loopEnabled).toBe(true);

        // Vérifie qu'aucun timer orphelin ne relance un son plus tard
        vi.advanceTimersByTime(30000);
        expect(machine.getSnapshot().state).toBe('IDLE');
        expect(played).toEqual(['on-your-marks', 'set', 'go-beep', 'false-start']);
    });

    it('enchaîne automatiquement le cycle suivant en mode boucle et permet de stopper proprement', () => {
        const { audio, wakeLock, played } = createMocks();
        const machine = new StarterMachine({
            audio,
            wakeLock,
            loopEnabled: true,
            loopDelaySec: 5,
            randomInt: () => 1000,
        });

        machine.start();
        vi.advanceTimersByTime(TIMINGS.MARKS_MS + 1000 + TIMINGS.GO_GRACE_MS);
        expect(machine.getSnapshot().state).toBe('LOOP_WAIT');
        expect(machine.getSnapshot().loopRemainingSec).toBe(5);

        vi.advanceTimersByTime(2000);
        expect(machine.getSnapshot().loopRemainingSec).toBe(3);

        // Fin du compte à rebours -> nouveau cycle MARKS
        vi.advanceTimersByTime(3000);
        expect(machine.getSnapshot().state).toBe('MARKS');
        expect(played).toEqual(['on-your-marks', 'set', 'go-beep', 'on-your-marks']);

        // Retour en LOOP_WAIT puis arrêt manuel
        vi.advanceTimersByTime(TIMINGS.MARKS_MS + 1000 + TIMINGS.GO_GRACE_MS);
        expect(machine.getSnapshot().state).toBe('LOOP_WAIT');

        machine.stopLoop();
        expect(machine.getSnapshot().state).toBe('IDLE');
        expect(wakeLock.release).toHaveBeenCalledTimes(1);
    });
});