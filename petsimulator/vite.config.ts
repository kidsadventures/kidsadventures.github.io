import { defineConfig } from 'vite';

// Relative asset paths so the build works from any subdirectory
// (e.g. https://kidsadventures.github.io/petsimulator/).
export default defineConfig({
  base: './',
});
