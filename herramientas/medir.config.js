import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['herramientas/medir.test.ts'], silent: false, reporters: ['verbose'] } });
