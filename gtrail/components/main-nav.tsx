import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { ListTodo, History, Settings, Map } from "lucide-react-native";

// Tooltip replacement (simple RN-friendly version)
function Tooltip({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
function TooltipTrigger({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
function TooltipContent({ children }: { children: React.ReactNode }) {
  return <Text style={{ marginLeft: 8 }}>{children}</Text>;
}

// Custom Link to mimic next/link
function Link({
  href,
  children,
  style,
}: {
  href: string;
  children: React.ReactNode;
  style?: any;
}) {
  const navigation = useNavigation();
  return (
    <TouchableOpacity onPress={() => navigation.navigate(href as never)} style={style}>
      {children}
    </TouchableOpacity>
  );
}

// Replacement for usePathname
function usePathname() {
  const route = useRoute();
  return "/" + route.name; // mimic pathname
}

interface MainNavProps {
  isCollapsed: boolean;
}

const links = [
  {
    name: "Tasks",
    href: "tasks",
    icon: ListTodo,
  },
  {
    name: "Map",
    href: "map",
    icon: Map,
  },
  {
    name: "History",
    href: "history",
    icon: History,
  },
  {
    name: "Settings",
    href: "settings",
    icon: Settings,
  },
];

export function MainNav({ isCollapsed }: MainNavProps) {
  const pathname = usePathname();

  return (
    <View style={styles.nav}>
      {links.map((link) => {
        const isActive = pathname.startsWith("/" + link.href);

        if (isCollapsed) {
          return (
            <Tooltip key={link.href}>
              <TooltipTrigger>
                <Link
                  href={link.href}
                  style={[
                    styles.iconButton,
                    isActive && styles.activeButton,
                  ]}
                >
                  <link.icon size={20} color={isActive ? "#fff" : "#000"} />
                </Link>
              </TooltipTrigger>
              <TooltipContent>{link.name}</TooltipContent>
            </Tooltip>
          );
        }

        return (
          <Link
            key={link.href}
            href={link.href}
            style={[styles.textButton, isActive && styles.activeButton]}
          >
            <link.icon size={20} color={isActive ? "#fff" : "#000"} />
            <Text style={{ marginLeft: 8, color: isActive ? "#fff" : "#000" }}>
              {link.name}
            </Text>
          </Link>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: "column",
    gap: 8,
    paddingHorizontal: 8,
  },
  iconButton: {
    height: 36,
    width: 36,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  textButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    borderRadius: 8,
  },
  activeButton: {
    backgroundColor: "#007bff",
  },
});
