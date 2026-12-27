import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { contactLinks, initials } from '../utils/contact.ts'

describe('contactLinks', () => {
  it('URLs: the site and a short label', () => {
    assert.deepEqual(contactLinks(['https://github.com/hawk90']), [{ kind: 'github', url: 'https://github.com/hawk90', label: 'hawk90' }])
    assert.deepEqual(contactLinks('example.com/talks'), [{ kind: 'web', url: 'https://example.com/talks', label: 'example.com/talks' }])
    assert.equal(contactLinks(['https://x.com/jane'])[0].kind, 'x')
  })
  it('e-mail', () => {
    assert.deepEqual(contactLinks(['jane@example.com']), [{ kind: 'email', url: 'mailto:jane@example.com', label: 'jane@example.com' }])
    assert.equal(contactLinks(['mailto:a@b.co'])[0].url, 'mailto:a@b.co')
  })
  it('{ label, url } and { site: name }', () => {
    assert.deepEqual(contactLinks([{ label: 'Slides', url: 'https://sli.dev' }]), [{ kind: 'web', url: 'https://sli.dev', label: 'Slides' }])
    assert.deepEqual(contactLinks([{ github: 'hawk90', twitter: '@jane' }]), [
      { kind: 'github', url: 'https://github.com/hawk90', label: 'hawk90' },
      { kind: 'x', url: 'https://x.com/jane', label: '@jane' },
    ])
    assert.equal(contactLinks([{ mastodon: '@jane@hachyderm.io' }])[0].url, 'https://hachyderm.io/@jane')
    assert.equal(contactLinks([{ email: 'a@b.co' }])[0].url, 'mailto:a@b.co')
  })
  it('an address without https:// is not a page of the deck', () => {
    assert.equal(contactLinks([{ label: 'Site', url: 'example.com' }])[0].url, 'https://example.com')
    assert.equal(contactLinks([{ label: 'Paper', url: '/paper.pdf' }])[0].url, '/paper.pdf')
    assert.equal(contactLinks('tel:010-1234')[0].url, 'tel:010-1234')
  })
  it('initials', () => assert.deepEqual(['Jane van Doe', '홍 길동', undefined].map(initials), ['JV', '홍길', '']))
  it('nothing for nothing', () => {
    assert.deepEqual(contactLinks(undefined), [])
    assert.deepEqual(contactLinks(['', null]), [])
  })
})
