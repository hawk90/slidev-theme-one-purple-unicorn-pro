// How the old word goes and the new one comes (<SwapText>).

/** From `start` on, over the whole time or a part of it */
export type Move = [frames: Keyframe[], easing: string, start?: number]
export const MOVES: Record<'roll' | 'morph', { time: number, out: Move, in: Move }> = {
  roll: {
    time: 1.25,
    out: [[{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -0.7em', offset: 0.7 }, { opacity: 0 }], 'ease-out'],
    in: [[{ opacity: 0, translate: '0 0.7em' }, { opacity: 1, translate: '0 0' }], 'cubic-bezier(0.2, 0.7, 0.3, 1)', 0.25], // (the room for it comes first)
  },
  // Two blurred words through a steep alpha curve run into one shape
  morph: {
    time: 1.75,
    out: [[{ opacity: 1, filter: 'blur(0)' }, { opacity: 0.7, filter: 'blur(0.09em)', offset: 0.4 }, { opacity: 0, filter: 'blur(0.12em)', offset: 0.7 }, { opacity: 0 }], 'linear'],
    in: [[{ opacity: 0, filter: 'blur(0.12em)' }, { opacity: 0, filter: 'blur(0.12em)', offset: 0.2 }, { opacity: 0.7, filter: 'blur(0.09em)', offset: 0.55 }, { opacity: 1, filter: 'blur(0)' }], 'linear'],
  },
}
