<template>
    <!-- The frame of every page on the way in after the start page: the
         install page, the sign-in, the password reset and the onboarding.

         On a phone it is what each of them always was: one scrolling column,
         with the page's own header (phone-top) above it. At a desk it is
         DeskFrame, the start page's head and foot, with the stages of the way
         in on the left page (WayInRail) and the page itself on the right.

         The page's column comes in through the default slot and is told which
         of the two it stands in: on the phone it fills the screen so its
         buttons sit at the foot, under the thumb; at a desk it must not, or
         the buttons would sink to the bottom of a tall window and leave the
         hole between them and the form that the start page had. -->
    <DeskFrame v-if="wide">
        <template v-if="back" #action>
            <Button variant="ghost" @click="router.push(back)">
                <ArrowLeft aria-hidden="true" />
                Zurück
            </Button>
        </template>

        <DeskSpread>
            <template #left>
                <WayInRail :stages="stages" :current="current" :part="part" :note="note" />
            </template>
            <template #right>
                <slot :wide="true" />
            </template>
        </DeskSpread>
    </DeskFrame>

    <div v-else class="flex h-full flex-col bg-background" :class="phoneClass">
        <slot name="phone-top" />
        <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <slot :wide="false" />
        </main>
    </div>
</template>

<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { useRouter } from 'vue-router';

import { useIsDesktop } from '@/composables/useMediaQuery';

import { Button } from '@/components/ui/button';

import DeskFrame from './DeskFrame.vue';
import DeskSpread from './DeskSpread.vue';
import WayInRail from './WayInRail.vue';
import type { WayInStage } from './wayIn';

defineProps<{
    stages: readonly WayInStage[];
    current: WayInStage;
    part?: { at: number; of: number } | null;
    note?: string;
    /** At a desk, a „Zurück" in the running head, to here. */
    back?: string;
    /** On the phone, classes for the outermost box (a status bar's inset, say). */
    phoneClass?: string;
}>();

defineSlots<{
    default(props: { wide: boolean }): unknown;
    'phone-top'?(): unknown;
}>();

const router = useRouter();
const wide = useIsDesktop();
</script>
