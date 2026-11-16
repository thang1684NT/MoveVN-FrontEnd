export const CARTO_BASEMAP_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
export const CARTO_BASEMAP_SUBDOMAINS = "abcd";
export const CARTO_BASEMAP_MAX_ZOOM = 20;

const cartoBasemapApiKey = import.meta.env.VITE_CARTO_BASEMAP_API_KEY?.trim() ?? "";

export const CARTO_VOYAGER_TILE_URL = `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoBasemapApiKey)}`;
export const CARTO_POSITRON_TILE_URL = `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoBasemapApiKey)}`;
export const CARTO_DARK_TILE_URL = `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoBasemapApiKey)}`;
