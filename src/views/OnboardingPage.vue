<template>
    <!-- The status bar's inset out here, not on the content: what scrolls should stop
         below it, and the Gemeinde step's map stays at the top of what scrolls. -->
    <WayInFrame
        :stages="onlyDownload ? RETURNING : FIRST_VISIT"
        :current="stage"
        :part="tourPart"
        phone-class="pt-[env(safe-area-inset-top)]"
    >
        <template #default="{ wide }">
            <div
                class="flex w-full max-w-md flex-col"
                :class="
                    wide
                        ? undefined
                        : 'mx-auto min-h-full px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0rem,calc(1rem_-_env(safe-area-inset-top)))]'
                "
            >
                <!-- Step Indicator Dots -->
                <!-- No row of one dot: someone who only needs the book has no
                     steps to count, and nothing to go back to. -->
                <StepIndicator
                    v-if="lastStep > firstStep"
                    :current-step="currentStep"
                    :total-steps="totalSteps"
                    :first-step="firstStep"
                    :without-dots="wide"
                    @back="prevStep"
                />

                <!-- Step 1: Gemeinde. Before the download, because a download that
                     fails can be left for later, and that leaves the onboarding:
                     everything after it would go unasked. Installing is no step
                     here any more: it comes before the account, on the way in
                     (see InstallPage), so that the download happens where the
                     reading will. -->
                <GemeindeStep v-if="currentStep === GEMEINDE_STEP" @next="nextStep" />

                <!-- Step 2: Download Content -->
                <DownloadContentStep
                    v-if="currentStep === DOWNLOAD_STEP"
                    :is-syncing="isSyncing"
                    :download-started="downloadStarted"
                    :sync-error="syncError"
                    :sync-progress="syncProgress"
                    :download-complete="downloadComplete"
                    :failed-count="failedFiles.length"
                    :storage-estimate="storage"
                    :next-label="onlyDownload ? 'Zum Gesangbuch' : 'Weiter'"
                    @download="handleDownload"
                    @retry="handleRetry"
                    @next="nextStep"
                    @skip="skipOnboarding"
                />

                <!-- Each slide of the tour is a step of its own, so there is one
                     row of dots to read and the back arrow goes back one slide. -->
                <TourStep
                    v-if="tourSlide"
                    :slide="tourSlide"
                    :is-last="currentStep === lastTourStep"
                    @next="nextStep"
                    @skip="currentStep = totalSteps"
                />

                <!-- Last: name and symbol -->
                <ProfileStep v-if="currentStep === totalSteps" @finish="finishOnboarding" />
            </div>
        </template>
    </WayInFrame>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';

import { useSongsStore } from '@/stores/songs';
import { useUserStore } from '@/stores/user';

import WayInFrame from '@/components/einstieg/WayInFrame.vue';
import { FIRST_VISIT, RETURNING, type WayInStage } from '@/components/einstieg/wayIn';
import DownloadContentStep from '@/components/onboarding/DownloadContentStep.vue';
import GemeindeStep from '@/components/onboarding/GemeindeStep.vue';
import ProfileStep from '@/components/onboarding/ProfileStep.vue';
import TourStep from '@/components/onboarding/TourStep.vue';
import { tourSlides } from '@/components/onboarding/tour';
import StepIndicator from '@/components/utils/StepIndicator.vue';

import { markOnboarded } from '@/api/profile.api';
import { type StorageSpace, getStorageEstimate } from '@/services/storage';
import { mayUseMobileData } from '@/utils/mobileData';

const router = useRouter();
const songsStore = useSongsStore();
const userStore = useUserStore();
const { isSyncing, error: syncError, syncProgress, failedFiles } = storeToRefs(songsStore);

const ONBOARDING_IN_PROGRESS_KEY = 'onboarding.inProgress';
// Not 'onboarding.currentStep', where the steps were counted with the install
// step still first: a step stored under it would land one step off.
const ONBOARDING_STEP_KEY = 'onboarding.schritt';

// Step management
// Gemeinde, download, a step per slide of the tour, then the profile.
const GEMEINDE_STEP = 1;
const DOWNLOAD_STEP = 2;
const FIRST_TOUR_STEP = 3;
const TOUR = tourSlides();
const lastTourStep = FIRST_TOUR_STEP + TOUR.length - 1;
const totalSteps = lastTourStep + 1;

// Someone who has been through all of this before, on another device or on this
// one before its data was cleared, is only missing the book: the Gemeinde and the
// profile are on the account already, and the tour has been seen. Read once, at
// the start, from what the login found out (useAuth, startSession).
const onlyDownload = userStore.user?.onboarded === true;
const firstStep = onlyDownload ? DOWNLOAD_STEP : GEMEINDE_STEP;
const lastStep = onlyDownload ? DOWNLOAD_STEP : totalSteps;

/**
 * Where an onboarding cut off by a reload (or an installed app launched
 * fresh) left off. Read here, in setup, and not in onMounted: the step watcher
 * below runs at once and stores the step it starts on, so by the time the page
 * mounted it had already written „1" over the step it was meant to restore.
 */
function storedStep(): number {
    try {
        const step = Number(localStorage.getItem(ONBOARDING_STEP_KEY));
        return Number.isInteger(step) && step >= firstStep && step <= lastStep ? step : firstStep;
    } catch {
        return firstStep;
    }
}

const currentStep = ref(storedStep());

const tourSlide = computed(() => TOUR[currentStep.value - FIRST_TOUR_STEP] ?? null);

// Where the desk's left page marks the reader (WayInRail): the tour is one
// stage there, with its slides counted beside it.
const stage = computed<WayInStage>(() => {
    if (currentStep.value === GEMEINDE_STEP) return 'gemeinde';
    if (currentStep.value === DOWNLOAD_STEP) return 'laden';
    return tourSlide.value ? 'tour' : 'profil';
});
const tourPart = computed(() =>
    tourSlide.value ? { at: currentStep.value - FIRST_TOUR_STEP + 1, of: TOUR.length } : null,
);

// Download state
const downloadStarted = ref(false);
const downloadComplete = ref(false);
const storage = ref<StorageSpace | null>(null);

function nextStep() {
    if (currentStep.value < lastStep) {
        currentStep.value++;
    } else {
        finishOnboarding();
    }
}

function prevStep() {
    if (currentStep.value > firstStep) {
        currentStep.value--;
    }
}

async function handleDownload() {
    // A second press while one is running would launch a sync alongside it.
    if (songsStore.isSyncing) {
        return;
    }
    downloadStarted.value = true;
    try {
        downloadComplete.value = false;
        await songsStore.syncAll();
        // Only a sync without failed files counts as complete
        downloadComplete.value = songsStore.failedFiles.length === 0;
    } catch (err) {
        console.error('Download failed:', err);
    } finally {
        storage.value = await getStorageEstimate();
    }
}

// On a phone the download waits to be asked for: the reader may be on mobile
// data and rather wait for WLAN, so the step quotes the transfer and leaves the
// moment to them. At a desk, or on a handheld that says it is on WLAN, there is
// nothing to ask, and the download starts as soon as the step is active.
// Guarded so re-entering the step never starts it twice, and an already fully
// synced library goes straight to the finished state. Songs alone do not say
// that: a sync stores them first and the notation after, so a tab closed in
// between leaves the songs and no files. Only a finished sync writes lastSyncTime.
const askBeforeDownload = mayUseMobileData();

function enterDownloadStep() {
    if (songsStore.isSyncing || downloadStarted.value) {
        return;
    }
    if (songsStore.hasSongs && songsStore.lastSyncTime && songsStore.failedFiles.length === 0) {
        downloadComplete.value = true;
        return;
    }
    if (!askBeforeDownload) {
        void handleDownload();
    }
}

async function handleRetry() {
    try {
        await songsStore.retryFailedFiles();
        downloadComplete.value = songsStore.failedFiles.length === 0;
    } catch (err) {
        console.error('Retry failed:', err);
    } finally {
        storage.value = await getStorageEstimate();
    }
}

function finishOnboarding() {
    localStorage.removeItem(ONBOARDING_IN_PROGRESS_KEY);
    localStorage.removeItem(ONBOARDING_STEP_KEY);
    // On the account, so the next device skips to the download. Not awaited:
    // the reader is done and should not wait on a request that may not arrive.
    void markOnboarded();
    void userStore.patchUser({ onboarded: true });
    router.push('/tabs/lieder');
}

function skipOnboarding() {
    localStorage.removeItem(ONBOARDING_IN_PROGRESS_KEY);
    localStorage.removeItem(ONBOARDING_STEP_KEY);
    router.push('/tabs/lieder');
}

onMounted(async () => {
    localStorage.setItem(ONBOARDING_IN_PROGRESS_KEY, '1');
    storage.value = await getStorageEstimate();
});

watch(
    currentStep,
    (step) => {
        localStorage.setItem(ONBOARDING_STEP_KEY, String(step));
        if (step === DOWNLOAD_STEP) {
            enterDownloadStep();
        }
    },
    { immediate: true },
);
</script>
