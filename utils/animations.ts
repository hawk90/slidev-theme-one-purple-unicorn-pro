// Animations a component plays by hand, where the end state is its own markup:
// they are canceled when it is over, overtaken, or gone.

import { onBeforeUnmount, ref } from 'vue'

/** Under way, and not for ever (a cursor that blinks) */
export const isMoving = (a: Animation) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity

export function useAnimations() {
  let running: Animation[] = []
  const stop = () => {
    running.forEach(a => a.cancel())
    running = []
  }
  onBeforeUnmount(stop)
  return {
    stop,
    isPlaying: () => running.length > 0,
    play(el: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) {
      const animation = el.animate(frames, timing)
      running.push(animation)
      return animation
    },
    /** Once all are over; never when they were stopped */
    whenDone(then: () => void) {
      const mine = running
      Promise.all(mine.map(a => a.finished)).then(() => { if (mine === running) then() }, () => {}) // (canceled)
    },
  }
}

/**
 * A text whose moving pieces lie over it: put `overlay` on a `.text-pieces`
 * element and `.text-unseen` on the text while `unseen` (styles/content.css).
 * `rest()`: the pieces go and the text shows.
 */
export function useTextOverlay() {
  const overlay = ref<HTMLElement>()
  const unseen = ref(false)
  const { stop, play, isPlaying, whenDone } = useAnimations()
  const rest = () => {
    stop()
    overlay.value?.replaceChildren()
    unseen.value = false
  }
  return { overlay, unseen, play, isPlaying, rest, restWhenDone: () => whenDone(rest) }
}
