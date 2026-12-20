/** A bounded draft-only history including the selection and original-field scope. */
export interface DraftSnapshot {
    readonly text: string;
    readonly start: number;
    readonly end: number;
    readonly whole: boolean;
}

const HISTORY_LIMIT = 100;

function sameContent(left: DraftSnapshot, right: DraftSnapshot): boolean {
    return left.text === right.text && left.whole === right.whole;
}

export class DraftHistory {
    private readonly previous: DraftSnapshot[] = [];
    private readonly next: DraftSnapshot[] = [];

    private current: DraftSnapshot;

    constructor(initial: DraftSnapshot) {
        this.current = initial;
    }

    /** Preserve the selection before an edit without adding a history entry. */
    capture(snapshot: DraftSnapshot): void {
        if (sameContent(this.current, snapshot)) this.current = snapshot;
    }

    record(snapshot: DraftSnapshot): void {
        if (sameContent(this.current, snapshot)) {
            this.current = snapshot;
            return;
        }
        this.previous.push(this.current);
        if (this.previous.length > HISTORY_LIMIT) this.previous.shift();
        this.next.length = 0;
        this.current = snapshot;
    }

    undo(snapshot: DraftSnapshot): DraftSnapshot | null {
        this.capture(snapshot);
        const previous = this.previous.pop() ?? null;
        if (!previous) return null;
        this.next.push(this.current);
        this.current = previous;
        return previous;
    }

    redo(snapshot: DraftSnapshot): DraftSnapshot | null {
        this.capture(snapshot);
        const next = this.next.pop() ?? null;
        if (!next) return null;
        this.previous.push(this.current);
        this.current = next;
        return next;
    }
}
