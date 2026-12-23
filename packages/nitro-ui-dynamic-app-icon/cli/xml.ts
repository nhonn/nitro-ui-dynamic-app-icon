/** An element with the offsets of its parts in the source, so the source can be edited without reformatting it. */
export interface XmlElement {
  name: string
  /** Attribute values by their full name, such as `android:name`. Entities are not decoded. */
  attributes: Record<string, string>
  /** The offset of the `<` of the start tag. */
  start: number
  /** The offset after the `>` of the end tag, or of the start tag if it is self-closing. */
  end: number
  /** The offsets of the content between the start and end tag, or `undefined` if the tag is self-closing. */
  content: { start: number; end: number } | undefined
  children: XmlElement[]
}

const SKIPPED = [
  ['<!--', '-->'],
  ['<![CDATA[', ']]>'],
  ['<?', '?>'],
  ['<!', '>'],
] as const

function isSpace(character: string | undefined): boolean {
  return character === ' ' || character === '\n' || character === '\t' || character === '\r'
}

/**
 * Returns the top-level elements of an XML document or fragment.
 *
 * Comments, CDATA sections, processing instructions and declarations are skipped.
 *
 * @throws If a tag or attribute is malformed, or the elements are not nested correctly.
 */
export function parseXml(source: string): XmlElement[] {
  const roots: XmlElement[] = []
  const stack: XmlElement[] = []
  const fail = (offset: number, problem: string): never => {
    const line = source.slice(0, offset).split('\n').length
    throw new Error(`Invalid XML on line ${line}: ${problem}.`)
  }

  let position = 0
  parse: while (position < source.length) {
    const open = source.indexOf('<', position)
    if (open === -1) break

    for (const [prefix, suffix] of SKIPPED) {
      if (!source.startsWith(prefix, open)) continue
      const close = source.indexOf(suffix, open + prefix.length)
      if (close === -1) fail(open, `"${prefix}" is never closed`)
      position = close + suffix.length
      continue parse
    }

    if (source.startsWith('</', open)) {
      const close = source.indexOf('>', open)
      if (close === -1) fail(open, 'an end tag is never closed')
      const name = source.slice(open + 2, close).trim()
      const element = stack.pop()
      if (element === undefined || element.name !== name) return fail(open, `unexpected </${name}>`)
      element.content = { start: element.end, end: open }
      element.end = close + 1
      position = close + 1
      continue
    }

    let cursor = open + 1
    while (
      cursor < source.length &&
      !isSpace(source[cursor]) &&
      source[cursor] !== '/' &&
      source[cursor] !== '>'
    )
      cursor++
    const name = source.slice(open + 1, cursor)
    if (name === '') fail(open, 'a tag has no name')

    const attributes: Record<string, string> = {}
    let selfClosing = false
    for (;;) {
      while (isSpace(source[cursor])) cursor++
      if (cursor >= source.length) fail(open, `<${name}> is never closed`)
      if (source[cursor] === '>') {
        cursor++
        break
      }
      if (source.startsWith('/>', cursor)) {
        selfClosing = true
        cursor += 2
        break
      }
      const nameStart = cursor
      while (
        cursor < source.length &&
        !isSpace(source[cursor]) &&
        !'=/>'.includes(source[cursor] ?? '')
      )
        cursor++
      const attribute = source.slice(nameStart, cursor)
      while (isSpace(source[cursor])) cursor++
      if (attribute === '' || source[cursor] !== '=')
        fail(nameStart, `<${name}> has a malformed attribute`)
      cursor++
      while (isSpace(source[cursor])) cursor++
      const quote = source[cursor]
      if (quote !== '"' && quote !== "'")
        return fail(cursor, `the value of ${attribute} is not quoted`)
      const valueEnd = source.indexOf(quote, cursor + 1)
      if (valueEnd === -1) fail(cursor, `the value of ${attribute} is never closed`)
      attributes[attribute] = source.slice(cursor + 1, valueEnd)
      cursor = valueEnd + 1
    }

    const element: XmlElement = {
      name: name,
      attributes: attributes,
      start: open,
      end: cursor,
      content: undefined,
      children: [],
    }
    const parent = stack.at(-1)
    if (parent === undefined) roots.push(element)
    else parent.children.push(element)
    if (!selfClosing) stack.push(element)
    position = cursor
  }

  const unclosed = stack.at(-1)
  if (unclosed !== undefined) fail(unclosed.start, `<${unclosed.name}> has no end tag`)
  return roots
}

/** Returns every element with the given name, at any depth, in document order. */
export function findElements(elements: XmlElement[], name: string): XmlElement[] {
  return elements.flatMap((element) => [
    ...(element.name === name ? [element] : []),
    ...findElements(element.children, name),
  ])
}
