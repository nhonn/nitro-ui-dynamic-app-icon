import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readIcons, readPngHeader } from './icons'

/** The signature and IHDR chunk of a PNG, which is all that the reader looks at. */
function pngHeader(width: number, height: number, colorType = 2): Buffer {
  const header = Buffer.alloc(33)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header)
  header.writeUInt32BE(13, 8)
  header.write('IHDR', 12, 'latin1')
  header.writeUInt32BE(width, 16)
  header.writeUInt32BE(height, 20)
  header.writeUInt8(8, 24)
  header.writeUInt8(colorType, 25)
  return header
}

test('readPngHeader reads the size and alpha channel', () => {
  expect(readPngHeader(pngHeader(1024, 512, 6))).toEqual({
    width: 1024,
    height: 512,
    hasAlpha: true,
  })
  expect(readPngHeader(pngHeader(8, 8))?.hasAlpha).toBe(false)
  expect(readPngHeader(Buffer.from('not a png, but long enough to hold a header'))).toBeUndefined()
})

describe('readIcons', () => {
  let directory: string
  const add = (file: string, contents = pngHeader(1024, 1024)) =>
    writeFileSync(join(directory, file), contents)

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'dynamic-app-icon-'))
  })

  afterEach(() => rmSync(directory, { recursive: true, force: true }))

  test('returns the PNG files sorted by name', async () => {
    add('Sunset.png')
    add('Dark.png')
    add('notes.txt', Buffer.from('ignored'))
    expect(await readIcons(directory)).toEqual([
      { name: 'Dark', file: join(directory, 'Dark.png'), variants: {} },
      { name: 'Sunset', file: join(directory, 'Sunset.png'), variants: {} },
    ])
  })

  test('attaches the optional images to their icon', async () => {
    add('Dark.png')
    add('Dark.ios-dark.png', pngHeader(1024, 1024, 6))
    add('Dark.android-foreground.png', pngHeader(1024, 1024, 6))
    add('Dark.android-background.png')
    const [icon] = await readIcons(directory)
    expect(icon?.variants).toEqual({
      'ios-dark': join(directory, 'Dark.ios-dark.png'),
      'android-foreground': join(directory, 'Dark.android-foreground.png'),
      'android-background': join(directory, 'Dark.android-background.png'),
    })
  })

  test.each([
    ['a missing folder', () => rmSync(directory, { recursive: true }), "doesn't exist"],
    ['an empty folder', () => {}, 'no icons'],
    ['an unknown image', () => (add('Dark.png'), add('Dark.night.png')), 'not a known image'],
    ['an image without its icon', () => add('Dark.ios-dark.png'), 'Dark.png is missing'],
    [
      'one Android layer',
      () => (add('Dark.png'), add('Dark.android-foreground.png')),
      'only one Android layer',
    ],
    ['a name with other characters', () => add('dark-mode.png'), 'letters and digits'],
    ['a reserved name', () => add('Default.png'), 'reserved'],
    ['another size', () => add('Dark.png', pngHeader(512, 512)), '512x512'],
    ['a file that is not a PNG', () => add('Dark.png', Buffer.from('x'.repeat(64))), 'not a PNG'],
  ])('rejects %s', async (_case, arrange, message) => {
    arrange()
    await expect(readIcons(directory)).rejects.toThrow(message)
  })
})
