// Place search. With an ion token it uses Google's geocoder through Cesium ion
// (Google requires its own geocoder alongside Photorealistic 3D Tiles).
// Without a token it uses Photon (free OpenStreetMap search).
import * as Cesium from 'cesium';
import { ionToken } from './tiles.js';

let ionGeocoder = null;

function centerOf(destination) {
  const carto =
    destination instanceof Cesium.Rectangle
      ? Cesium.Rectangle.center(destination)
      : Cesium.Cartographic.fromCartesian(destination);
  return {
    lon: Cesium.Math.toDegrees(carto.longitude),
    lat: Cesium.Math.toDegrees(carto.latitude),
  };
}

async function searchIon(query, scene) {
  ionGeocoder ??= new Cesium.IonGeocoderService({
    scene,
    geocodeProviderType: Cesium.IonGeocodeProviderType.GOOGLE,
  });
  const results = await ionGeocoder.geocode(query, Cesium.GeocodeType.SEARCH);
  return results.slice(0, 6).map((r) => {
    const [name, ...rest] = r.displayName.split(', ');
    return { name, address: rest.join(', '), ...centerOf(r.destination) };
  });
}

function photonLabel(p) {
  const parts = [p.street && [p.housenumber, p.street].filter(Boolean).join(' '), p.district, p.city, p.state, p.country];
  return [...new Set(parts.filter(Boolean))].filter((x) => x !== p.name).join(', ');
}

async function searchPhoton(query, bias) {
  const url = new URL('https://photon.komoot.io/api/');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '6');
  if (bias) {
    url.searchParams.set('lat', bias.lat);
    url.searchParams.set('lon', bias.lon);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return data.features.map((f) => ({
    name: f.properties.name || f.properties.street || 'Unnamed place',
    address: photonLabel(f.properties),
    lon: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
  }));
}

/** @returns {Promise<Array<{name, address, lon, lat}>>} */
export async function searchPlaces(query, { scene, bias } = {}) {
  if (ionToken) {
    try {
      return await searchIon(query, scene);
    } catch (err) {
      console.warn('ion geocoder failed, falling back to Photon', err);
    }
  }
  return searchPhoton(query, bias);
}

/** Name for a point picked on the map (best effort). */
export async function reverseGeocode(lon, lat) {
  const fallback = { name: 'Dropped pin', address: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, lon, lat };
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lon}&lat=${lat}`);
    const f = (await res.json()).features?.[0];
    if (!f) return fallback;
    return {
      name: f.properties.name || f.properties.street || 'Dropped pin',
      address: photonLabel(f.properties) || fallback.address,
      lon,
      lat,
    };
  } catch {
    return fallback;
  }
}
