export type SoundId = 'on-your-marks' | 'set' | 'go-beep' | 'false-start';

export interface AudioPlayer {
    unlock(): void;
    play(sound: SoundId): void;
    stop(): void;
}

export const AUDIO_FILES: Record<SoundId, string> = {
    'on-your-marks': './audio/on-your-marks.mp3',
    'set': './audio/set.mp3',
    'go-beep': './audio/go-beep.mp3',
    'false-start': './audio/false-start.mp3',
};

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

export class WebAudioEngine implements AudioPlayer {
    private ctx: AudioContext | null = null;
    private buffers = new Map<SoundId, AudioBuffer>();
    private currentSource: AudioBufferSourceNode | null = null;

    private getContext(): AudioContext {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
            if (!AudioCtx) {
                throw new Error('Web Audio API non supportée par ce navigateur.');
            }
            this.ctx = new AudioCtx();
        }
        return this.ctx;
    }

    /** Précharge et décode les 4 fichiers en RAM (garantit le fonctionnement hors-ligne). */
    async preload(files: Record<SoundId, string> = AUDIO_FILES): Promise<void> {
        const ctx = this.getContext();
        const entries = Object.entries(files) as [SoundId, string][];

        await Promise.all(
            entries.map(async ([id, url]) => {
                const response = await fetch(url);
                if (!response.ok) {
                    throw new Error(`Impossible de charger le fichier audio : ${url}`);
                }
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
                this.buffers.set(id, audioBuffer);
            }),
        );
    }

    /** Doit être appelé de manière synchrone dans le gestionnaire de clic utilisateur. */
    unlock(): void {
        const ctx = this.getContext();
        if (ctx.state === 'suspended') {
            void ctx.resume();
        }
    }

    play(sound: SoundId): void {
        this.stop();
        const ctx = this.getContext();
        const buffer = this.buffers.get(sound);
        if (!buffer) return;

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.onended = () => {
            if (this.currentSource === source) {
                this.currentSource = null;
            }
        };

        this.currentSource = source;
        source.start(0);
    }

    stop(): void {
        if (!this.currentSource) return;
        const source = this.currentSource;
        this.currentSource = null;
        try {
            source.stop();
        } catch {
            // Déjà arrêté
        }
        source.disconnect();
    }
}