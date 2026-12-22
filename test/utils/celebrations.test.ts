import { describe, it, expect, vi, beforeEach } from 'vitest';
import { celebrate } from '../../components/language-lab/celebrations';

const confettiMock = vi.fn();
vi.mock('canvas-confetti', () => ({
    default: confettiMock,
}));

describe('celebrate', () => {
    beforeEach(() => {
        confettiMock.mockClear();
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            configurable: true,
            value: vi.fn().mockImplementation(() => ({
                matches: false,
                addListener: vi.fn(),
                removeListener: vi.fn(),
            })),
        });
    });

    it('déclenche canvas-confetti si score >= 90', async () => {
        await celebrate(95);
        expect(confettiMock).toHaveBeenCalledTimes(1);
    });

    it('ne déclenche rien si score < 80', async () => {
        await celebrate(75);
        expect(confettiMock).not.toHaveBeenCalled();
    });

    it('respecte prefers-reduced-motion: reduce (aucun confetti)', async () => {
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            configurable: true,
            value: vi.fn().mockImplementation(() => ({
                matches: true,
                addListener: vi.fn(),
                removeListener: vi.fn(),
            })),
        });

        await celebrate(98);
        await celebrate(90, { isRecap: true });
        expect(confettiMock).not.toHaveBeenCalled();
    });
});
