import { Dispatch, SetStateAction, useCallback, useRef } from 'react';
import { useLabDraftStore } from '../stores/useLabDraftStore';

const hasOwn = Object.prototype.hasOwnProperty;

/**
 * Drop-in replacement for useState backed by the in-memory useLabDraftStore.
 * Preserves explicit falsy/empty values ("" / null / false / 0) so cleared fields stay cleared.
 */
export function useDraftState<T>(
    key: string,
    initialValue: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
    const initialRef = useRef<{ value: T; initialized: boolean }>({
        value: undefined as T,
        initialized: false,
    });
    if (!initialRef.current.initialized) {
        initialRef.current.value =
            typeof initialValue === 'function'
                ? (initialValue as () => T)()
                : initialValue;
        initialRef.current.initialized = true;
    }

    const hasDraft = useLabDraftStore((state) => hasOwn.call(state.drafts, key));
    const draftValue = useLabDraftStore((state) => state.drafts[key] as T);

    const value = hasDraft ? draftValue : initialRef.current.value;

    const setValue: Dispatch<SetStateAction<T>> = useCallback(
        (action) => {
            useLabDraftStore.getState().setDraft<T>(key, action, () => initialRef.current.value);
        },
        [key],
    );

    return [value, setValue];
}
