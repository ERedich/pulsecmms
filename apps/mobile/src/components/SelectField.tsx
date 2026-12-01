import { IconChevronDown, IconSearch, IconX } from "@tabler/icons-react-native";
import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { textIncludes } from "../lib/search";
import { colors } from "../theme/colors";
import { Button } from "./Button";

export type SelectOption = {
  value: string;
  label: string;
  keywords?: string[];
  disabled?: boolean;
};

type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  required?: boolean;
  hint?: string;
  emptyText?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
};

export function SelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  hint,
  emptyText = "Keine Treffer",
  allowEmpty = false,
  emptyLabel = "—",
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((item) => item.value === value);
  const display = selected?.label ?? (value ? value : emptyLabel);

  const filtered = useMemo(() => {
    const list = allowEmpty
      ? [{ value: "", label: emptyLabel, keywords: [emptyLabel] }, ...options]
      : options;
    if (!query.trim()) return list;
    return list.filter((item) => {
      const haystack = [item.label, item.value, ...(item.keywords ?? [])].join(
        " ",
      );
      return textIncludes(haystack, query);
    });
  }, [allowEmpty, emptyLabel, options, query]);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          setQuery("");
          setOpen(true);
        }}
        style={[styles.field, required ? styles.required : null]}
      >
        <Text style={styles.label}>
          {label}
          {required ? " *" : ""}
        </Text>
        <View style={styles.valueRow}>
          <Text style={styles.value} numberOfLines={1}>
            {display}
          </Text>
          <IconChevronDown size={18} color={colors.onSurfaceVariant} />
        </View>
      </Pressable>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modal} edges={["top", "bottom"]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{label}</Text>
            <Button
              label="Schließen"
              variant="ghost"
              onPress={() => setOpen(false)}
              icon={<IconX size={18} color={colors.onSurface} />}
            />
          </View>
          <View style={styles.searchRow}>
            <IconSearch size={18} color={colors.onSurfaceVariant} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Suchen…"
              placeholderTextColor={colors.onSurfaceVariant}
              style={styles.searchInput}
              autoFocus
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value || "__empty"}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.empty}>{emptyText}</Text>
            }
            renderItem={({ item }) => {
              const selectedItem = item.value === value;
              return (
                <Pressable
                  disabled={item.disabled}
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  style={[
                    styles.option,
                    selectedItem ? styles.optionSelected : null,
                    item.disabled ? styles.optionDisabled : null,
                  ]}
                >
                  <Text style={styles.optionLabel}>{item.label}</Text>
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
  },
  field: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 8,
    justifyContent: "center",
  },
  required: {
    borderColor: "rgba(186, 26, 26, 0.6)",
  },
  label: {
    position: "absolute",
    left: 12,
    top: 6,
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  value: {
    flex: 1,
    fontSize: 16,
    color: colors.onSurface,
  },
  hint: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  modal: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.onSurface,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 12,
    paddingHorizontal: 12,
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: 4,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.onSurface,
    padding: 0,
  },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  optionSelected: {
    backgroundColor: colors.surfaceContainer,
  },
  optionDisabled: {
    opacity: 0.4,
  },
  optionLabel: {
    fontSize: 16,
    color: colors.onSurface,
  },
  empty: {
    padding: 24,
    textAlign: "center",
    color: colors.onSurfaceVariant,
  },
});
