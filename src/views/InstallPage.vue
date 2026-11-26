<template>
    <!-- The install step of the way in, between the start page and the sign-in.
         Where installing is worth it (an iPhone above all, whose home-screen app
         keeps storage of its own), this comes before the account, so that the
         sign-in and the download happen where the reading will. -->
    <WayInFrame :stages="STAGES" current="installieren" back="/willkommen">
        <template #phone-top>
            <AppPageHeader title="Installieren">
                <template #leading>
                    <BackButton default-href="/willkommen" />
                </template>
            </AppPageHeader>
        </template>
        <template #default="{ wide }">
            <div
                class="flex w-full max-w-md flex-col"
                :class="
                    wide
                        ? undefined
                        : 'mx-auto min-h-full px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-8'
                "
            >
                <InstallPWAStep mode="einstieg" @next="router.push('/anmelden')" />
            </div>
        </template>
    </WayInFrame>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

import WayInFrame from '@/components/einstieg/WayInFrame.vue';
import { FIRST_VISIT, type WayInStage } from '@/components/einstieg/wayIn';
import InstallPWAStep from '@/components/onboarding/InstallPWAStep.vue';
import AppPageHeader from '@/components/shell/AppPageHeader.vue';
import BackButton from '@/components/shell/BackButton.vue';

const router = useRouter();

/** Installing comes before the account, so it is the first stage here. */
const STAGES: readonly WayInStage[] = ['installieren', ...FIRST_VISIT];
</script>
