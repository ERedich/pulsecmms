import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";

type ChipProps = {
  label: string;
  backgroundColor?: string;
  color?: string;
  icon?: ReactNode;
};

export function Chip({
  label,
  backgroundColor = colors.surfaceContainerHigh,
  color = colors.onSurface,
  icon,
}: ChipProps) {
  return (
    <View style={[styles.chip, { backgroundColor }]}>
      {icon}
      <Text style={[styles.label, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
});
