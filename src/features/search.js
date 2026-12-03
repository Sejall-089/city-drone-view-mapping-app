// Flow 3: search a place -> fly there -> marker + info card.
import * as Cesium from 'cesium';
import { state } from '../state.js';
import { searchPlaces, reverseGeocode } from '../services/geocoder.js';
import { flyToPlace, groundPosition, pickLonLat } from '../camera.js';
import { stopAnimation, startAnimation, orbit } from '../animations.js';
import { setPlaceMarker, remove } from './markers.js';
import { $, attachAutocomplete } from '../ui.js';

let currentPlace = null;
let onDirectionsTo = () => {};

export const getCurrentPlace = () => currentPlace;

export function searchFn(q) {
  return searchPlaces(q, { scene: state.viewer.scene, bias: state.myLocation ?? state.city.center });
}

export function showPlace(place, { fly = true } = {}) {
  currentPlace = place;
  setPlaceMarker(place);
  $('#place-name').textContent = place.name;
  $('#place-address').textContent = place.address || `${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`;
  $('#place-card').hidden = false;
  if (fly) {
    stopAnimation();
    flyToPlace(place.lon, place.lat);
  }
}

export function hidePlace() {
  currentPlace = null;
  remove('place');
  $('#place-card').hidden = true;
}

export async function orbitPlace(place) {
  stopAnimation();
  const center = await groundPosition(place.lon, place.lat);
  startAnimation(orbit(center, { range: 600 }));
}

export function initSearch({ directionsTo }) {
  onDirectionsTo = directionsTo;
  const input = $('#search-input');
  attachAutocomplete(input, $('#search-results'), { search: searchFn, onSelect: (p) => showPlace(p) });

  $('#search-clear').addEventListener('click', () => {
    input.value = '';
    hidePlace();
    input.focus();
  });
  $('#place-close').addEventListener('click', hidePlace);
  $('#place-directions').addEventListener('click', () => currentPlace && onDirectionsTo(currentPlace));
  $('#place-orbit').addEventListener('click', () => currentPlace && orbitPlace(currentPlace));

  // Drop a pin: right-click, or long-press on touch screens.
  const dropPin = async (screenPos) => {
    const hit = pickLonLat(screenPos);
    if (!hit) return;
    showPlace({ name: 'Dropped pin', address: 'Finding address…', lon: hit.lon, lat: hit.lat }, { fly: false });
    const named = await reverseGeocode(hit.lon, hit.lat);
    if (currentPlace?.lon === hit.lon) showPlace(named, { fly: false });
  };
  const handler = new Cesium.ScreenSpaceEventHandler(state.viewer.scene.canvas);
  handler.setInputAction((e) => dropPin(e.position), Cesium.ScreenSpaceEventType.RIGHT_CLICK);

  let pressTimer;
  const canvas = state.viewer.scene.canvas;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return clearTimeout(pressTimer);
    const r = canvas.getBoundingClientRect();
    const t = e.touches[0];
    const pos = new Cesium.Cartesian2(t.clientX - r.left, t.clientY - r.top);
    pressTimer = setTimeout(() => dropPin(pos), 600);
  }, { passive: true });
  for (const ev of ['touchmove', 'touchend', 'touchcancel']) {
    canvas.addEventListener(ev, () => clearTimeout(pressTimer), { passive: true });
  }
}

