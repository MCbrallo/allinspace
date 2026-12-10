'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Trap keyboard focus inside `ref` while `active` is true.
 *
 * On activation:
 *   · the previously focused element is remembered and restored on cleanup
 *   · focus is moved to the first focusable child of `ref` (or `ref` itself)
 *   · Tab and Shift+Tab cycle inside the container
 *   · Escape calls `onEscape` if provided
 *
 * Used by every modal / role="dialog" surface so keyboard users cannot tab
 * out of an open dialog into the background page.
 */
export function useFocusTrap<T extends HTMLElement>(
    active: boolean,
    onEscape?: () => void,
): RefObject<T | null> {
    const ref = useRef<T | null>(null);

    useEffect(() => {
        if (!active) return;
        const root = ref.current;
        if (!root) return;

        const previouslyFocused = document.activeElement as HTMLElement | null;

        const FOCUSABLE = [
            'a[href]',
            'button:not([disabled])',
            'textarea:not([disabled])',
            'input:not([disabled]):not([type="hidden"])',
            'select:not([disabled])',
            '[tabindex]:not([tabindex="-1"])',
        ].join(',');

        const getFocusable = (): HTMLElement[] =>
            Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
                .filter(el => !el.hasAttribute('aria-hidden') && el.offsetParent !== null);

        // Move focus into the dialog on next frame so children have mounted.
        const init = requestAnimationFrame(() => {
            const first = getFocusable()[0];
            (first ?? root).focus();
        });

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && onEscape) {
                e.stopPropagation();
                onEscape();
                return;
            }
            if (e.key !== 'Tab') return;
            const els = getFocusable();
            if (!els.length) {
                e.preventDefault();
                root.focus();
                return;
            }
            const first = els[0];
            const last = els[els.length - 1];
            const current = document.activeElement as HTMLElement | null;
            if (e.shiftKey) {
                if (current === first || !root.contains(current)) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (current === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener('keydown', onKey);

        return () => {
            cancelAnimationFrame(init);
            document.removeEventListener('keydown', onKey);
            // Restore focus to the element that opened the dialog.
            previouslyFocused?.focus?.();
        };
    }, [active, onEscape]);

    return ref;
}
