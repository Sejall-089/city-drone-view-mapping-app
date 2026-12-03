// 3D tiles + imagery providers. Swap this file to change map data sources.
import * as Cesium from 'cesium';

export const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN?.trim() || '';
export const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || '';
export const has3DTiles = Boolean(ionToken || googleKey);

if (ionToken) Cesium.Ion.defaultAccessToken = ionToken;

/** Google Photorealistic 3D Tiles: through Cesium ion (free plan) or your own Google key. */
export async function loadPhotorealisticTiles() {
  return Cesium.createGooglePhotorealistic3DTileset(
    { key: googleKey || undefined, onlyUsingWithGoogleGeocoder: true },
    { showCreditsOnScreen: true, maximumScreenSpaceError: 16 },
  );
}

const layerCache = {};

/** Imagery used for the flat 2D map. 'satellite' needs an ion token. */
export function imageryLayer(style) {
  if (!layerCache[style]) {
    layerCache[style] =
      style === 'satellite' && ionToken
        ? Cesium.ImageryLayer.fromWorldImagery({})
        : new Cesium.ImageryLayer(
            new Cesium.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }),
          );
  }
  return layerCache[style];
}

export const canUseSatellite = Boolean(ionToken);
