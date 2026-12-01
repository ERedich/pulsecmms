import {
  IconBox,
  IconClipboardList,
  IconListTree,
} from "@tabler/icons-react-native";
import { Tabs } from "expo-router";
import { colors } from "../../../src/theme/colors";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.outlineVariant,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="assets"
        options={{
          title: "Assets",
          tabBarIcon: ({ color, size }) => (
            <IconBox size={size} color={color} strokeWidth={1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="tree"
        options={{
          title: "Baumstruktur",
          tabBarIcon: ({ color, size }) => (
            <IconListTree size={size} color={color} strokeWidth={1.75} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Aufträge",
          tabBarIcon: ({ color, size }) => (
            <IconClipboardList size={size} color={color} strokeWidth={1.75} />
          ),
        }}
      />
    </Tabs>
  );
}
