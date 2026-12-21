import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins:[react() as never],
  test:{
    environment:'jsdom',
    globals:true,
    setupFiles:['./src/__tests__/setup.ts'],
    coverage:{
      provider:'v8',
      reporter:['text'],
      include:['src/lib/**','src/stores/**','src/components/ProgressBar.tsx','src/components/CreateProjectForm.tsx'],
    },
  },
  resolve:{
    alias:{'@':path.resolve(__dirname,'./src')},
  },
});
