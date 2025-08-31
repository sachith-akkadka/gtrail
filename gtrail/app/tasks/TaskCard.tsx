import React, { useMemo, useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Switch,
  FlatList,
} from "react-native";
import { format, parseISO } from "date-fns";
import { Task } from "./page";

type Props = {
  task: Task;
  onEdit: (t: Task) => void;
  onDelete: (id: string) => void;
  onMarkDone: (id: string) => void;
  onStartNavigation: (t: Task) => void;
  onReschedule: (t: Task) => void;
  onUpdateTask: (id: string, updates: Partial<Task>) => void;
};

export default function TaskCard({
  task,
  onEdit,
  onDelete,
  onMarkDone,
  onStartNavigation,
  onReschedule,
  onUpdateTask,
}: Props) {
  const [showSubtasks, setShowSubtasks] = useState(true);

  const leftBorderColor = useMemo(() => {
    switch (task.priority) {
      case "high":
        return "#ff5c5c";
      case "medium":
        return "#f0c000";
      default:
        return "#66cc66";
    }
  }, [task.priority]);

  const dueText = useMemo(() => {
    try {
      const d = parseISO(task.dueDate);
      return format(d, "PPP, p");
    } catch {
      return task.dueDate;
    }
  }, [task.dueDate]);

  // subtasks are stored in description sometimes — but we support a subtasks array if present
  // For compatibility: allow task.description to contain checklist lines starting with "- [ ]" etc.
  const parsedSubtasks = useMemo(() => {
    // if task has a subtasks property (not part of current Task type) use it
    // fallback: parse description lines that look like checklist
    const subs: { id: string; title: string; completed: boolean }[] = [];
    if (!task.description) return subs;
    const lines = task.description.split("\n").slice(0, 10);
    lines.forEach((ln, idx) => {
      const trimmed = ln.trim();
      // markdown style "- [ ] item" or "- [x] item"
      const md = trimmed.match(/^- \[( |x|X)\] (.*)/);
      if (md) {
        subs.push({ id: `${task.id}-sub-${idx}`, title: md[2], completed: md[1].toLowerCase() === "x" });
      }
    });
    return subs;
  }, [task.description, task.id]);

  function toggleSubtaskCompleted(subId: string) {
    // For now, we will update the task.description markdown checkbox (basic approach).
    // Find line index and replace with checked/unchecked char.
    if (!task.description) return;
    const lines = task.description.split("\n");
    let changed = false;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes(subId) || lines[i].includes(parsedSubtasks.find(s => s.id === subId)?.title || "")) {
        // try to toggle - naive approach: toggle first occurrence of that title
        const title = parsedSubtasks.find(s => s.id === subId)?.title;
        if (!title) continue;
        const mdIdx = lines.findIndex((l) => l.includes(title));
        if (mdIdx >= 0) {
          const cur = lines[mdIdx];
          if (cur.includes("[ ]")) lines[mdIdx] = cur.replace("[ ]", "[x]");
          else if (cur.includes("[x]")) lines[mdIdx] = cur.replace("[x]", "[ ]");
          changed = true;
          break;
        }
      }
    }
    if (changed) {
      const newDesc = lines.join("\n");
      onUpdateTask(task.id, { description: newDesc });
    } else {
      // fallback: show a prompt (not ideal)
      Alert.alert("Subtask", "Could not toggle subtask in current format.");
    }
  }

  return (
    <View style={[styles.card, { borderLeftColor: leftBorderColor }]}>
      <View style={styles.header}>
        <Text style={styles.title}>{task.title}</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity onPress={() => onEdit(task)} style={styles.actionBtn}>
            <Text style={styles.actionTxt}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onDelete(task.id)} style={styles.actionBtn}>
            <Text style={[styles.actionTxt, { color: "#ff7a7a" }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.badge}>{task.status}</Text>
        <Text style={[styles.badge, { marginLeft: 8 }]}>{task.category}</Text>
      </View>

      <Text style={styles.detail}>Due: {dueText}</Text>
      {task.storeName ? <Text style={styles.detail}>📍 {task.storeName}</Text> : null}

      {/* Subtasks (parsed from description as markdown) */}
      {parsedSubtasks.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <TouchableOpacity onPress={() => setShowSubtasks((s) => !s)}>
            <Text style={{ color: "#cfe0ff", fontWeight: "600" }}>{showSubtasks ? "Hide" : "Show"} subtasks</Text>
          </TouchableOpacity>
          {showSubtasks && (
            <FlatList
              style={{ marginTop: 8 }}
              data={parsedSubtasks}
              keyExtractor={(s) => s.id}
              renderItem={({ item }) => (
                <View style={styles.subtaskRow}>
                  <Switch value={item.completed} onValueChange={() => toggleSubtaskCompleted(item.id)} />
                  <Text style={[styles.subtaskTxt, item.completed && { textDecorationLine: "line-through", color: "#aaa" }]}>{item.title}</Text>
                </View>
              )}
            />
          )}
        </View>
      )}

      {/* Footer actions */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.smallBtn} onPress={() => onStartNavigation(task)}>
          <Text style={styles.smallBtnTxt}>Start</Text>
        </TouchableOpacity>

        {task.status === "missed" && (
          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: "#f0a500" }]} onPress={() => onReschedule(task)}>
            <Text style={[styles.smallBtnTxt]}>Reschedule</Text>
          </TouchableOpacity>
        )}

        {task.status !== "completed" && (
          <TouchableOpacity style={[styles.smallBtn, { backgroundColor: "#3bbf73" }]} onPress={() => onMarkDone(task.id)}>
            <Text style={styles.smallBtnTxt}>Done</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ------------------------------
// Styles
// ------------------------------
const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(255,255,255,0.04)",
    marginHorizontal: 12,
    marginVertical: 8,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 6,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#fff", fontSize: 16, fontWeight: "700", flex: 1 },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  actionBtn: { marginLeft: 12 },
  actionTxt: { color: "#aab6ff" },

  metaRow: { flexDirection: "row", marginTop: 8 },
  badge: { color: "#fff", backgroundColor: "rgba(255,255,255,0.06)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },

  detail: { color: "#cbd7ff", marginTop: 8 },

  subtaskRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  subtaskTxt: { color: "#fff", marginLeft: 8 },

  footer: { flexDirection: "row", marginTop: 12, justifyContent: "space-between" },
  smallBtn: { backgroundColor: "rgba(255,255,255,0.06)", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  smallBtnTxt: { color: "#fff", fontWeight: "600" },
});
