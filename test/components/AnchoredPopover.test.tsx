import React, { useRef, useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AnchoredPopover } from '../../components/ui/AnchoredPopover';

function mockRect(el: HTMLElement, rect: Partial<DOMRect>) {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: rect.left ?? 0,
        y: rect.top ?? 0,
        top: rect.top ?? 0,
        left: rect.left ?? 0,
        right: rect.right ?? 0,
        bottom: rect.bottom ?? 0,
        width: rect.width ?? (rect.right ?? 0) - (rect.left ?? 0),
        height: rect.height ?? (rect.bottom ?? 0) - (rect.top ?? 0),
        toJSON: () => ({}),
    } as DOMRect);
}

const Harness: React.FC<{
    initialOpen?: boolean;
    onCloseSpy?: () => void;
    align?: 'start' | 'end' | 'center';
    width?: number;
    offset?: number;
    margin?: number;
}> = ({ initialOpen = true, onCloseSpy, align, width, offset, margin }) => {
    const [open, setOpen] = useState(initialOpen);
    const anchorRef = useRef<HTMLButtonElement>(null);

    const handleClose = () => {
        onCloseSpy?.();
        setOpen(false);
    };

    return (
        <div data-testid="clipping-parent" style={{ overflow: 'hidden', maxHeight: 40 }}>
            <button ref={anchorRef} onClick={() => setOpen(v => !v)}>
                Anchor
            </button>
            <AnchoredPopover
                anchorRef={anchorRef}
                isOpen={open}
                onClose={handleClose}
                align={align}
                width={width}
                offset={offset}
                margin={margin}
                ariaLabel="Liste des voix"
            >
                <div>Contenu du popover</div>
            </AnchoredPopover>
        </div>
    );
};

describe('AnchoredPopover', () => {
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;

    beforeEach(() => {
        Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
        Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
    });

    afterEach(() => {
        Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalWidth });
        Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: originalHeight });
        vi.restoreAllMocks();
    });

    it('rend le popover dans document.body en dehors du parent overflow-hidden', () => {
        render(<Harness />);

        const dialog = screen.getByRole('dialog', { name: 'Liste des voix' });
        const parent = screen.getByTestId('clipping-parent');

        expect(dialog.parentElement).toBe(document.body);
        expect(parent.contains(dialog)).toBe(false);
        expect(dialog).toHaveStyle({ position: 'fixed' });
    });

    it('ne rend rien quand isOpen est false', () => {
        render(<Harness initialOpen={false} />);

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.queryByTestId('anchored-popover-backdrop')).toBeNull();
    });

    it('ferme au clavier avec Échap', () => {
        const onClose = vi.fn();
        render(<Harness onCloseSpy={onClose} />);

        fireEvent.keyDown(window, { key: 'Escape' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('ferme au clic extérieur (backdrop)', () => {
        const onClose = vi.fn();
        render(<Harness onCloseSpy={onClose} />);

        fireEvent.click(screen.getByTestId('anchored-popover-backdrop'));

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('borne la position horizontale avec une marge de 8 px des bords', () => {
        const anchorRef = { current: document.createElement('button') };
        document.body.appendChild(anchorRef.current);
        mockRect(anchorRef.current, { left: 2, right: 42, top: 100, bottom: 140 });

        Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 320 });

        render(
            <AnchoredPopover
                anchorRef={anchorRef}
                isOpen={true}
                onClose={vi.fn()}
                align="end"
                width={260}
                margin={8}
                ariaLabel="Voix"
            >
                <div>Liste</div>
            </AnchoredPopover>,
        );

        const dialog = screen.getByRole('dialog', { name: 'Voix' });
        expect(dialog.style.left).toBe('8px');
        expect(dialog.style.width).toBe('260px');

        anchorRef.current.remove();
    });

    it('ouvre vers le haut quand l’espace en dessous est insuffisant', () => {
        const anchorRef = { current: document.createElement('button') };
        document.body.appendChild(anchorRef.current);
        mockRect(anchorRef.current, { left: 500, right: 540, top: 680, bottom: 720 });

        Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });

        render(
            <AnchoredPopover
                anchorRef={anchorRef}
                isOpen={true}
                onClose={vi.fn()}
                align="end"
                width={240}
                offset={8}
                margin={8}
                ariaLabel="Voix"
            >
                <div>Liste</div>
            </AnchoredPopover>,
        );

        const dialog = screen.getByRole('dialog', { name: 'Voix' });
        expect(dialog).toHaveAttribute('data-placement', 'top');
        expect(dialog.style.bottom).toBe('96px');
        expect(parseInt(dialog.style.maxHeight, 10)).toBe(664);

        anchorRef.current.remove();
    });

    it('limite la largeur sur très petit écran pour garder les marges', () => {
        const anchorRef = { current: document.createElement('button') };
        document.body.appendChild(anchorRef.current);
        mockRect(anchorRef.current, { left: 10, right: 50, top: 50, bottom: 90 });

        Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 200 });

        render(
            <AnchoredPopover
                anchorRef={anchorRef}
                isOpen={true}
                onClose={vi.fn()}
                width={280}
                margin={8}
                ariaLabel="Voix"
            >
                <div>Liste</div>
            </AnchoredPopover>,
        );

        const dialog = screen.getByRole('dialog', { name: 'Voix' });
        expect(dialog.style.left).toBe('8px');
        expect(dialog.style.width).toBe('184px');

        anchorRef.current.remove();
    });

    it('recalcule la position lors d’un redimensionnement', () => {
        const anchorRef = { current: document.createElement('button') };
        document.body.appendChild(anchorRef.current);
        mockRect(anchorRef.current, { left: 800, right: 860, top: 100, bottom: 140 });

        render(
            <AnchoredPopover
                anchorRef={anchorRef}
                isOpen={true}
                onClose={vi.fn()}
                align="end"
                width={240}
                margin={8}
                ariaLabel="Voix"
            >
                <div>Liste</div>
            </AnchoredPopover>,
        );

        const dialog = screen.getByRole('dialog', { name: 'Voix' });
        expect(dialog.style.left).toBe('620px');

        mockRect(anchorRef.current, { left: 300, right: 360, top: 100, bottom: 140 });
        fireEvent(window, new Event('resize'));

        expect(dialog.style.left).toBe('120px');

        anchorRef.current.remove();
    });
});
