// Only one camera animation (orbit, tour, route preview) runs at a time.
// Any touch / click / scroll on the map stops it, like grabbing the drone controls.
import * as Cesium from 'cesium';
import { state } from './state.js';

let current = null;

export function startAnimation(anim) {
  stopAnimation();
  current = anim;
}

export function stopAnimation() {
  if (!current) return;
  const anim = current;
  current = null;
  state.viewer.camera.cancelFlight();
  anim.stop();
  state.viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
}

export function isAnimating() {
  return current !== null;
}

export function installInterruptHandlers(canvas) {
  for (const type of ['pointerdown', 'wheel', 'touchstart']) {
    canvas.addEventListener(type, stopAnimation, { passive: true });
  }
}

/** Continuously circle the camera around `center`. Returns a handle with stop(). */
export function orbit(center, { range = 700, pitch = Cesium.Math.toRadians(-35), speed = 0.12, heading } = {}) {
  const { viewer } = state;
  let h = heading ?? viewer.camera.heading;
  let last = performance.now();
  const handle = {
    speed,
    stop: () => remove(),
  };
  const remove = viewer.scene.preRender.addEventListener(() => {
    const now = performance.now();
    h += handle.speed * Math.min(0.1, (now - last) / 1000);
    last = now;
    viewer.camera.lookAt(center, new Cesium.HeadingPitchRange(h, pitch, range));
  });
  return handle;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
