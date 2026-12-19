/**
 * Feature: Nominatim India Address Geocoder for Check a Plot
 *
 * Performs on-submit-only geocoding against OpenStreetMap's public Nominatim search API
 * (`https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=1&q=<address>`)
 * with no API key required. Used exclusively when a user submits an address, village,
 * locality, or khasra area on Check a Plot so the Leaflet map flies smoothly to the matched
 * coordinates at zoom 16 and drops a pin.
 *
 * Use Cases:
 * 1. Remote Village / Locality Lookup: Resolves an Indian locality string into latitude,
 *    longitude, and a display label on form submission.
 * 2. Graceful Offline/Miss Handling: Returns null without blocking the AI Plot Risk Report
 *    if Nominatim finds no coordinate match or times out.
 */

import { APP_CONFIG } from '../config/appConfig';
import { logFunctionCall } from './logger';

export interface GeocodedIndiaLocation {
  latitude: number;
  longitude: number;
  displayName: string;
}

/**
 * Queries OpenStreetMap Nominatim restricted to India (`countrycodes=in`, `limit=1`)
 * for a single coordinate match on form submission.
 *
 * @param address - User-entered village, colony, locality, or address in India.
 * @returns Resolved latitude, longitude, and display name, or null if not found.
 */
export async function geocodeIndiaAddress(
  address: string
): Promise<GeocodedIndiaLocation | null> {
  const trimmed = address.trim();
  logFunctionCall('geocodeIndiaAddress', { queryLength: trimmed.length });
  if (!trimmed) {
    return null;
  }

  const url = `${APP_CONFIG.map.nominatimSearchUrl}?format=json&countrycodes=in&limit=1&q=${encodeURIComponent(trimmed)}`;

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      return null;
    }

    const results = (await response.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
    }>;

    const first = Array.isArray(results) ? results[0] : undefined;
    if (!first || !first.lat || !first.lon) {
      return null;
    }

    const latitude = Number.parseFloat(first.lat);
    const longitude = Number.parseFloat(first.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    return {
      latitude,
      longitude,
      displayName: first.display_name || trimmed,
    };
  } catch {
    return null;
  }
}
