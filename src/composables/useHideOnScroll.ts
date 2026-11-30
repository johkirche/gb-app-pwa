import { type MaybeRefOrGetter, type Ref, readonly, ref, toValue, watch } from 'vue';

/** How far a scroll has to go, in one direction, before the chrome answers it. */
const THRESHOLD = 8;
/** Near enough the top that the page is "at its start": the chrome is always shown there. */
const TOP = 48;
/**
 * How long scroll events are ignored after the chrome has moved. Folding it
 * away grows the scroller, and a scroller that grows near its foot clamps its
 * own scrollTop — a scroll event the reader never made, which would bring the
 * chrome straight back.
 */
const SETTLE_MS = 300;

/**
 * Whether the chrome around a scroller should step aside: true once the reader
 * scrolls down into the page, false again the moment they scroll back up or
 * reach its top. The address bar of a phone browser behaves the same way,
 * which is why nobody has to be told how to get it back.
 *
 * `enabled` turns the whole thing off — and shows the chrome — whenever it
 * reads false: where there is room for the chrome to stay, and while something
 * else drives the scroller (a playing song moves the page itself, and its
 * transport is the one thing the reader must not lose then).
 */
export function useHideOnScroll(
    scroller: Ref<HTMLElement | null>,
    enabled: MaybeRefOrGetter<boolean>,
): { hidden: Readonly<Ref<boolean>>; show: () => void } {
    const hidden = ref(false);
    let last = 0;
    let settleUntil = 0;

    const set = (value: boolean) => {
        if (hidden.value === value) return;
        hidden.value = value;
        settleUntil = performance.now() + SETTLE_MS;
    };

    const onScroll = () => {
        const el = scroller.value;
        if (!el) return;
        const top = el.scrollTop;
        if (!toValue(enabled) || performance.now() < settleUntil) {
            last = top;
            return;
        }
        if (top < TOP) {
            set(false);
            last = top;
            return;
        }
        const delta = top - last;
        if (Math.abs(delta) < THRESHOLD) return;
        set(delta > 0);
        last = top;
    };

    watch(
        scroller,
        (el, _prev, onCleanup) => {
            if (!el) return;
            last = el.scrollTop;
            el.addEventListener('scroll', onScroll, { passive: true });
            onCleanup(() => el.removeEventListener('scroll', onScroll));
        },
        { immediate: true, flush: 'post' },
    );

    watch(
        () => toValue(enabled),
        (on) => {
            if (!on) hidden.value = false;
            last = scroller.value?.scrollTop ?? 0;
        },
    );

    return {
        hidden: readonly(hidden),
        /** Bring the chrome back without waiting for a scroll: a new page in the same view. */
        show: () => set(false),
    };
}
