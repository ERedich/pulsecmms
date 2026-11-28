import { getAccessToken } from "./auth";

export const ORDER_TYPES = [
  "fault",
  "planned_repair",
  "unplanned_repair",
  "maintenance",
  "inspection",
] as const;

export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_TYPE_META: Record<
  OrderType,
  { label: string; color: string }
> = {
  fault: { label: "Störung", color: "#FECACA" },
  planned_repair: { label: "Geplante Instandsetzung", color: "#FED7AA" },
  unplanned_repair: { label: "Ungeplante Instandsetzung", color: "#FDE68A" },
  maintenance: { label: "Wartung", color: "#BBF7D0" },
  inspection: { label: "Inspektion", color: "#BFDBFE" },
};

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

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; color: string }
> = {
  planning: { label: "Planung", color: "#E2E8F0" },
  open: { label: "Offen", color: "#BFDBFE" },
  started: { label: "Gestartet", color: "#FDE68A" },
  waiting: { label: "Warten", color: "#FED7AA" },
  resumed: { label: "Aufgenommen", color: "#C7D2FE" },
  done: { label: "Erledigt", color: "#BBF7D0" },
  closed: { label: "Beendet", color: "#D1D5DB" },
};

export const ORDER_STEPS = [
  "start",
  "wait",
  "resume",
  "complete",
  "close",
] as const;

export type OrderStep = (typeof ORDER_STEPS)[number];

export const ORDER_STEP_LABELS: Record<OrderStep, string> = {
  start: "Starten",
  wait: "Warten",
  resume: "Aufnehmen",
  complete: "Erledigen",
  close: "Beenden",
};

export type ManagedOrder = {
  uid: string;
  key: string;
  title: string;
  type: OrderType;
  external: boolean;
  status: OrderStatus;
  assetKey: string;
  costCenterKey: string;
  costCenterName: string;
  employeeKey: string | null;
  employeeName: string | null;
  departmentKey: string | null;
  departmentName: string | null;
  supplierKey: string | null;
  supplierName: string | null;
  plannedStart: string;
  plannedDurationHours: number;
  plannedEnd: string;
  allowedSteps: OrderStep[];
};

export type OrderWriteInput = {
  title: string;
  type: OrderType;
  external: boolean;
  assetKey: string;
  costCenterKey: string;
  employeeKey: string | null;
  departmentKey: string | null;
  supplierKey: string | null;
  plannedStart: string;
  plannedDurationHours: number;
};

export class OrdersApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "OrdersApiError";
  }
}

async function authFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    throw new OrdersApiError("Nicht angemeldet", 401);
  }

  return fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
}

async function readError(response: Response): Promise<OrdersApiError> {
  let message = "Anfrage fehlgeschlagen";
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) {
      message = body.message.join(", ");
    } else if (typeof body.message === "string" && body.message.length > 0) {
      message = body.message;
    }
  } catch {
    // keep default message
  }
  return new OrdersApiError(message, response.status);
}

export async function listOrders(): Promise<ManagedOrder[]> {
  const response = await authFetch("/api/orders");
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedOrder[];
}

export async function peekNextOrderKey(): Promise<string> {
  const response = await authFetch("/api/orders/next-key");
  if (!response.ok) {
    throw await readError(response);
  }
  const body = (await response.json()) as { key: string };
  return body.key;
}

export async function getOrder(key: string): Promise<ManagedOrder> {
  const response = await authFetch(`/api/orders/${encodeURIComponent(key)}`);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedOrder;
}

export async function createOrder(
  input: OrderWriteInput,
): Promise<ManagedOrder> {
  const response = await authFetch("/api/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedOrder;
}

export async function updateOrder(
  currentKey: string,
  input: OrderWriteInput,
): Promise<ManagedOrder> {
  const response = await authFetch(
    `/api/orders/${encodeURIComponent(currentKey)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedOrder;
}

export async function applyOrderStep(
  key: string,
  step: OrderStep,
): Promise<ManagedOrder> {
  const response = await authFetch(
    `/api/orders/${encodeURIComponent(key)}/steps`,
    {
      method: "POST",
      body: JSON.stringify({ step }),
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedOrder;
}

export async function deleteOrder(key: string): Promise<void> {
  const response = await authFetch(`/api/orders/${encodeURIComponent(key)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw await readError(response);
  }
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Local datetime-local value from ISO / Date. */
export function toDatetimeLocalValue(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** ISO from datetime-local value. */
export function fromDatetimeLocalValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }
  return date.toISOString();
}
