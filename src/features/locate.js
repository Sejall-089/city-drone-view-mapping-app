// Flow 6a: "Locate me" — browser GPS -> blue dot + accuracy circle.
import { state } from '../state.js';
import { flyToPlace } from '../camera.js';
import { stopAnimation } from '../animations.js';
import { setMyLocation } from './markers.js';
import { $, toast } from '../ui.js';

function locate({ thenSetFrom = false } = {}) {
  if (!('geolocation' in navigator)) return toast('Your browser does not support location');
  const btn = $('#btn-locate');
  btn.classList.add('busy');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      btn.classList.remove('busy');
      btn.classList.add('on');
      const { longitude: lon, latitude: lat, accuracy } = pos.coords;
      state.myLocation = { lon, lat, accuracy };
      setMyLocation(state.myLocation);
      stopAnimation();
      // When asked for a route start, the route view takes over the camera instead.
      if (!thenSetFrom) flyToPlace(lon, lat, { range: Math.max(500, accuracy * 4) });
      document.dispatchEvent(new CustomEvent('location-updated', { detail: { thenSetFrom } }));
    },
    (err) => {
      btn.classList.remove('busy');
      toast(
        err.code === err.PERMISSION_DENIED
          ? 'Location permission was denied. You can still explore the map.'
          : 'Could not get your location right now.',
      );
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
}

export function initLocate() {
  $('#btn-locate').addEventListener('click', () => locate());
  document.addEventListener('request-location', (e) => locate(e.detail));
}
