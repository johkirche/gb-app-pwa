<template>
    <!-- The way in at a desk: the start page, the sign-in and the onboarding
         share this frame, so the three read as one book. A running head with
         the logo, the page in between, and the small print at the foot. The
         rules give the page its edges instead of the window's, so nothing
         floats in a wide one.

         The frame is a size container, and its rem follow Größe (a container
         query measures with the root's font size, unlike a media query), so
         whatever sits in it can close up where the reader's type leaves too
         little of the window (DeskSpread does). -->
    <div class="flex h-full flex-col bg-background">
        <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div class="@container grid min-h-full grid-rows-[auto_1fr_auto]">
                <header class="border-b border-border">
                    <div :class="[DESK_COLUMN, 'flex items-center gap-4 py-4']">
                        <!-- The logo stands on its book, the heavy part of it; the
                             cross and the dove above are line. So the name sits
                             level with the book, not with the middle of the whole
                             drawing, where it would float beside the dove. Set in
                             the hymnal face, capitals spaced, as the church's own
                             site sets its headings in Optima.
                             The way home, as a logo is anywhere: „/" leads each
                             reader where they belong (the start page, the sign-in
                             in an installed app, the book once there is one). -->
                        <RouterLink
                            to="/"
                            class="flex min-w-0 items-end gap-4 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                            aria-label="Johannische Kirche, zur Startseite"
                        >
                            <GesangbuchLogo class="h-12 shrink-0" />
                            <span
                                class="min-w-0 pb-[0.35rem] font-hymnal text-[1.0625rem] uppercase leading-none tracking-[0.14em] text-muted-foreground"
                            >
                                Johannische Kirche
                            </span>
                        </RouterLink>
                        <div class="ml-auto flex shrink-0 items-center gap-2">
                            <slot name="action" />
                        </div>
                    </div>
                </header>

                <div class="flex min-w-0 flex-col">
                    <slot />
                </div>

                <!-- Whoever cannot get in must still reach these. -->
                <footer class="border-t border-border">
                    <div
                        :class="[
                            DESK_COLUMN,
                            'flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2 py-5 text-sm text-muted-foreground',
                        ]"
                    >
                        <p v-if="$slots.note" class="min-w-0 max-w-[40rem] leading-relaxed">
                            <slot name="note" />
                        </p>
                        <nav
                            class="ml-auto flex items-center gap-3 text-xs"
                            aria-label="Rechtliches"
                        >
                            <RouterLink
                                to="/impressum"
                                class="transition-colors hover:text-foreground"
                            >
                                Impressum
                            </RouterLink>
                            <span aria-hidden="true">·</span>
                            <RouterLink
                                to="/datenschutz"
                                class="transition-colors hover:text-foreground"
                            >
                                Datenschutz
                            </RouterLink>
                        </nav>
                    </div>
                </footer>
            </div>
        </main>
    </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router';

import GesangbuchLogo from '@/components/shell/GesangbuchLogo.vue';

import { DESK_COLUMN } from './desk';
</script>
