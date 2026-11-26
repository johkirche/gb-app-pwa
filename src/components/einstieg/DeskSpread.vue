<template>
    <!-- Two pages either side of a gutter, filling what DeskFrame leaves
         between its head and its foot, so the gutter's rule runs the whole
         height. Each page starts at the top, as a printed one does: a form
         that grows a field, or a verse set larger, grows downwards and leaves
         what is above it where it was. Where the reader's Größe leaves too
         little of the window for two pages, they close to one column, the
         right page under the left. -->
    <section :class="[DESK_COLUMN, 'grid flex-1 grid-cols-1 @min-[56rem]:grid-cols-2']">
        <!-- A container of its own, so what is set on it can size itself to
             the page it stands on rather than to the window. -->
        <div class="@container flex min-w-0 flex-col py-14 @min-[56rem]:pr-16">
            <slot name="left" />
        </div>
        <div
            class="flex min-w-0 flex-col border-t border-border py-14 @min-[56rem]:border-l @min-[56rem]:border-t-0 @min-[56rem]:pl-16"
        >
            <slot name="right" />
        </div>
    </section>
</template>

<script setup lang="ts">
import { DESK_COLUMN } from './desk';
</script>
