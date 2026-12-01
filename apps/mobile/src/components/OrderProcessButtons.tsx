import {
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
} from "@tabler/icons-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import type { OrderStep } from "../lib/orders";
import { colors } from "../theme/colors";

const PASTEL = {
  start: "#BBF7D0",
  pause: "#FDE68A",
  stop: "#FECACA",
} as const;

type ProcessAction = "start" | "pause" | "stop";

function resolveStep(
  action: ProcessAction,
  allowedSteps: readonly OrderStep[],
): OrderStep | null {
  switch (action) {
    case "start":
      if (allowedSteps.includes("start")) return "start";
      if (allowedSteps.includes("resume")) return "resume";
      return null;
    case "pause":
      return allowedSteps.includes("wait") ? "wait" : null;
    case "stop":
      if (allowedSteps.includes("complete")) return "complete";
      if (allowedSteps.includes("close")) return "close";
      return null;
  }
}

const ACTION_DEFS: Array<{
  action: ProcessAction;
  label: string;
  color: string;
  icon: typeof IconPlayerPlay;
}> = [
  {
    action: "start",
    label: "Start",
    color: PASTEL.start,
    icon: IconPlayerPlay,
  },
  {
    action: "pause",
    label: "Pause",
    color: PASTEL.pause,
    icon: IconPlayerPause,
  },
  {
    action: "stop",
    label: "Stop",
    color: PASTEL.stop,
    icon: IconPlayerStop,
  },
];

type OrderProcessButtonsProps = {
  allowedSteps: readonly OrderStep[];
  disabled?: boolean;
  onStep: (step: OrderStep) => void;
};

export function OrderProcessButtons({
  allowedSteps,
  disabled = false,
  onStep,
}: OrderProcessButtonsProps) {
  const visible = ACTION_DEFS.flatMap((item) => {
    const step = resolveStep(item.action, allowedSteps);
    return step ? [{ ...item, step }] : [];
  });

  if (visible.length === 0) return null;

  return (
    <View style={styles.row}>
      {visible.map((item) => {
        const Icon = item.icon;
        return (
          <Pressable
            key={item.action}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            disabled={disabled}
            onPress={() => onStep(item.step)}
            style={[
              styles.button,
              { backgroundColor: item.color },
              disabled ? styles.disabled : null,
            ]}
          >
            <Icon size={18} color={colors.onSurface} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 6,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.5,
  },
});
