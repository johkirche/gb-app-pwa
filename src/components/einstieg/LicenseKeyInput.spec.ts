import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';

import { afterEach, describe, expect, it } from 'vitest';

import LicenseKeyInput from './LicenseKeyInput.vue';

/**
 * The bookmark prints the key as three words, one under the other, with a dash
 * between. The input asks for it the same way, and has to take it however it
 * comes: a word at a time, typed with the sticker's dash or a space after each,
 * or pasted whole.
 */

let wrapper: ReturnType<typeof mountInput> | null = null;

function mountInput(modelValue = '') {
    const mounted = mount(LicenseKeyInput, {
        props: {
            modelValue,
            'onUpdate:modelValue': (value: string) => mounted.setProps({ modelValue: value }),
        },
        attachTo: document.body,
    });
    return mounted;
}

const fields = (w: NonNullable<typeof wrapper>) =>
    w.findAll('input').map((f) => f.element as HTMLInputElement);

async function type(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await nextTick();
}

afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
});

describe('the key on three lines', () => {
    it('is a named group of three fields, one per word', () => {
        wrapper = mountInput();
        const group = wrapper.get('[role="group"]');
        const name = document.getElementById(group.attributes('aria-labelledby')!);

        expect(name?.textContent).toBe('Lizenzschlüssel');
        expect(fields(wrapper).map((f) => f.getAttribute('aria-label'))).toEqual([
            'Erstes Wort des Lizenzschlüssels',
            'Zweites Wort des Lizenzschlüssels',
            'Drittes Wort des Lizenzschlüssels',
        ]);
    });

    it('starts in the first field', () => {
        wrapper = mountInput();
        expect(document.activeElement).toBe(fields(wrapper)[0]);
    });
});

describe('typing the key', () => {
    it('moves on when a word is followed by a dash or a space', async () => {
        wrapper = mountInput();
        const [first, second, third] = fields(wrapper);

        await type(first, 'exodus –');
        expect(first.value).toBe('exodus');
        expect(document.activeElement).toBe(second);

        await type(second, 'philipusderevangelist ');
        expect(second.value).toBe('philipusderevangelist');
        expect(document.activeElement).toBe(third);
    });

    it('swallows the dash typed into an empty field', async () => {
        wrapper = mountInput();
        const [, second] = fields(wrapper);
        second.focus();

        await type(second, '-');
        expect(second.value).toBe('');
        expect(document.activeElement).toBe(second);
    });

    it('has a key only once all three words are there', async () => {
        wrapper = mountInput();
        const [first, second, third] = fields(wrapper);

        await type(first, 'Exodus');
        await type(second, 'Matthäus');
        expect(wrapper.props('modelValue')).toBe('');

        await type(third, 'Treue');
        expect(wrapper.props('modelValue')).toBe('exodus-matthaeus-treue');
    });

    it('goes back a field on Backspace at the start of one', async () => {
        wrapper = mountInput();
        const [first, second] = fields(wrapper);
        await type(first, 'exodus ');

        second.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true }));
        expect(document.activeElement).toBe(first);
    });

    it('goes on a field on Enter, and only sends the form from the last', async () => {
        wrapper = mountInput();
        const [first, second, third] = fields(wrapper);

        const early = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        first.dispatchEvent(early);
        expect(early.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(second);

        const last = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        third.dispatchEvent(last);
        expect(last.defaultPrevented).toBe(false);
    });
});

describe('a key that comes in whole', () => {
    it('is shared out among the fields', async () => {
        wrapper = mountInput();
        const [first, , third] = fields(wrapper);

        await type(first, 'levitikus-zacharias-barmherzigkeit');

        expect(fields(wrapper).map((f) => f.value)).toEqual([
            'levitikus',
            'zacharias',
            'barmherzigkeit',
        ]);
        expect(document.activeElement).toBe(third);
        expect(wrapper.props('modelValue')).toBe('levitikus-zacharias-barmherzigkeit');
    });

    it('is shared out as the sticker sets it, too', async () => {
        wrapper = mountInput();
        await type(fields(wrapper)[0], 'exodus\n–\nphilipusderevangelist\n–\ntest');

        expect(wrapper.props('modelValue')).toBe('exodus-philipusderevangelist-test');
    });

    it('fills the fields when the page hands one in, and empties them when it takes it back', async () => {
        wrapper = mountInput('genesis-adam-mut');
        expect(fields(wrapper).map((f) => f.value)).toEqual(['genesis', 'adam', 'mut']);

        await wrapper.setProps({ modelValue: '' });
        expect(fields(wrapper).map((f) => f.value)).toEqual(['', '', '']);
    });
});
