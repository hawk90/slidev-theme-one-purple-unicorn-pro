import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { plainTitle } from '../utils/plain-title.ts'

describe('plainTitle', () => {
  const cases: [unknown, string][] = [
    ['`cuBLAS` and **bold**', 'cuBLAS and bold'],
    ['Two<br>lines & more', 'Two lines & more'],
    ['[Link](https://x.y) $O(n^2)$', 'Link O(n^2)'],
    ['*One* _two_ ~~three~~', 'One two three'],
    // code and names keep their characters
    ['`std::vector<int>` and `*ptr`', 'std::vector<int> and *ptr'],
    ['`__global__` in snake_case_names', '__global__ in snake_case_names'],
    ['2 * 3 * 4 < 5 and $5', '2 * 3 * 4 < 5 and $5'],
    ['R&amp;D', 'R&D'],
    // the text effects
    ['측정이 <TextIn by="letter">먼저</TextIn>입니다', '측정이 먼저입니다'],
    ['Note <Handwriting text="손글씨" />', 'Note 손글씨'],
    [`더 <SwapText :words="['빠르게', '싸게']" /> 만들기`, '더 싸게 만들기'],
    ['<RollingNumber :value="1024" />개', '1024개'],
    ['<RollingNumber :value="[10, 20.5]" />%', '20.5%'],
    [`<SwapText :words='["One", "Two"]' /> steps`, 'Two steps'],
    ['<Handwriting text="a > b" />', 'a > b'],
    ['<TextIn step="1>0">Hi</TextIn> <b title="x > y">there</b>', 'Hi there'],
    [undefined, ''],
  ]
  for (const [title, text] of cases)
    it(String(title), () => assert.equal(plainTitle(title), text))
})
