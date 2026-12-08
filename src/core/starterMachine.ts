import type { AudioPlayer } from './audioEngine';
import type { WakeLockController } from './wakeLock';
import { clampLoopDelay } from './storage';

export type StarterState =
    | 'IDLE'
    | 'MARKS'
    | 'SET'
    | 'GO_GRACE'
    | 'FALSE_START'
    | 'LOOP_WAIT';

export interface StarterSnapshot {
    state: StarterState;
    loopEnabled: boolean;
    loopDelaySec: number;
    loopRemainingSec: number | null;
}

export const TIMINGS = {
    MARKS_MS: 3000,
    SET_MIN_MS: 1000,
    SET_MAX_MS: 3000,
    GO_GRACE_MS: 1000,
    FALSE_START_DISPLAY_MS: 2000,
} as const;

export function cryptoRandomInt(min: number, max: number): number {
    const range = max - min + 1;
    const maxUnbiased = Math.floor(0xffffffff / range) * range;
    const buf = new Uint32Array(1);
    let value: number;
    do {
        crypto.getRandomValues(buf);
        value = buf[0];
    } while (value >= maxUnbiased);
    return min + (value % range);
}

type Listener = (snapshot: StarterSnapshot) => void;

export interface StarterMachineOptions {
    audio: AudioPlayer;
    wakeLock: WakeLockController;
    loopEnabled?: boolean;
    loopDelaySec?: number;
    randomInt?: (min: number, max: number) => number;
}

export class StarterMachine {
    private state: StarterState = 'IDLE';
    private loopEnabled: boolean;
    private loopDelaySec: number;
    private loopRemainingSec: number | null = null;

    private runId = 0;
    private timeoutId: ReturnType<typeof setTimeout> | null = null;
    private intervalId: ReturnType<typeof setInterval> | null = null;
    private listeners = new Set<Listener>();

    private readonly audio: AudioPlayer;
    private readonly wakeLock: WakeLockController;
    private readonly randomInt: (min: number, max: number) => number;

    constructor(options: StarterMachineOptions) {
        this.audio = options.audio;
        this.wakeLock = options.wakeLock;
        this.loopEnabled = options.loopEnabled ?? false;
        this.loopDelaySec = clampLoopDelay(options.loopDelaySec ?? 15);
        this.randomInt = options.randomInt ?? cryptoRandomInt;
    }

    getSnapshot(): StarterSnapshot {
        return {
            state: this.state,
            loopEnabled: this.loopEnabled,
            loopDelaySec: this.loopDelaySec,
            loopRemainingSec: this.loopRemainingSec,
        };
    }

    subscribe(listener: Listener): () => void {
        this.listeners.add(listener);
        listener(this.getSnapshot());
        return () => this.listeners.delete(listener);
    }

    setLoopEnabled(enabled: boolean): void {
        if (this.state !== 'IDLE') return;
        this.loopEnabled = enabled;
        this.emit();
    }

    setLoopDelaySec(seconds: number): void {
        if (this.state !== 'IDLE') return;
        this.loopDelaySec = clampLoopDelay(seconds);
        this.emit();
    }

    start(): void {
        if (this.state !== 'IDLE') return;
        this.audio.unlock();
        if (this.loopEnabled) {
            void this.wakeLock.acquire();
        }
        this.runSequenceCycle();
    }

    triggerFalseStart(): void {
        if (this.state !== 'MARKS' && this.state !== 'SET' && this.state !== 'GO_GRACE') {
            return;
        }

        const currentRun = ++this.runId;
        this.clearTimers();
        this.audio.stop();
        void this.wakeLock.release();

        this.transition('FALSE_START', null);
        this.audio.play('false-start');

        this.timeoutId = setTimeout(() => {
            if (currentRun !== this.runId) return;
            this.transition('IDLE', null);
        }, TIMINGS.FALSE_START_DISPLAY_MS);
    }

    stopLoop(): void {
        if (this.state !== 'LOOP_WAIT') return;
        ++this.runId;
        this.clearTimers();
        this.audio.stop();
        void this.wakeLock.release();
        this.transition('IDLE', null);
    }

    destroy(): void {
        ++this.runId;
        this.clearTimers();
        this.audio.stop();
        void this.wakeLock.release();
        this.listeners.clear();
    }

    private runSequenceCycle(): void {
        const currentRun = ++this.runId;
        this.clearTimers();
        this.audio.stop();

        // Phase 1 : On your marks (3 000 ms fixes à partir du lancement audio)
        this.transition('MARKS', null);
        this.audio.play('on-your-marks');

        this.timeoutId = setTimeout(() => {
            if (currentRun !== this.runId) return;

            // Phase 2 : Set (délai aléatoire 1 000 ms – 3 000 ms)
            this.audio.stop();
            this.transition('SET', null);
            this.audio.play('set');

            const setDuration = this.randomInt(TIMINGS.SET_MIN_MS, TIMINGS.SET_MAX_MS);
            this.timeoutId = setTimeout(() => {
                if (currentRun !== this.runId) return;

                // Phase 3 : Go + fenêtre de grâce de 1 000 ms pour le faux départ
                this.audio.stop();
                this.transition('GO_GRACE', null);
                this.audio.play('go-beep');

                this.timeoutId = setTimeout(() => {
                    if (currentRun !== this.runId) return;

                    if (this.loopEnabled) {
                        this.startLoopWait(currentRun);
                    } else {
                        this.transition('IDLE', null);
                        void this.wakeLock.release();
                    }
                }, TIMINGS.GO_GRACE_MS);
            }, setDuration);
        }, TIMINGS.MARKS_MS);
    }

    private startLoopWait(currentRun: number): void {
        this.clearTimers();
        let remaining = this.loopDelaySec;
        this.transition('LOOP_WAIT', remaining);

        this.intervalId = setInterval(() => {
            if (currentRun !== this.runId) return;
            remaining -= 1;
            if (remaining <= 0) {
                this.clearTimers();
                this.runSequenceCycle();
            } else {
                this.transition('LOOP_WAIT', remaining);
            }
        }, 1000);
    }

    private clearTimers(): void {
        if (this.timeoutId !== null) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
        if (this.intervalId !== null) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    private transition(state: StarterState, loopRemainingSec: number | null): void {
        this.state = state;
        this.loopRemainingSec = loopRemainingSec;
        this.emit();
    }

    private emit(): void {
        const snapshot = this.getSnapshot();
        for (const listener of this.listeners) {
            listener(snapshot);
        }
    }
}