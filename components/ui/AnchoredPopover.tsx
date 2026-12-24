import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export interface AnchoredPopoverProps {
    anchorRef: React.RefObject<HTMLElement | null>;
    isOpen: boolean;
    onClose: () => void;
    align?: 'start' | 'end' | 'center';
    width?: number;
    offset?: number;
    margin?: number;
    className?: string;
    ariaLabel?: string;
    children: React.ReactNode;
}

interface PopoverPosition {
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
}

const MIN_POPOVER_HEIGHT = 120;
const FLIP_THRESHOLD = 180;

function computePosition(
    anchorRect: DOMRect,
    viewportWidth: number,
    viewportHeight: number,
    align: 'start' | 'end' | 'center',
    desiredWidth: number,
    offset: number,
    margin: number,
): PopoverPosition {
    const maxAllowedWidth = Math.max(0, viewportWidth - margin * 2);
    const width = Math.min(desiredWidth, maxAllowedWidth);

    let left: number;
    if (align === 'start') {
        left = anchorRect.left;
    } else if (align === 'center') {
        left = anchorRect.left + anchorRect.width / 2 - width / 2;
    } else {
        left = anchorRect.right - width;
    }

    const maxLeft = Math.max(margin, viewportWidth - margin - width);
    left = Math.min(Math.max(margin, left), maxLeft);

    const spaceBelow = viewportHeight - margin - (anchorRect.bottom + offset);
    const spaceAbove = anchorRect.top - offset - margin;

    const shouldPlaceAbove = spaceBelow < FLIP_THRESHOLD && spaceAbove > spaceBelow;
    const absoluteMaxHeight = Math.max(0, viewportHeight - margin * 2);

    if (shouldPlaceAbove) {
        const available = Math.min(Math.max(MIN_POPOVER_HEIGHT, spaceAbove), absoluteMaxHeight);
        return {
            left,
            bottom: Math.max(margin, viewportHeight - anchorRect.top + offset),
            width,
            maxHeight: available,
            placement: 'top',
        };
    }

    const available = Math.min(Math.max(MIN_POPOVER_HEIGHT, spaceBelow), absoluteMaxHeight);
    return {
        left,
        top: Math.max(margin, anchorRect.bottom + offset),
        width,
        maxHeight: available,
        placement: 'bottom',
    };
}

export const AnchoredPopover: React.FC<AnchoredPopoverProps> = ({
    anchorRef,
    isOpen,
    onClose,
    align = 'end',
    width = 240,
    offset = 8,
    margin = 8,
    className = '',
    ariaLabel,
    children,
}) => {
    const [position, setPosition] = useState<PopoverPosition | null>(null);

    const updatePosition = useCallback(() => {
        const anchor = anchorRef.current;
        if (!anchor) {
            setPosition(null);
            return;
        }
        const rect = anchor.getBoundingClientRect();
        setPosition(
            computePosition(
                rect,
                window.innerWidth,
                window.innerHeight,
                align,
                width,
                offset,
                margin,
            ),
        );
    }, [anchorRef, align, width, offset, margin]);

    useLayoutEffect(() => {
        if (!isOpen) {
            setPosition(null);
            return;
        }
        updatePosition();
    }, [isOpen, updatePosition]);

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose, updatePosition]);

    if (!isOpen || !position || typeof document === 'undefined') {
        return null;
    }

    const style: React.CSSProperties = {
        position: 'fixed',
        left: `${position.left}px`,
        width: `${position.width}px`,
        maxHeight: `${position.maxHeight}px`,
        ...(position.placement === 'top'
            ? { bottom: `${position.bottom}px` }
            : { top: `${position.top}px` }),
    };

    return createPortal(
        <>
            <div
                data-testid="anchored-popover-backdrop"
                className="fixed inset-0 z-[99]"
                onClick={onClose}
                aria-hidden="true"
            />
            <div
                role="dialog"
                aria-label={ariaLabel}
                data-placement={position.placement}
                style={style}
                className={`z-[100] flex flex-col overflow-hidden ${className}`}
            >
                {children}
            </div>
        </>,
        document.body,
    );
};
