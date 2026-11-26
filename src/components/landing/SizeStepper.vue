<template>
    <!-- The start page's A−/A+: a step through SIZES, shown as a percentage. -->
    <span class="inline-flex items-stretch overflow-hidden rounded-md border border-input bg-card">
        <button
            type="button"
            class="h-8 w-9 text-sm font-semibold text-primary transition-colors hover:bg-muted disabled:text-muted-foreground disabled:hover:bg-transparent"
            aria-label="Schrift kleiner"
            :disabled="index === 0"
            @click="index--"
        >
            A−
        </button>
        <output
            class="grid min-w-[3.25rem] place-items-center border-x border-border text-xs tabular-nums text-muted-foreground"
            aria-live="polite"
        >
            {{ Math.round(SIZES[index] * 100) }} %
        </output>
        <button
            type="button"
            class="h-8 w-9 text-sm font-semibold text-primary transition-colors hover:bg-muted disabled:text-muted-foreground disabled:hover:bg-transparent"
            aria-label="Schrift größer"
            :disabled="index === SIZES.length - 1"
            @click="index++"
        >
            A+
        </button>
    </span>
</template>

<script setup lang="ts">
import { SIZES } from './landingCopy';

const index = defineModel<number>({ required: true });
</script>
