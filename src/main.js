import './cesium-base.js';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import './style.css';

import { state } from './state.js';
import { cities, defaultCityId, getCity } from './config/cities.js';
import { has3DTiles, loadPhotorealisticTiles, imageryLayer, canUseSatellite } from './services/tiles.js';
import { flyAround, groundPosition, deg } from './camera.js';
import { installInterruptHandlers, stopAnimation } from './animations.js';
import { initSearch, hidePlace } from './features/search.js';
import { initDirections, openDirections, closeDirections } from './features/directions.js';
import { initFlyover } from './features/flyover.js';
import { initLocate } from './features/locate.js';
import { initViewMode, setMode } from './features/viewmode.js';
import { $, toast } from './ui.js';

// ---------- Viewer ----------
const viewer = new Cesium.Viewer('map', {
  baseLayer: imageryLayer(canUseSatellite ? 'satellite' : 'streets'),
  animation: false,
  timeline: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  baseLayerPicker: false,
  navigationHelpButton: false,
  fullscreenButton: false,
  infoBox: false,
  selectionIndicator: false,
  msaaSamples: 4,
});
viewer.scene.screenSpaceCameraController.enableCollisionDetection = true;
viewer.scene.globe.depthTestAgainstTerrain = true;
viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
// Ctrl-drag tilts on desktop (in addition to right/middle drag)
viewer.scene.screenSpaceCameraController.tiltEventTypes = [
  Cesium.CameraEventType.MIDDLE_DRAG,
  Cesium.CameraEventType.PINCH,
  Cesium.CameraEventType.RIGHT_DRAG,
  { eventType: Cesium.CameraEventType.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.CTRL },
];
// Right-click is used for "drop pin", so zoom uses the wheel/pinch only
viewer.scene.screenSpaceCameraController.zoomEventTypes = [Cesium.CameraEventType.WHEEL, Cesium.CameraEventType.PINCH];
state.viewer = viewer;
installInterruptHandlers(viewer.scene.canvas);

// ---------- City ----------
const params = new URLSearchParams(location.search);
state.city = getCity(params.get('city') ?? localStorage.getItem('city') ?? defaultCityId);

const select = $('#city-select');
select.innerHTML = cities.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
select.value = state.city.id;
select.addEventListener('change', () => {
  stopAnimation();
  hidePlace();
  state.city = getCity(select.value);
  localStorage.setItem('city', state.city.id);
  $('#search-input').placeholder = `Search ${state.city.name} or anywhere`;
  goToCity(state.city, 4);
});
$('#search-input').placeholder = `Search ${state.city.name} or anywhere`;

async function goToCity(city, duration) {
  const { lon, lat } = city.center;
  const center = await groundPosition(lon, lat, { wait: 3000 });
  return flyAround(center, {
    heading: deg(city.start.heading),
    pitch: state.mode === '2d' ? deg(-90) : deg(city.start.pitch),
    range: city.start.range,
    duration,
  });
}

// ---------- Features ----------
initSearch({ directionsTo: (place) => openDirections({ to: place }) });
initDirections();
initFlyover();
initLocate();
initViewMode();
$('#btn-directions').addEventListener('click', () =>
  $('#directions-panel').hidden ? openDirections() : closeDirections(),
);

// ---------- Opening flight: start high above the city, glide down to a drone angle ----------
async function boot() {
  const { lon, lat } = state.city.center;
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(lon, lat - 0.35, 60000),
    orientation: { heading: 0, pitch: deg(-60), roll: 0 },
  });

  if (has3DTiles) {
    try {
      state.tileset = await loadPhotorealisticTiles();
      viewer.scene.primitives.add(state.tileset);
      state.has3D = true;
    } catch (err) {
      console.error(err);
      toast('Could not load photorealistic 3D tiles. Check your token. Showing the flat map instead.', 7000);
    }
  } else {
    $('#token-banner').hidden = false;
  }
  setModeQuiet(state.has3D ? '3d' : '2d');
  $('#loading').classList.add('done');
  await goToCity(state.city, 4.5);
}

// Apply mode without the reorient animation (used at startup)
function setModeQuiet(mode) {
  state.mode = mode;
  if (state.tileset) state.tileset.show = mode === '3d';
  viewer.scene.globe.show = !(mode === '3d' && state.tileset);
  $('#btn-mode').textContent = mode === '3d' ? '2D' : '3D';
  $('#layer-switch').hidden = mode === '3d';
  if (!state.has3D) $('#btn-mode').classList.add('locked');
}

$('#token-close').addEventListener('click', () => ($('#token-banner').hidden = true));
boot();

// Exposed for debugging in the browser console
window.app = { state, setMode, Cesium };
