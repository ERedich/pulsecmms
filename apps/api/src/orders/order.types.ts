export const ORDER_TYPES = [
  "fault",
  "planned_repair",
  "unplanned_repair",
  "maintenance",
  "inspection",
] as const;

export type OrderType = (typeof ORDER_TYPES)[number];

export function isOrderType(value: string): value is OrderType {
  return (ORDER_TYPES as readonly string[]).includes(value);
}

export const ORDER_STATUSES = [
  "planning",
  "open",
  "started",
  "waiting",
  "resumed",
  "done",
  "closed",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export const ORDER_STEPS = [
  "start",
  "wait",
  "resume",
  "complete",
  "close",
] as const;

export type OrderStep = (typeof ORDER_STEPS)[number];

export function isOrderStep(value: string): value is OrderStep {
  return (ORDER_STEPS as readonly string[]).includes(value);
}

/** Allowed transitions: from status → step → to status */
export const ORDER_STEP_TRANSITIONS: Record<
  OrderStatus,
  Partial<Record<OrderStep, OrderStatus>>
> = {
  planning: { start: "started" },
  open: { start: "started" },
  started: { wait: "waiting", complete: "done" },
  waiting: { resume: "resumed", complete: "done" },
  resumed: { wait: "waiting", complete: "done" },
  done: { close: "closed" },
  closed: {},
};

export function nextStatusForStep(
  status: OrderStatus,
  step: OrderStep,
): OrderStatus | null {
  return ORDER_STEP_TRANSITIONS[status][step] ?? null;
}

export function allowedStepsForStatus(status: OrderStatus): OrderStep[] {
  return Object.keys(ORDER_STEP_TRANSITIONS[status]) as OrderStep[];
}
