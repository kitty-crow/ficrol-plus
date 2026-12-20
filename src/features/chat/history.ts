export type MessageId = string | Element;

export interface HistoryState {
    previous: readonly MessageId[];
    current: readonly MessageId[];
    changed: boolean;
    reset: boolean;
    awaitingInitial: boolean;
}

export interface HistoryChange {
    opening: boolean;
    initialMessages: boolean;
    appended: boolean;
    prepended: boolean;
    awaitingInitial: boolean;
}

export function classifyHistory(state: HistoryState): HistoryChange {
    const { previous, current, changed, reset, awaitingInitial } = state;
    const oldIds = new Set(previous);
    const first = current[0] ?? null;
    const oldFirst = previous[0] ?? null;
    const tail = current.at(-1) ?? null;
    const opening = changed || reset ||
        (previous.length > 0 && current.length > 0 && !current.some(id => oldIds.has(id)));
    const initialMessages = (awaitingInitial || opening) && current.length > 0;
    return {
        opening, initialMessages,
        appended: tail !== null && !oldIds.has(tail),
        prepended: first !== null && oldFirst !== null &&
            first !== oldFirst && !oldIds.has(first) && current.includes(oldFirst),
        awaitingInitial: (awaitingInitial || opening) && !initialMessages
    };
}

export type ScrollAction = 'bottom' | 'anchor' | 'restore' | 'none';

export function scrollAction(change: HistoryChange, autoScroll: boolean, pinned: boolean): ScrollAction {
    if (change.opening || change.initialMessages || (change.appended && autoScroll)) return 'bottom';
    if (change.prepended && !change.appended) return 'anchor';
    if (change.appended) return 'restore';
    if (autoScroll && pinned && !change.prepended) return 'bottom';
    return 'none';
}
