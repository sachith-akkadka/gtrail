import React from "react";
import {
  View,
  Text,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { Link, usePathname, Href } from "expo-router";
import { History, ListTodo, Settings } from "lucide-react-native";
import { useAuth } from "../contexts/auth-context";
import { ThemeToggle } from "../components/theme-toggle";
import { UserNav } from "../components/user-nav";
import { AppLogo } from "../components/icons";

function AppLayoutContent({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const appName = "G-Remind";

  const mobileNavLinks: { href: Href; icon: any; label: string }[] = [
    { href: "/tasks" as Href, icon: ListTodo, label: "Tasks" },
    { href: "/history" as Href, icon: History, label: "History" },
    { href: "/settings" as Href, icon: Settings, label: "Settings" },
  ];

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" />
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gradient-to-br from-primary/30 via-accent/30 to-background">
      {/* Header */}
      <View className="flex-row items-center justify-between h-16 border-b px-4">
        <Link href={"/tasks" as Href} asChild>
          <TouchableOpacity className="flex-row items-center gap-2">
            <AppLogo className="h-8 w-8 text-primary" />
            <Text className="font-bold text-2xl text-primary">{appName}</Text>
          </TouchableOpacity>
        </Link>

        <View className="flex-row items-center gap-3">
          <ThemeToggle />
          <UserNav />
        </View>
      </View>

      {/* Body */}
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="p-4">
        {children}
      </ScrollView>

      {/* Bottom Mobile Nav */}
      <View className="flex-row justify-around border-t h-14 bg-white/80">
        {mobileNavLinks.map(({ href, icon: Icon, label }) => {
          const active = pathname === href;
          return (
            <Link key={href as string} href={href} asChild>
              <TouchableOpacity className="flex-col items-center justify-center">
                <Icon color={active ? "#007AFF" : "#666"} size={24} />
                <Text
                  className={`text-xs ${
                    active ? "text-primary font-semibold" : "text-gray-500"
                  }`}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            </Link>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppLayoutContent>{children}</AppLayoutContent>;
}
