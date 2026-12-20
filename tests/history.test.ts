import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyHistory, scrollAction } from '../src/features/chat/history.ts';
import { normalisePreferences, DEFAULT_PREFERENCES } from '../src/core/preferences.ts';

test('initial history and a changed conversation start at newest message even with follow disabled', () => {
    const initial = classifyHistory({ previous: [], current: ['1'], changed: false, reset: false, awaitingInitial: true });
    assert.equal(initial.initialMessages, true);
    assert.equal(scrollAction(initial, false, false), 'bottom');
    const changed = classifyHistory({ previous: ['1'], current: ['2'], changed: false, reset: false, awaitingInitial: false });
    assert.equal(changed.opening, true);
    assert.equal(scrollAction(changed, false, false), 'bottom');
});

test('appended messages obey follow preference and prepended messages preserve the anchor', () => {
    const base = { previous: ['2', '3'], changed: false, reset: false, awaitingInitial: false };
    const append = classifyHistory({ ...base, current: ['2', '3', '4'] });
    assert.equal(scrollAction(append, true, false), 'bottom');
    assert.equal(scrollAction(append, false, false), 'restore');
    const prepend = classifyHistory({ ...base, current: ['1', '2', '3'] });
    assert.equal(scrollAction(prepend, true, true), 'anchor');
    const same = classifyHistory({ ...base, current: ['2', '3'] });
    assert.equal(scrollAction(same, true, false), 'none');
    assert.equal(scrollAction(same, true, true), 'bottom');
});

test('preferences accept only boolean display settings, retaining defaults for malformed input', () => {
    assert.deepEqual(normalisePreferences(null), DEFAULT_PREFERENCES);
    assert.deepEqual(normalisePreferences({ autoScroll: false, showEncryptionNotice: 'false' }), {
        autoScroll: false, showEncryptionNotice: true, compactFooter: true
    });
    assert.deepEqual(normalisePreferences({ compactFooter: false }, { ...DEFAULT_PREFERENCES, autoScroll: false }), {
        autoScroll: false, showEncryptionNotice: true, compactFooter: false
    });
});
