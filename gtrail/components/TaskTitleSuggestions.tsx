// components/TaskTitleSuggestions.tsx
import React from 'react';
import { View, FlatList, TouchableOpacity, StyleSheet, Keyboard } from 'react-native';
import { Surface, Text, Button } from 'react-native-paper';

type Props = {
  suggestions: string[];
  onSelect: (s: string) => void;
};

export default function TaskTitleSuggestions({ suggestions, onSelect }: Props) {
  if (!suggestions.length) return null;

  const handleSelect = (s: string) => {
    onSelect(s);
    Keyboard.dismiss();
  };

  return (
    <Surface style={styles.surface}>
      <FlatList
        data={suggestions}
        keyExtractor={(i, idx) => `${i}-${idx}`}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => handleSelect(item)} style={styles.row}>
            <Text numberOfLines={1} style={styles.text}>{item}</Text>
            <Button onPress={() => handleSelect(item)} compact>Use</Button>
          </TouchableOpacity>
        )}
        style={{ maxHeight: 200 }}
      />
    </Surface>
  );
}

const styles = StyleSheet.create({
  surface: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 64, // adjust depending on where TextInput is
    zIndex: 2000,
    padding: 8,
    elevation: 4,
    backgroundColor: 'white',
    borderRadius: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    alignItems: 'center',
  },
  text: {
    flex: 1,
    marginRight: 8,
  },
});
