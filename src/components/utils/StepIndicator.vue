<template>
    <div class="mb-4 flex items-center justify-between">
        <Button
            v-if="currentStep > firstStep"
            variant="ghost"
            size="icon"
            aria-label="Zurück"
            @click="$emit('back')"
        >
            <ArrowLeft class="!size-5" aria-hidden="true" />
        </Button>
        <!-- As tall as the button it stands in for, so the step below does not
             move up by its height where there is no going back. -->
        <div v-else class="size-10 shrink-0" aria-hidden="true"></div>
        <!-- Wraps rather than runs off: the onboarding has a dot for every
             slide of its tour, and at Größe 200 % they no longer fit one row. -->
        <div v-if="!withoutDots" class="flex min-w-0 flex-wrap items-center justify-center gap-2">
            <span
                v-for="step in totalSteps"
                :key="step"
                class="h-2 rounded-full transition-all duration-300"
                :class="
                    currentStep === step
                        ? 'w-6 bg-primary'
                        : currentStep > step
                          ? 'w-2 bg-flourish'
                          : 'w-2 bg-border'
                "
            ></span>
        </div>
        <div class="w-10" aria-hidden="true"></div>
    </div>
</template>

<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';

import { Button } from '@/components/ui/button';

interface Props {
    currentStep: number;
    totalSteps: number;
    /** The step there is no going back from. Later than 1 when a step was skipped. */
    firstStep?: number;
    /** Only the way back: the steps are counted elsewhere (at a desk, WayInRail names them). */
    withoutDots?: boolean;
}

withDefaults(defineProps<Props>(), { firstStep: 1 });
defineEmits<{
    back: [];
}>();
</script>
