import { IconEye, IconEyeOff, IconLock, IconUser } from "@tabler/icons-react-native";
import { Redirect } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../src/components/Button";
import { TextField } from "../src/components/TextField";
import { useAuth } from "../src/context/AuthContext";
import { colors } from "../src/theme/colors";

export default function LoginScreen() {
  const { user, login } = useAuth();
  const [loginName, setLoginName] = useState("m.weber");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Redirect href="/(app)/(tabs)/assets" />;
  }

  async function onSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      await login({ loginName, password, rememberMe });
    } catch {
      setError("Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.content}>
          <Text style={styles.brand}>Pulse</Text>
          <Text style={styles.subtitle}>CMMS – Anmeldung</Text>

          <View style={styles.form}>
            <TextField
              label="Login"
              value={loginName}
              onChangeText={setLoginName}
              required
              autoCapitalize="none"
              rightAdornment={
                <IconUser size={18} color={colors.onSurfaceVariant} />
              }
            />
            <TextField
              label="Passwort"
              value={password}
              onChangeText={setPassword}
              required
              secureTextEntry={!showPassword}
              rightAdornment={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Passwort verbergen" : "Passwort anzeigen"
                  }
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}
                >
                  {showPassword ? (
                    <IconEyeOff size={18} color={colors.onSurfaceVariant} />
                  ) : (
                    <IconEye size={18} color={colors.onSurfaceVariant} />
                  )}
                </Pressable>
              }
            />

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rememberMe }}
              onPress={() => setRememberMe((v) => !v)}
              style={styles.remember}
            >
              <View style={[styles.checkbox, rememberMe ? styles.checked : null]}>
                {rememberMe ? <IconLock size={12} color={colors.onPrimary} /> : null}
              </View>
              <Text style={styles.rememberLabel}>Angemeldet bleiben</Text>
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Button
              label="Anmelden"
              variant="primary"
              loading={submitting}
              onPress={() => {
                void onSubmit();
              }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 8,
  },
  brand: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.onSurface,
  },
  subtitle: {
    fontSize: 16,
    color: colors.onSurfaceVariant,
    marginBottom: 24,
  },
  form: {
    gap: 16,
  },
  remember: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  checked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  rememberLabel: {
    fontSize: 14,
    color: colors.onSurface,
  },
  error: {
    fontSize: 14,
    color: colors.error,
  },
});
