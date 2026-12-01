import { useRef, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "../theme/colors";

const DOUBLE_TAP_MS = 300;

type ListRowProps = {
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  children: ReactNode;
  left?: ReactNode;
  style?: object;
};

export function ListRow({
  selected,
  onSelect,
  onOpen,
  children,
  left,
  style,
}: ListRowProps) {
  const lastTap = useRef(0);

  return (
    <Pressable
      onPress={() => {
        const now = Date.now();
        if (now - lastTap.current < DOUBLE_TAP_MS) {
          lastTap.current = 0;
          onOpen();
          return;
        }
        lastTap.current = now;
        onSelect();
      }}
      style={[
        styles.row,
        selected ? styles.selected : null,
        style,
      ]}
    >
      {left}
      <View style={styles.content}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
    backgroundColor: colors.background,
  },
  selected: {
    backgroundColor: colors.surfaceContainer,
  },
  content: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
});
