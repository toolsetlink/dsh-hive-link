import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/bench/*.bench.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: ['src/**/*.d.ts'],
      // Per-layer gates. `shared` and `host` carry the contracts and sit well
      // above the bar; the client gate is pinned to the measured baseline
      // (47.7% statements) because the three.js render layer still lacks tests —
      // it must only ratchet upwards as those tests land.
      thresholds: {
        'src/shared/**': { statements: 85, lines: 85 },
        'src/host/**': { statements: 80, lines: 80 },
        'src/client/**': { statements: 47, lines: 48 },
      },
    },
  },
})
