import React from "react";
import { View, StyleSheet } from "react-native";
import { Text, IconButton } from "react-native-paper";
import { format, parseISO } from "date-fns";
import type { Task, FirestoreTask } from "../lib/types";

interface Props {
  task: Task;
  onUpdateTask: (id: string, updates: Partial<FirestoreTask>) => void;
  onDeleteTask: (id: string) => void;
  onEditTask: (task: Task) => void;
  userLocation: string | null;
}

export default function TaskItem({
  task,
  onUpdateTask,
  onDeleteTask,
  onEditTask,
  userLocation,
}: Props) {
  return (
    <View style={styles.container}>
      <View style={{ flex: 1 }}>
        <Text variant="titleMedium">{task.title}</Text>
        <Text variant="bodySmall" style={{ color: "gray" }}>
          Due: {format(parseISO(task.dueDate), "MMM d, yyyy")}
        </Text>
        {task.category ? (
          <Text variant="bodySmall" style={{ color: "dodgerblue" }}>
            {task.category}
          </Text>
        ) : null}
      </View>

      <IconButton icon="pencil" onPress={() => onEditTask(task)} />
      <IconButton icon="delete" onPress={() => onDeleteTask(task.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    marginVertical: 4,
    borderWidth: 1,
    borderRadius: 12,
  },
});
