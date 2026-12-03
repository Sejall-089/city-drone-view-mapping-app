# SkyView: 3D drone-view city map

A web map with a drone's-eye view of real cities: photorealistic 3D buildings,
place search, directions drawn over the 3D city, drone flyovers, "locate me" and
a 2D/3D switch. It starts with **New Delhi** and **Mumbai**, and works anywhere in the world.

## 1. Get your free Cesium ion token (2 minutes)

1. Sign up at https://cesium.com/ion/signup (free Community plan, no card).
2. Open **Access Tokens** and copy the **Default** token.
3. In this folder, copy `.env.example` to `.env` and paste the token:

```
VITE_CESIUM_ION_TOKEN=eyJhbGciOi...
```

Without a token the app still runs, as a flat street map with search and directions.

## 2. Run it

Needs Node.js 20+.

```bash
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173). Add `?city=mumbai` to start in Mumbai.

`npm run build` creates a static site in `dist/` that you can host anywhere (Netlify, Vercel, GitHub Pages…).

## Controls

| | Desktop | Phone |
|---|---|---|
| Move | drag | one finger |
| Zoom | scroll wheel | pinch |
| Tilt / rotate | right-drag, middle-drag or Ctrl+drag | two-finger drag / twist |
| Drop a pin | right-click | long-press |
| Compass | click = north up, double-click = look straight down | same |

Any click or touch on the map stops a flyover or route preview.

## Project layout

```
src/
  config/cities.js        cities, start views and flyover tour stops (add cities here)
  services/tiles.js       3D tiles + imagery (Cesium ion / Google)
  services/geocoder.js    place search (Google via ion, or free Photon/OSM fallback)
  services/routing.js     directions (free FOSSGIS OSRM servers)
  features/search.js      search, info card, dropped pins
  features/directions.js  A→B routes, steps, drone route preview
  features/flyover.js     orbit + city tour
  features/locate.js      GPS blue dot
  features/viewmode.js    2D/3D toggle, map style, compass
  camera.js, animations.js  shared camera helpers
```

### Adding a city
Add an entry to `src/config/cities.js` with its centre, a start view and tour stops.

## Free-tier limits, and moving to production

This setup is for personal and non-commercial use:
- **Cesium ion Community** is free for non-commercial use, with monthly usage limits.
- **Photon** (search fallback) and **routing.openstreetmap.de** are free community
  servers with fair-use limits. Don't send heavy traffic to them.

Before launching to real users:
1. 3D tiles: a paid Cesium ion plan, or your own Google Maps key (`VITE_GOOGLE_MAPS_API_KEY`)
   with the Map Tiles API enabled. Restrict the key to your domain and set billing caps.
2. Routing: host OSRM/Valhalla/GraphHopper, or use a paid API. Change `BASE` in `services/routing.js`.
3. Put keys behind a small backend or proxy, and add monitoring and a privacy note for location use.
4. Keep the on-screen data credits visible; Google and OpenStreetMap require them.
