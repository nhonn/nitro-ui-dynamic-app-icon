import { describe, expect, test } from 'bun:test'
import { findElements, parseXml } from './xml'

describe('parseXml', () => {
  test('returns elements with their attributes and offsets', () => {
    const source = `<?xml version="1.0"?>\n<a x="1"><!-- <c/> --><b y='2 > 1' /><![CDATA[<d>]]></a>`
    const [root] = parseXml(source)
    expect(root?.attributes).toEqual({ x: '1' })
    expect(source.slice(root?.start, root?.end)).toBe(source.slice(source.indexOf('<a')))
    expect(root?.children.map((child) => child.name)).toEqual(['b'])
    expect(root?.children[0]?.attributes).toEqual({ y: '2 > 1' })
    expect(root?.children[0]?.content).toBeUndefined()
    expect(source.slice(root?.content?.start, root?.content?.end)).toContain('CDATA')
  })

  test('finds nested elements in document order', () => {
    const roots = parseXml('<a><b id="1"><b id="2" /></b></a><b id="3" />')
    expect(findElements(roots, 'b').map((element) => element.attributes.id)).toEqual([
      '1',
      '2',
      '3',
    ])
  })

  test.each([
    ['<a><b></a>', 'unexpected </a>'],
    ['<a>', '<a> has no end tag'],
    ['<a x=1 />', 'not quoted'],
    ['<a x />', 'malformed attribute'],
    ['<a><!-- </a>', 'never closed'],
  ])('rejects %s', (source, message) => {
    expect(() => parseXml(source)).toThrow(message)
  })
})
