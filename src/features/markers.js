// Map markers: the selected place, route start/end, and "my location".
import * as Cesium from 'cesium';
import { state } from '../state.js';

const pins = new Cesium.PinBuilder();
const entities = {};

function pinEntity(key, { lon, lat }, color, label) {
  remove(key);
  entities[key] = state.viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(lon, lat),
    billboard: {
      image: label ? pins.fromText(label, color, 48).toDataURL() : pins.fromColor(color, 48).toDataURL(),
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
  });
  return entities[key];
}

export function remove(key) {
  if (entities[key]) state.viewer.entities.remove(entities[key]);
  delete entities[key];
}

export const setPlaceMarker = (p) => pinEntity('place', p, Cesium.Color.fromCssColorString('#ea4335'));
export const setRouteStart = (p) => pinEntity('from', p, Cesium.Color.fromCssColorString('#188038'), 'A');
export const setRouteEnd = (p) => pinEntity('to', p, Cesium.Color.fromCssColorString('#d93025'), 'B');

export function setMyLocation({ lon, lat, accuracy }) {
  remove('me');
  remove('meAccuracy');
  const position = Cesium.Cartesian3.fromDegrees(lon, lat);
  entities.meAccuracy = state.viewer.entities.add({
    position,
    ellipse: {
      semiMajorAxis: Math.max(accuracy, 10),
      semiMinorAxis: Math.max(accuracy, 10),
      material: Cesium.Color.fromCssColorString('#1a73e8').withAlpha(0.18),
      classificationType: Cesium.ClassificationType.BOTH,
    },
  });
  entities.me = state.viewer.entities.add({
    position,
    point: {
      pixelSize: 16,
      color: Cesium.Color.fromCssColorString('#1a73e8'),
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 3,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
  });
}
