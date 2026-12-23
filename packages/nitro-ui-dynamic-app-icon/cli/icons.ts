import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isMissingFile } from './files'

/** The optional images of an icon, by the suffix that comes after the icon's name in the file name. */
const VARIANTS = [
  'ios-dark',
  'ios-tinted',
  'android-foreground',
  'android-background',
  'android-monochrome',
] as const

type Variant = (typeof VARIANTS)[number]

/** An alternate icon: `<Name>.png` in the icons folder, with optional `<Name>.<variant>.png` images next to it. */
export interface AppIcon {
  /** The name passed to `setIcon`. */
  name: string
  /** The absolute path of `<Name>.png`. */
  file: string
  /** The absolute paths of the optional images. */
  variants: Partial<Record<Variant, string>>
}

const ICON_SIZE = 1024
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
/** The app's default icon has no name, and the generated Android alias of it ends in `Default`. */
const RESERVED_NAMES = new Set(['default', 'appicon'])

interface PngHeader {
  width: number
  height: number
  hasAlpha: boolean
}

/** Reads the size and color type from the IHDR chunk, which always comes first. */
export function readPngHeader(bytes: Buffer): PngHeader | undefined {
  if (bytes.length < 26 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return undefined
  if (bytes.toString('latin1', 12, 16) !== 'IHDR') return undefined
  const colorType = bytes.readUInt8(25)
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    hasAlpha: colorType === 4 || colorType === 6,
  }
}

function isVariant(value: string): value is Variant {
  return VARIANTS.some((variant) => variant === value)
}

async function checkImage(directory: string, entry: string, opaque: boolean): Promise<void> {
  const header = readPngHeader(await readFile(join(directory, entry)))
  if (header === undefined) throw new Error(`${entry} is not a PNG image.`)
  if (header.width !== ICON_SIZE || header.height !== ICON_SIZE) {
    throw new Error(
      `${entry} is ${header.width}x${header.height}. An icon must be ${ICON_SIZE}x${ICON_SIZE}.`,
    )
  }
  if (opaque && header.hasAlpha) {
    console.warn(`Warning: ${entry} has an alpha channel. iOS app icons must be opaque.`)
  }
}

/**
 * Returns the icons in the folder, sorted by name.
 *
 * @throws If the folder is missing or has no icons, or if an icon has an unusable name or image.
 */
export async function readIcons(directory: string): Promise<AppIcon[]> {
  let entries: string[]
  try {
    entries = await readdir(directory)
  } catch (error) {
    if (!isMissingFile(error)) throw error
    throw new Error(
      `The icons folder ${directory} doesn't exist. Create it and add one PNG per alternate icon.`,
      { cause: error },
    )
  }
  const files = entries
    .filter((entry) => entry.toLowerCase().endsWith('.png') && !entry.startsWith('.'))
    .toSorted()

  const icons = new Map<string, AppIcon>()
  const variants: { entry: string; name: string; variant: Variant }[] = []
  for (const entry of files) {
    const [name = '', suffix, ...rest] = entry.slice(0, -'.png'.length).split('.')
    if (rest.length > 0 || !/^[A-Za-z][A-Za-z0-9]*$/.test(name)) {
      throw new Error(
        `${entry}: an icon name starts with a letter and has only letters and digits, such as Dark.png.`,
      )
    }
    if (suffix !== undefined) {
      if (!isVariant(suffix)) {
        throw new Error(
          `${entry}: "${suffix}" is not a known image of an icon. Use one of ${VARIANTS.join(', ')}.`,
        )
      }
      variants.push({ entry: entry, name: name, variant: suffix })
      continue
    }
    const key = name.toLowerCase()
    if (RESERVED_NAMES.has(key)) {
      throw new Error(`${entry}: "${name}" is reserved for the default icon. Rename the file.`)
    }
    const duplicate = icons.get(key)
    if (duplicate !== undefined) {
      throw new Error(`${duplicate.name}.png and ${entry} differ only in case. Rename one of them.`)
    }
    await checkImage(directory, entry, true)
    icons.set(key, { name: name, file: join(directory, entry), variants: {} })
  }
  for (const { entry, name, variant } of variants) {
    const icon = icons.get(name.toLowerCase())
    if (icon?.name !== name)
      throw new Error(`${entry} belongs to the icon ${name}, but ${name}.png is missing.`)
    await checkImage(directory, entry, false)
    icon.variants[variant] = join(directory, entry)
  }
  if (icons.size === 0) {
    throw new Error(
      `${directory} has no icons. Add one 1024x1024 PNG per alternate icon, such as Dark.png.`,
    )
  }
  for (const icon of icons.values()) {
    const foreground = icon.variants['android-foreground'] !== undefined
    if (foreground !== (icon.variants['android-background'] !== undefined)) {
      throw new Error(
        `${icon.name} has only one Android layer. Add both ${icon.name}.android-foreground.png and ${icon.name}.android-background.png, or neither.`,
      )
    }
  }
  return [...icons.values()].toSorted((a, b) => (a.name < b.name ? -1 : 1))
}
