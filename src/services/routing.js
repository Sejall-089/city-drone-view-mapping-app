// Directions via the free FOSSGIS OSRM servers (car / foot / bike profiles).
// For production, point BASE at your own OSRM/Valhalla/GraphHopper server.
const BASE = 'https://routing.openstreetmap.de';
const PROFILES = { driving: 'routed-car', walking: 'routed-foot', cycling: 'routed-bike' };

/**
 * @param {{lon,lat}} from
 * @param {{lon,lat}} to
 * @param {'driving'|'walking'|'cycling'} profile
 */
export async function getRoute(from, to, profile = 'driving') {
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  const url = `${BASE}/${PROFILES[profile]}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Routing failed (${res.status})`);
  const data = await res.json();
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error('No route found between these places');
  const route = data.routes[0];
  return {
    distance: route.distance, // metres
    duration: route.duration, // seconds
    coordinates: route.geometry.coordinates, // [[lon, lat], ...]
    steps: route.legs.flatMap((leg) => leg.steps).map((s) => ({
      text: instruction(s),
      distance: s.distance,
      lon: s.maneuver.location[0],
      lat: s.maneuver.location[1],
    })),
  };
}

const compass = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

function instruction(step) {
  const m = step.maneuver;
  const road = step.name || step.ref || 'the road';
  const mod = m.modifier ?? '';
  const turn = mod === 'straight' ? 'Continue straight' : mod.startsWith('uturn') ? 'Make a U-turn' : `Turn ${mod}`;
  switch (m.type) {
    case 'depart':
      return `Head ${compass[Math.round((m.bearing_after ?? 0) / 45) % 8]} on ${road}`;
    case 'arrive':
      return 'Arrive at your destination';
    case 'roundabout':
    case 'rotary':
    case 'roundabout turn':
      return `At the roundabout, take exit ${m.exit ?? ''} onto ${road}`.replace('  ', ' ');
    case 'exit roundabout':
    case 'exit rotary':
      return `Exit the roundabout onto ${road}`;
    case 'fork':
      return `Keep ${mod || 'ahead'} at the fork onto ${road}`;
    case 'merge':
      return `Merge ${mod} onto ${road}`.replace('  ', ' ');
    case 'on ramp':
      return `Take the ramp ${mod} onto ${road}`.replace('  ', ' ');
    case 'off ramp':
      return `Take the exit ${mod} onto ${road}`.replace('  ', ' ');
    case 'continue':
    case 'new name':
      return `Continue onto ${road}`;
    default:
      return `${turn} onto ${road}`;
  }
}

export function formatDistance(m) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

export function formatDuration(s) {
  const min = Math.round(s / 60);
  if (min < 60) return `${Math.max(1, min)} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}
