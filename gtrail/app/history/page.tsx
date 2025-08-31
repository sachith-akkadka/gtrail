// app/history/page.tsx
import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, Card, Button, ActivityIndicator, ProgressBar, Chip } from 'react-native-paper';
import { useAuth } from '../../contexts/auth-context';
import { db } from '../../lib/firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  Timestamp,
  writeBatch,
  getDocs,
  DocumentData,
} from 'firebase/firestore';
import { format, isToday, startOfDay, parseISO, endOfDay, differenceInCalendarDays, subDays } from 'date-fns';
import type { Task } from '../../lib/types';

export default function HistoryPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      setTasks([]);
      return;
    }

    const q = query(collection(db, 'tasks'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snap) => {
      const arr: Task[] = snap.docs.map((doc) => {
        const data = doc.data() as DocumentData;
        return {
          id: doc.id,
          ...data,
          dueDate: data.dueDate instanceof Timestamp ? data.dueDate.toDate().toISOString() : data.dueDate,
          completedAt: data.completedAt instanceof Timestamp ? data.completedAt.toDate().toISOString() : data.completedAt,
        } as Task;
      });
      setTasks(arr);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const today = startOfDay(new Date());
  const tasksDueToday = tasks.filter(
    (t) => t.dueDate && typeof t.dueDate === 'string' && isToday(parseISO(t.dueDate))
  );
  const completedToday = tasksDueToday.filter((t) => t.status === 'completed').length;
  const totalToday = tasksDueToday.length;
  const completionPercentage = totalToday > 0 ? completedToday / totalToday : 0;

  const calculateStreak = () => {
    const completedDates = tasks
      .filter((t) => t.status === 'completed' && t.completedAt)
      .map((t) => startOfDay(parseISO(t.completedAt as string)))
      .sort((a, b) => b.getTime() - a.getTime());

    if (completedDates.length === 0) return 0;

    const uniqueDates = [...new Set(completedDates.map((d) => d.getTime()))].map((t) => new Date(t));
    let streak = 0;
    const currentDate = endOfDay(new Date());

    if (differenceInCalendarDays(currentDate, uniqueDates[0]) > 1) return 0;

    streak = 1;
    let lastDate = uniqueDates[0];
    for (let i = 1; i < uniqueDates.length; i++) {
      if (differenceInCalendarDays(lastDate, uniqueDates[i]) === 1) {
        streak++;
        lastDate = uniqueDates[i];
      } else {
        break;
      }
    }
    return streak;
  };

  const productivityStreak = calculateStreak();

  const completedTasks = tasks
    .filter((t) => t.status === 'completed')
    .sort(
      (a, b) =>
        parseISO(b.completedAt as string).getTime() -
        parseISO(a.completedAt as string).getTime()
    );

  const handleClearHistory = async () => {
    if (!user || completedTasks.length === 0) return;
    try {
      const batch = writeBatch(db);
      const q = query(collection(db, 'tasks'), where('userId', '==', user.uid), where('status', '==', 'completed'));
      const snapshot = await getDocs(q);
      snapshot.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    } catch (e) {
      console.warn('Error clearing history', e);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text>Loading analytics...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
      {/* Progress Today */}
      <Card style={styles.card}>
        <Card.Title title="Today's Progress" />
        <Card.Content>
          <Text>{`You’ve completed ${completedToday} of ${totalToday} tasks today`}</Text>
          <ProgressBar progress={completionPercentage} style={{ marginTop: 8 }} />
          <Text style={styles.percent}>{Math.round(completionPercentage * 100)}%</Text>
        </Card.Content>
      </Card>

      {/* Streak */}
      <Card style={styles.card}>
        <Card.Title title="Productivity Streak" />
        <Card.Content>
          <Text style={{ fontSize: 24, fontWeight: 'bold' }}>{productivityStreak} days</Text>
        </Card.Content>
      </Card>

      {/* Completed tasks list */}
      <Card style={styles.card}>
        <Card.Title title="Completed Tasks" />
        <Card.Content>
          {completedTasks.length > 0 ? (
            completedTasks.map((t) => (
              <View key={t.id} style={styles.taskRow}>
                <Text style={styles.taskTitle}>{t.title}</Text>
                <Chip>{t.category || 'Uncategorized'}</Chip>
                <Text>{t.completedAt ? format(parseISO(t.completedAt as string), 'PPP') : 'N/A'}</Text>
              </View>
            ))
          ) : (
            <Text>No completed tasks yet.</Text>
          )}
        </Card.Content>
        <Card.Actions>
          <Button onPress={handleClearHistory} disabled={completedTasks.length === 0}>
            Clear History
          </Button>
        </Card.Actions>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 12 },
  card: { marginBottom: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  taskRow: { marginBottom: 12 },
  taskTitle: { fontWeight: 'bold', marginBottom: 4 },
  percent: { marginTop: 4, textAlign: 'right', fontWeight: '600' },
});
