import { IconX } from "@tabler/icons-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";

type SaveButtonGroupProps = {
  saving: boolean;
  disabled?: boolean;
  onSave: () => void;
  onSaveAndClose: () => void;
};

export function SaveButtonGroup({
  saving,
  disabled = false,
  onSave,
  onSaveAndClose,
}: SaveButtonGroupProps) {
  const isDisabled = disabled || saving;
  return (
    <View style={styles.group}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Speichern und geöffnet lassen"
        disabled={isDisabled}
        onPress={onSave}
        style={[styles.left, isDisabled ? styles.disabled : null]}
      >
        <Text style={styles.label}>{saving ? "Speichern…" : "Speichern"}</Text>
      </Pressable>
      <View style={styles.divider} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Speichern und schließen"
        disabled={isDisabled}
        onPress={onSaveAndClose}
        style={[styles.right, isDisabled ? styles.disabled : null]}
      >
        <IconX size={18} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  left: {
    minHeight: 36,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  right: {
    minHeight: 36,
    width: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onPrimary,
  },
  disabled: {
    opacity: 0.5,
  },
});
