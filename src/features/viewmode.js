// Flow 6b: 2D/3D toggle, 2D map style (satellite/streets) and the compass.
import * as Cesium from 'cesium';
import { state } from '../state.js';
import { reorient, viewCenter, deg } from '../camera.js';
import { stopAnimation } from '../animations.js';
import { imageryLayer, canUseSatellite } from '../services/tiles.js';
import { $, toast } from '../ui.js';

let mapStyle = canUseSatellite ? 'satellite' : 'streets';

function applyImagery() {
  const layers = state.viewer.imageryLayers;
  const wanted = imageryLayer(mapStyle);
  if (layers.length === 1 && layers.get(0) === wanted) return;
  layers.removeAll(false);
  layers.add(wanted);
  document.querySelectorAll('[data-style]').forEach((b) => b.classList.toggle('on', b.dataset.style === mapStyle));
}

export function setMode(mode) {
  stopAnimation();
  const center = viewCenter(); // measured in the old mode, before switching
  state.mode = mode;
  const { scene } = state.viewer;
  const show3D = mode === '3d' && state.tileset;
  if (state.tileset) state.tileset.show = show3D;
  // Google's tiles include their own terrain, so the globe is hidden in 3D.
  scene.globe.show = !show3D;
  scene.skyAtmosphere.show = true;
  applyImagery();
  $('#btn-mode').textContent = mode === '3d' ? '2D' : '3D';
  $('#btn-mode').title = mode === '3d' ? 'Switch to flat 2D map' : 'Switch to 3D drone view';
  $('#layer-switch').hidden = mode === '3d';
  reorient(state.viewer.camera.heading, mode === '2d' ? deg(-90) : deg(-40), 1.2, center);
}

export function initViewMode() {
  $('#btn-mode').addEventListener('click', () => {
    if (state.mode === '2d' && !state.tileset) {
      return toast('Add your free Cesium ion token to unlock photorealistic 3D (see README).', 5000);
    }
    setMode(state.mode === '3d' ? '2d' : '3d');
  });
  document.querySelectorAll('[data-style]').forEach((b) => {
    if (b.dataset.style === 'satellite' && !canUseSatellite) {
      b.disabled = true;
      b.title = 'Needs a Cesium ion token';
    }
    b.addEventListener('click', () => {
      mapStyle = b.dataset.style;
      applyImagery();
    });
  });

  // Compass: needle follows the camera heading. Click = north up, double-click = straight down.
  const needle = $('#compass-needle');
  let lastHeading = NaN;
  state.viewer.scene.postRender.addEventListener(() => {
    const h = state.viewer.camera.heading;
    if (Math.abs(h - lastHeading) > 0.002) {
      lastHeading = h;
      needle.style.transform = `rotate(${-Cesium.Math.toDegrees(h)}deg)`;
    }
  });
  let clickTimer;
  $('#btn-compass').addEventListener('click', () => {
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      stopAnimation();
      reorient(0, state.viewer.camera.pitch);
    }, 250);
  });
  $('#btn-compass').addEventListener('dblclick', () => {
    clearTimeout(clickTimer);
    stopAnimation();
    reorient(0, deg(-90));
  });
}
