import React, { useRef } from "react";
import {
  GooglePlacesAutocomplete,
  GooglePlaceData,
  GooglePlaceDetail,
  GooglePlacesAutocompleteRef,
} from "react-native-google-places-autocomplete";

interface Props {
  googleApiKey: string;
  placeholder?: string;
  taskTitle?: string;
  currentLocation?: { lat: number; lng: number } | null;
  onSelect: (place: {
    placeId?: string;
    description: string;
    lat?: number;
    lng?: number;
    name?: string;
  }) => void;
  onFocus?: () => void;
}

const PlaceAutocomplete: React.FC<Props> = ({
  googleApiKey,
  placeholder = "Location (optional)",
  taskTitle,
  currentLocation,
  onSelect,
  onFocus,
}) => {
  const ref = useRef<GooglePlacesAutocompleteRef>(null);

  return (
    <GooglePlacesAutocomplete
      ref={ref}
      placeholder={placeholder}
      fetchDetails={true}
      onPress={(data: GooglePlaceData, details: GooglePlaceDetail | null = null) => {
        if (details) {
          const out = {
            placeId: details.place_id,
            description: details.formatted_address || details.name,
            lat: details.geometry?.location.lat,
            lng: details.geometry?.location.lng,
            name: details.name,
          };
          onSelect(out);
        } else {
          onSelect({
            placeId: data.place_id,
            description: data.description,
            name: data.structured_formatting?.main_text,
          });
        }
      }}
      onFail={(err) => console.error("Places API error:", err)}
      onNotFound={() => console.warn("No places found")}
      query={{
        key: googleApiKey,
        language: "en",
        ...(currentLocation
          ? {
              location: `${currentLocation.lat},${currentLocation.lng}`,
              radius: 5000, // bias within 5km
            }
          : {}),
        ...(taskTitle ? { keyword: taskTitle } : {}),
      }}
      styles={{
        textInput: {
          height: 44,
          borderRadius: 8,
          paddingHorizontal: 10,
          backgroundColor: "white",
          fontSize: 16,
        },
        listView: {
          backgroundColor: "white",
          borderRadius: 8,
          marginTop: 4,
          elevation: 2,
          zIndex: 10,
        },
        row: {
          paddingVertical: 10,
          paddingHorizontal: 15,
        },
        separator: {
          height: 1,
          backgroundColor: "#eee",
        },
        description: {
          fontSize: 14,
        },
      }}
      enablePoweredByContainer={false}
      textInputProps={{
        onFocus, // ✅ fixed: inject custom onFocus here
      }}
    />
  );
};

export default PlaceAutocomplete;
