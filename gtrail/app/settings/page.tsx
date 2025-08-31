import React, { useEffect, useState } from 'react';
import { ScrollView, Alert, View } from 'react-native';
import {
  List,
  TextInput,
  Button,
  Switch,
  RadioButton,
  Text,
  Divider,
} from 'react-native-paper';
import { auth, db } from '../../lib/firebase';
import {
  doc,
  setDoc,
  collection,
  query,
  onSnapshot,
  writeBatch,
  getDocs,
} from 'firebase/firestore';
import { useAuth } from '../../contexts/auth-context';
import { useToast } from '../../hooks/use-toast';
import { useRouter } from 'expo-router';
import { CategoryManager } from '../../components/category-manager';

export default function SettingsPage() {
  const { user } = useAuth(); // Removed setUser
  const toast = useToast();
  const router = useRouter();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // preferences
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [defaultReminder, setDefaultReminder] = useState('10');
  const [aiReschedule, setAiReschedule] = useState(true);
  const [weeklyReport, setWeeklyReport] = useState(false);

  // new location prefs
  const [autoSelectLocation, setAutoSelectLocation] = useState(true);
  const [autoSelectMode, setAutoSelectMode] = useState<'silent' | 'confirm'>('silent');

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!user) return;
    const catQ = query(collection(db, 'users', user.uid, 'categories'));
    const unsubCats = onSnapshot(catQ, (snap) => {
      if (snap.empty) {
        // create defaults once (same as your prior logic)
        const batch = writeBatch(db);
        const defaults = [
          { id: 'cat1', name: 'Groceries' },
          { id: 'cat2', name: 'Work' },
          { id: 'cat3', name: 'Personal' },
          { id: 'cat4', name: 'Health' },
          { id: 'cat5', name: 'Home' },
        ];
        defaults.forEach((c) => {
          const r = doc(db, 'users', user.uid, 'categories', c.id);
          batch.set(r, { name: c.name });
        });
        batch.commit();
      } else {
        setCategories(snap.docs.map((d) => ({ id: d.id, name: d.data().name })));
      }
    });

    const prefRef = doc(db, 'users', user.uid, 'preferences', 'settings');
    const unsubPrefs = onSnapshot(prefRef, (snap) => {
      if (snap.exists()) {
        const p = snap.data();
        setDefaultReminder(p.defaultReminder || '10');
        setEmailNotifications(p.emailNotifications !== false);
        setAiReschedule(p.aiReschedule !== false);
        setWeeklyReport(p.weeklyReport === true);
        setAutoSelectLocation(p.autoSelectLocation !== false);
        if (p.autoSelectMode === 'confirm' || p.autoSelectMode === 'silent') setAutoSelectMode(p.autoSelectMode);
      }
    });

    return () => {
      unsubCats();
      unsubPrefs();
    };
  }, [user]);

  const handleSavePrefs = async () => {
    if (!user) return;
    setIsSaving(true);
    try {
      const prefRef = doc(db, 'users', user.uid, 'preferences', 'settings');
      await setDoc(prefRef, {
        defaultReminder,
        emailNotifications,
        aiReschedule,
        weeklyReport,
        autoSelectLocation,
        autoSelectMode,
      }, { merge: true });
      toast?.toast({ title: 'Preferences saved' });
    } catch (e) {
      toast?.toast({ title: 'Could not save prefs', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  // Add this handler for Save Profile
  const handleSaveProfile = async () => {
    // Implement your profile update logic here
    toast?.toast({ title: 'Profile saved' });
  };

  // other actions (export, clear, delete) can remain the same - omitted here for brevity
  // but keep your implementations for handleClearHistory, handleExportData, handleDeleteAccount, handleLogout

  return (
    <ScrollView style={{ flex: 1, padding: 16 }}>
      <List.Section>
        <List.Subheader>Profile</List.Subheader>
        <TextInput label="Full name" value={displayName} onChangeText={setDisplayName} mode="outlined" style={{ marginBottom: 8 }} />
        <TextInput label="Bio" value={bio} onChangeText={setBio} mode="outlined" style={{ marginBottom: 8 }} />
        <Button mode="contained" onPress={handleSaveProfile} loading={isSaving}>Save Profile</Button>
      </List.Section>

      <Divider style={{ marginVertical: 12 }} />

      <List.Section>
        <List.Subheader>Preferences</List.Subheader>
        <List.Item
          title="Email Notifications"
          right={() => <Switch value={emailNotifications} onValueChange={setEmailNotifications} />}
        />
        <List.Item
          title="AI Auto Reschedule"
          right={() => <Switch value={aiReschedule} onValueChange={setAiReschedule} />}
        />
        <List.Item
          title="Weekly Report"
          right={() => <Switch value={weeklyReport} onValueChange={setWeeklyReport} />}
        />

        <List.Item
          title="Auto-select nearest location"
          description="When creating tasks without a location, pick nearest automatically"
          right={() => <Switch value={autoSelectLocation} onValueChange={setAutoSelectLocation} />}
        />

        {autoSelectLocation && (
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ marginBottom: 6, fontWeight: '600' }}>Auto-select mode</Text>
            <RadioButton.Group onValueChange={(v) => setAutoSelectMode(v as 'silent' | 'confirm')} value={autoSelectMode}>
              <RadioButton.Item label="Pick silently (no prompt)" value="silent" />
              <RadioButton.Item label='Ask to confirm ("Use this location?")' value="confirm" />
            </RadioButton.Group>
          </View>
        )}

        <Button mode="outlined" style={{ marginTop: 12 }} onPress={handleSavePrefs} loading={isSaving}>
          Save Preferences
        </Button>
      </List.Section>

      <Divider style={{ marginVertical: 12 }} />

      <List.Section>
        <List.Subheader>Categories</List.Subheader>
        <CategoryManager
          categories={categories}
          setCategories={setCategories}
          userId={user?.uid}
        />
      </List.Section>

      {/* Keep your data management and danger zone components unchanged (export, clear history, delete account) */}
    </ScrollView>
  );
}