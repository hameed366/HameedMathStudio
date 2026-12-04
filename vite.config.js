import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
// `npm run build` → dist/ for GitHub Pages (PWA). `npm run build:single` → one self-contained HTML file.
export default defineConfig(({mode})=>({
  base:'./',
  plugins:mode==='single'?[viteSingleFile()]:[],
  build:{outDir:mode==='single'?'dist-single':'dist',emptyOutDir:true,chunkSizeWarningLimit:2500,target:'es2020'}
}));
