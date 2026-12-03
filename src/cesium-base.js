// Must run before Cesium loads: tells Cesium where its workers/assets live.
window.CESIUM_BASE_URL = new URL(`${import.meta.env.BASE_URL}cesium/`, window.location.href).href;
