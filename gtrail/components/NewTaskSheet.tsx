// components/NewTaskSheet.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import MapView, { Marker, MapPressEvent, Region } from "react-native-maps";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Task } from "../lib/types";

/**
 * Production-ready NewTaskSheet for Expo
 *
 * Notes:
 * - Uses Expo-friendly API base auto-detection for device vs simulator/emulator.
 * - Uses time-interval notification trigger (relative seconds) for widest compatibility with expo-notifications typings.
 * - Integrates AI endpoints: /suggest-tasks, /suggest-locations, /find-task-location, /suggest-task-category
 */

// -------------------- Config / Helpers --------------------
function getApiBase(): string {
  // Replace LAN_IP with your dev machine IP if needed (for physical device)
  const LAN_IP = "192.168.0.100"; // <-- change this to your machine IP when testing on device
  const PORT = "3000";

  // Android emulator uses 10.0.2.2
  if (Platform.OS === "android") return `http://10.0.2.2:${PORT}/api`;
  // iOS simulator can use localhost
  if (Platform.OS === "ios") return `http://localhost:${PORT}/api`;
  // Expo Go on device: use LAN IP
  return `http://${LAN_IP}:${PORT}/api`;
}
const API_BASE = getApiBase();

async function apiFetch<T = any>(path: string, options?: RequestInit): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(txt || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

function toLatLngString(lat: number, lng: number) {
  return `${lat},${lng}`;
}
function parseLatLngString(latlng?: string) {
  if (!latlng) return undefined;
  const [latStr, lngStr] = latlng.split(",").map((s) => s.trim());
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  return { lat, lng };
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function isToday(date: Date) {
  return startOfDay(date).getTime() === startOfDay(new Date()).getTime();
}
function isTomorrow(date: Date) {
  const t = new Date();
  t.setDate(t.getDate() + 1);
  return startOfDay(date).getTime() === startOfDay(t).getTime();
}

// -------------------- Notification handler config (once) --------------------
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// -------------------- Component --------------------
type Priority = "low" | "medium" | "high";
type Recurring = "none" | "daily" | "weekly";
type Status = "pending" | "today" | "tomorrow" | "missed" | "completed";

type FirestoreTaskLike = {
  title: string;
  description?: string;
  dueDate: string; // ISO
  store?: string;
  storeName?: string;
  status: Status;
  category: string;
  priority?: Priority;
  recurring?: Exclude<Recurring, "none">;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  initialTask?: Task | null;
  userName?: string | null;
  onSubmitted?: (taskFromServer: any) => void;
  defaultReminderMinutes?: number;
};

const NewTaskSheet: React.FC<Props> = ({
  visible,
  onClose,
  initialTask = null,
  userName,
  onSubmitted,
  defaultReminderMinutes = 10,
}) => {
  // form fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState<Date>(new Date());
  const [hour, setHour] = useState("09");
  const [minute, setMinute] = useState("00");
  const [ampm, setAmpm] = useState<"AM" | "PM">("AM");
  const [priority, setPriority] = useState<Priority>("medium");
  const [recurring, setRecurring] = useState<Recurring>("none");

  // location
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [storeLatLng, setStoreLatLng] = useState<string | undefined>(undefined);
  const [storeName, setStoreName] = useState<string>("");
  const [isMapOpen, setIsMapOpen] = useState(false);
  const mapRegionRef = useRef<Region>({
    latitude: 12.9716,
    longitude: 77.5946,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });
  const [mapMarker, setMapMarker] = useState<{ lat: number; lng: number } | null>(null);

  // suggestions
  const [taskSuggestions, setTaskSuggestions] = useState<string[]>([]);
  const [loadingTaskSugg, setLoadingTaskSugg] = useState(false);
  const [showTaskSugg, setShowTaskSugg] = useState(true);

  const [placeQuery, setPlaceQuery] = useState("");
  const [placeSuggestions, setPlaceSuggestions] = useState<
    { name: string; lat: number; lng: number; description?: string }[]
  >([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [locationInputFocused, setLocationInputFocused] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  // greeting
  const greeting = useMemo(() => {
    if (initialTask) return "Update your task details";
    const firstName = userName?.split(" ")[0];
    return firstName ? `Hey, ${firstName}! What's on your mind today?` : "Add a new task";
  }, [initialTask, userName]);

  // hydrate form when modal opens
  useEffect(() => {
    if (!visible) return;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const pos = await Location.getCurrentPositionAsync({});
          const { latitude, longitude } = pos.coords;
          setCurrentLocation({ lat: latitude, lng: longitude });
          mapRegionRef.current = {
            latitude,
            longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          };
        }
      } catch (err) {
        console.warn("Location init failed", err);
      }
      try {
        const notif = await Notifications.requestPermissionsAsync();
        // ignore if not granted; notifications are best-effort
      } catch {}
    })();

    if (initialTask) {
      setTitle(initialTask.title || "");
      setDescription(initialTask.description || "");
      const d = initialTask.dueDate ? new Date(initialTask.dueDate as any) : new Date();
      setDueDate(d);
      const h12 = d.getHours() % 12 || 12;
      setHour(String(h12).padStart(2, "0"));
      setMinute(String(d.getMinutes()).padStart(2, "0"));
      setAmpm(d.getHours() >= 12 ? "PM" : "AM");
      setStoreLatLng(initialTask.store || undefined);
      setStoreName(initialTask.storeName || "");
      setPriority(initialTask.priority || "medium");
      setRecurring((initialTask.recurring as Recurring) || "none");
    } else {
      const now = new Date();
      setTitle("");
      setDescription("");
      setDueDate(now);
      const h12 = now.getHours() % 12 || 12;
      setHour(String(h12).padStart(2, "0"));
      setMinute("00");
      setAmpm(now.getHours() >= 12 ? "PM" : "AM");
      setStoreLatLng(undefined);
      setStoreName("");
      setPriority("medium");
      setRecurring("none");
    }

    // reset suggestions
    setShowTaskSugg(true);
    setTaskSuggestions([]);
    setPlaceQuery("");
    setPlaceSuggestions([]);
  }, [visible, initialTask]);

  // Debounced task title suggestions (AI endpoint)
  useEffect(() => {
    if (!visible) return;
    const q = title.trim();
    if (q.length < 3 || !showTaskSugg) {
      setTaskSuggestions([]);
      return;
    }
    let alive = true;
    setLoadingTaskSugg(true);
    const t = setTimeout(async () => {
      try {
        const data = await apiFetch<{ success?: boolean; data?: string[] }>("/suggest-tasks", {
          method: "POST",
          body: JSON.stringify({ userInput: q }),
        }).catch(() => ({ data: [] }));
        if (!alive) return;
        setTaskSuggestions(data.data || []);
      } catch {
        if (alive) setTaskSuggestions([]);
      } finally {
        if (alive) setLoadingTaskSugg(false);
      }
    }, 300);

    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [title, showTaskSugg, visible]);

  // Place suggestions (task-aware when focused + autocomplete)
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const run = async () => {
      try {
        // When focused and no typed query, try task-aware suggestions
        if (locationInputFocused && (!placeQuery || placeQuery.trim().length === 0) && title.trim().length >= 3) {
          setLoadingPlaces(true);
          const near = currentLocation ? `${currentLocation.lat},${currentLocation.lng}` : undefined;
          const data = await apiFetch<{ success?: boolean; data?: { name: string; lat: number; lng: number; description?: string }[] }>(
            `/suggest-locations`,
            {
              method: "POST",
              body: JSON.stringify({ userInput: title.trim(), userLocation: near }),
            }
          ).catch(() => ({ data: [] }));
          if (!alive) return;
          setPlaceSuggestions(data.data || []);
          return;
        }

        const q = placeQuery.trim();
        if (q.length === 0) {
          setPlaceSuggestions([]);
          return;
        }

        setLoadingPlaces(true);
        const near = currentLocation ? `${currentLocation.lat},${currentLocation.lng}` : undefined;
        const data2 = await apiFetch<{ success?: boolean; data?: { name: string; lat: number; lng: number; description?: string }[] }>(
          `/places-autocomplete`,
          {
            method: "POST",
            body: JSON.stringify({ userInput: q, userLocation: near }),
          }
        ).catch(() => ({ data: [] }));
        if (!alive) return;
        setPlaceSuggestions(data2.data || []);
      } catch {
        if (alive) setPlaceSuggestions([]);
      } finally {
        if (alive) setLoadingPlaces(false);
      }
    };

    const timer = setTimeout(run, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [placeQuery, title, locationInputFocused, currentLocation, visible]);

  // Combine date + hour/minute/ampm
  const getCombinedDueDate = useCallback(() => {
    const d = new Date(dueDate);
    let h = parseInt(hour, 10);
    if (ampm === "PM" && h < 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    d.setHours(h, parseInt(minute, 10) || 0, 0, 0);
    return d;
  }, [dueDate, hour, minute, ampm]);

  // Map marker initialization when opening map
  useEffect(() => {
    if (!visible) return;
    const p = parseLatLngString(storeLatLng);
    if (p) {
      setMapMarker(p);
      mapRegionRef.current = {
        latitude: p.lat,
        longitude: p.lng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
    } else if (currentLocation) {
      setMapMarker(currentLocation);
      mapRegionRef.current = {
        latitude: currentLocation.lat,
        longitude: currentLocation.lng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, storeLatLng, currentLocation]);

  // Helper to schedule notification (relative seconds)
  async function scheduleReminderForTask(titleText: string, fireAt: Date) {
    try {
      const secondsFromNow = Math.max(1, Math.floor((fireAt.getTime() - Date.now()) / 1000));
      // Use time interval trigger to avoid cross-version typing issues
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Reminder: ${titleText}`,
          body: `Due at ${fireAt.toLocaleTimeString()}`,
        },
        trigger: {
          // @ts-ignore: SchedulableTriggerInputTypes is available at runtime
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: secondsFromNow,
        },
      });
    } catch (err) {
      // Best-effort; don't block save
      console.warn("Failed to schedule notification", err);
    }
  }

  // -------------------- submit handler --------------------
  const handleSubmit = useCallback(async () => {
    if (!title.trim()) {
      Alert.alert("Please add a title");
      return;
    }
    setSubmitting(true);

    try {
      // Resolve location automatically if none selected
      let finalStore = storeLatLng;
      let finalStoreName = storeName;

      if (!finalStore) {
        const near = currentLocation ? `${currentLocation.lat},${currentLocation.lng}` : undefined;
        try {
          const found = await apiFetch<{ success?: boolean; data?: { name?: string; latlon?: string } }>(
            `/find-task-location`,
            {
              method: "POST",
              body: JSON.stringify({ userInput: title.trim(), userLocation: near }),
            }
          ).catch(() => ({ data: null }));
          if (found?.data?.latlon) {
            finalStore = found.data.latlon;
            finalStoreName = found.data.name || "";
          }
        } catch (err) {
          // ignore
        }
      }

      // status intelligently from due date
      const when = getCombinedDueDate();
      let newStatus: Status = "pending";
      if (isToday(when)) newStatus = "today";
      else if (isTomorrow(when)) newStatus = "tomorrow";
      else if (when.getTime() < startOfDay(new Date()).getTime()) newStatus = "missed";

      // AI-based category suggestion
      let category = "Uncategorized";
      try {
        const cat = await apiFetch<{ success?: boolean; data?: { category?: string } }>("/suggest-task-category", {
          method: "POST",
          body: JSON.stringify({ taskTitle: title.trim() }),
        }).catch(() => ({ data: null }));
        if (cat?.data?.category) category = cat.data.category;
      } catch {}

      const payload: FirestoreTaskLike = {
        title: title.trim(),
        description: description.trim() || undefined,
        dueDate: when.toISOString(),
        store: finalStore,
        storeName: finalStoreName || undefined,
        status: initialTask ? newStatus : "pending",
        category,
        priority,
        recurring: recurring === "none" ? undefined : (recurring as Exclude<Recurring, "none">),
      };

      // Create or update
      const saved = initialTask
        ? await apiFetch(`/tasks/${encodeURIComponent(initialTask.id)}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          })
        : await apiFetch(`/tasks`, { method: "POST", body: JSON.stringify(payload) });

      // Schedule local reminder: when - defaultReminderMinutes
      try {
        if (when.getTime() > Date.now()) {
          const fireAt = new Date(when.getTime() - defaultReminderMinutes * 60 * 1000);
          if (fireAt.getTime() > Date.now()) {
            await scheduleReminderForTask(payload.title, fireAt);
          }
        }
      } catch (err) {
        // swallow
      }

      onSubmitted?.(saved);
      onClose();
    } catch (err: any) {
      console.error("submit failed", err);
      Alert.alert("Save failed", err?.message || "Could not save task");
    } finally {
      setSubmitting(false);
    }
  }, [
    title,
    description,
    storeLatLng,
    storeName,
    currentLocation,
    getCombinedDueDate,
    initialTask,
    priority,
    recurring,
    defaultReminderMinutes,
    onSubmitted,
    onClose,
  ]);

  // -------------------- map pick handlers --------------------
  const onMapPress = (e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setMapMarker({ lat: latitude, lng: longitude });
  };
  const confirmMapPick = () => {
    if (!mapMarker) return;
    setStoreLatLng(toLatLngString(mapMarker.lat, mapMarker.lng));
    setStoreName(`Custom location (${mapMarker.lat.toFixed(4)}, ${mapMarker.lng.toFixed(4)})`);
    setIsMapOpen(false);
  };

  // -------------------- UI --------------------
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <View style={styles.header}>
            <Text style={styles.title}>{initialTask ? "Edit Task" : "Create a New Task"}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeTxt}>Close</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>{greeting}</Text>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {/* Title & suggestions */}
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Task Title</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  placeholder="e.g., Pick up dry cleaning"
                  value={title}
                  onChangeText={(t) => {
                    setTitle(t);
                    if (!showTaskSugg) setShowTaskSugg(true);
                  }}
                  style={styles.input}
                  returnKeyType="done"
                  onBlur={() => setTimeout(() => setShowTaskSugg(false), 80)}
                />
                {loadingTaskSugg && <ActivityIndicator style={styles.loadingIcon} />}
              </View>

              {showTaskSugg && taskSuggestions.length > 0 && (
                <View style={styles.suggPanel}>
                  {taskSuggestions.map((s, i) => (
                    <Pressable
                      key={`${s}-${i}`}
                      onPress={() => {
                        setTitle(s);
                        setShowTaskSugg(false);
                        Keyboard.dismiss();
                      }}
                      style={styles.suggItem}
                    >
                      <Text style={styles.suggText}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Description */}
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Description (Optional)</Text>
              <TextInput
                placeholder="Add extra details..."
                value={description}
                onChangeText={setDescription}
                style={[styles.input, styles.multiline]}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Location */}
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Location (Optional)</Text>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <TextInput
                    placeholder="Search a place..."
                    value={storeName}
                    onChangeText={(t) => {
                      setStoreName(t);
                      setPlaceQuery(t);
                    }}
                    onFocus={() => setLocationInputFocused(true)}
                    onBlur={() => setLocationInputFocused(false)}
                    style={styles.input}
                  />
                  {loadingPlaces && <ActivityIndicator style={styles.loadingIcon} />}
                  {placeSuggestions.length > 0 && (
                    <View style={styles.placeList}>
                      {placeSuggestions.map((p, idx) => (
                        <Pressable
                          key={idx}
                          style={styles.placeItem}
                          onPress={() => {
                            setStoreLatLng(toLatLngString(p.lat, p.lng));
                            setStoreName(p.name || p.description || "");
                            setPlaceSuggestions([]);
                            Keyboard.dismiss();
                          }}
                        >
                          <Text style={styles.placeTitle}>{p.name}</Text>
                          {p.description ? <Text style={styles.placeSubtitle}>{p.description}</Text> : null}
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>

                <TouchableOpacity onPress={() => setIsMapOpen(true)} style={styles.mapBtn}>
                  <Text style={styles.mapBtnTxt}>🗺️</Text>
                </TouchableOpacity>
              </View>

              {storeLatLng ? <Text style={styles.chosenLoc}>Selected: {storeName || "Custom"} — {storeLatLng}</Text> : null}
            </View>

            {/* Date & Time */}
            <View style={[styles.fieldBlock, styles.row, { gap: 12 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Due Date</Text>
                <DateTimePicker
  mode="date"
  display={Platform.select({ ios: "spinner", android: "default" })}
  value={dueDate}
  onChange={(event, d) => {
    if (event.type === "dismissed") {
      // User pressed cancel → just close, don’t update state
      return;
    }
    if (d) setDueDate(d);
  }}
  style={styles.picker}
/>

              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Time</Text>
                <View style={styles.row}>
                  <View style={[styles.pickerWrap, { flex: 1 }]}>
                    <Picker selectedValue={hour} onValueChange={(v) => setHour(v)} dropdownIconColor="#666">
                      {Array.from({ length: 12 }, (_, i) => {
                        const v = String(i + 1).padStart(2, "0");
                        return <Picker.Item key={v} label={v} value={v} />;
                      })}
                    </Picker>
                  </View>
                  <View style={[styles.pickerWrap, { flex: 1, marginHorizontal: 8 }]}>
                    <Picker selectedValue={minute} onValueChange={(v) => setMinute(v)} dropdownIconColor="#666">
                      {["00", "15", "30", "45"].map((m) => (
                        <Picker.Item key={m} label={m} value={m} />
                      ))}
                    </Picker>
                  </View>
                  <View style={[styles.pickerWrap, { flex: 1 }]}>
                    <Picker selectedValue={ampm} onValueChange={(v) => setAmpm(v)} dropdownIconColor="#666">
                      <Picker.Item label="AM" value="AM" />
                      <Picker.Item label="PM" value="PM" />
                    </Picker>
                  </View>
                </View>
              </View>
            </View>

            {/* Priority & Recurring */}
            <View style={[styles.fieldBlock, styles.row, { gap: 12 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Priority</Text>
                <View style={styles.pickerWrap}>
                  <Picker selectedValue={priority} onValueChange={(v) => setPriority(v)} dropdownIconColor="#666">
                    <Picker.Item label="Low" value="low" />
                    <Picker.Item label="Medium" value="medium" />
                    <Picker.Item label="High" value="high" />
                  </Picker>
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Recurring</Text>
                <View style={styles.pickerWrap}>
                  <Picker selectedValue={recurring} onValueChange={(v) => setRecurring(v)} dropdownIconColor="#666">
                    <Picker.Item label="None" value="none" />
                    <Picker.Item label="Daily" value="daily" />
                    <Picker.Item label="Weekly" value="weekly" />
                  </Picker>
                </View>
              </View>
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity onPress={onClose} style={[styles.btn, styles.btnOutline]} disabled={submitting}>
                <Text style={[styles.btnTxt, styles.btnOutlineTxt]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSubmit} style={styles.btn} disabled={submitting}>
                {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnTxt}>{initialTask ? "Save Changes" : "Create Task"}</Text>}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Map picker modal */}
      <Modal visible={isMapOpen} animationType="slide" onRequestClose={() => setIsMapOpen(false)}>
        <SafeAreaView style={styles.mapContainer}>
          <View style={styles.mapHeader}>
            <Text style={styles.mapTitle}>Pick Location</Text>
            <TouchableOpacity onPress={() => setIsMapOpen(false)}>
              <Text style={styles.closeTxt}>Close</Text>
            </TouchableOpacity>
          </View>

          <MapView style={styles.map} initialRegion={mapRegionRef.current} onPress={onMapPress}>
            {mapMarker && (
              <Marker
                coordinate={{ latitude: mapMarker.lat, longitude: mapMarker.lng }}
                draggable
                onDragEnd={(e) => setMapMarker({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude })}
              />
            )}
          </MapView>

          <View style={styles.mapFooter}>
            <TouchableOpacity onPress={confirmMapPick} style={[styles.btn, { flex: 1 }]}>
              <Text style={styles.btnTxt}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </Modal>
  );
};

export default NewTaskSheet;

// -------------------- Styles --------------------
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b1020" },
  header: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 20, color: "#fff", fontWeight: "600" },
  subtitle: { color: "#9db0ff", paddingHorizontal: 16, marginBottom: 8 },
  closeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.1)" },
  closeTxt: { color: "#fff" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  fieldBlock: { marginBottom: 16 },
  label: { color: "#c7cffd", marginBottom: 6, fontWeight: "500" },
  inputWrap: { position: "relative" },
  input: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: "#fff",
  },
  multiline: { minHeight: 100 },
  loadingIcon: { position: "absolute", right: 12, top: 12 },
  suggPanel: {
    backgroundColor: "#111735",
    borderColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderRadius: 10,
    marginTop: 6,
    overflow: "hidden",
  },
  suggItem: { paddingHorizontal: 12, paddingVertical: 10 },
  suggText: { color: "#e9ecff" },

  row: { flexDirection: "row", alignItems: "center" },
  mapBtn: { marginLeft: 8, height: 44, width: 56, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)", justifyContent: "center", alignItems: "center" },
  mapBtnTxt: { fontSize: 20, color: "#fff" },
  chosenLoc: { marginTop: 6, color: "#b8c0ff" },

  placeList: { marginTop: 6, maxHeight: 220, backgroundColor: "#111735", borderColor: "rgba(255,255,255,0.15)", borderWidth: 1, borderRadius: 10 },
  placeItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" },
  placeTitle: { color: "#fff", fontWeight: "600" },
  placeSubtitle: { color: "#aeb7ff" },

  picker: { backgroundColor: "rgba(255,255,255,0.06)", borderRadius: 12 },
  pickerWrap: {
    height: 44,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },

  actions: { flexDirection: "row", gap: 10, marginTop: 6 },
  btn: { backgroundColor: "#3b5bff", paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, alignItems: "center", justifyContent: "center", minWidth: 120 },
  btnTxt: { color: "#fff", fontWeight: "600" },
  btnOutline: { backgroundColor: "transparent", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" },
  btnOutlineTxt: { color: "#c7cffd" },

  mapContainer: { flex: 1, backgroundColor: "#0b1020" },
  mapHeader: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  mapTitle: { color: "#fff", fontSize: 18, fontWeight: "600" },
  map: { flex: 1 },
  mapFooter: { padding: 16 },
});
