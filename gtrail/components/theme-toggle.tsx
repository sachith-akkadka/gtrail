import React from "react";
import { TouchableOpacity, StyleSheet, Text, useColorScheme } from "react-native";
import { Moon, Sun } from "lucide-react-native";

export function ThemeToggle() {
  const systemTheme = useColorScheme(); // "light" | "dark"
  const [theme, setTheme] = React.useState(systemTheme || "light");
  const [mounted, setMounted] = React.useState(false);

  // Mimic Next.js "mounted" check to avoid flicker
  React.useEffect(() => {
    setMounted(true);
  }, []);

if (!mounted) {
  return (
    <TouchableOpacity style={[styles.button, styles.disabled]} disabled>
      <Sun size={20} color="#000" />
      <Moon size={20} color="#000" />
      <Text style={styles.srOnly}>Toggle theme</Text>
    </TouchableOpacity>
  );
}


  return (
    <TouchableOpacity
      style={styles.button}
      onPress={() => setTheme(theme === "light" ? "dark" : "light")}
    >
      <Sun
        size={20}
        color={theme === "light" ? "#000" : "#aaa"}
        style={theme === "light" ? styles.sunVisible : styles.sunHidden}
      />
      <Moon
        size={20}
        color={theme === "dark" ? "#fff" : "#aaa"}
        style={theme === "dark" ? styles.moonVisible : styles.moonHidden}
      />
      <Text style={styles.srOnly}>Toggle theme</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 36,
    width: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  disabled: {
    opacity: 0.5,
  },
  sunVisible: {
    position: "absolute",
    opacity: 1,
    transform: [{ rotate: "0deg" }, { scale: 1 }],
  },
  sunHidden: {
    position: "absolute",
    opacity: 0,
    transform: [{ rotate: "-90deg" }, { scale: 0 }],
  },
  moonVisible: {
    position: "absolute",
    opacity: 1,
    transform: [{ rotate: "0deg" }, { scale: 1 }],
  },
  moonHidden: {
    position: "absolute",
    opacity: 0,
    transform: [{ rotate: "90deg" }, { scale: 0 }],
  },
  srOnly: {
    position: "absolute",
    opacity: 0,
    height: 0,
    width: 0,
  },
});
