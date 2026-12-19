/**
 * Feature: Interactive Leaflet OpenStreetMap Component for Check a Plot
 *
 * This dedicated map component renders a real interactive OpenStreetMap map powered by
 * `leaflet` and `react-leaflet` with zero API keys required:
 * - Tiles: OpenStreetMap (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) with
 *   required attribution `© OpenStreetMap contributors` and Stitch muted warm-paper filter.
 * - Default view: Centered on India (`lat 22.5, lng 79.0`, `zoom 5`) before any location
 *   or address is selected.
 * - Address Search (on submit only): Moves smoothly to geocoded India coordinates at
 *   `zoom 16` and drops a Deep Olive (`#3E4A3D`) pin surrounded by a 60m soft Sage
 *   (`#9AA68E`) radius circle.
 * - Browser Geolocation ("Use my location"): Moves smoothly to the user's live GPS
 *   coordinates at `zoom 17` and drops the same pin and 60m circle.
 * - Displays coordinates in calm small grey text directly beneath the rounded-24px map card.
 *
 * Use Cases:
 * 1. On-Site Plot Visit: Buyer taps "Use my location" to inspect the exact 60m parcel zone.
 * 2. Remote Village / Khasra Lookup: Buyer submits a locality or village address to inspect
 *    its position on OpenStreetMap alongside the AI-grounded Plot Risk Report.
 */

import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import { APP_CONFIG } from '../config/appConfig';
import { logFunctionCall } from '../utils/logger';

export interface PlotMapPin {
  latitude: number;
  longitude: number;
  zoom: number;
  label?: string;
}

interface PlotLeafletMapProps {
  /** Active geocoded or GPS pin to display on the map (null shows default India overview). */
  pin: PlotMapPin | null;
  /** Optional accessible caption describing the currently displayed location. */
  fallbackCaption?: string;
}

/**
 * Creates a crisp custom Deep Olive (#3E4A3D) Leaflet SVG DivIcon so markers render
 * cleanly without relying on external default Leaflet marker PNG paths.
 *
 * @returns Configured Leaflet DivIcon instance.
 */
function createOlivePinIcon(): L.DivIcon {
  const html = `
    <div style="
      width: 34px;
      height: 34px;
      border-radius: 9999px;
      background: ${APP_CONFIG.map.pinColor};
      border: 3px solid #FFFFFF;
      box-shadow: 0 8px 20px rgba(43, 47, 42, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="
        width: 8px;
        height: 8px;
        border-radius: 9999px;
        background: #E9F5DA;
      "></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'saathi-olive-pin-icon',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

/**
 * Synchronizes the Leaflet map viewport smoothly whenever pin coordinates or zoom change.
 *
 * @param props - Target pin coordinates and zoom level.
 * @returns Null controller element mounted inside MapContainer.
 */
function MapViewportController({ pin }: { pin: PlotMapPin | null }) {
  const map = useMap();

  useEffect(() => {
    if (pin) {
      logFunctionCall('PlotLeafletMap.flyToPin', {
        lat: Number(pin.latitude.toFixed(5)),
        lng: Number(pin.longitude.toFixed(5)),
        zoom: pin.zoom,
      });
      map.setView([pin.latitude, pin.longitude], pin.zoom, { animate: true });
    } else {
      map.setView(
        [APP_CONFIG.map.defaultCenter[0], APP_CONFIG.map.defaultCenter[1]],
        APP_CONFIG.map.defaultZoom,
        { animate: true }
      );
    }
  }, [map, pin]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [map]);

  return null;
}

/**
 * Renders the interactive Leaflet OpenStreetMap card with muted architectural tiles,
 * Deep Olive pin, 60-meter Sage circle, and coordinate readout underneath.
 *
 * @param props - Active map pin state and optional fallback label.
 * @returns Styled Stitch map card with coordinate footer.
 */
export function PlotLeafletMap({ pin, fallbackCaption }: PlotLeafletMapProps) {
  const olivePinIcon = useMemo(() => createOlivePinIcon(), []);

  const initialCenter: [number, number] = pin
    ? [pin.latitude, pin.longitude]
    : [APP_CONFIG.map.defaultCenter[0], APP_CONFIG.map.defaultCenter[1]];

  const initialZoom = pin ? pin.zoom : APP_CONFIG.map.defaultZoom;

  return (
    <div className="saathi-card overflow-hidden p-3">
      <div className="relative h-[220px] w-full overflow-hidden rounded-[18px] bg-[#ECEAE2] desktop:h-[520px]">
        <MapContainer
          center={initialCenter}
          zoom={initialZoom}
          scrollWheelZoom={false}
          className="saathi-leaflet-container h-full w-full"
        >
          <TileLayer
            url={APP_CONFIG.map.tileUrl}
            attribution={APP_CONFIG.map.attribution}
          />
          <MapViewportController pin={pin} />
          {pin && (
            <>
              <Circle
                center={[pin.latitude, pin.longitude]}
                radius={APP_CONFIG.map.circleRadiusMeters}
                pathOptions={{
                  color: APP_CONFIG.map.circleColor,
                  fillColor: APP_CONFIG.map.circleColor,
                  fillOpacity: 0.28,
                  weight: 2,
                }}
              />
              <Marker
                position={[pin.latitude, pin.longitude]}
                icon={olivePinIcon}
              />
            </>
          )}
        </MapContainer>
      </div>

      {/* Small grey coordinates readout under the map */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1.5 text-[0.75rem] leading-[1.4] text-[#7A7D76]">
        <span className="saathi-wrap-anywhere min-w-0 font-mono tabular-nums">
          {pin
            ? `${pin.latitude.toFixed(5)}° N, ${pin.longitude.toFixed(5)}° E`
            : `${APP_CONFIG.map.defaultCenter[0].toFixed(4)}° N, ${APP_CONFIG.map.defaultCenter[1].toFixed(4)}° E`}
        </span>
        {(pin?.label || fallbackCaption) && (
          <span className="saathi-wrap-anywhere min-w-0 text-right text-[#5E5F5B]">
            {pin?.label || fallbackCaption}
          </span>
        )}
      </div>
    </div>
  );
}
