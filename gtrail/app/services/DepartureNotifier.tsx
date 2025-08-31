// services/DepartureNotifier.tsx
import React, { useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getFirestore, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { showNotification } from '../lib/notifications'; // optional helper you already have

type WatchedTask = {
  id: string;
  title: string;
  store?: string; // "lat,lng"
  storeName?: string;
  radius?: number; // meters
};

export function useDepartureNotifier(tasks: WatchedTask[], userId: string, preferences: { proximityMeters?: number; enableInteractive?: boolean }) {
  // track visited tasks set
  const visitedRef = useRef<Record<string, boolean>>({});
  const watchRef = useRef<any>(null);

  // helper: parse lat,lng
  const parse = (s?: string) => {
    if (!s) return null;
    const parts = s.split(',').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
    return { latitude: parts[0], longitude: parts[1] };
  };

  // Haversine
  const metersBetween = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
    const R = 6371000;
    const toRad = (d: number) => d * Math.PI / 180;
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const lat1 = toRad(a.latitude);
    const lat2 = toRad(b.latitude);

    const sin1 = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(sin1), Math.sqrt(1 - sin1));
    return R * c;
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // create the category for interactive notification actions (required for action buttons)
        if (Platform.OS === 'ios' || Platform.OS === 'android') {
          try {
            await Notifications.setNotificationCategoryAsync('DEPARTURE_CATEGORY', [
              {
                identifier: 'YES_DONE',
                buttonTitle: 'Yes',
                options: { opensAppToForeground: true },
              },
              {
                identifier: 'NOT_YET',
                buttonTitle: 'Not Yet',
                options: { opensAppToForeground: true },
              },
            ]);
          } catch (e) {
            console.warn('setNotificationCategoryAsync not supported on this device/platform', e);
          }
        }
      } catch (e) { /* noop */ }

      const permission = await Notifications.requestPermissionsAsync();
      if (!permission.granted) return;

      // watch position
      try {
        watchRef.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Highest, distanceInterval: 5, timeInterval: 2500 },
          async (pos) => {
            if (!mounted) return;
            const userLoc = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };

            // iterate tasks to detect arrival/departure
            for (const t of tasks) {
              if (!t.store) continue;
              const coord = parse(t.store);
              if (!coord) continue;
              const radius = t.radius ?? preferences.proximityMeters ?? 100;
              const dist = metersBetween(userLoc, coord);

              // arrival
              if (dist <= radius && !visitedRef.current[t.id]) {
                visitedRef.current[t.id] = true;
                // optionally notify arrival
                try {
                  await Notifications.scheduleNotificationAsync({
                    content: {
                      title: `Nearby: ${t.title}`,
                      body: `You're within ${Math.round(dist)}m of ${t.storeName || 'destination'}`,
                      data: { taskId: t.id, action: 'arrival' },
                    },
                    trigger: null,
                  });
                } catch (e) { console.warn('arrival notify failed', e); }
              }

              // departure: previously visited and now outside radius + small hysteresis
              if (visitedRef.current[t.id] && dist > radius + 20) {
                visitedRef.current[t.id] = false;
                // interactive departure notification
                try {
                  await Notifications.scheduleNotificationAsync({
                    content: {
                      title: `Did you complete "${t.title}"?`,
                      body: `You just left ${t.storeName || 'the location'}.`,
                      data: { taskId: t.id, title: t.title },
                      categoryIdentifier: 'DEPARTURE_CATEGORY',
                    },
                    trigger: null,
                  });
                } catch (e) {
                  console.warn('departure notify failed', e);
                  // graceful fallback: show simple notification
                  await showNotification(`Did you complete "${t.title}"?`, `You left ${t.storeName || 'the location'}`);
                }
              }
            }
          }
        );
      } catch (e) {
        console.warn('Location.watchPositionAsync failed', e);
      }
    })();

    return () => {
      mounted = false;
      if (watchRef.current) {
        try {
          watchRef.current.remove && watchRef.current.remove();
          // or watchRef.current.cancel
        } catch (e) {}
      }
    };
  }, [JSON.stringify(tasks), preferences.proximityMeters]);

  // Handle notification responses (when user taps action buttons)
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      try {
        const { notification, actionIdentifier } = response;
        const taskId = (notification.request.content.data as any)?.taskId;
        if (!taskId) return;

        if (actionIdentifier === 'YES_DONE' || actionIdentifier === 'action:YES_DONE') {
          // mark task completed in Firestore
          try {
            await updateDoc(doc(db, 'tasks', taskId), {
              status: 'completed',
              completedAt: new Date(),
            } as any);
          } catch (e) {
            console.warn('Failed to mark task completed', e);
          }
        } else if (actionIdentifier === 'NOT_YET' || actionIdentifier === 'action:NOT_YET') {
          // call AI to find alternate location and update task
          try {
            // call local AI endpoint - you said it's at localhost:3000
            const res = await fetch('http://localhost:3000/api/find-next-location-and-route', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                taskId,
                userLocation: response.notification.request.content.data?.userLocation || null,
                locationToExclude: null,
                remainingDestinations: [],
              }),
            });
            const json = await res.json();
            if (json?.data?.newDestination) {
              const { newDestination, newWaypoints, newLocationName } = json.data;
              await updateDoc(doc(db, 'tasks', taskId), {
                store: newDestination,
                storeName: newLocationName || undefined,
                // keep task status pending/today etc
              } as any);
            } else {
              // fallback: do nothing
            }
          } catch (e) {
            console.warn('AI reroute call failed', e);
          }
        } else {
          // tapped the notification itself (no action)
        }
      } catch (e) { console.warn('notification response handler error', e); }
    });

    return () => subscription.remove();
  }, []);
}
