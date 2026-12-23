import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DynamicAppIcon'

/**
 * Sample Nitro module. Replace these methods with the library's API, then run `bun run specs`.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridDynamicAppIcon' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridDynamicAppIcon' } })
export declare class DynamicAppIcon extends HybridObject {
  /** Returns `a + b`, computed synchronously on the JavaScript thread. */
  static add(a: number, b: number): number

  /** Resolves with a greeting for `name`, computed off the JavaScript thread. */
  static greet(name: string): Promise<string>
}
