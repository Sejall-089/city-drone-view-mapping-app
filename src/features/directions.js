// Flow 4: directions A -> B, route drawn on the 3D city, steps, drone route preview.
import * as Cesium from 'cesium';
import { state } from '../state.js';
import { getRoute, formatDistance, formatDuration } from '../services/routing.js';
import { groundPosition, flyToPlace, pickLonLat, deg } from '../camera.js';
import { startAnimation, stopAnimation } from '../animations.js';
import { setRouteStart, setRouteEnd, remove } from './markers.js';
import { searchFn } from './search.js';
import { reverseGeocode } from '../services/geocoder.js';
import { $, attachAutocomplete, escapeHtml, toast } from '../ui.js';

const points = { from: null, to: null };
let profile = 'driving';
let route = null;
let routeEntities = [];
let pickTarget = null; // 'from' | 'to' while picking on the map

export function openDirections({ to } = {}) {
  $('#directions-panel').hidden = false;
  $('#btn-directions').classList.add('on');
  if (!points.from && state.myLocation) setPoint('from', { name: 'My location', ...state.myLocation });
  if (to) setPoint('to', to);
  (!points.from ? $('#dir-from') : !points.to ? $('#dir-to') : $('#dir-to')).focus();
}

export function closeDirections() {
  $('#directions-panel').hidden = true;
  $('#btn-directions').classList.remove('on');
  setPickTarget(null);
}

function setPoint(which, place) {
  points[which] = place;
  $(`#dir-${which}`).value = place ? place.name : '';
  if (place) (which === 'from' ? setRouteStart : setRouteEnd)(place);
  else remove(which);
  calculate();
}

function setPickTarget(which) {
  pickTarget = which;
  document.body.classList.toggle('picking', Boolean(which));
  document.querySelectorAll('.pick-btn').forEach((b) => b.classList.toggle('on', b.dataset.target === which));
  if (which) toast(`Tap the map to set ${which === 'from' ? 'the start' : 'the destination'}`);
}

function clearRouteGraphics() {
  routeEntities.forEach((e) => state.viewer.entities.remove(e));
  routeEntities = [];
}

function drawRoute(coords) {
  clearRouteGraphics();
  const positions = Cesium.Cartesian3.fromDegreesArray(coords.flat());
  const line = (width, color) =>
    state.viewer.entities.add({
      polyline: {
        positions,
        width,
        clampToGround: true, // drapes over 3D buildings/terrain and the flat map alike
        classificationType: Cesium.ClassificationType.BOTH,
        material: color,
      },
    });
  routeEntities.push(line(16, Cesium.Color.fromCssColorString('#4285f4').withAlpha(0.35)));
  routeEntities.push(line(7, Cesium.Color.fromCssColorString('#1a73e8')));
}

async function calculate() {
  route = null;
  clearRouteGraphics();
  renderResult();
  if (!points.from || !points.to) return;
  $('#dir-summary').textContent = 'Finding the best route…';
  try {
    const r = await getRoute(points.from, points.to, profile);
    route = r;
    drawRoute(r.coordinates);
    renderResult();
    fitRoute();
  } catch (err) {
    $('#dir-summary').textContent = err.message;
  }
}

function renderResult() {
  $('#dir-summary').textContent = route
    ? `${formatDuration(route.duration)} · ${formatDistance(route.distance)}`
    : points.from && points.to
      ? ''
      : 'Choose a start and a destination';
  $('#dir-preview').disabled = !route;
  $('#dir-steps').innerHTML = route
    ? route.steps
        .map(
          (s, i) =>
            `<li data-i="${i}"><span>${escapeHtml(s.text)}</span>${s.distance ? `<em>${formatDistance(s.distance)}</em>` : ''}</li>`,
        )
        .join('')
    : '';
}

function fitRoute() {
  const rect = Cesium.Rectangle.fromCartographicArray(route.coordinates.map(([lon, lat]) => Cesium.Cartographic.fromDegrees(lon, lat)));
  const sphere = Cesium.BoundingSphere.fromRectangle3D(rect, undefined, state.mode === '3d' ? state.city.groundHeight : 0);
  stopAnimation();
  state.viewer.camera.flyToBoundingSphere(sphere, {
    offset: new Cesium.HeadingPitchRange(0, state.mode === '2d' ? deg(-90) : deg(-50), Math.max(800, sphere.radius * 2.6)),
  });
}

// --- Drone route preview: the camera follows the road like a chase drone ---
function bearing(a, b) {
  const [lon1, lat1, lon2, lat2] = [a[0], a[1], b[0], b[1]].map(deg);
  const y = Math.sin(lon2 - lon1) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1);
  return Math.atan2(y, x);
}

async function previewRoute() {
  if (!route) return;
  stopAnimation();
  const coords = route.coordinates;
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + Cesium.Cartesian3.distance(Cesium.Cartesian3.fromDegrees(...coords[i - 1]), Cesium.Cartesian3.fromDegrees(...coords[i])));
  }
  const total = cum.at(-1);
  const [h0, h1] = await Promise.all([
    groundPosition(...coords[0]).then((p) => Cesium.Cartographic.fromCartesian(p).height),
    groundPosition(...coords.at(-1)).then((p) => Cesium.Cartographic.fromCartesian(p).height),
  ]);
  const pointAt = (d) => {
    d = Math.min(Math.max(d, 0), total);
    let i = cum.findIndex((c) => c >= d);
    if (i <= 0) return coords[0];
    const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t];
  };

  const duration = Math.min(90, Math.max(20, total / 120)) * 1000;
  const start = performance.now();
  let heading = bearing(coords[0], pointAt(80));
  const camera = state.viewer.camera;
  const pitch = state.mode === '2d' ? deg(-70) : deg(-30);

  const remove = state.viewer.scene.preRender.addEventListener(() => {
    const t = Math.min(1, (performance.now() - start) / duration);
    const d = t * total;
    const p = pointAt(d);
    const target = bearing(p, pointAt(d + 120));
    const diff = Math.atan2(Math.sin(target - heading), Math.cos(target - heading));
    heading += diff * 0.05; // smooth turns
    const height = state.mode === '3d' ? h0 + (h1 - h0) * t : 0;
    camera.lookAt(Cesium.Cartesian3.fromDegrees(p[0], p[1], height), new Cesium.HeadingPitchRange(heading, pitch, 420));
    if (t >= 1) setTimeout(stopAnimation, 0);
  });
  $('#dir-preview').textContent = 'Stop preview';
  startAnimation({
    stop: () => {
      remove();
      $('#dir-preview').textContent = 'Preview route';
    },
  });
}

export function initDirections() {
  for (const which of ['from', 'to']) {
    attachAutocomplete($(`#dir-${which}`), $(`#dir-${which}-results`), {
      search: searchFn,
      onSelect: (p) => setPoint(which, p),
    });
  }
  $('#dir-close').addEventListener('click', closeDirections);
  $('#dir-swap').addEventListener('click', () => {
    const { from, to } = points;
    points.from = to;
    points.to = from;
    $('#dir-from').value = to?.name ?? '';
    $('#dir-to').value = from?.name ?? '';
    to ? setRouteStart(to) : remove('from');
    from ? setRouteEnd(from) : remove('to');
    calculate();
  });
  $('#dir-myloc').addEventListener('click', () => {
    if (state.myLocation) setPoint('from', { name: 'My location', ...state.myLocation });
    else document.dispatchEvent(new CustomEvent('request-location', { detail: { thenSetFrom: true } }));
  });
  document.addEventListener('location-updated', (e) => {
    if (e.detail?.thenSetFrom) setPoint('from', { name: 'My location', ...state.myLocation });
  });
  document.querySelectorAll('.pick-btn').forEach((b) =>
    b.addEventListener('click', () => setPickTarget(pickTarget === b.dataset.target ? null : b.dataset.target)),
  );
  document.querySelectorAll('[data-profile]').forEach((b) =>
    b.addEventListener('click', () => {
      profile = b.dataset.profile;
      document.querySelectorAll('[data-profile]').forEach((x) => x.classList.toggle('on', x === b));
      calculate();
    }),
  );
  $('#dir-steps').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (!li || !route) return;
    const s = route.steps[Number(li.dataset.i)];
    stopAnimation();
    flyToPlace(s.lon, s.lat, { range: 350, pitch: deg(-45) });
  });
  $('#dir-preview').addEventListener('click', () => ($('#dir-preview').textContent === 'Stop preview' ? stopAnimation() : previewRoute()));
  $('#dir-clear').addEventListener('click', () => {
    setPoint('from', null);
    setPoint('to', null);
  });

  // Pick a point on the map
  const handler = new Cesium.ScreenSpaceEventHandler(state.viewer.scene.canvas);
  handler.setInputAction(async (e) => {
    if (!pickTarget) return;
    const hit = pickLonLat(e.position);
    if (!hit) return;
    const which = pickTarget;
    setPickTarget(null);
    setPoint(which, { name: `${hit.lat.toFixed(5)}, ${hit.lon.toFixed(5)}`, lon: hit.lon, lat: hit.lat });
    const named = await reverseGeocode(hit.lon, hit.lat);
    if (points[which]?.lon === hit.lon) {
      points[which] = named;
      $(`#dir-${which}`).value = named.name;
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  renderResult();
}
