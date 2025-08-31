import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { TextInput, Button, IconButton, List, useTheme } from 'react-native-paper';
import { db } from '../lib/firebase';
import { collection, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import type { Category } from '../lib/types';
import { useToast } from '../hooks/use-toast';

interface CategoryManagerProps {
  categories: Category[];
  setCategories: (categories: Category[]) => void;
  userId: string | undefined;
}

export function CategoryManager({ categories, setCategories, userId }: CategoryManagerProps) {
  const { toast } = useToast();
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');

  const handleAddCategory = async () => {
    if (!userId || !newCategoryName.trim()) return;

    try {
      const docRef = await addDoc(collection(db, 'users', userId, 'categories'), {
        name: newCategoryName.trim(),
      });
      setCategories([...categories, { id: docRef.id, name: newCategoryName.trim() }]);
      toast({ title: 'Category Added', description: `"${newCategoryName}" has been added.`, duration: 3000 });
      setNewCategoryName('');
    } catch (error) {
      toast({ title: 'Error', description: 'Could not add category.', variant: 'destructive', duration: 3000 });
    }
  };

  const handleUpdateCategory = async () => {
    if (!userId || !editingCategoryId || !editingCategoryName.trim()) return;

    try {
      const docRef = doc(db, 'users', userId, 'categories', editingCategoryId);
      await updateDoc(docRef, { name: editingCategoryName.trim() });
      setCategories(categories.map(c => (c.id === editingCategoryId ? { ...c, name: editingCategoryName.trim() } : c)));
      setEditingCategoryId(null);
      setEditingCategoryName('');
      toast({ title: 'Category Updated', duration: 3000 });
    } catch (error) {
      toast({ title: 'Error', description: 'Could not update category.', variant: 'destructive', duration: 3000 });
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!userId) return;

    try {
      await deleteDoc(doc(db, 'users', userId, 'categories', categoryId));
      setCategories(categories.filter(c => c.id !== categoryId));
      toast({ title: 'Category Deleted', duration: 3000 });
    } catch (error) {
      toast({ title: 'Error', description: 'Could not delete category.', variant: 'destructive', duration: 3000 });
    }
  };

  const startEditing = (category: Category) => {
    setEditingCategoryId(category.id);
    setEditingCategoryName(category.name);
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextInput
          placeholder="New category name"
          value={newCategoryName}
          onChangeText={setNewCategoryName}
          style={styles.input}
          mode="outlined"
          onSubmitEditing={handleAddCategory}
        />
        <Button mode="contained" onPress={handleAddCategory} style={styles.addButton} icon="plus">
          Add
        </Button>
      </View>
      <FlatList
        data={categories}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <List.Item
            title={
              editingCategoryId === item.id ? (
                <TextInput
                  value={editingCategoryName}
                  onChangeText={setEditingCategoryName}
                  style={{ backgroundColor: 'transparent', flex: 1 }}
                  mode="flat"
                  onSubmitEditing={handleUpdateCategory}
                  autoFocus
                />
              ) : (
                item.name
              )
            }
            right={() =>
              editingCategoryId === item.id ? (
                <View style={{ flexDirection: 'row' }}>
                  <IconButton icon="check" onPress={handleUpdateCategory} />
                  <IconButton icon="close" onPress={() => setEditingCategoryId(null)} />
                </View>
              ) : (
                <View style={{ flexDirection: 'row' }}>
                  <IconButton icon="pencil" onPress={() => startEditing(item)} />
                  <IconButton icon="delete" onPress={() => handleDeleteCategory(item.id)} />
                </View>
              )
            }
            style={styles.listItem}
          />
        )}
        ListEmptyComponent={<List.Item title="No categories yet." />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  input: { flex: 1, marginRight: 8 },
  addButton: { alignSelf: 'center' },
  listItem: { borderBottomWidth: 1, borderBottomColor: '#eee' },
});