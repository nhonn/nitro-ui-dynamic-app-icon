import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// The example generates its native icons from `example/app-icons` with the package's CLI. These tests check that
// the committed native projects match that folder.
const exampleDir = join(import.meta.dir, '..', 'example')
const androidMainDir = join(exampleDir, 'android/app/src/main')
const iconsDir = join(exampleDir, 'app-icons')
const assetCatalogDir = join(exampleDir, 'ios/NitroUI/Assets.xcassets')

const EXPECTED_ICONS = readdirSync(iconsDir)
  .filter((entry) => entry.endsWith('.png'))
  .map((entry) => entry.slice(0, -'.png'.length))
  .toSorted()

const manifest = readFileSync(join(androidMainDir, 'AndroidManifest.xml'), 'utf8').replace(
  /<!--[\s\S]*?-->/g,
  '',
)
const xcodeProject = readFileSync(join(exampleDir, 'ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')

interface XmlElement {
  attributes: string
  body: string
}

/** Returns every element with the given tag. The tag must not be nested in itself. */
function findElements(xml: string, tag: string): XmlElement[] {
  const pattern = new RegExp(`<${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${tag}>)`, 'g')
  return [...xml.matchAll(pattern)].map((match) => ({
    attributes: match[1] ?? '',
    body: match[2] ?? '',
  }))
}

function getAttribute(element: XmlElement, name: string): string | undefined {
  return new RegExp(`\\sandroid:${name}="([^"]*)"`).exec(element.attributes)?.[1]
}

function isLauncher(element: XmlElement): boolean {
  return findElements(element.body, 'intent-filter').some(
    ({ body }) =>
      body.includes('"android.intent.action.MAIN"') &&
      body.includes('"android.intent.category.LAUNCHER"'),
  )
}

/** Android enables components by default, so only an explicit `false` disables one. */
function isEnabled(element: XmlElement): boolean {
  return getAttribute(element, 'enabled') !== 'false'
}

function getIconName(alias: XmlElement): string {
  const metadata = findElements(alias.body, 'meta-data').find(
    (element) => getAttribute(element, 'name') === 'nitro.dynamicAppIcon.name',
  )
  return (metadata && getAttribute(metadata, 'value')) ?? '(missing name)'
}

function getAndroidIcons(): string[] {
  return findElements(manifest, 'activity-alias')
    .filter((alias) => !isEnabled(alias))
    .map(getIconName)
    .toSorted()
}

function getAppIconSets(): string[] {
  return readdirSync(assetCatalogDir)
    .filter((entry) => entry.endsWith('.appiconset'))
    .map((entry) => entry.slice(0, -'.appiconset'.length))
    .toSorted()
}

/** Returns the alternate icon names of every app target build configuration, keyed by its name. */
function getXcodeIcons(): Record<string, string[]> {
  const configurations = xcodeProject.matchAll(
    /isa = XCBuildConfiguration;[\s\S]*?\n\t\t\tname = "?(\w+)"?;/g,
  )
  const icons: Record<string, string[]> = {}
  for (const [source, name = ''] of configurations) {
    if (!source.includes('ASSETCATALOG_COMPILER_APPICON_NAME = ')) continue
    const setting = /ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "?([^";]*)"?;/.exec(source)
    icons[name] = (setting?.[1] ?? '').split(/\s+/).filter(Boolean).toSorted()
  }
  return icons
}

describe('Android manifest', () => {
  test('MainActivity is not a launcher component', () => {
    const activity = findElements(manifest, 'activity').find(
      (element) => getAttribute(element, 'name') === '.MainActivity',
    )
    expect(activity).toBeDefined()
    expect(activity?.body).not.toContain('android.intent.category.LAUNCHER')
  })

  test('only the default alias is an enabled launcher component', () => {
    const enabledLaunchers = findElements(manifest, 'activity-alias').filter(
      (alias) => isLauncher(alias) && isEnabled(alias),
    )
    expect(enabledLaunchers.map((alias) => getAttribute(alias, 'name'))).toEqual([
      '.MainActivityDefault',
    ])
    expect(enabledLaunchers.map((alias) => getAttribute(alias, 'enabled'))).toEqual(['true'])
  })

  test('every alternate alias is a launcher component', () => {
    const alternates = findElements(manifest, 'activity-alias').filter((alias) => !isEnabled(alias))
    expect(alternates.filter((alias) => !isLauncher(alias))).toEqual([])
  })

  test('every referenced launcher icon exists', () => {
    const icons = new Set([...manifest.matchAll(/"@mipmap\/(\w+)"/g)].map((match) => match[1]))
    expect(icons.size).toBe(EXPECTED_ICONS.length + 1)
    const missing = [...icons].filter(
      (icon) => !existsSync(join(androidMainDir, 'res/mipmap-anydpi-v26', `${icon}.xml`)),
    )
    expect(missing).toEqual([])
  })
})

describe('iOS asset catalog', () => {
  test('has a copy of every icon', () => {
    for (const name of EXPECTED_ICONS) {
      const copy = readFileSync(join(assetCatalogDir, `${name}.appiconset`, `${name}.png`))
      expect(copy.equals(readFileSync(join(iconsDir, `${name}.png`)))).toBe(true)
    }
  })

  test('contains the default app icon', () => {
    expect(getAppIconSets()).toContain('AppIcon')
  })
})

test('the native projects are up to date with the icons folder', () => {
  const cli = join(import.meta.dir, '../packages/nitro-ui-dynamic-app-icon/cli/bin.js')
  const result = Bun.spawnSync([process.execPath, cli, '--root', exampleDir, '--check'])
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})

describe('alternate icon names', () => {
  test('come from the icons folder', () => {
    expect(EXPECTED_ICONS).toEqual(['Dark', 'Mono', 'Sunset'])
  })

  test('match in the Android manifest', () => {
    expect(getAndroidIcons()).toEqual(EXPECTED_ICONS)
  })

  test('match in the iOS asset catalog', () => {
    expect(getAppIconSets().filter((name) => name !== 'AppIcon')).toEqual(EXPECTED_ICONS)
  })

  test('match in the Debug and Release configurations of the Xcode project', () => {
    expect(getXcodeIcons()).toEqual({ Debug: EXPECTED_ICONS, Release: EXPECTED_ICONS })
  })
})
