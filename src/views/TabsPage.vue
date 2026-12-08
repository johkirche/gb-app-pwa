<template>
    <div class="flex h-full w-full flex-col bg-background short:flex-row lg:flex-row">
        <!-- Desktop (≥ lg): sidebar navigation -->
        <nav
            class="hidden border-r border-border bg-background lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:gap-1 lg:px-4 lg:py-6"
            aria-label="Hauptnavigation"
        >
            <RouterLink :to="songsListPath" class="mb-8 flex items-center gap-3 px-2">
                <GesangbuchLogo class="h-10" />
                <span class="font-display text-2xl font-semibold text-foreground">Gesangbuch</span>
            </RouterLink>

            <RouterLink
                v-for="tab in deskTabs"
                :key="tab.to"
                :to="tab.href ?? tab.to"
                class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] transition-colors"
                :class="
                    isActive(tab)
                        ? 'bg-accent font-medium text-accent-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                "
                :aria-current="isActive(tab) ? 'page' : undefined"
            >
                <component :is="tab.icon" class="h-5 w-5" aria-hidden="true" />
                {{ tab.label }}
            </RouterLink>

            <!-- Quick access (desktop only; on mobile these live inside the tabs) -->
            <template v-if="!isDemo">
                <p class="label-micro mt-8 px-3 pb-1 text-muted-foreground">Schnellzugriff</p>
                <RouterLink
                    v-for="link in quickLinks"
                    :key="link.to"
                    :to="link.to"
                    class="flex items-center gap-3 rounded-lg px-3 py-2 text-[0.875rem] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                    <component
                        :is="link.icon"
                        class="h-[1.125rem] w-[1.125rem]"
                        aria-hidden="true"
                    />
                    {{ link.label }}
                </RouterLink>
            </template>

            <!-- Profile (bottom). A demo has no account to show. -->
            <div v-if="!isDemo" class="mt-auto border-t border-border pt-3">
                <DropdownMenu>
                    <DropdownMenuTrigger
                        class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
                        aria-label="Kontomenü"
                    >
                        <UserAvatar
                            :src="avatarUrl"
                            :initials="initials"
                            class="size-9 text-[0.9375rem]"
                        />
                        <span class="min-w-0 flex-1">
                            <span class="block truncate text-sm font-medium text-foreground">
                                {{ profileName }}
                            </span>
                            <span
                                v-if="user?.email"
                                class="block truncate text-xs text-muted-foreground"
                            >
                                {{ user.email }}
                            </span>
                        </span>
                        <ChevronsUpDown
                            class="h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                        />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="top" align="start" class="w-56">
                        <DropdownMenuItem @select="router.push('/tabs/einstellungen')">
                            <Settings class="h-4 w-4" aria-hidden="true" />
                            Einstellungen
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            v-if="isLoggedIn"
                            variant="destructive"
                            @select="handleLogout"
                        >
                            <LogOut class="h-4 w-4" aria-hidden="true" />
                            Abmelden
                        </DropdownMenuItem>
                        <!-- Reading offline on a downloaded Gesangbuch: the way
                             back to a session belongs where the account lives. -->
                        <DropdownMenuItem v-else @select="router.push('/anmelden')">
                            <LogIn class="h-4 w-4" aria-hidden="true" />
                            Anmelden
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </nav>

        <!-- Phone on its side: the tabs as a rail down the left edge. Under
             the page they would take a sixth of a screen that is already
             short, and the thumb holding a phone sideways is at its side, not
             its foot. Centred, where that thumb rests; scrolls if Größe has
             made it taller than the screen. -->
        <nav
            v-if="!isDemo"
            class="hidden shrink-0 flex-col justify-center-safe gap-1 overflow-y-auto border-r border-border bg-card px-1.5 py-2 short:flex"
            aria-label="Hauptnavigation"
        >
            <RouterLink
                v-for="tab in phoneTabs"
                :key="tab.to"
                :to="tab.href ?? tab.to"
                class="group flex w-[4.5rem] flex-col items-center gap-1 py-1 text-[0.6875rem] font-medium transition-colors"
                :class="isActive(tab) ? 'text-primary' : 'text-muted-foreground'"
                :aria-current="isActive(tab) ? 'page' : undefined"
            >
                <span
                    class="flex h-8 w-12 items-center justify-center rounded-full transition-colors"
                    :class="isActive(tab) ? 'bg-accent' : 'group-hover:bg-muted'"
                >
                    <component
                        :is="tab.icon"
                        class="h-[1.375rem] w-[1.375rem]"
                        aria-hidden="true"
                    />
                </span>
                <span class="w-full truncate px-0.5 text-center">{{ tab.label }}</span>
            </RouterLink>
        </nav>

        <!-- Content: centered reading column on desktop, fullscreen on mobile -->
        <div class="flex min-h-0 min-w-0 flex-1 justify-center">
            <main class="relative h-full w-full">
                <router-view v-slot="{ Component }">
                    <!-- KeepAlive preserves tab state the way Ionic's router outlet
                         did (scroll positions via useKeepAliveScroll); pages needing
                         refresh-on-visit use onActivated. -->
                    <keep-alive>
                        <component :is="Component" />
                    </keep-alive>
                </router-view>
            </main>
        </div>

        <!-- Mobile (< lg): bottom tab bar, upright only — sideways the rail
             above has it. A demo has the one tab, and a bar with a single
             place to go is no menu — so it has none. -->
        <nav
            v-if="!isDemo"
            ref="bottomBar"
            class="border-t border-border bg-card pb-[env(safe-area-inset-bottom)] short:hidden lg:hidden"
            aria-label="Hauptnavigation"
        >
            <div class="flex items-stretch">
                <RouterLink
                    v-for="tab in phoneTabs"
                    :key="tab.to"
                    :to="tab.href ?? tab.to"
                    class="flex min-w-0 flex-1 flex-col items-center gap-1 pb-2 pt-2.5 text-[0.6875rem] font-medium transition-colors"
                    :class="isActive(tab) ? 'text-primary' : 'text-muted-foreground'"
                    :aria-current="isActive(tab) ? 'page' : undefined"
                >
                    <component
                        :is="tab.icon"
                        class="h-[1.375rem] w-[1.375rem]"
                        aria-hidden="true"
                    />
                    <span class="w-full truncate px-0.5 text-center">{{ tab.label }}</span>
                </RouterLink>
            </div>
        </nav>
    </div>
</template>

<script setup lang="ts">
import { type Component, computed, ref } from 'vue';

import {
    BookOpen,
    ChevronsUpDown,
    ClipboardList,
    CloudDownload,
    HandHeart,
    Heart,
    ListMusic,
    LogIn,
    LogOut,
    Music,
    Settings,
} from 'lucide-vue-next';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';

import { usePreferencesStore } from '@/stores/preferences';
import { useServiceStore } from '@/stores/service';
import { useSongsStore } from '@/stores/songs';

import { useAuth } from '@/composables/useAuth';
import { useBottomBarInset } from '@/composables/useBottomBarInset';
import { useConfirm } from '@/composables/useConfirm';
import { useProfile } from '@/composables/useProfile';
import { songsListPath } from '@/composables/useSongFilterHistory';

import UserAvatar from '@/components/profile/UserAvatar.vue';
import GesangbuchLogo from '@/components/shell/GesangbuchLogo.vue';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { LESEN_MATCH } from '@/utils/lesen';

const route = useRoute();
const router = useRouter();
const { user, isLoggedIn, logout } = useAuth();
const { confirm } = useConfirm();

// Toasts live in the app shell, clear of the router, so the tab bar has to say
// how much of the bottom edge it takes for them to sit above it.
const bottomBar = ref<HTMLElement | null>(null);
useBottomBarInset(bottomBar);

const { hasSelection } = storeToRefs(useServiceStore());
const { serviceTab } = storeToRefs(usePreferencesStore());
const { isDemo } = storeToRefs(useSongsStore());

/**
 * The Gottesdienst tab is an occasion, not a permanent fixture: it appears for
 * as long as songs are marked for one, and stays for whoever pinned it in the
 * settings. Standing on the page keeps it visible too — otherwise a link
 * straight to an empty selection would leave the bar with nothing marked.
 */
const showServiceTab = computed(
    () =>
        hasSelection.value ||
        serviceTab.value === 'always' ||
        route.path.startsWith('/tabs/ablauf'),
);

// `to` is the tab's own path; `href` is where it leads, when that is more than
// the path — the Lieder tab goes back to the list as it was left, filters
// included, since those live in its URL. `match` is every path the tab stands
// for, when that is more than its own: what lies behind it is the tab too.
interface Tab {
    to: string;
    href?: string;
    match?: string[];
    label: string;
    icon: Component;
}

const songsTab = computed(
    (): Tab => ({
        to: '/tabs/lieder',
        href: songsListPath.value,
        label: 'Lieder',
        icon: Music,
    }),
);

const playlistsTab: Tab = { to: '/tabs/playlisten', label: 'Playlisten', icon: ListMusic };
const settingsTab: Tab = { to: '/tabs/einstellungen', label: 'Einstellungen', icon: Settings };
const serviceTabs = computed((): Tab[] =>
    showServiceTab.value ? [{ to: '/tabs/ablauf', label: 'Ablauf', icon: ClipboardList }] : [],
);

/**
 * The bar at a phone's foot, and the rail down its side when it is turned:
 * five places at most, and no room for a sixth. So what is read rather than
 * sung — the Gebet, the Bible — shares one, „Lesen“, which lists them.
 */
const phoneTabs = computed((): Tab[] => [
    songsTab.value,
    // A demo is the songs and nothing else (see the songs store's isDemo).
    ...(isDemo.value
        ? []
        : [
              playlistsTab,
              ...serviceTabs.value,
              {
                  to: '/tabs/lesen',
                  match: LESEN_MATCH,
                  label: 'Lesen',
                  icon: BookOpen,
              },
              settingsTab,
          ]),
]);

/**
 * The sidebar has the room a phone's bar has not, so what „Lesen“ lists on a
 * phone stands in it as places of its own, and the list is a step it does
 * without.
 */
const deskTabs = computed((): Tab[] => [
    songsTab.value,
    ...(isDemo.value
        ? []
        : [
              playlistsTab,
              ...serviceTabs.value,
              { to: '/tabs/gebet', label: 'Gebet', icon: HandHeart },
              { to: '/tabs/bibel', label: 'Bibel', icon: BookOpen },
              settingsTab,
          ]),
]);

const quickLinks = [
    { to: '/favorites', label: 'Favoriten', icon: Heart },
    { to: '/download', label: 'Synchronisieren', icon: CloudDownload },
];

function isActive(tab: Tab) {
    return (tab.match ?? [tab.to]).some((path) => route.path.startsWith(path));
}

const { fullName, initials, avatarUrl } = useProfile();
const profileName = computed(() => fullName.value ?? user.value?.email ?? 'Nicht angemeldet');

// Same flow and copy as SettingsPage's Abmelden row
async function handleLogout() {
    const proceed = await confirm({
        title: 'Abmelden',
        message:
            'Möchten Sie sich wirklich abmelden? Ihre Playlists, Favoriten und Einstellungen werden dabei von diesem Gerät gelöscht.',
        confirmText: 'Abmelden',
    });
    if (!proceed) return;

    await logout();
    router.push('/anmelden');
}
</script>
