export interface WakeLockController {
    acquire(): Promise<void>;
    release(): Promise<void>;
}

export class ScreenWakeLock implements WakeLockController {
    private sentinel: WakeLockSentinel | null = null;
    private active = false;

    private readonly handleVisibilityChange = (): void => {
        if (document.visibilityState === 'visible' && this.active) {
            void this.requestSentinel();
        }
    };

    constructor() {
        document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    async acquire(): Promise<void> {
        this.active = true;
        await this.requestSentinel();
    }

    async release(): Promise<void> {
        this.active = false;
        if (this.sentinel) {
            try {
                await this.sentinel.release();
            } catch {
                // Ignorer si déjà libéré par le système
            }
            this.sentinel = null;
        }
    }

    private async requestSentinel(): Promise<void> {
        if (!('wakeLock' in navigator) || this.sentinel) return;
        try {
            this.sentinel = await navigator.wakeLock.request('screen');
            this.sentinel.addEventListener('release', () => {
                this.sentinel = null;
            });
        } catch {
            // Dégradation gracieuse si refusé (ex. batterie faible)
        }
    }

    destroy(): void {
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        void this.release();
    }
}