// app/map/page.tsx
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Dimensions,
  Alert,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, Camera } from 'react-native-maps';
import * as Location from 'expo-location';
import { getDirections, DirectionsResult } from '../../lib/google-maps';
import { ArrowLeft, LocateFixed, RotateCw } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button } from 'react-native-paper';
import ProfileMenu from '../../components/ProfileMenu';
import { useAuth } from '../../contexts/auth-context';

const { width: SCREEN_W } = Dimensions.get('window');

type ParamTypes = {
  origin?: string;
  destination?: string;
  waypoints?: string | string[];
};

const FOLLOW_DISTANCE_THRESHOLD_METERS = 30; // when user moves more than this from map center, recenter UI appears
const DEVIATION_THRESHOLD_METERS = 60; // if user deviates more than this from route polyline, trigger reroute

function latLngFromString(s: string | undefined) {
  if (!s) return null;
  const parts = s.split(',').map(Number);
  if (parts.length < 2 || parts.some(Number.isNaN)) return null;
  return { latitude: parts[0], longitude: parts[1] };
}

export default function MapPage() {
  const params = useLocalSearchParams<ParamTypes>();
  const router = useRouter();
  const { user } = useAuth();

  // route params (if provided)
  const [origin, setOrigin] = useState<string | null>(() => (params.origin as string) || null);
  const [destination, setDestination] = useState<string | null>(() => (params.destination as string) || null);
  const [waypoints, setWaypoints] = useState<string[]>(() => {
    const wp = params.waypoints;
    if (!wp) return [];
    return Array.isArray(wp) ? (wp as string[]) : [wp as string];
  });

  const mapRef = useRef<MapView | null>(null);
  const [userLoc, setUserLoc] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [directions, setDirections] = useState<DirectionsResult | null>(null);
  const [isFollowing, setIsFollowing] = useState(true);
  const [isRerouting, setIsRerouting] = useState(false);
  const watchRef = useRef<any>(null);

  // Load directions when origin/destination/waypoints change
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!origin || !destination) {
        // if no explicit origin/destination, we will rely on user location
        setDirections(null);
        return;
      }

      try {
        const res = await getDirections(origin, destination, waypoints.length ? waypoints : undefined);
        if (!mounted) return;
        if (res) {
          setDirections(res);
          // fit to route
          if (mapRef.current && res.polyline && res.polyline.length) {
            try {
              mapRef.current.fitToCoordinates(res.polyline, {
                edgePadding: { top: 100, right: 100, bottom: 220, left: 100 },
                animated: true,
              });
            } catch (e) {
              // ignore platform errors
            }
          }
        } else {
          setDirections(null);
        }
      } catch (e) {
        console.error('getDirections failed', e);
        setDirections(null);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [origin, destination, JSON.stringify(waypoints)]);

  // Request location permission and start watching location
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Location Permission', 'Please allow location permission for navigation.');
          setLoadingLocation(false);
          return;
        }
      } catch (e) {
        console.warn('location permission error', e);
        setLoadingLocation(false);
        return;
      }

      try {
        const last = await Location.getLastKnownPositionAsync();
        if (last) {
          setUserLoc({ latitude: last.coords.latitude, longitude: last.coords.longitude });
        }

        // watch position
        watchRef.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Highest, distanceInterval: 5, timeInterval: 2000 },
          (pos) => {
            if (!mounted) return;
            const newPos = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
            setUserLoc(newPos);

            // animate camera when following
            if (isFollowing && mapRef.current) {
              const cam: Camera = {
                center: { latitude: newPos.latitude, longitude: newPos.longitude },
                pitch: 0,
                heading: pos.coords.heading || 0,
                altitude: 1000,
                zoom: 16,
              };
              try {
                mapRef.current.animateCamera(cam, { duration: 500 });
              } catch (e) {
                // some platforms may not support animateCamera
              }
            }

            // detect deviation from route (if route exists)
            if (directions && directions.polyline && directions.polyline.length) {
              const closestDist = getClosestDistanceToPolyline(newPos, directions.polyline);
              if (closestDist > DEVIATION_THRESHOLD_METERS && !isRerouting) {
                setIsRerouting(true);
                handleAutoReroute(newPos).finally(() => setIsRerouting(false));
              }
            }
          }
        );
      } catch (e) {
        console.warn('watchPositionAsync failed', e);
      } finally {
        setLoadingLocation(false);
      }
    })();

    return () => {
      mounted = false;
      if (watchRef.current) {
        try {
          watchRef.current.remove && watchRef.current.remove();
        } catch (e) {}
      }
    };
  }, [isFollowing, directions]);

  // Haversine meters
  function haversineMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
    const R = 6371000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const lat1 = toRad(a.latitude);
    const lat2 = toRad(b.latitude);
    const sin1 = Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(sin1), Math.sqrt(1 - sin1));
    return R * c;
  }

  // get closest distance from point to polyline (meters)
  function getClosestDistanceToPolyline(point: { latitude: number; longitude: number }, poly: { latitude: number; longitude: number }[]) {
    let min = Infinity;
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      const dist = distancePointToSegment(point, a, b);
      if (dist < min) min = dist;
    }
    return min;
  }

  // point to segment distance in meters (approx projection)
  function distancePointToSegment(p: any, v: any, w: any) {
    // Project in lat/lon space (approximate, fine for short distances)
    const A = { x: p.latitude, y: p.longitude };
    const B = { x: v.latitude, y: v.longitude };
    const C = { x: w.latitude, y: w.longitude };
    const AB = { x: C.x - B.x, y: C.y - B.y };
    const denom = AB.x * AB.x + AB.y * AB.y || 1;
    const t = ((A.x - B.x) * AB.x + (A.y - B.y) * AB.y) / denom;
    const tClamped = Math.max(0, Math.min(1, t));
    const proj = { latitude: B.x + AB.x * tClamped, longitude: B.y + AB.y * tClamped };
    return haversineMeters(p, { latitude: proj.latitude, longitude: proj.longitude });
  }

  // Auto reroute: prefer Google Directions; fallback to your Next.js AI endpoint
  const handleAutoReroute = useCallback(
    async (currentLocation: { latitude: number; longitude: number }) => {
      if (!destination) return;
      try {
        const originStr = `${currentLocation.latitude},${currentLocation.longitude}`;
        const googleRes = await getDirections(originStr, destination, waypoints.length ? waypoints : undefined);
        if (googleRes) {
          setDirections(googleRes);
          if (mapRef.current && googleRes.polyline.length) {
            try {
              mapRef.current.fitToCoordinates(googleRes.polyline, {
                edgePadding: { top: 100, right: 100, bottom: 220, left: 100 },
                animated: true,
              });
            } catch (e) {}
          }
          return;
        }

        // fallback to AI endpoint if directions fail
        const activeTaskTitle = (await AsyncStorage.getItem('gremind_active_task_title')) || 'current task';
        const res = await fetch('http://localhost:3000/api/find-next-location-and-route', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskTitle: activeTaskTitle,
            userLocation: originStr,
            locationToExclude: destination,
            remainingDestinations: waypoints,
          }),
        });
        if (!res.ok) return;
        const json = await res.json();
        if (json?.data?.newDestination) {
          setDestination(json.data.newDestination);
          setWaypoints((json.data.newWaypoints || []).map((w: string) => w));
        }
      } catch (e) {
        console.error('auto reroute error', e);
      } finally {
        setIsRerouting(false);
      }
    },
    [destination, waypoints]
  );

  const recenter = () => {
    if (!userLoc || !mapRef.current) return;
    setIsFollowing(true);
    try {
      mapRef.current.animateCamera({ center: userLoc, zoom: 16 }, { duration: 300 });
    } catch (e) {}
  };

  const renderStepsOverlay = () => {
    if (!directions) return null;
    return (
      <View
        style={{
          position: 'absolute',
          bottom: 16,
          left: 12,
          right: 12,
          backgroundColor: 'rgba(255,255,255,0.98)',
          borderRadius: 12,
          padding: 10,
          maxHeight: 220,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ fontWeight: '700' }}>{directions.summary || 'Route'}</Text>
          <Text>
            {directions.totalDistance} • {directions.totalDuration}
          </Text>
        </View>

        <FlatList
          data={directions.steps}
          keyExtractor={(_, i) => `${i}`}
          renderItem={({ item, index }) => (
            <View style={{ paddingVertical: 6, borderBottomWidth: index === directions.steps.length - 1 ? 0 : 0.4, borderBottomColor: '#ddd' }}>
              <Text style={{ fontSize: 13 }}>{item.instruction}</Text>
              <Text style={{ fontSize: 12, color: '#666' }}>{item.distanceText} • {item.durationText}</Text>
            </View>
          )}
        />
      </View>
    );
  };

  if (loadingLocation) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
        <Text style={{ marginTop: 8 }}>Getting location...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      {/* Top-right Profile */}
      <View style={{ position: 'absolute', right: 12, top: 12, zIndex: 1000 }}>
        <ProfileMenu />
      </View>

      <MapView
        ref={(r) => {
          mapRef.current = r;
        }}
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        showsUserLocation
        followsUserLocation={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        {userLoc && <Marker coordinate={userLoc} title="You" />}

        {origin &&
          (() => {
            const o = latLngFromString(origin);
            if (!o) return null;
            return <Marker coordinate={o} title="Origin" pinColor="green" />;
          })()}

        {destination &&
          (() => {
            const d = latLngFromString(destination);
            if (!d) return null;
            return <Marker coordinate={d} title="Destination" pinColor="red" />;
          })()}

        {waypoints.map((w, i) => {
          const p = latLngFromString(w);
          if (!p) return null;
          return <Marker key={`wp-${i}`} coordinate={p} title={`Stop ${i + 1}`} pinColor="orange" />;
        })}

        {directions && directions.polyline && directions.polyline.length > 0 && (
          <Polyline coordinates={directions.polyline} strokeWidth={4} />
        )}
      </MapView>

      {/* Back button */}
      <View style={{ position: 'absolute', top: 16, left: 12 }}>
        <Button mode="contained" compact onPress={() => router.back()} icon={() => <ArrowLeft size={18} color="white" />}>
          Back
        </Button>
      </View>

      {/* Floating controls */}
      <View style={{ position: 'absolute', right: 12, top: 120, gap: 8 }}>
        <TouchableOpacity
          onPress={() => {
            setIsFollowing((prev) => !prev);
            recenter();
          }}
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            backgroundColor: 'white',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
            shadowColor: '#000',
            shadowOpacity: 0.1,
          }}
        >
          <LocateFixed size={20} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleAutoReroute(userLoc!)}
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            backgroundColor: isRerouting ? '#ffd' : 'white',
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.1,
          }}
        >
          <RotateCw size={20} />
        </TouchableOpacity>
      </View>

      {/* Steps overlay */}
      {renderStepsOverlay()}

      {/* small loader when rerouting */}
      {isRerouting && (
        <View style={{ position: 'absolute', top: 80, left: 12, right: 12, alignItems: 'center' }}>
          <ActivityIndicator size="small" />
          <Text style={{ fontSize: 12 }}>Re-optimizing route...</Text>
        </View>
      )}
    </SafeAreaView>
  );
}
