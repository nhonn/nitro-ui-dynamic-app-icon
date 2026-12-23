import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

export async function directoryExists(path: string): Promise<boolean> {
  try {
    const information = await stat(path)
    return information.isDirectory()
  } catch (error) {
    if (isMissingFile(error)) return false
    throw error
  }
}

export async function readOptionalFile(path: string): Promise<Buffer | undefined> {
  try {
    return await readFile(path)
  } catch (error) {
    if (isMissingFile(error)) return undefined
    throw error
  }
}

/** Applies the generator's file changes and records them. A dry run only records them. */
export class Output {
  /** The paths that were written or removed, or would be in a dry run. */
  readonly changes: string[] = []

  constructor(private readonly dryRun: boolean) {}

  /** Writes the file only if its contents differ, so unchanged files keep their modification time. */
  async write(path: string, contents: string | Uint8Array): Promise<void> {
    const next = Buffer.from(contents)
    const previous = await readOptionalFile(path)
    if (previous?.equals(next)) return
    this.changes.push(path)
    if (this.dryRun) return
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, next)
  }

  async remove(path: string): Promise<void> {
    this.changes.push(path)
    if (!this.dryRun) await rm(path, { recursive: true })
  }
}
