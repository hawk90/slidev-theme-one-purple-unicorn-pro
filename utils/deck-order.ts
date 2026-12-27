// A deck's slides in the order they are shown, before Slidev transforms them.
// A preparser gets one file at a time, the main one to its end before the
// parts its `src:` slides name, hidden slides too: what counts through a deck
// (sections, references, slide numbers) can't be counted there.

import { load } from '@slidev/parser/fs'
import type { SlideInfo, SourceSlideInfo } from '@slidev/types'

type LoadOptions = Parameters<typeof load>[0]

export interface DeckOrder {
  shown: SlideInfo[]
  /** Every slide of every file, in the order Slidev transforms them */
  files: SourceSlideInfo[][]
}

export async function readDeckOrder(filepath: string, root: string): Promise<DeckOrder> {
  // no roots: read without any setup, this theme's own included
  const { slides, markdownFiles } = await load({ userRoot: root, roots: [] } as unknown as LoadOptions, filepath)
  return { shown: slides, files: Object.values(markdownFiles).map(f => f.slides) }
}

/** Follows Slidev through the files: which slide it is transforming */
export function followFiles({ shown, files }: DeckOrder) {
  let file = -1
  let index = -1
  return {
    nextFile() { file++; index = -1 },
    nextSlide() { index++ },
    get slide() { return files[file]?.[index] },
    /** Its number in the deck; 0: not shown */
    get no() { return shown.findIndex(s => s.source === this.slide) + 1 },
  }
}
