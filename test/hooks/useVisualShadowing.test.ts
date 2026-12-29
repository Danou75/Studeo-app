import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVisualShadowing } from '../../components/language-lab/hooks/useVisualShadowing';
import { VisualPhraseItem } from '../../components/language-lab/visualShadowingUtils';

class MockUtterance {
    text: string;
    lang = '';
    rate = 1;
    voice: SpeechSynthesisVoice | null = null;
    onstart: ((ev: Event) => void) | null = null;
    onboundary: ((ev: SpeechSynthesisEvent) => void) | null = null;
    onend: ((ev: Event) => void) | null = null;
    onerror: ((ev: Event) => void) | null = null;
    constructor(text: string) {
        this.text = text;
    }
}

const SAMPLE_PHRASES: VisualPhraseItem[] = [
    { id: 'vp-0', text: 'Avete un tavolo?', translation: 'Avez-vous une table ?', included: true },
    { id: 'vp-1', text: 'Ignorata', included: false },
    { id: 'vp-2', text: 'Il conto, per favore.', translation: 'L’addition, s’il vous plaît.', included: true },
];

describe('useVisualShadowing', () => {
    let spokenUtterances: MockUtterance[] = [];
    let cancelMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.useFakeTimers();
        spokenUtterances = [];
        cancelMock = vi.fn();
        (window as any).SpeechSynthesisUtterance = MockUtterance;
        Object.defineProperty(window, 'speechSynthesis', {
            configurable: true,
            value: {
                speak: vi.fn((utt: MockUtterance) => {
                    spokenUtterances.push(utt);
                }),
                cancel: cancelMock,
                getVoices: () => [],
            },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('enchaîne décompte 3-2-1 → écoute → à vous → répétitions → phrase suivante → terminé', () => {
        const { result } = renderHook(() =>
            useVisualShadowing({
                phrases: SAMPLE_PHRASES,
                lang: 'it-IT',
                voice: null,
                rate: 1.0,
                rhythm: 'fast',
                repetitions: 2,
            }),
        );

        expect(result.current.totalPhrases).toBe(2);
        expect(result.current.status).toBe('idle');

        act(() => {
            result.current.start();
        });
        expect(result.current.status).toBe('countdown');
        expect(result.current.countdownValue).toBe(3);

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(result.current.countdownValue).toBe(2);

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(result.current.countdownValue).toBe(1);

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(result.current.status).toBe('listen');
        expect(result.current.phraseIndex).toBe(0);
        expect(result.current.repetitionIndex).toBe(0);
        expect(result.current.currentPhrase?.text).toBe('Avete un tavolo?');

        // Fin de la 1re lecture (durée simulée 1 s → fast: 1*1.0+0.5 = 1.5s)
        act(() => {
            spokenUtterances[0].onstart?.(new Event('start'));
            vi.advanceTimersByTime(1000);
            spokenUtterances[0].onend?.(new Event('end'));
        });
        expect(result.current.status).toBe('respond');
        expect(result.current.responseTotalMs).toBe(1500);

        // Fin de la 1re réponse → 2e répétition de la phrase 0
        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(result.current.status).toBe('listen');
        expect(result.current.phraseIndex).toBe(0);
        expect(result.current.repetitionIndex).toBe(1);

        // Fin de la 2e lecture puis 2e réponse → phrase suivante (index 1 = 'Il conto, per favore.')
        act(() => {
            spokenUtterances[1].onstart?.(new Event('start'));
            vi.advanceTimersByTime(1000);
            spokenUtterances[1].onend?.(new Event('end'));
        });
        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(result.current.status).toBe('listen');
        expect(result.current.phraseIndex).toBe(1);
        expect(result.current.repetitionIndex).toBe(0);
        expect(result.current.currentPhrase?.text).toBe('Il conto, per favore.');

        // Compléter les 2 répétitions de la dernière phrase → finished
        act(() => {
            spokenUtterances[2].onstart?.(new Event('start'));
            vi.advanceTimersByTime(1000);
            spokenUtterances[2].onend?.(new Event('end'));
        });
        act(() => {
            vi.advanceTimersByTime(1500);
        });
        act(() => {
            spokenUtterances[3].onstart?.(new Event('start'));
            vi.advanceTimersByTime(1000);
            spokenUtterances[3].onend?.(new Event('end'));
        });
        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(result.current.status).toBe('finished');
    });

    it('adapte le temps de réponse au rythme choisi (calm > normal > fast)', () => {
        const runWithRhythm = (rhythm: 'calm' | 'normal' | 'fast') => {
            const { result } = renderHook(() =>
                useVisualShadowing({
                    phrases: SAMPLE_PHRASES,
                    lang: 'it-IT',
                    voice: null,
                    rate: 1.0,
                    rhythm,
                    repetitions: 1,
                    skipCountdown: true,
                }),
            );
            act(() => {
                result.current.start();
            });
            const utt = spokenUtterances[spokenUtterances.length - 1];
            act(() => {
                utt.onstart?.(new Event('start'));
                vi.advanceTimersByTime(2000);
                utt.onend?.(new Event('end'));
            });
            return result.current.responseTotalMs;
        };

        const fastMs = runWithRhythm('fast');
        const normalMs = runWithRhythm('normal');
        const calmMs = runWithRhythm('calm');

        expect(fastMs).toBe(2500);   // 2*1.0 + 0.5
        expect(normalMs).toBe(3100); // 2*1.3 + 0.5
        expect(calmMs).toBe(4100);   // 2*1.8 + 0.5
    });

    it('gère pause, reprise (relance le cycle), précédent, suivant, réécoute et sortie', () => {
        const onQuit = vi.fn();
        const { result } = renderHook(() =>
            useVisualShadowing({
                phrases: SAMPLE_PHRASES,
                lang: 'it-IT',
                voice: null,
                rate: 1.0,
                rhythm: 'normal',
                repetitions: 2,
                skipCountdown: true,
                onQuit,
            }),
        );

        act(() => result.current.start());
        expect(result.current.status).toBe('listen');

        // Pause pendant l'écoute
        act(() => result.current.pause());
        expect(result.current.status).toBe('paused');

        // Un rappel tardif de l'ancien utterance est ignoré
        act(() => {
            spokenUtterances[0].onend?.(new Event('end'));
        });
        expect(result.current.status).toBe('paused');

        // Reprise : relance la lecture du cycle en cours
        act(() => result.current.resume());
        expect(result.current.status).toBe('listen');
        expect(spokenUtterances.length).toBe(2);

        // Suivant → phrase 1
        act(() => result.current.next());
        expect(result.current.phraseIndex).toBe(1);
        expect(result.current.status).toBe('listen');

        // Précédent → phrase 0
        act(() => result.current.previous());
        expect(result.current.phraseIndex).toBe(0);

        // Réécoute → relance la phrase 0
        const beforeReplay = spokenUtterances.length;
        act(() => result.current.replay());
        expect(spokenUtterances.length).toBe(beforeReplay + 1);

        // Quitter
        act(() => result.current.quit());
        expect(result.current.status).toBe('idle');
        expect(onQuit).toHaveBeenCalledTimes(1);
    });

    it('met automatiquement en pause quand l’onglet passe en arrière-plan (R7)', () => {
        const { result } = renderHook(() =>
            useVisualShadowing({
                phrases: SAMPLE_PHRASES,
                lang: 'it-IT',
                voice: null,
                rate: 1.0,
                rhythm: 'normal',
                repetitions: 2,
                skipCountdown: true,
            }),
        );

        act(() => result.current.start());
        expect(result.current.status).toBe('listen');

        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        expect(result.current.status).toBe('paused');

        Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    });

    it('arrête tout au démontage', () => {
        const { result, unmount } = renderHook(() =>
            useVisualShadowing({
                phrases: SAMPLE_PHRASES,
                lang: 'it-IT',
                voice: null,
                rate: 1.0,
                rhythm: 'normal',
                repetitions: 2,
                skipCountdown: true,
            }),
        );

        act(() => result.current.start());
        unmount();
        expect(cancelMock).toHaveBeenCalled();
    });

    it('lit l’introduction en une seule fois (×1, sans temps de réponse) puis enchaîne sur la phrase 0', () => {
        const intro = { id: 'vp-intro', text: 'Ciao a tutti. Benvenuti.', included: true };
        const { result } = renderHook(() =>
            useVisualShadowing({
                phrases: SAMPLE_PHRASES,
                introPhrase: intro,
                lang: 'it-IT',
                voice: null,
                rate: 1.0,
                rhythm: 'normal',
                repetitions: 3,
                skipCountdown: true,
            }),
        );

        act(() => result.current.start());
        expect(result.current.isIntro).toBe(true);
        expect(result.current.phraseIndex).toBe(-1);
        expect(result.current.status).toBe('listen');
        expect(spokenUtterances[0].text).toBe('Ciao a tutti. Benvenuti.');

        // Fin de lecture de l'intro -> passe directement en listen sur la phrase 0 (pas de phase respond)
        act(() => {
            spokenUtterances[0].onstart?.(new Event('start'));
            vi.advanceTimersByTime(1500);
            spokenUtterances[0].onend?.(new Event('end'));
        });

        expect(result.current.isIntro).toBe(false);
        expect(result.current.phraseIndex).toBe(0);
        expect(result.current.status).toBe('listen');
        expect(spokenUtterances[1].text).toBe('Avete un tavolo?');

        // Précédent depuis phrase 0 revient à l'intro
        act(() => result.current.previous());
        expect(result.current.isIntro).toBe(true);
        expect(result.current.phraseIndex).toBe(-1);

        // Suivant depuis l'intro repasse à la phrase 0
        act(() => result.current.next());
        expect(result.current.isIntro).toBe(false);
        expect(result.current.phraseIndex).toBe(0);

        // restorePaused(-1) remet bien en pause sur l'intro
        act(() => result.current.restorePaused({ phraseIndex: -1, elapsedSessionMs: 500 }));
        expect(result.current.status).toBe('paused');
        expect(result.current.isIntro).toBe(true);
    });
});
