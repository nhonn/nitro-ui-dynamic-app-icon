import { readFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { syncResources, updateManifest } from './android'
import { directoryExists, isMissingFile, Output } from './files'
import { readIcons } from './icons'
import { generateIOS } from './ios'

const HELP = `nitro-ui-dynamic-app-icon [--check] [--allow-remove] [--root <app>] [--icons <folder>] [--asset-catalog <catalog>]

Generates the alternate app icons of a NitroUI app from a folder of 1024x1024 PNG files.
Each <Name>.png becomes the icon that DynamicAppIcon.setIcon('<Name>') switches to.

  --check                    Changes nothing, and fails if the native projects don't match the icons folder.
  --allow-remove             Lets an icon that an earlier run declared on Android be removed.
  --root <app>               The app folder with app.json. Defaults to the current folder.
  --icons <folder>           The icons folder, relative to the app folder. Defaults to app-icons.
  --asset-catalog <catalog>  The iOS asset catalog to write to. Defaults to the one with the default App Icon.`

interface NativeProjects {
  ios: string
  androidMain: string
}

/** Reads where the native projects are from `app.json`, with the defaults of the NitroUI CLI. */
async function readNativeProjects(root: string): Promise<NativeProjects> {
  let config: { ios?: { project?: unknown }; android?: { project?: unknown; module?: unknown } }
  try {
    config = JSON.parse(await readFile(join(root, 'app.json'), 'utf8')) ?? {}
  } catch (error) {
    if (!isMissingFile(error)) throw error
    throw new Error(`${root} has no app.json. Run this in a NitroUI app folder, or pass --root.`, {
      cause: error,
    })
  }
  const ios = typeof config.ios?.project === 'string' ? config.ios.project : 'ios/NitroUI.xcodeproj'
  const android = typeof config.android?.project === 'string' ? config.android.project : 'android'
  const module = typeof config.android?.module === 'string' ? config.android.module : 'app'
  return {
    ios: resolve(root, ios),
    androidMain: resolve(root, android, ...module.split(':'), 'src/main'),
  }
}

try {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      root: { type: 'string' },
      icons: { type: 'string', default: 'app-icons' },
      'asset-catalog': { type: 'string' },
      check: { type: 'boolean', default: false },
      'allow-remove': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  if (values.help) {
    console.log(HELP)
  } else {
    const root = resolve(values.root ?? process.cwd())
    const projects = await readNativeProjects(root)
    const icons = await readIcons(resolve(root, values.icons))
    const names = icons.map((icon) => icon.name)
    const hasIOS = await directoryExists(projects.ios)
    const hasAndroid = await directoryExists(projects.androidMain)
    if (!hasIOS && !hasAndroid) throw new Error(`${root} has no iOS or Android project.`)

    // The manifest can reject the icons, so it is updated in memory before any file changes.
    const manifestFile = join(projects.androidMain, 'AndroidManifest.xml')
    const manifest = hasAndroid
      ? updateManifest(await readFile(manifestFile, 'utf8'), names, {
          allowRemove: values['allow-remove'],
        })
      : undefined

    const output = new Output(values.check)
    const platforms: string[] = []
    if (hasIOS) {
      const assetCatalog = values['asset-catalog']
      const catalog = await generateIOS({
        project: projects.ios,
        icons: icons,
        assetCatalog: assetCatalog === undefined ? undefined : resolve(root, assetCatalog),
        output: output,
      })
      platforms.push(`iOS (${relative(root, catalog)})`)
    }
    if (manifest !== undefined) {
      await syncResources(join(projects.androidMain, 'res'), icons, output)
      await output.write(manifestFile, manifest)
      platforms.push(`Android (${relative(root, projects.androidMain)})`)
    }

    const summary = `${icons.length} alternate app icons (${names.join(', ')}) for ${platforms.join(' and ')}`
    if (!values.check) {
      console.log(`Generated ${summary}.`)
    } else if (output.changes.length === 0) {
      console.log(`Up to date: ${summary}.`)
    } else {
      const changes = output.changes.map((path) => `  ${relative(root, path)}`).join('\n')
      console.error(
        `The native projects don't match the icons folder. Run nitro-ui-dynamic-app-icon to update:\n${changes}`,
      )
      process.exitCode = 1
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
