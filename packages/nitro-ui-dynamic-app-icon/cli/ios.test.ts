import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Output } from './files'
import type { AppIcon } from './icons'
import { findAppIconNames, syncAssetCatalog, updateXcodeProject } from './ios'

function configuration(name: string, settings: string[]): string {
  const lines = settings.map((setting) => `\t\t\t\t${setting};\n`).join('')
  return `\t\tAAAA /* ${name} */ = {\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = {\n${lines}\t\t\t};\n\t\t\tname = ${name};\n\t\t};\n`
}

const APP_ICON = 'ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon'

describe('updateXcodeProject', () => {
  test('adds the setting to configurations with a default App Icon', () => {
    const project =
      configuration('Debug', [APP_ICON, 'SWIFT_VERSION = 6.0']) +
      configuration('Project', ['SDKROOT = iphoneos'])
    const updated = updateXcodeProject(project, ['Dark', 'Mono'], [])
    expect(updated).toBe(
      configuration('Debug', [
        'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "Dark Mono"',
        APP_ICON,
        'SWIFT_VERSION = 6.0',
      ]) + configuration('Project', ['SDKROOT = iphoneos']),
    )
    expect(updateXcodeProject(updated, ['Dark', 'Mono'], [])).toBe(updated)
  })

  test('keeps hand-written names and drops removed ones', () => {
    const project = configuration('Debug', [
      'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "Custom Old"',
      APP_ICON,
    ])
    expect(updateXcodeProject(project, ['Dark'], ['Old'])).toBe(
      configuration('Debug', [
        'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "Custom Dark"',
        APP_ICON,
      ]),
    )
  })

  test('preserves array entries and removes stale names across repeated runs', () => {
    const project = configuration('Debug', [
      APP_ICON,
      'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = (\n Old, Custom, "Winter Snow",\n)',
    ])
    const updated = updateXcodeProject(project, ['Dark'], ['Old'])
    expect(updated).toContain('ALTERNATE_APPICON_NAMES = (')
    expect(updated).toContain('"Winter Snow",')
    expect(updated).toContain('"Custom",')
    expect(updated).toContain('"Dark",')
    expect(updated).not.toContain('Old')
    expect(updateXcodeProject(updated, ['Dark'], [])).toBe(updated)
  })

  test('writes a single name without quotes', () => {
    const project = configuration('Debug', [
      'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "Dark Mono"',
      APP_ICON,
    ])
    expect(updateXcodeProject(project, ['Dark'], ['Mono'])).toContain(
      'ALTERNATE_APPICON_NAMES = Dark;',
    )
  })

  test('leaves configurations that include all App Icon sets', () => {
    const project = configuration('Debug', [
      APP_ICON,
      'ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = YES',
    ])
    expect(updateXcodeProject(project, ['Dark'], [])).toBe(project)
  })
})

test('findAppIconNames returns each default App Icon once', () => {
  const project = configuration('Debug', [APP_ICON]) + configuration('Release', [APP_ICON])
  expect(findAppIconNames(project)).toEqual(['AppIcon'])
})

describe('syncAssetCatalog', () => {
  let directory: string
  let catalog: string
  const icon = (name: string, variants: AppIcon['variants'] = {}): AppIcon => ({
    name: name,
    file: join(directory, `${name}.png`),
    variants: variants,
  })
  const sync = (icons: AppIcon[], dryRun = false) =>
    syncAssetCatalog(catalog, icons, new Output(dryRun))

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'dynamic-app-icon-'))
    catalog = join(directory, 'Assets.xcassets')
    mkdirSync(join(catalog, 'AppIcon.appiconset'), { recursive: true })
    writeFileSync(
      join(catalog, 'AppIcon.appiconset/Contents.json'),
      '{"info":{"author":"xcode","version":1}}',
    )
    for (const name of ['Dark', 'Mono']) writeFileSync(join(directory, `${name}.png`), name)
  })

  afterEach(() => rmSync(directory, { recursive: true }))

  test('writes a set per icon and removes the sets of deleted icons', async () => {
    expect(await sync([icon('Dark'), icon('Mono')])).toEqual([])
    expect(readFileSync(join(catalog, 'Mono.appiconset/Mono.png'), 'utf8')).toBe('Mono')
    const contents = JSON.parse(
      readFileSync(join(catalog, 'Dark.appiconset/Contents.json'), 'utf8'),
    )
    expect(contents.images[0].filename).toBe('Dark.png')

    expect(await sync([icon('Dark')])).toEqual(['Mono'])
    expect(existsSync(join(catalog, 'Mono.appiconset'))).toBe(false)
    expect(existsSync(join(catalog, 'AppIcon.appiconset'))).toBe(true)
  })

  test('adds the dark and tinted images, and removes them again', async () => {
    const dark = icon('Dark', { 'ios-dark': icon('Mono').file })
    await sync([dark])
    const contents = JSON.parse(
      readFileSync(join(catalog, 'Dark.appiconset/Contents.json'), 'utf8'),
    )
    expect(contents.images[1]).toEqual({
      appearances: [{ appearance: 'luminosity', value: 'dark' }],
      filename: 'Dark-dark.png',
      idiom: 'universal',
      platform: 'ios',
      size: '1024x1024',
    })
    expect(readFileSync(join(catalog, 'Dark.appiconset/Dark-dark.png'), 'utf8')).toBe('Mono')

    await sync([icon('Dark')])
    expect(existsSync(join(catalog, 'Dark.appiconset/Dark-dark.png'))).toBe(false)
  })

  test('a dry run reports the changes without making them', async () => {
    const output = new Output(true)
    await syncAssetCatalog(catalog, [icon('Dark')], output)
    expect(output.changes).toEqual([
      join(catalog, 'Dark.appiconset/Dark.png'),
      join(catalog, 'Dark.appiconset/Contents.json'),
    ])
    expect(existsSync(join(catalog, 'Dark.appiconset'))).toBe(false)

    await sync([icon('Dark')])
    const unchanged = new Output(true)
    await syncAssetCatalog(catalog, [icon('Dark')], unchanged)
    expect(unchanged.changes).toEqual([])
  })

  test('checks case-insensitive collisions before deleting stale sets', async () => {
    await sync([icon('Mono')])
    const manual = join(catalog, 'dark.appiconset')
    mkdirSync(manual)
    writeFileSync(join(manual, 'original.png'), 'original')
    await expect(sync([icon('Dark')])).rejects.toThrow("wasn't generated")
    expect(readFileSync(join(manual, 'original.png'), 'utf8')).toBe('original')
    expect(existsSync(join(catalog, 'Mono.appiconset'))).toBe(true)
  })

  test('rejects an icon whose set was made by hand', async () => {
    await expect(sync([icon('AppIcon')])).rejects.toThrow("wasn't generated")
  })
})
