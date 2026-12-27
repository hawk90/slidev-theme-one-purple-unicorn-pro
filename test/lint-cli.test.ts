import { after, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-lint-'))
after(() => fs.rmSync(dir, { recursive: true }))

it('the lint command reads every file of a deck, as shown', () => {
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    fs.writeFileSync(path.join(dir, file), text)
  }
  write('slides.md', '# One\n\n<Charty />\n\n---\nhide: true\nlayout: nowhere\n---\n\n---\nsrc: ./parts/a.md\n---\n')
  write('parts/a.md', '# Two\n\n---\nlayout: nope\n---\n\n# Three\n')
  write('components/plots/Charty.vue', '<template><i /></template>')
  const { stdout, status } = spawnSync(process.execPath, [path.resolve('bin/lint.mjs'), path.join(dir, 'slides.md')], { encoding: 'utf8' })
  assert.match(stdout, /^parts\/a\.md slide 3: error: .*nope/m)
  assert.match(stdout, /1 errors, 0 warnings in 3 slides/)
  assert.equal(status, 1)
})
