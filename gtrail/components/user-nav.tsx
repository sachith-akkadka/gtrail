import React from "react";
import { View, Text, TouchableOpacity, Alert, StyleSheet } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Menu, Divider, Provider  as PaperProvider} from "react-native-paper";
import { LogOut, Settings, History } from "lucide-react-native";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useAuth } from "../contexts/auth-context";

// Custom Link wrapper
function Link({ href, children }: { href: string; children: React.ReactNode }) {
  const navigation = useNavigation();
  return (
    <TouchableOpacity
      onPress={() => navigation.navigate(href as never)}
      style={{ flexDirection: "row", alignItems: "center", padding: 8 }}
    >
      {children}
    </TouchableOpacity>
  );
}

export function UserNav() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [visible, setVisible] = React.useState(false);

  const openMenu = () => setVisible(true);
  const closeMenu = () => setVisible(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      Alert.alert("Success", "Logged out successfully.");
      navigation.navigate("login" as never);
    } catch (error) {
      Alert.alert("Logout Failed", "An error occurred while logging out.");
    }
  };

  const getInitials = (name?: string | null) => {
    if (!name) return "U";
    const names = name.split(" ");
    if (names.length > 1 && names[1]) {
      return (names[0][0] + names[names.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  if (!user) {
    return null;
  }

  return (
    <PaperProvider>
      <View style={{ alignItems: "flex-end" }}>
        <Menu
          visible={visible}
          onDismiss={closeMenu}
          anchor={
            <TouchableOpacity onPress={openMenu} style={styles.avatarButton}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getInitials(user.displayName)}
                </Text>
              </View>
            </TouchableOpacity>
          }
        >
          <View style={styles.menuLabel}>
            <Text style={styles.userName}>{user.displayName || "User"}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
          </View>
          <Divider />

          <Menu.Item
            onPress={() => {
              closeMenu();
              navigation.navigate("history" as never);
            }}
            title="History"
            leadingIcon={() => <History size={18} />}
          />
          <Menu.Item
            onPress={() => {
              closeMenu();
              navigation.navigate("settings" as never);
            }}
            title="Settings"
            leadingIcon={() => <Settings size={18} />}
          />

          <Divider />
          <Menu.Item
            onPress={() => {
              closeMenu();
              handleLogout();
            }}
            title="Log out"
            leadingIcon={() => <LogOut size={18} />}
          />
        </Menu>
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  avatarButton: {
    height: 32,
    width: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#eee",
  },
  avatar: {
    height: 32,
    width: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#007bff",
  },
  avatarText: {
    color: "#fff",
    fontWeight: "bold",
  },
  menuLabel: {
    padding: 8,
  },
  userName: {
    fontSize: 14,
    fontWeight: "600",
  },
  userEmail: {
    fontSize: 12,
    color: "gray",
  },
});
