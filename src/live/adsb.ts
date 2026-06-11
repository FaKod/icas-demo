// Live ADS-B feed adapter (community feed airplanes.live).
//
// This feed is free, needs no API key, sends `Access-Control-Allow-Origin: *`
// (so it works from the browser in dev AND production with no proxy — verified;
// adsb.lol/adsb.fi do NOT currently send CORS headers), and already reports
// knots / feet / degrees — the same units the domain core uses, so no
// conversion is needed here.
// API shape (readsb): GET /v2/point/{lat}/{lon}/{radiusNm} -> { ac: [...] }
// where each row has: hex, flight, lat, lon, alt_baro ("ground"|ft), gs (kt),
// track (deg true).

/** Search centre + radius (nm) for the live query — Frankfurt (EDDF). */
export const FRANKFURT = { lat: 50.03, lon: 8.57, distNm: 100 };

/** One parsed live aircraft, already in domain units (kt / ft / deg). */
export interface LiveState {
  hex: string;
  callsign: string;
  lat: number;
  lon: number;
  altitudeFt: number;
  groundSpeedKt: number;
  trackDeg: number;
}

/** Raw readsb row — only the fields we read are typed. */
interface RawAircraft {
  hex?: string;
  flight?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  track?: number;
}

/**
 * Pure parser over the feed's `ac` array. Drops aircraft on the ground and
 * rows missing position or track. Exported for unit testing.
 */
export function parseAircraftRows(ac: RawAircraft[]): LiveState[] {
  const out: LiveState[] = [];
  for (const r of ac) {
    if (r == null) continue;
    if (r.alt_baro === 'ground') continue;
    if (
      typeof r.lat !== 'number' ||
      typeof r.lon !== 'number' ||
      typeof r.track !== 'number'
    ) {
      continue;
    }
    const altitudeFt =
      typeof r.alt_baro === 'number'
        ? r.alt_baro
        : typeof r.alt_geom === 'number'
          ? r.alt_geom
          : 0;
    out.push({
      hex: r.hex ?? 'unknown',
      callsign: r.flight?.trim() || r.hex || 'unknown',
      lat: r.lat,
      lon: r.lon,
      altitudeFt,
      groundSpeedKt: typeof r.gs === 'number' ? r.gs : 0,
      trackDeg: r.track,
    });
  }
  return out;
}

/**
 * Fetches and parses live states around `center`. Throws on network / non-OK
 * responses so the caller can surface an error state. `baseUrl` is the seam to
 * swap feeds.
 */
export async function fetchLiveStates(
  center = FRANKFURT,
  baseUrl = 'https://api.airplanes.live',
  signal?: AbortSignal,
): Promise<LiveState[]> {
  const url = `${baseUrl}/v2/point/${center.lat}/${center.lon}/${center.distNm}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`ADS-B feed HTTP ${res.status}`);
  }
  const data = (await res.json()) as { ac?: RawAircraft[] };
  return parseAircraftRows(data.ac ?? []);
}
