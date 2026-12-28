import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// La ruta base de GitHub Pages la pone el flujo de publicación con --base.
export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  build: { chunkSizeWarningLimit: 4000 },
  test: { include: ['pruebas/**/*.test.ts'] },
});
