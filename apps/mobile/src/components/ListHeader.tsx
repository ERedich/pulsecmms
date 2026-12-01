import { IconLogout, IconSortAscending } from "@tabler/icons-react-native";
import type { ReactNode } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";
import { Button } from "./Button";

type ListHeaderProps = {
  title: string;
  count: number | null;
  onLogout: () => void;
  search: ReactNode;
  actions: ReactNode;
  sortLabel?: string;
  onSortPress?: () => void;
  error?: string | null;
};

export function ListHeader({
  title,
  count,
  onLogout,
  search,
  actions,
  sortLabel,
  onSortPress,
  error,
}: ListHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {count !== null ? (
            <Text style={styles.count}>[{count}]</Text>
          ) : null}
        </View>
        <Button
          label="Abmelden"
          variant="ghost"
          compact
          accessibilityLabel="Abmelden"
          icon={<IconLogout size={18} color={colors.onSurface} />}
          onPress={() => {
            Alert.alert("Abmelden", "Sitzung beenden?", [
              { text: "Abbrechen", style: "cancel" },
              {
                text: "Abmelden",
                style: "destructive",
                onPress: () => {
                  void onLogout();
                },
              },
            ]);
          }}
        />
      </View>

      {search}

      <View style={styles.actionsRow}>
        {actions}
        {onSortPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sortierung: ${sortLabel ?? "Sortieren"}`}
            onPress={onSortPress}
            style={styles.sortButton}
          >
            <IconSortAscending size={18} color={colors.onSurface} />
            <Text style={styles.sortLabel} numberOfLines={1}>
              {sortLabel ?? "Sortieren"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text style={styles.error} numberOfLines={2}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
    backgroundColor: colors.background,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.onSurface,
  },
  count: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  sortButton: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 8,
  },
  sortLabel: {
    maxWidth: 120,
    fontSize: 13,
    fontWeight: "600",
    color: colors.onSurface,
  },
  error: {
    fontSize: 13,
    color: colors.error,
  },
});
