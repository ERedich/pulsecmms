import { getAccessToken } from "./auth";

export type LayoutKind = "system" | "customer";
export type LayoutView = "lp" | "ep";
export type LayoutSortDirection = "asc" | "desc";
export type LayoutColSpan = 1 | 2 | 3;

export type LayoutColumnDefinition = {
  id: string;
  visible: boolean;
  width: number | null;
};

export type LayoutSortDefinition = {
  columnId: string;
  direction: LayoutSortDirection;
};

export type LayoutListDefinition = {
  columns: LayoutColumnDefinition[];
  sort: LayoutSortDefinition[];
  groupBy: string[];
};

export type LayoutFormFieldDefinition = {
  id: string;
  visible: boolean;
  colSpan: LayoutColSpan;
  required: boolean;
  active: boolean;
  /** Feld beginnt in einer neuen Grid-Zeile. */
  rowBreak: boolean;
};

export type LayoutFormSectionDefinition = {
  id: string;
  title: string | null;
  custom: boolean;
  fields: LayoutFormFieldDefinition[];
};

export type LayoutFormDefinition = {
  sections: LayoutFormSectionDefinition[];
};

export type LayoutDefinition = {
  list: LayoutListDefinition;
  form: LayoutFormDefinition;
};

export type LayoutFieldMeta = {
  id: string;
  label: string;
  sectionId: string;
  requiredListVisible: boolean;
  requiredFormVisible: boolean;
  required: boolean;
  active: boolean;
  systemAttributes: boolean;
};

export type LayoutFormSectionMeta = {
  id: string;
  title: string;
  icon: string;
};

export type ManagedLayout = {
  uid: string | null;
  key: string;
  name: string;
  appKey: string;
  appLabel: string;
  kind: LayoutKind;
  sourceSystemKey: string | null;
  definition: LayoutDefinition;
  /** Shared field pool for LP and EP. */
  fields: LayoutFieldMeta[];
  formSections: LayoutFormSectionMeta[];
  assignedUserKeys: string[];
  site: { key: string; name: string; colorCode: string } | null;
};

export type LayoutCreateInput = {
  sourceSystemKey: string;
  key: string;
  name: string;
  definition?: LayoutDefinition;
  assignedUserKeys?: string[];
};

export type LayoutUpdateInput = {
  key?: string;
  name?: string;
  definition?: LayoutDefinition;
  assignedUserKeys?: string[];
};

export class LayoutsApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "LayoutsApiError";
  }
}

async function authFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    throw new LayoutsApiError("Nicht angemeldet", 401);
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

async function readError(response: Response): Promise<LayoutsApiError> {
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
  return new LayoutsApiError(message, response.status);
}

export async function listLayouts(): Promise<ManagedLayout[]> {
  const response = await authFetch("/api/layouts");
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedLayout[];
}

export async function getSystemLayout(key: string): Promise<ManagedLayout> {
  const response = await authFetch(
    `/api/layouts/system/${encodeURIComponent(key)}`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedLayout;
}

export async function getLayout(key: string): Promise<ManagedLayout> {
  const response = await authFetch(
    `/api/layouts/${encodeURIComponent(key)}`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedLayout;
}

export async function resolveLayout(appKey: string): Promise<ManagedLayout> {
  const response = await authFetch(
    `/api/layouts/resolved?app=${encodeURIComponent(appKey)}`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedLayout;
}

export async function createLayout(
  input: LayoutCreateInput,
): Promise<ManagedLayout> {
  const response = await authFetch("/api/layouts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedLayout;
}

export async function updateLayout(
  currentKey: string,
  input: LayoutUpdateInput,
): Promise<ManagedLayout> {
  const response = await authFetch(
    `/api/layouts/${encodeURIComponent(currentKey)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedLayout;
}

export async function deleteLayout(key: string): Promise<void> {
  const response = await authFetch(
    `/api/layouts/${encodeURIComponent(key)}`,
    {
      method: "DELETE",
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
}

export function kindLabel(kind: LayoutKind): string {
  return kind === "system" ? "System" : "Kunde";
}

export function viewLabel(view: LayoutView): string {
  return view === "lp" ? "LP" : "EP";
}

export function parseLayoutView(value: string | null | undefined): LayoutView {
  return value === "ep" ? "ep" : "lp";
}

export function emptyDefinition(): LayoutDefinition {
  return {
    list: { columns: [], sort: [], groupBy: [] },
    form: { sections: [] },
  };
}

export function fieldLabel(
  layout: Pick<ManagedLayout, "fields">,
  fieldId: string,
): string {
  return layout.fields.find((field) => field.id === fieldId)?.label ?? fieldId;
}

/** @deprecated Use fieldLabel — same pool for LP/EP. */
export function columnLabel(
  layout: Pick<ManagedLayout, "fields">,
  columnId: string,
): string {
  return fieldLabel(layout, columnId);
}

export function isColumnRequired(
  layout: Pick<ManagedLayout, "fields">,
  columnId: string,
): boolean {
  return (
    layout.fields.find((field) => field.id === columnId)?.requiredListVisible ??
    false
  );
}

export function formFieldLabel(
  layout: Pick<ManagedLayout, "fields">,
  fieldId: string,
): string {
  return fieldLabel(layout, fieldId);
}

export function isFormFieldRequired(
  layout: Pick<ManagedLayout, "fields">,
  fieldId: string,
): boolean {
  return (
    layout.fields.find((field) => field.id === fieldId)?.requiredFormVisible ??
    false
  );
}

export function hasSystemFieldAttributes(
  layout: Pick<ManagedLayout, "fields">,
  fieldId: string,
): boolean {
  return (
    layout.fields.find((field) => field.id === fieldId)?.systemAttributes ??
    false
  );
}

export function resolveFieldRequired(
  layout: Pick<ManagedLayout, "fields">,
  field: Pick<LayoutFormFieldDefinition, "id" | "required">,
): boolean {
  const meta = layout.fields.find((entry) => entry.id === field.id);
  if (meta?.systemAttributes) return meta.required;
  return Boolean(field.required);
}

export function resolveFieldActive(
  layout: Pick<ManagedLayout, "fields">,
  field: Pick<LayoutFormFieldDefinition, "id" | "active">,
): boolean {
  const meta = layout.fields.find((entry) => entry.id === field.id);
  if (meta?.systemAttributes) return meta.active;
  return field.active !== false;
}

/** Force system field Pflicht/Aktiv from catalog meta into the definition. */
export function syncSystemFieldAttributes(
  definition: LayoutDefinition,
  fields: LayoutFieldMeta[],
): LayoutDefinition {
  return {
    ...definition,
    form: {
      sections: definition.form.sections.map((section) => ({
        ...section,
        fields: section.fields.map((field) => {
          const meta = fields.find((entry) => entry.id === field.id);
          if (meta?.systemAttributes) {
            return {
              ...field,
              required: meta.required,
              active: meta.active,
              rowBreak: Boolean(field.rowBreak),
            };
          }
          return {
            ...field,
            required: Boolean(field.required),
            active: field.active !== false,
            rowBreak: Boolean(field.rowBreak),
          };
        }),
      })),
    },
  };
}

export function formSectionMeta(
  layout: Pick<ManagedLayout, "formSections">,
  sectionId: string,
): LayoutFormSectionMeta | undefined {
  return layout.formSections.find((section) => section.id === sectionId);
}

export function resolveSectionTitle(
  section: Pick<LayoutFormSectionDefinition, "id" | "title" | "custom">,
  layout: Pick<ManagedLayout, "formSections">,
): string {
  const override = section.title?.trim();
  if (override) return override;
  if (section.custom) return "Neue Sektion";
  return formSectionMeta(layout, section.id)?.title ?? section.id;
}

export function colSpanClass(colSpan: LayoutColSpan): string {
  if (colSpan === 3) return "col-span-1 md:col-span-2 xl:col-span-3";
  if (colSpan === 2) return "col-span-1 md:col-span-2";
  return "col-span-1";
}

/** Auto-Spalten zählen so, wenn mindestens eine Spalte eine feste Breite hat. */
export const DEFAULT_LIST_COLUMN_WIDTH = 160;

/**
 * Anteil an der Tabellenbreite. Ohne feste Breiten bleibt die Tabelle gleichmäßig.
 * Eine gesetzte Breite verhält sich zur Default-Breite; 320 ist damit doppelt so breit.
 */
export function listColumnWidthStyle(
  columns: ReadonlyArray<{ width: number | null }>,
  index: number,
): { width: string } | undefined {
  if (!columns.some((column) => column.width != null)) return undefined;
  const weights = columns.map(
    (column) => column.width ?? DEFAULT_LIST_COLUMN_WIDTH,
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const weight = weights[index];
  if (total <= 0 || weight == null) return undefined;
  return { width: `${(weight / total) * 100}%` };
}
