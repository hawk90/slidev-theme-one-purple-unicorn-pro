import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatAuthors, formatEntry, parseBibtex } from '../utils/bibtex.ts'
import { apply, collect } from '../utils/references.ts'

const BIB = `
% a comment
@article{williams2009,
  author = {Williams, Samuel and Waterman, Andrew and Patterson, David},
  title = {Roofline: An Insightful Visual Performance Model},
  journal = {Communications of the ACM},
  volume = 52, number = 4,
  year = {2009},
  doi = {10.1145/1498765.1498785}
}
@inproceedings{knuth1974,
  author = "Donald E. Knuth",
  title = "Structured Programming with {go to} Statements",
  booktitle = {Computing Surveys},
  year = 1974,
}
@misc{nvidia, title={CUDA C++ Programming Guide}, howpublished={NVIDIA}, url={https://docs.nvidia.com/cuda/}}
`

describe('parseBibtex / format', () => {
  const entries = parseBibtex(BIB)
  it('reads the entries and their fields', () => {
    assert.deepEqual(entries.map(e => e.key), ['williams2009', 'knuth1974', 'nvidia'])
    assert.equal(entries[1].fields.title, 'Structured Programming with go to Statements')
    assert.equal(entries[0].fields.volume, '52')
    assert.equal(entries[1].fields.year, '1974')
  })
  it('authors', () => {
    assert.equal(formatAuthors('Williams, Samuel and Waterman, Andrew and Patterson, David'), 'Samuel Williams, Andrew Waterman, and David Patterson')
    assert.equal(formatAuthors('A and B and C and D'), 'A et al.')
    assert.equal(formatAuthors('Knuth, Donald'), 'Donald Knuth')
  })
  it('accents and special letters', () => {
    const author = (a: string) => parseBibtex(`@misc{k, author = {${a}}}`)[0].fields.author
    assert.equal(author(String.raw`Schr{\"o}dinger and Erd\H{o}s and Mart\'{\i}nez`), 'Schrödinger and Erdős and Martínez')
    assert.equal(author(String.raw`{\O}rsted and Fran\c{c}ois and Gau{\ss} and Ho\v{r}ava and \'Eric`), 'Ørsted and François and Gauß and Hořava and Éric')
  })
  it('and others', () => assert.equal(formatAuthors('Knuth, Donald and others'), 'Donald Knuth et al.'))
  it('one reference', () => {
    assert.equal(formatEntry(entries[0]), 'Samuel Williams, Andrew Waterman, and David Patterson, *Roofline: An Insightful Visual Performance Model*, Communications of the ACM 52(4), 2009 [↗](https://doi.org/10.1145/1498765.1498785).')
    assert.equal(formatEntry(entries[2]), '*CUDA C++ Programming Guide*, NVIDIA [↗](https://docs.nvidia.com/cuda/).')
  })
})

describe('collect / apply', () => {
  const bib = new Map(parseBibtex(BIB).map(e => [e.key, e]))
  const run = (text: string) => {
    const lines = text.split('\n')
    const warnings: string[] = []
    apply(lines, collect(lines, k => bib.has(k)), bib, w => warnings.push(w))
    return { out: lines.join('\n'), warnings }
  }
  it('citations numbered by first use; groups; references list', () => {
    const { out } = run('See [@knuth1974] and [@williams2009; @knuth1974].\n\n<References />')
    assert.match(out, /See <span class="cite-group">\[<a class="cite" href="#ref-knuth1974" title="Donald E. Knuth \(1974\): Structured Programming with go to Statements">1<\/a>\]<\/span>/)
    assert.match(out, /\[<a[^>]*>2<\/a>, <a[^>]*>1<\/a>\]/)
    assert.match(out, /<ol class="references" start="1">\n<li id="ref-knuth1974">/)
    assert.ok(!out.includes('ref-nvidia'))
  })
  it('<References all /> and a range', () => {
    assert.ok(run('[@knuth1974]\n<References all />').out.includes('ref-nvidia'))
    const r = run('[@knuth1974] [@williams2009] [@nvidia]\n<References from="2" to="2" />').out
    assert.ok(r.includes('start="2"') && r.includes('ref-williams2009') && !r.includes('<li id="ref-knuth1974"'))
  })
  it('equations, theorems, figures', () => {
    const { out } = run('$$\nP = \\min(\\pi, \\beta I) \\label{eq:roofline}\n$$\n**Theorem {#thm:amdahl}.** Speedup is bounded.\n\nBy [@eq:roofline] and [@thm:amdahl].')
    assert.match(out, /\\tag\{1\}/)
    assert.match(out, /\*\*Theorem 1\.\*\*/)
    assert.match(out, /By \(1\) and Theorem 1\./)
  })
  it('code is left alone; unknown keys warn', () => {
    const { out, warnings } = run('`[@knuth1974]`\n```md\n[@knuth1974]\n```\n[@nope]')
    assert.ok(out.startsWith('`[@knuth1974]`\n```md\n[@knuth1974]\n```'))
    assert.match(out, /\?nope/)
    assert.equal(warnings.length, 1)
  })
})

describe('parseBibtex: the format, not just the usual entry', () => {
  const one = (text: string) => parseBibtex(text)[0]?.fields
  it('a lone parenthesis in a value', () =>
    assert.deepEqual(one('@article{a, title={1) First}, year=2020}'), { title: '1) First', year: '2020' }))
  it('an entry in parentheses', () => assert.deepEqual(one('@article(a, title={T}, year=2020)'), { title: 'T', year: '2020' }))
  it('braces inside quotes, and quotes inside those', () =>
    assert.deepEqual(one('@article{a, title="The {"best"} way", year=1}'), { title: 'The "best" way', year: '1' }))
  it('values joined by #', () => assert.deepEqual(one('@article{a, month="1~" # jan, year=1}'), { month: '1~jan', year: '1' }))
  it('skips comments with what is in them, and goes on', () =>
    assert.deepEqual(parseBibtex('@comment{@article{x, year=1}} @string{j = "J"} a@b.co @book{b, year=2}').map(e => e.key), ['b']))
  it('an entry cut off at the end of the file', () => assert.deepEqual(one('@book{b, title={Half'), { title: 'Half' }))
})
