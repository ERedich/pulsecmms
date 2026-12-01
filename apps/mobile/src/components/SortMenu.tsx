import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../theme/colors";

export type SortOption<T extends string> = {
  value: T;
  label: string;
};

type SortMenuProps<T extends string> = {
  visible: boolean;
  options: SortOption<T>[];
  active: T;
  direction: "asc" | "desc";
  onClose: () => void;
  onSelect: (value: T) => void;
};

export function SortMenu<T extends string>({
  visible,
  options,
  active,
  direction,
  onClose,
  onSelect,
}: SortMenuProps<T>) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <SafeAreaView style={styles.sheetWrap} edges={["bottom"]}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.title}>Sortierung</Text>
            {options.map((option) => {
              const isActive = option.value === active;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => onSelect(option.value)}
                  style={[styles.option, isActive ? styles.optionActive : null]}
                >
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  {isActive ? (
                    <Text style={styles.direction}>
                      {direction === "asc" ? "↑" : "↓"}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </Pressable>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(28, 27, 32, 0.35)",
    justifyContent: "flex-end",
  },
  sheetWrap: {
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  optionActive: {
    backgroundColor: colors.surfaceContainer,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.onSurface,
  },
  direction: {
    fontSize: 16,
    color: colors.onSurfaceVariant,
  },
});
