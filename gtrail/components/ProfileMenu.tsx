// components/ProfileMenu.tsx
import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Menu, Avatar, Button, Text } from 'react-native-paper';
import { useAuth } from '../contexts/auth-context';
import { useRouter } from 'expo-router';

export default function ProfileMenu() {
  const { user, logout } = useAuth() as any; // your auth-context types
  const router = useRouter();
  const [visible, setVisible] = React.useState(false);

  const openMenu = () => setVisible(true);
  const closeMenu = () => setVisible(false);

  const handleNavigate = (path: string) => {
    closeMenu();
    router.push(path as any);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (e) {
      console.warn('Logout failed', e);
    }
  };

  const initials = (() => {
    if (!user) return 'U';
    const n = (user.displayName || user.email || '').toString();
    const parts = n.split(' ').filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return n.slice(0, 2).toUpperCase();
  })();

  return (
    <View style={styles.container}>
      <Menu
        visible={visible}
        onDismiss={closeMenu}
        anchor={
          <TouchableOpacity onPress={openMenu} accessibilityLabel="Open profile menu">
            <Avatar.Text size={40} label={initials} />
          </TouchableOpacity>
        }
      >
        <Menu.Item
          onPress={() => {
            closeMenu();
            router.push('/settings/page');
          }}
          title="Profile"
        />
        <Menu.Item onPress={() => handleNavigate('/history/page')} title="History" />
        <Menu.Item onPress={() => handleNavigate('/settings/page')} title="Settings" />
        <Menu.Item onPress={handleLogout} title="Log out" />
      </Menu>
    </View>
  );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'flex-end',
        justifyContent: 'center',
        paddingRight: 12,
        paddingVertical: 4,
    },
});
