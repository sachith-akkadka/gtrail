// components/tasks/SubtaskChecklist.tsx
import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Subtask = { id: string; text: string; done: boolean };

type Props = {
  subtasks: Subtask[];
  taskId: string;
};

const SubtaskChecklist: React.FC<Props> = ({ subtasks, taskId }) => {
  const [items, setItems] = useState(subtasks);

  function toggleDone(id: string) {
    setItems((prev) =>
      prev.map((s) => (s.id === id ? { ...s, done: !s.done } : s))
    );
    // TODO: sync with backend when tasks API exists
  }

  return (
    <View style={styles.container}>
      {items.map((s) => (
        <TouchableOpacity
          key={s.id}
          style={styles.item}
          onPress={() => toggleDone(s.id)}
        >
          <Ionicons
            name={s.done ? "checkbox-outline" : "square-outline"}
            size={20}
            color={s.done ? "#2ecc71" : "#888"}
          />
          <Text style={[styles.text, s.done && styles.done]}>{s.text}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export default SubtaskChecklist;

const styles = StyleSheet.create({
  container: { marginTop: 8 },
  item: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  text: { marginLeft: 8, fontSize: 14, color: "#333" },
  done: { textDecorationLine: "line-through", color: "#888" },
});
