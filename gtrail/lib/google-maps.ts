// lib/google-maps.ts
import { Platform } from 'react-native';

/**
 * Replace process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY with your preferred env solution.
 * In Expo dev mode you can add EXPO_PUBLIC_GOOGLE_MAPS_API_KEY in the .env or app.config.
 */
const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '';

export type DirectionsResult = {
  polyline: { latitude: number; longitude: number }[];
  steps: { distanceText: string; durationText: string; instruction: string; polyline: { latitude: number; longitude: number }[] }[];
  bounds?: { northeast: [number, number]; southwest: [number, number] };
  summary?: string;
  totalDistance?: string;
  totalDuration?: string;
};

function decodePolyline(encoded: string) {
  // standard polyline decode
  let index = 0, len = encoded.length;
  const path: { latitude: number; longitude: number }[] = [];
  let lat = 0, lng = 0;

  while (index < len) {
    let result = 1, shift = 0, b;
    do {
      b = encoded.charCodeAt(index++) - 63 - 1;
      result += b << shift;
      shift += 5;
    } while (b >= 0x1f);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);

    result = 1; shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63 - 1;
      result += b << shift;
      shift += 5;
    } while (b >= 0x1f);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);

    path.push({ latitude: lat * 1e-5, longitude: lng * 1e-5 });
  }
  return path;
}

/**
 * Call Google Directions API. origin/destination are "lat,lng" strings.
 * waypoints optional array of "lat,lng" strings.
 */
export async function getDirections(origin: string, destination: string, waypoints?: string[] | null): Promise<DirectionsResult | null> {
  if (!GOOGLE_MAPS_API_KEY) {
    console.warn('Google Maps API key not set in EXPO_PUBLIC_GOOGLE_MAPS_API_KEY');
    return null;
  }

  const originParam = encodeURIComponent(origin);
  const destParam = encodeURIComponent(destination);

  let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${originParam}&destination=${destParam}&key=${GOOGLE_MAPS_API_KEY}&mode=driving&alternatives=false&units=metric`;

  if (waypoints && waypoints.length) {
    const wp = waypoints.map(w => encodeURIComponent(w)).join('|');
    url += `&waypoints=${wp}`;
  }

  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.error('Directions API error', res.status);
      return null;
    }
    const json = await res.json();
    if (!json.routes || !json.routes.length) return null;

    const route = json.routes[0];

    const overviewPolyline = route.overview_polyline?.points;
    const polyline = overviewPolyline ? decodePolyline(overviewPolyline) : [];

    const steps: DirectionsResult['steps'] = [];
    let totalDistance = 0;
    let totalDuration = 0;

    route.legs.forEach((leg: any) => {
      totalDistance += leg.distance?.value || 0;
      totalDuration += leg.duration?.value || 0;
      leg.steps.forEach((s: any) => {
        const encoded = s.polyline?.points;
        const stepPolyline = encoded ? decodePolyline(encoded) : [];
        steps.push({
          distanceText: s.distance?.text || '',
          durationText: s.duration?.text || '',
          instruction: s.html_instructions ? s.html_instructions.replace(/<[^>]+>/g, '') : '',
          polyline: stepPolyline,
        });
      });
    });

    const bounds = route.bounds ? {
      northeast: [Number(route.bounds.northeast.lat), Number(route.bounds.northeast.lng)] as [number, number],
      southwest: [Number(route.bounds.southwest.lat), Number(route.bounds.southwest.lng)] as [number, number],
    } : undefined;

    return {
      polyline,
      steps,
      bounds,
      summary: route.summary,
      totalDistance: `${Math.round(totalDistance / 1000 * 10) / 10} km`,
      totalDuration: `${Math.round(totalDuration / 60)} min`,
    };
  } catch (e) {
    console.error('getDirections error', e);
    return null;
  }
}
