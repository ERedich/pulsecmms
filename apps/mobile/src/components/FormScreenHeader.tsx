import { IconArrowLeft } from "@tabler/icons-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";
import { Chip } from "./Chip";

type FormScreenHeaderProps = {
  title: string;
  onBack: () => void;
  actions: ReactNode;
  error?: string | null;
  badge?: { label: string; color: string } | null;
};

export function FormScreenHeader({
  title,
  onBack,
  actions,
  error,
  badge,
}: FormScreenHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Zurück: ${title}`}
          onPress={onBack}
          style={styles.back}
          hitSlop={8}
        >
          <IconArrowLeft size={18} color={colors.onSurface} />
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </Pressable>
        {badge ? (
          <Chip label={badge.label} backgroundColor={badge.color} color="#000000" />
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.actions}
      >
        {actions}
      </ScrollView>
      {error ? (
        <Text style={styles.error} numberOfLines={3}>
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
    gap: 8,
  },
  back: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: "600",
    color: colors.onSurface,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  error: {
    fontSize: 13,
    color: colors.error,
  },
});
