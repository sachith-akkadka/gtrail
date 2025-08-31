import React, { useMemo, useState, useCallback } from "react";
import MapView, { Marker, MapPressEvent, PROVIDER_GOOGLE, Region } from "react-native-maps";
import { View, StyleSheet, Platform } from "react-native";
import { Dialog, Portal, Button, Text } from "react-native-paper";

type LatLng = { lat: number; lng: number };

interface LocationPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onLocationSelect: (latLng: LatLng) => void;
  currentLocation: string; // "lat,lng"
}

export const LocationPicker = ({
  isOpen,
  onClose,
  onLocationSelect,
  currentLocation,
}: LocationPickerProps) => {
  const [selectedLocation, setSelectedLocation] = useState<LatLng | null>(null);

  const center = useMemo<LatLng>(() => {
    const [lat, lng] = currentLocation.split(",").map(Number);
    return { lat, lng };
  }, [currentLocation]);

  const initialRegion = useMemo<Region>(
    () => ({
      latitude: center.lat,
      longitude: center.lng,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }),
    [center]
  );

  const handleMapPress = useCallback((e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setSelectedLocation({ lat: latitude, lng: longitude });
  }, []);

  const handleConfirm = useCallback(() => {
    if (selectedLocation) onLocationSelect(selectedLocation);
  }, [selectedLocation, onLocationSelect]);

  const handleUseCurrentLocation = useCallback(() => {
    onLocationSelect(center);
  }, [center, onLocationSelect]);

  return (
    <Portal>
      <Dialog visible={isOpen} onDismiss={onClose} style={styles.dialog}>
        <Dialog.Title>Select a Location</Dialog.Title>
        <Dialog.Content>
          <View style={styles.container}>
            <MapView
              style={styles.map}
              initialRegion={initialRegion}
              onPress={handleMapPress}
              provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
              showsCompass
              showsScale={false}
              toolbarEnabled={false}
            >
              {!selectedLocation && (
                <Marker
                  coordinate={{ latitude: center.lat, longitude: center.lng }}
                  title="Current Location"
                />
              )}
              {selectedLocation && (
                <Marker
                  coordinate={{ latitude: selectedLocation.lat, longitude: selectedLocation.lng }}
                  title="Selected Location"
                />
              )}
            </MapView>
          </View>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onClose}>Cancel</Button>
          <Button onPress={handleUseCurrentLocation}>Use My Current Location</Button>
          <Button onPress={handleConfirm} disabled={!selectedLocation}>
            Confirm Location
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
};

const styles = StyleSheet.create({
  dialog: {
    maxWidth: 500,
    alignSelf: "center",
  },
  container: {
    width: "100%",
    height: 300, // Use a fixed height for the map
    marginBottom: 8,
  },
  map: {
    flex: 1,
    borderRadius: 8,
  },
});