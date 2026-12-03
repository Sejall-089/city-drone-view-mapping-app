// Flow 5: drone flyover — orbit the current spot, or a scripted city tour.
import { Cartesian3 } from 'cesium';
import { state } from '../state.js';
import { groundPosition, flyAround, viewCenter, deg } from '../camera.js';
import { startAnimation, stopAnimation, orbit, sleep, isAnimating } from '../animations.js';
import { getCurrentPlace } from './search.js';
import { $, caption, toast } from '../ui.js';

let currentOrbit = null;
const speed = () => Number($('#fly-speed').value) / 100; // radians per second

function setRunning(kind) {
  $('#fly-orbit').classList.toggle('on', kind === 'orbit');
  $('#fly-tour').classList.toggle('on', kind === 'tour');
  $('#fly-stop').disabled = !kind;
  if (!kind) caption(null);
}

async function startOrbit() {
  stopAnimation();
  const place = getCurrentPlace();
  const center = place ? await groundPosition(place.lon, place.lat) : viewCenter();
  if (!center) return toast('Point the camera at the city first');
  const camera = state.viewer.camera;
  const range = Math.min(2500, Math.max(300, Cartesian3.distance(camera.positionWC, center)));
  const pitch = state.mode === '2d' ? deg(-60) : Math.min(deg(-20), Math.max(deg(-60), camera.pitch));
  const handle = orbit(center, { range, pitch, speed: speed() });
  currentOrbit = handle;
  startAnimation({
    stop: () => {
      handle.stop();
      currentOrbit = null;
      setRunning(null);
    },
  });
  setRunning('orbit');
}

async function startTour() {
  stopAnimation();
  let cancelled = false;
  let sub = null;
  startAnimation({
    stop: () => {
      cancelled = true;
      sub?.stop();
      currentOrbit = null;
      setRunning(null);
    },
  });
  setRunning('tour');
  const stops = state.city.tour;
  for (let i = 0; !cancelled; i = (i + 1) % stops.length) {
    const s = stops[i];
    caption(`${state.city.name} tour · ${s.name}`);
    const center = await groundPosition(s.lon, s.lat);
    if (cancelled) return;
    const heading = state.viewer.camera.heading;
    const pitch = state.mode === '2d' ? deg(-60) : deg(-30);
    const arrived = await flyAround(center, { heading, pitch, range: s.range, duration: 5 });
    if (cancelled || !arrived) return;
    sub = orbit(center, { range: s.range, pitch, heading, speed: speed() });
    currentOrbit = sub;
    await sleep(9000);
    sub.stop();
    sub = null;
  }
}


export function initFlyover() {
  $('#btn-flyover').addEventListener('click', () => {
    const bar = $('#flyover-bar');
    bar.hidden = !bar.hidden;
    $('#btn-flyover').classList.toggle('on', !bar.hidden);
    if (bar.hidden && isAnimating()) stopAnimation();
  });
  $('#fly-orbit').addEventListener('click', startOrbit);
  $('#fly-tour').addEventListener('click', startTour);
  $('#fly-stop').addEventListener('click', stopAnimation);
  $('#fly-speed').addEventListener('input', () => {
    if (currentOrbit) currentOrbit.speed = speed();
  });
  setRunning(null);
}
