/**
 * celebrations.ts — Effets de gamification pour le Coach de Prononciation (D7).
 * Utilise un import dynamique de `canvas-confetti` et respecte `prefers-reduced-motion`.
 */

export interface CelebrateOptions {
    isRecap?: boolean;
}

export async function celebrate(score: number, options?: CelebrateOptions): Promise<void> {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
    }

    const isRecap = options?.isRecap ?? false;
    if (isRecap && score < 80) return;
    if (!isRecap && score < 80) return;

    try {
        const { default: confetti } = await import('canvas-confetti');

        if (isRecap) {
            // Salve plus large au récap si moyenne >= 80
            confetti({
                particleCount: 70,
                spread: 80,
                startVelocity: 35,
                origin: { x: 0.25, y: 0.6 },
            });
            confetti({
                particleCount: 70,
                spread: 80,
                startVelocity: 35,
                origin: { x: 0.75, y: 0.6 },
            });
            return;
        }

        if (score >= 90) {
            confetti({
                particleCount: 60,
                spread: 70,
                startVelocity: 30,
                origin: { y: 0.6 },
            });
        } else {
            // 80-89 : petite salve discrète
            confetti({
                particleCount: 25,
                spread: 50,
                startVelocity: 22,
                origin: { y: 0.65 },
            });
        }
    } catch {
        // Ignore si canvas-confetti ne peut pas être chargé dans un environnement headless
    }
}
