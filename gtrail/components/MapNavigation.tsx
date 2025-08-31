// components/MapNavigation.tsx
import React, { useEffect, useRef, useState } from "react";
import MapView, { Marker, Polyline, LatLng as RNLatLng } from "react-native-maps";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import { EventEmitter } from "fbemitter";

type LatLng = { lat: number; lng: number };

interface MapNavigationProps {
  origin: LatLng | string;
  destination: LatLng | string;
  waypoints?: Array<{ location: LatLng | string }>;
  onStepChanged?: (stepIndex: number, step: any) => void;
  onRerouteRequested?: (currentLocation: LatLng) => void;
  proximityMeters?: number;
  voiceEnabled?: boolean;
  googleApiKey: string; // Required for Directions API
}

const emitter = new EventEmitter();

const MapNavigation: React.FC<MapNavigationProps> = ({
  origin,
  destination,
  waypoints = [],
  onStepChanged = () => {},
  onRerouteRequested = () => {},
  proximityMeters = 100,
  voiceEnabled = true,
  googleApiKey,
}) => {
  const [route, setRoute] = useState<any>(null);
  const [remainingPath, setRemainingPath] = useState<RNLatLng[]>([]);
  const [traveledPath, setTraveledPath] = useState<RNLatLng[]>([]);
  const stepIndexRef = useRef<number>(0);
  const rerouteThrottleRef = useRef<NodeJS.Timeout | null>(null);
  const locationWatcherRef = useRef<Location.LocationSubscription | null>(null);

  // Convert string addresses into LatLng with Geocoding API
  async function geocodeIfNeeded(input: LatLng | string): Promise<LatLng> {
    if (typeof input !== "string") return input;
    const res = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        input
      )}&key=${googleApiKey}`
    );
    const data = await res.json();
    if (data.results?.[0]) {
      const loc = data.results[0].geometry.location;
      return { lat: loc.lat, lng: loc.lng };
    }
    throw new Error("Failed to geocode address: " + input);
  }

  // Fetch directions route
  async function requestRoute() {
    try {
      const o = await geocodeIfNeeded(origin);
      const d = await geocodeIfNeeded(destination);

      const wp = waypoints.map((w) =>
        typeof w.location === "string" ? `via:${w.location}` : `${w.location.lat},${w.location.lng}`
      );

      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${o.lat},${o.lng}&destination=${d.lat},${d.lng}&waypoints=${wp.join(
        "|"
      )}&mode=driving&key=${googleApiKey}`;

      const res = await fetch(url);
      const data = await res.json();
      if (data.routes?.[0]) {
        const r = data.routes[0];
        setRoute(r);

        const coords = decodePolyline(r.overview_polyline.points);
        setRemainingPath(coords);
        setTraveledPath([]);

        if (r.legs[0]?.steps?.length) {
          stepIndexRef.current = 0;
          onStepChanged(0, r.legs[0].steps[0]);
          if (voiceEnabled) speak(stripHtml(r.legs[0].steps[0].html_instructions));
        }

        startPositionWatcher(r, coords);
      }
    } catch (err) {
      console.error("Directions request failed:", err);
    }
  }

  function speak(text: string) {
    if (!voiceEnabled) return;
    Speech.stop();
    Speech.speak(text);
  }

  function stripHtml(html: string) {
    return html.replace(/<[^>]*>?/gm, "");
  }

  // Decode polyline from Directions API
  function decodePolyline(encoded: string): RNLatLng[] {
    let points: RNLatLng[] = [];
    let index = 0,
      lat = 0,
      lng = 0;

    while (index < encoded.length) {
      let b,
        shift = 0,
        result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      let dlat = result & 1 ? ~(result >> 1) : result >> 1;
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      let dlng = result & 1 ? ~(result >> 1) : result >> 1;
      lng += dlng;

      points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
    }
    return points;
  }

  function haversine(a: RNLatLng, b: RNLatLng) {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const lat1 = toRad(a.latitude);
    const lat2 = toRad(b.latitude);
    const x =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
  }

  async function startPositionWatcher(route: any, routeCoords: RNLatLng[]) {
    if (locationWatcherRef.current) {
      locationWatcherRef.current.remove();
    }

    locationWatcherRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 2 },
      (pos) => {
        const latlng = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        checkProgress(latlng, route, routeCoords);
      }
    );
  }

  function checkProgress(currentLatLng: RNLatLng, route: any, routeCoords: RNLatLng[]) {
    // Update traveled path
    let closestIdx = findClosestPointIndex(currentLatLng, routeCoords);
    const newTraveled = routeCoords.slice(0, closestIdx + 1);
    setTraveledPath(newTraveled);

    const leg = route.legs[0];
    if (!leg) return;

    const steps = leg.steps;
    let closestStepIdx = findClosestStepIndex(currentLatLng, steps);
    if (closestStepIdx !== -1 && closestStepIdx !== stepIndexRef.current) {
      stepIndexRef.current = closestStepIdx;
      const step = steps[closestStepIdx];
      onStepChanged(closestStepIdx, step);
      if (voiceEnabled) speak(stripHtml(step.html_instructions));
    }

    // Destination proximity check
    const dest = leg.end_location;
    const destLatLng = { latitude: dest.lat, longitude: dest.lng };
    const distToDest = haversine(currentLatLng, destLatLng);
    if (distToDest <= proximityMeters) {
      emitter.emit("gremind:proximity", { distance: Math.round(distToDest) });
    }

    // Reroute if too far from current step
    const step = steps[closestStepIdx];
    const stepEnd = { latitude: step.end_location.lat, longitude: step.end_location.lng };
    const distToStepEnd = haversine(currentLatLng, stepEnd);
   const rerouteThrottleRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

if (!rerouteThrottleRef.current) {
  rerouteThrottleRef.current = setTimeout(() => {
    rerouteThrottleRef.current = null;
  }, 8000);
}

  }

  function findClosestPointIndex(current: RNLatLng, coords: RNLatLng[]) {
    let minDist = Infinity,
      idx = 0;
    coords.forEach((c, i) => {
      const d = haversine(current, c);
      if (d < minDist) {
        minDist = d;
        idx = i;
      }
    });
    return idx;
  }

  function findClosestStepIndex(current: RNLatLng, steps: any[]) {
    let minDist = Infinity,
      idx = -1;
    steps.forEach((s, i) => {
      const stepEnd = { latitude: s.end_location.lat, longitude: s.end_location.lng };
      const d = haversine(current, stepEnd);
      if (d < minDist) {
        minDist = d;
        idx = i;
      }
    });
    return idx;
  }

  useEffect(() => {
    requestRoute();
    return () => {
      if (locationWatcherRef.current) locationWatcherRef.current.remove();
    };
  }, [origin, destination, JSON.stringify(waypoints)]);

  return (
    <MapView
      style={{ flex: 1 }}
      initialRegion={{
        latitude: typeof origin === "string" ? 0 : origin.lat,
        longitude: typeof origin === "string" ? 0 : origin.lng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      }}
    >
      {remainingPath.length > 0 && (
        <Polyline coordinates={remainingPath} strokeColor="#808080" strokeWidth={6} />
      )}
      {traveledPath.length > 0 && (
        <Polyline coordinates={traveledPath} strokeColor="blue" strokeWidth={6} />
      )}
    </MapView>
  );
};

export default MapNavigation;
