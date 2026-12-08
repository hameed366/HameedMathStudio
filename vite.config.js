import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
import {readFileSync} from 'node:fs';
const pkg=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8'));
// `npm run build` → dist/ for GitHub Pages (PWA). `npm run build:single` → one self-contained HTML file.
export default defineConfig(({mode})=>({
  base:'./',
  // B-51: the service worker cache is named after the app version so a release never serves the old app
  define:{__HMS_VERSION__:JSON.stringify(pkg.version)},
  plugins:mode==='single'?[viteSingleFile()]:[],
  build:{outDir:mode==='single'?'dist-single':'dist',emptyOutDir:true,chunkSizeWarningLimit:2500,target:'es2020'}
}));
