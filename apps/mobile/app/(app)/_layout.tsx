import { Redirect, Stack } from "expo-router";
import { useAuth } from "../../src/context/AuthContext";

export default function AppLayout() {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/login" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="asset/new" />
      <Stack.Screen name="asset/[key]" />
      <Stack.Screen name="order/new" />
      <Stack.Screen name="order/[key]" />
    </Stack>
  );
}
