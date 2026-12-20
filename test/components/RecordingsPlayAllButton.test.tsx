import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RecordingsPlayAllButton } from '../../components/language-lab/RecordingsPlayAllButton';
import { PlaylistItem, SequentialAudioPlayer } from '../../components/language-lab/hooks/useSequentialAudioPlayer';

function makePlayer(overrides: Partial<SequentialAudioPlayer> = {}): SequentialAudioPlayer {
    return {
        status: 'idle',
        activeListId: null,
        currentKey: null,
        position: 0,
        total: 0,
        error: null,
        toggle: vi.fn(),
        stop: vi.fn(),
        ...overrides,
    };
}

const THREE_ITEMS: PlaylistItem[] = [
    { key: 'guided-1', src: 'blob:1' },
    { key: 'guided-2', src: 'blob:2' },
    { key: 'guided-3', src: 'blob:3' },
];

describe('RecordingsPlayAllButton', () => {
    it('ne rend rien si moins de 2 enregistrements', () => {
        const player = makePlayer();
        const { container: emptyContainer } = render(
            <RecordingsPlayAllButton listId="complete-guided" items={[]} player={player} />
        );
        expect(emptyContainer.firstChild).toBeNull();

        const { container: singleContainer } = render(
            <RecordingsPlayAllButton listId="complete-guided" items={[THREE_ITEMS[0]]} player={player} />
        );
        expect(singleContainer.firstChild).toBeNull();
    });

    it('affiche "Tout écouter (N)" à l’état inactif et déclenche toggle au clic', () => {
        const player = makePlayer();
        render(<RecordingsPlayAllButton listId="complete-guided" items={THREE_ITEMS} player={player} />);

        const btn = screen.getByRole('button', { name: /Tout écouter/i });
        expect(btn).toHaveTextContent('Tout écouter (3)');
        expect(btn).toHaveAttribute('aria-pressed', 'false');
        expect(screen.queryByRole('button', { name: /Arrêter/i })).toBeNull();

        fireEvent.click(btn);
        expect(player.toggle).toHaveBeenCalledWith('complete-guided', THREE_ITEMS);
    });

    it('affiche "Tout écouter (N)" si une autre liste est active', () => {
        const player = makePlayer({
            status: 'playing',
            activeListId: 'complete-blind',
            currentKey: 'blind-1',
            position: 1,
            total: 2,
        });
        render(<RecordingsPlayAllButton listId="complete-guided" items={THREE_ITEMS} player={player} />);

        const btn = screen.getByRole('button', { name: /Tout écouter/i });
        expect(btn).toHaveTextContent('Tout écouter (3)');
        expect(btn).toHaveAttribute('aria-pressed', 'false');
        expect(screen.queryByRole('button', { name: /Arrêter/i })).toBeNull();
    });

    it('affiche "Pause · position/total" et le bouton stop pendant la lecture', () => {
        const player = makePlayer({
            status: 'playing',
            activeListId: 'complete-guided',
            currentKey: 'guided-2',
            position: 2,
            total: 3,
        });
        render(<RecordingsPlayAllButton listId="complete-guided" items={THREE_ITEMS} player={player} />);

        const mainBtn = screen.getByRole('button', { name: /Mettre en pause/i });
        expect(mainBtn).toHaveTextContent('Pause · 2/3');
        expect(mainBtn).toHaveAttribute('aria-pressed', 'true');

        const stopBtn = screen.getByRole('button', { name: /Arrêter la lecture/i });
        fireEvent.click(stopBtn);
        expect(player.stop).toHaveBeenCalledTimes(1);
    });

    it('affiche "Reprendre · position/total" et le bouton stop en pause', () => {
        const player = makePlayer({
            status: 'paused',
            activeListId: 'transition-guided',
            currentKey: 'guided-1',
            position: 1,
            total: 3,
        });
        render(<RecordingsPlayAllButton listId="transition-guided" items={THREE_ITEMS} player={player} />);

        const mainBtn = screen.getByRole('button', { name: /Reprendre la lecture/i });
        expect(mainBtn).toHaveTextContent('Reprendre · 1/3');
        expect(mainBtn).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: /Arrêter la lecture/i })).toBeInTheDocument();
    });
});
