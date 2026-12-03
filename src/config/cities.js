// One entry per city. Adding a city = adding an object here.
// `groundHeight` is an approximate ellipsoid height (metres) of the city's
// ground, used only as a fallback when the 3D tiles can't be sampled yet.
export const cities = [
  {
    id: 'delhi',
    name: 'New Delhi',
    center: { lon: 77.2295, lat: 28.6129 }, // India Gate
    groundHeight: 165,
    start: { range: 1400, pitch: -35, heading: 300 },
    tour: [
      { name: 'India Gate', lon: 77.2295, lat: 28.6129, range: 650 },
      { name: 'Rashtrapati Bhavan', lon: 77.1994, lat: 28.6143, range: 800 },
      { name: 'Connaught Place', lon: 77.2167, lat: 28.6315, range: 900 },
      { name: 'Jama Masjid', lon: 77.2334, lat: 28.6507, range: 550 },
      { name: 'Red Fort', lon: 77.241, lat: 28.6562, range: 900 },
      { name: "Humayun's Tomb", lon: 77.2507, lat: 28.5933, range: 600 },
      { name: 'Lotus Temple', lon: 77.2588, lat: 28.5535, range: 500 },
      { name: 'Qutub Minar', lon: 77.1855, lat: 28.5245, range: 450 },
    ],
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    center: { lon: 72.8347, lat: 18.922 }, // Gateway of India
    groundHeight: -55,
    start: { range: 1500, pitch: -35, heading: 330 },
    tour: [
      { name: 'Gateway of India', lon: 72.8347, lat: 18.922, range: 550 },
      { name: 'Chhatrapati Shivaji Maharaj Terminus', lon: 72.8355, lat: 18.9398, range: 600 },
      { name: 'Wankhede Stadium', lon: 72.8258, lat: 18.9389, range: 650 },
      { name: 'Marine Drive', lon: 72.823, lat: 18.944, range: 1400 },
      { name: 'Haji Ali Dargah', lon: 72.809, lat: 18.9827, range: 600 },
      { name: 'Bandra–Worli Sea Link', lon: 72.8155, lat: 19.03, range: 1800 },
    ],
  },
];

export const defaultCityId = 'delhi';

export function getCity(id) {
  return cities.find((c) => c.id === id) ?? cities[0];
}
