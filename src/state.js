// Shared app state. Kept deliberately small.
export const state = {
  viewer: null,
  tileset: null, // Google Photorealistic 3D Tiles (null when no token)
  has3D: false,
  mode: '3d', // '3d' (photorealistic) | '2d' (flat map, top-down)
  city: null,
  myLocation: null, // { lon, lat, accuracy }
};
