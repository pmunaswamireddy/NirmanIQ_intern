import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins:[react() as never],
  test:{
    environment:'jsdom',
    setupFiles:'./src/test/setup.ts',
    globals:true,
    coverage:{
      provider:'v8',
      reporter:['text','html'],
      include:['src/components/**','src/stores/**'],
    },
  },
});
