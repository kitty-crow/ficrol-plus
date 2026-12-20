import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DraftHistory } from '../src/features/fxp/history.ts';

test('draft history restores selections and field scope without merging editing sessions', () => {
    const initial = { text: 'Kitty', start: 0, end: 5, whole: false };
    const selected = { ...initial, start: 1, end: 3 };
    const formatted = { text: 'K[b]it[/b]ty', start: 1, end: 10, whole: false };
    const whole = { text: 'Hello Kitty', start: 0, end: 11, whole: true };
    const history = new DraftHistory(initial);
    history.capture(selected);
    history.record(formatted);
    history.record(whole);
    assert.deepEqual(history.undo(whole), formatted);
    assert.deepEqual(history.undo(formatted), selected);
    assert.equal(history.undo(selected), null);
    assert.deepEqual(history.redo(selected), formatted);
    assert.deepEqual(history.redo(formatted), whole);
    assert.equal(history.redo(whole), null);
    const fresh = new DraftHistory(initial);
    assert.equal(fresh.undo(initial), null);
});

test('draft history invalidates redo when content changes and limits retained edits', () => {
    const initial = { text: '', start: 0, end: 0, whole: false };
    const history = new DraftHistory(initial);
    for (let index = 1; index <= 101; index += 1) {
        history.record({ ...initial, text: String(index) });
    }
    let current = { ...initial, text: '101' };
    for (let count = 0; count < 100; count += 1) {
        const previous = history.undo(current);
        assert.ok(previous);
        current = previous;
    }
    assert.equal(current.text, '1');
    assert.equal(history.undo(current), null);
    history.record({ ...initial, text: 'new' });
    assert.equal(history.redo({ ...initial, text: 'new' }), null);
});
