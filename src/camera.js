// Camera helpers shared by every feature.
import * as Cesium from 'cesium';
import { state } from './state.js';

const { HeadingPitchRange, BoundingSphere, Cartesian2, Cartesian3, Cartographic, Matrix4 } = Cesium;
export const deg = Cesium.Math.toRadians;

function timeout(ms) {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

/** World position of the ground (3D tiles in 3D mode, ellipsoid in 2D) at lon/lat. */
export async function groundPosition(lon, lat, { wait = 4000 } = {}) {
  const { viewer, tileset, mode, city } = state;
  if (mode === '3d' && tileset) {
    try {
      const sampled = await Promise.race([
        viewer.scene.sampleHeightMostDetailed([Cartographic.fromDegrees(lon, lat)]),
        timeout(wait),
      ]);
      const h = sampled?.[0]?.height;
      if (Number.isFinite(h)) return Cartesian3.fromDegrees(lon, lat, h);
    } catch (err) {
      console.warn('height sample failed', err);
    }
    return Cartesian3.fromDegrees(lon, lat, city?.groundHeight ?? 0);
  }
  return Cartesian3.fromDegrees(lon, lat, 0);
}

/** Fly so the camera looks at `center` from heading/pitch/range. Resolves true when done, false if interrupted. */
export function flyAround(center, { heading = state.viewer.camera.heading, pitch = deg(-35), range = 800, duration } = {}) {
  return new Promise((resolve) => {
    state.viewer.camera.flyToBoundingSphere(new BoundingSphere(center, 0), {
      offset: new HeadingPitchRange(heading, pitch, range),
      duration,
      complete: () => {
        state.viewer.camera.lookAtTransform(Matrix4.IDENTITY);
        resolve(true);
      },
      cancel: () => resolve(false),
    });
  });
}

/** Fly to a lon/lat at a drone angle. */
export async function flyToPlace(lon, lat, opts = {}) {
  const center = await groundPosition(lon, lat, { wait: 2500 });
  const pitch = state.mode === '2d' ? deg(-90) : opts.pitch ?? deg(-35);
  return flyAround(center, { range: 700, ...opts, pitch });
}

/** Lon/lat under a screen position (3D tiles first, then ellipsoid). */
export function pickLonLat(screenPos) {
  const { scene, camera } = state.viewer;
  let cart;
  if (state.mode === '3d' && scene.pickPositionSupported) cart = scene.pickPosition(screenPos);
  if (!Cesium.defined(cart)) cart = camera.pickEllipsoid(screenPos, scene.globe.ellipsoid);
  if (!Cesium.defined(cart)) return null;
  const c = Cartographic.fromCartesian(cart);
  return { lon: Cesium.Math.toDegrees(c.longitude), lat: Cesium.Math.toDegrees(c.latitude), position: cart };
}

/** World point at the centre of the screen. */
export function viewCenter() {
  const canvas = state.viewer.scene.canvas;
  return pickLonLat(new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2))?.position ?? null;
}

/** Rotate/tilt around the current view centre. */
export function reorient(heading, pitch, duration = 1.2, center = viewCenter()) {
  const camera = state.viewer.camera;
  if (!center) {
    camera.flyTo({ destination: camera.positionWC, orientation: { heading, pitch, roll: 0 }, duration });
    return Promise.resolve(true);
  }
  const range = Math.max(150, Cartesian3.distance(camera.positionWC, center));
  return flyAround(center, { heading, pitch, range, duration });
}
