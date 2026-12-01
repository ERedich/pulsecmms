import {
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
} from "@tabler/icons-react";
import type { OrderStep } from "../lib/orders";
import { ORDER_STEP_LABELS } from "../lib/orders";
import { tokenTone } from "../lib/tokenTone";
import { HoverTooltip } from "./HoverTooltip";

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

type OrderProcessButtonGroupProps = {
  allowedSteps: readonly OrderStep[];
  disabled?: boolean;
  disabledHint?: string;
  onStep: (step: OrderStep) => void;
};

/**
 * Icon-only process controls. Only actions that are currently allowed
 * are rendered (Start when start/resume, Pause when wait, Stop when complete/close).
 */
export function OrderProcessButtonGroup({
  allowedSteps,
  disabled = false,
  disabledHint,
  onStep,
}: OrderProcessButtonGroupProps) {
  const visible = ACTION_DEFS.flatMap((item) => {
    const step = resolveStep(item.action, allowedSteps);
    return step ? [{ ...item, step }] : [];
  });

  // Unsaved create form: show a disabled Start as affordance.
  const startAction = ACTION_DEFS[0];
  const items =
    visible.length > 0
      ? visible
      : disabled && startAction
        ? [
            {
              ...startAction,
              step: null as OrderStep | null,
            },
          ]
        : [];

  if (items.length === 0) {
    return null;
  }

  return (
    <div
      className="inline-flex h-9 shrink-0 overflow-visible rounded border border-outline-variant"
      role="group"
      aria-label="Prozess"
    >
      {items.map((item, index) => {
        const isDisabled = disabled || item.step === null;
        const tone = tokenTone(item.color);
        const Icon = item.icon;
        const tooltip =
          disabled && disabledHint
            ? disabledHint
            : item.step
              ? ORDER_STEP_LABELS[item.step]
              : `${item.label} (nicht verfügbar)`;
        const isFirst = index === 0;
        const isLast = index === items.length - 1;

        return (
          <span key={item.action} className="contents">
            {index > 0 ? (
              <span
                className="my-1.5 w-px shrink-0 bg-outline-variant/70"
                aria-hidden
              />
            ) : null}
            <HoverTooltip label={tooltip} className="shrink-0">
              <button
                type="button"
                aria-label={item.label}
                disabled={isDisabled}
                onClick={() => {
                  if (item.step) onStep(item.step);
                }}
                className={[
                  "inline-flex h-full w-9 items-center justify-center transition-opacity disabled:pointer-events-none disabled:opacity-40",
                  isFirst ? "rounded-l-[calc(0.25rem-1px)]" : "",
                  isLast ? "rounded-r-[calc(0.25rem-1px)]" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={
                  tone
                    ? {
                        backgroundColor: tone.backgroundColor,
                        color: tone.color,
                      }
                    : undefined
                }
              >
                <Icon size={18} stroke={1.75} />
              </button>
            </HoverTooltip>
          </span>
        );
      })}
    </div>
  );
}
