import { describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Output } from './files'
import {
  syncResources,
  adaptiveIcon,
  readGeneratedIcons,
  updateManifest as update,
} from './android'

const FRESH = `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application android:icon="@mipmap/ic_launcher">
    <activity android:name=".MainActivity" android:exported="true">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
      </intent-filter>
    </activity>
  </application>
</manifest>
`

function updateManifest(manifest: string, icons: string[], allowRemove = false): string {
  return update(manifest, icons, { allowRemove: allowRemove })
}

function aliasNames(manifest: string): string[] {
  return [
    ...manifest.matchAll(/<activity-alias android:name="([^"]+)" android:enabled="(\w+)"/g),
  ].map((match) => `${match[1]}:${match[2]}`)
}

describe('updateManifest', () => {
  test('moves the launcher filter from the Activity to a default alias', () => {
    const manifest = updateManifest(FRESH, ['Dark', 'Mono'])
    expect(manifest).toContain(
      '    <activity android:name=".MainActivity" android:exported="true" />\n',
    )
    expect(aliasNames(manifest)).toEqual([
      '.MainActivityDefault:true',
      '.MainActivityDark:false',
      '.MainActivityMono:false',
    ])
    expect(manifest).toContain('android:icon="@mipmap/dynamic_app_icon_dark"')
    expect(manifest).toContain(
      '<meta-data android:name="nitro.dynamicAppIcon.name" android:value="Mono" />',
    )
    expect(manifest.endsWith('  </application>\n</manifest>\n')).toBe(true)
  })

  test('produces the same manifest when it runs again', () => {
    const manifest = updateManifest(FRESH, ['Dark', 'Mono'])
    expect(updateManifest(manifest, ['Dark', 'Mono'])).toBe(manifest)
  })

  test('adds an icon to the aliases of an earlier run', () => {
    const manifest = updateManifest(updateManifest(FRESH, ['Dark']), ['Dark', 'Mono'])
    expect(manifest).toBe(updateManifest(FRESH, ['Dark', 'Mono']))
    expect(readGeneratedIcons(manifest)).toEqual(['Dark', 'Mono'])
  })

  test('refuses to remove an icon of an earlier run', () => {
    const manifest = updateManifest(FRESH, ['Dark', 'Mono'])
    expect(() => updateManifest(manifest, ['Sunset'])).toThrow('Dark.png, Mono.png')
    expect(() => updateManifest(manifest, ['Dark'])).toThrow('--allow-remove')
  })

  test('removes an icon when that is allowed', () => {
    const manifest = updateManifest(updateManifest(FRESH, ['Dark', 'Mono']), ['Sunset'], true)
    expect(aliasNames(manifest)).toEqual(['.MainActivityDefault:true', '.MainActivitySunset:false'])
    expect(manifest).toBe(updateManifest(FRESH, ['Sunset']))
  })

  test('reads attributes in any quote style, with ">" in a value', () => {
    const source = FRESH.replace(
      '<activity android:name=".MainActivity" android:exported="true">',
      "<activity\n      android:label='a > b'\n      android:name = '.MainActivity'\n      android:exported=\"true\">",
    )
    const manifest = updateManifest(source, ['Dark'])
    expect(aliasNames(manifest)).toEqual(['.MainActivityDefault:true', '.MainActivityDark:false'])
    expect(manifest).toContain('android:exported="true" />\n')
    expect(updateManifest(manifest, ['Dark'])).toBe(manifest)
  })

  test('rejects a manifest that is not valid XML', () => {
    expect(() => updateManifest(FRESH.replace('</activity>', ''), ['Dark'])).toThrow(
      'Invalid XML on line',
    )
  })

  test('keeps the other intent filters and the icon of the Activity', () => {
    const source = FRESH.replace(
      'android:exported="true">',
      'android:exported="true" android:icon="@mipmap/main">',
    ).replace(
      '    </activity>',
      `      <intent-filter>
        <action android:name="android.intent.action.VIEW" />
        <data android:scheme="example" />
      </intent-filter>
    </activity>`,
    )
    const manifest = updateManifest(source, ['Dark'])
    const activity = manifest.slice(manifest.indexOf('<activity '), manifest.indexOf('</activity>'))
    expect(activity).toContain('android.intent.action.VIEW')
    expect(activity).not.toContain('LAUNCHER')
    expect(manifest).toContain(
      '<activity-alias android:name=".MainActivityDefault" android:enabled="true" android:exported="true" android:icon="@mipmap/main"',
    )
  })

  test('only removes the launcher category from a filter with other entries', () => {
    const source = FRESH.replace(
      '        <category android:name="android.intent.category.LAUNCHER" />',
      '        <category android:name="android.intent.category.LAUNCHER" />\n        <category android:name="android.intent.category.DEFAULT" />',
    )
    const manifest = updateManifest(source, ['Dark'])
    const activity = manifest.slice(manifest.indexOf('<activity '), manifest.indexOf('</activity>'))
    expect(activity).toContain('android.intent.category.DEFAULT')
    expect(activity).not.toContain('LAUNCHER')
  })

  test('ignores a launcher filter in a comment', () => {
    const source = FRESH.replace(
      '    <activity ',
      '    <!-- <activity android:name=".Old"><intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter></activity> -->\n    <activity ',
    )
    expect(aliasNames(updateManifest(source, ['Dark']))[0]).toBe('.MainActivityDefault:true')
  })

  test('rejects a manifest without a launcher Activity', () => {
    const source = FRESH.replace(/\s*<intent-filter>[\s\S]*<\/intent-filter>/, '')
    expect(() => updateManifest(source, ['Dark'])).toThrow('MAIN/LAUNCHER')
  })
})

describe('adaptiveIcon', () => {
  test('fits the square image into the visible part without layers of its own', () => {
    const icon = adaptiveIcon('dynamic_app_icon_dark', { own: false, monochrome: false })
    expect(icon).toContain('<inset android:drawable="@drawable/dynamic_app_icon_dark_image"')
    expect(icon).not.toContain('monochrome')
  })

  test('uses the foreground, background and monochrome layers', () => {
    const icon = adaptiveIcon('dynamic_app_icon_dark', { own: true, monochrome: true })
    expect(icon).toContain(
      '<background android:drawable="@drawable/dynamic_app_icon_dark_background" />',
    )
    expect(icon).toContain(
      '<foreground android:drawable="@drawable/dynamic_app_icon_dark_foreground" />',
    )
    expect(icon).toContain(
      '<monochrome android:drawable="@drawable/dynamic_app_icon_dark_monochrome" />',
    )
  })
})

test('cleanup only removes generated icon resources and their previous layers', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dynamic-app-icon-'))
  try {
    const output = new Output(false)
    const resource = 'dynamic_app_icon_dark'
    const xml = join(root, 'mipmap-anydpi-v26', resource + '.xml')
    const legacy = join(root, 'mipmap-xxxhdpi', resource + '.png')
    const layer = join(root, 'drawable-nodpi', resource + '_image.png')
    const manual = join(root, 'drawable-nodpi', resource + '_foreground.png')
    const other = join(root, 'mipmap-anydpi-v26/dynamic_app_icon_custom.xml')
    await output.write(xml, adaptiveIcon(resource, { own: false, monochrome: false }))
    for (const path of [legacy, layer, manual, other]) await output.write(path, 'content')
    await syncResources(root, [], new Output(true))
    expect(existsSync(xml)).toBe(true)
    await syncResources(root, [], output)
    for (const path of [xml, legacy, layer]) expect(existsSync(path)).toBe(false)
    for (const path of [manual, other]) expect(existsSync(path)).toBe(true)
  } finally {
    rmSync(root, { recursive: true })
  }
})
