#!/usr/bin/env bun

if (process.versions.bun) {
  await import('./cli.ts')
} else {
  console.error('nitro-ui-dynamic-app-icon requires Bun. This command was launched with Node.js.')
  console.error('Run it with `bun run nitro-ui-dynamic-app-icon` in your app directory.')
  process.exitCode = 1
}
