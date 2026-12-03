// Copies Cesium's static runtime files (workers, assets, widgets) into public/cesium
// so Vite serves them in dev and ships them in the build.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const from = 'node_modules/cesium/Build/Cesium';
const to = 'public/cesium';
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const dir of ['Workers', 'ThirdParty', 'Assets', 'Widgets']) {
  cpSync(`${from}/${dir}`, `${to}/${dir}`, { recursive: true });
}
console.log('Cesium static files copied to public/cesium');
