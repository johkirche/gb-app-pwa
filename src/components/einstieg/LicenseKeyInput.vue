<template>
    <!-- The key as the bookmark prints it: three words, one under the other,
         a dash between. One field per word, so the reader copies it line by
         line and the longest word („philipusderevangelist") has a line to
         itself. A space or a dash after a word moves on to the next field, and
         a key pasted or filled in whole is shared out among the three. -->
    <div role="group" :aria-labelledby="labelId">
        <span :id="labelId" class="block text-sm font-medium leading-none">Lizenzschlüssel</span>
        <div class="mt-2 flex flex-col">
            <template v-for="(label, i) in LABELS" :key="label">
                <span
                    v-if="i > 0"
                    class="text-center text-lg leading-snug text-muted-foreground"
                    aria-hidden="true"
                >
                    –
                </span>
                <input
                    :ref="(el) => (fields[i] = el as HTMLInputElement | null)"
                    :value="words[i]"
                    :name="`license-key-${i + 1}`"
                    :aria-label="label"
                    :aria-invalid="invalid || undefined"
                    class="flex h-11 w-full min-w-0 rounded-lg border bg-transparent px-3 text-center text-[1.0625rem] lowercase text-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                    :class="invalid ? 'border-destructive' : 'border-input'"
                    autocomplete="off"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    :enterkeyhint="i < LABELS.length - 1 ? 'next' : 'go'"
                    :disabled="disabled"
                    @input="onInput(i, $event)"
                    @keydown="onKeydown(i, $event)"
                />
            </template>
        </div>
    </div>
</template>

<script setup lang="ts">
import { onMounted, ref, useId, watch } from 'vue';

import { joinLicenseKey, splitLicenseKey } from '@/utils/licenseKey';

const props = withDefaults(
    defineProps<{
        disabled?: boolean;
        /** The last try was refused, for the fields' colour. */
        invalid?: boolean;
        autofocus?: boolean;
    }>(),
    { disabled: false, invalid: false, autofocus: true },
);

/** The key as the server knows it, `buch-name-tugend`; empty while a word is missing. */
const model = defineModel<string>({ default: '' });

const LABELS = [
    'Erstes Wort des Lizenzschlüssels',
    'Zweites Wort des Lizenzschlüssels',
    'Drittes Wort des Lizenzschlüssels',
] as const;

// Between the words: the sticker's dash, any other dash, a space.
const SEPARATOR = /[\s\-_/·‐-―−]+/;
const ENDS_IN_SEPARATOR = /[\s\-_/·‐-―−]$/;

const labelId = useId();
const fields = ref<(HTMLInputElement | null)[]>([]);
const words = ref<string[]>(splitLicenseKey(model.value));

watch(
    words,
    (now) => {
        model.value = joinLicenseKey(now);
    },
    { deep: true },
);
watch(model, (now) => {
    if (now !== joinLicenseKey(words.value)) words.value = splitLicenseKey(now);
});

function focusField(index: number) {
    const field = fields.value[index];
    if (!field) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
}

function onInput(index: number, event: Event) {
    const input = event.target as HTMLInputElement;
    const value = input.value;
    // Mid-composition the keyboard still owns the text; the separator is
    // dealt with on the input that ends it.
    if ((event as InputEvent).isComposing || !SEPARATOR.test(value)) {
        words.value[index] = value;
        return;
    }
    const parts = value.split(SEPARATOR).filter(Boolean);
    const last = LABELS.length - 1;
    if (parts.length === 0) words.value[index] = '';
    parts.slice(0, last - index + 1).forEach((part, k) => (words.value[index + k] = part));
    // The separator itself is never kept.
    input.value = words.value[index];
    const filled = index + Math.max(parts.length - 1, 0);
    const next = Math.min(last, filled + (parts.length && ENDS_IN_SEPARATOR.test(value) ? 1 : 0));
    if (next !== index) focusField(next);
}

function onKeydown(index: number, event: KeyboardEvent) {
    const input = event.target as HTMLInputElement;
    if (event.key === 'Enter' && index < LABELS.length - 1) {
        // On to the next word; only the last one sends the form.
        event.preventDefault();
        focusField(index + 1);
    } else if (
        event.key === 'Backspace' &&
        index > 0 &&
        input.selectionStart === 0 &&
        input.selectionEnd === 0
    ) {
        event.preventDefault();
        focusField(index - 1);
    }
}

onMounted(() => {
    if (props.autofocus) focusField(0);
});

defineExpose({ focus: () => focusField(0) });
</script>
