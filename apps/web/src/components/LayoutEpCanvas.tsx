import {
  IconAlertTriangle,
  IconCash,
  IconDots,
  IconEyeOff,
  IconForms,
  IconGripVertical,
  IconPlus,
  IconTrash,
  type Icon,
} from "@tabler/icons-react";
import { useMemo, type DragEvent } from "react";
import {
  colSpanClass,
  formFieldLabel,
  hasSystemFieldAttributes,
  isFormFieldRequired,
  resolveFieldActive,
  resolveFieldRequired,
  resolveSectionTitle,
  type LayoutColSpan,
  type LayoutFormDefinition,
  type LayoutFormFieldDefinition,
  type LayoutFormSectionDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import { FloatingField } from "./FloatingField";
import { FormSection } from "./FormSection";

const GRID_COLS = 3;

const SECTION_ICONS: Record<string, Icon> = {
  cash: IconCash,
  dots: IconDots,
  forms: IconForms,
};

function sectionIcon(iconKey: string | undefined): Icon {
  if (!iconKey) return IconForms;
  return SECTION_ICONS[iconKey] ?? IconForms;
}

type GridItem =
  | {
      type: "field";
      field: LayoutFormFieldDefinition;
      insertIndex: number;
    }
  | {
      type: "slot";
      key: string;
      insertIndex: number;
      trailingRow?: boolean;
    };

function buildGridItems(
  visibleFields: LayoutFormFieldDefinition[],
): GridItem[] {
  const items: GridItem[] = [];
  let used = 0;
  let fieldIndex = 0;

  for (const field of visibleFields) {
    const span = Math.min(Math.max(field.colSpan, 1), GRID_COLS);
    if (field.rowBreak && used > 0) {
      while (used < GRID_COLS) {
        items.push({
          type: "slot",
          key: `break-${fieldIndex}-${used}`,
          insertIndex: fieldIndex,
        });
        used += 1;
      }
      used = 0;
    }
    if (used > 0 && used + span > GRID_COLS) {
      while (used < GRID_COLS) {
        items.push({
          type: "slot",
          key: `fill-${fieldIndex}-${used}`,
          insertIndex: fieldIndex,
        });
        used += 1;
      }
      used = 0;
    }
    items.push({ type: "field", field, insertIndex: fieldIndex });
    used += span;
    if (used >= GRID_COLS) used = 0;
    fieldIndex += 1;
  }

  if (used > 0) {
    while (used < GRID_COLS) {
      items.push({
        type: "slot",
        key: `tail-${fieldIndex}-${used}`,
        insertIndex: fieldIndex,
      });
      used += 1;
    }
  }

  for (let col = 0; col < GRID_COLS; col += 1) {
    items.push({
      type: "slot",
      key: `new-row-${fieldIndex}-${col}`,
      insertIndex: fieldIndex,
      trailingRow: true,
    });
  }

  return items;
}

export type LayoutEpCanvasProps = {
  definition: LayoutFormDefinition;
  metaLayout: Pick<ManagedLayout, "formSections" | "fields">;
  readOnly: boolean;
  onFieldDragStart: (
    sectionId: string,
    fieldId: string,
    event: DragEvent,
  ) => void;
  onFieldDragEnd: () => void;
  onDropAt: (
    sectionId: string,
    insertIndex: number,
    event: DragEvent,
    options?: { rowBreak?: boolean },
  ) => void;
  onHideField: (sectionId: string, fieldId: string) => void;
  onUpdateField: (
    sectionId: string,
    fieldId: string,
    patch: Partial<LayoutFormFieldDefinition>,
  ) => void;
  onAddSection: () => void;
  onRenameSection: (sectionId: string, title: string) => void;
  onDeleteSection: (sectionId: string) => void;
  onPoolDragOver: (event: DragEvent) => void;
  onPoolDrop: (event: DragEvent) => void;
  hiddenFields: Array<{
    sectionId: string;
    field: LayoutFormFieldDefinition;
  }>;
  onShowField: (sectionId: string, fieldId: string) => void;
  hiddenFieldQuery: string;
  onHiddenFieldQueryChange: (value: string) => void;
};

export function LayoutEpCanvas(props: LayoutEpCanvasProps) {
  const {
    definition,
    metaLayout,
    readOnly,
    onFieldDragStart,
    onFieldDragEnd,
    onDropAt,
    onHideField,
    onUpdateField,
    onAddSection,
    onRenameSection,
    onDeleteSection,
    onPoolDragOver,
    onPoolDrop,
    hiddenFields,
    onShowField,
    hiddenFieldQuery,
    onHiddenFieldQueryChange,
  } = props;

  return (
    <div className="flex flex-col gap-8">
      {definition.sections.map((section) => (
        <SectionCanvas
          key={section.id}
          section={section}
          metaLayout={metaLayout}
          readOnly={readOnly}
          onFieldDragStart={onFieldDragStart}
          onFieldDragEnd={onFieldDragEnd}
          onDropAt={onDropAt}
          onHideField={onHideField}
          onUpdateField={onUpdateField}
          onRenameSection={onRenameSection}
          onDeleteSection={onDeleteSection}
        />
      ))}

      {!readOnly ? (
        <button
          type="button"
          onClick={onAddSection}
          className="inline-flex h-10 w-fit items-center gap-1.5 rounded border border-dashed border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <IconPlus size={16} stroke={1.75} />
          Sektion hinzufügen
        </button>
      ) : null}

      <div
        className="flex min-h-20 flex-col gap-3 border-t border-outline-variant pt-6"
        onDragOver={onPoolDragOver}
        onDrop={onPoolDrop}
      >
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold tracking-wide text-on-surface uppercase">
            Feld-Pool
          </h3>
          <p className="text-xs text-on-surface-variant">
            Nicht genutzte Felder. Hierher ziehen zum Entfernen aus dem Formular.
          </p>
        </div>
        <input
          type="search"
          aria-label="Ausgeblendete Felder suchen"
          value={hiddenFieldQuery}
          onChange={(event) => onHiddenFieldQueryChange(event.target.value)}
          placeholder="Suchen…"
          className="w-full max-w-md min-w-0 rounded border border-outline-variant bg-surface-container-lowest px-2 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        {hiddenFields.length === 0 ? (
          <p className="text-sm text-on-surface-variant">
            Keine ausgeblendeten Felder.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {hiddenFields.map(({ sectionId, field }) => (
              <li
                key={`${sectionId}:${field.id}`}
                draggable={!readOnly}
                onDragStart={(event) =>
                  onFieldDragStart(sectionId, field.id, event)
                }
                onDragEnd={onFieldDragEnd}
                className="flex flex-wrap items-center gap-3 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
              >
                {!readOnly ? (
                  <IconGripVertical
                    size={16}
                    stroke={1.75}
                    className="text-on-surface-variant"
                    aria-hidden
                  />
                ) : null}
                <span className="text-sm font-semibold text-on-surface">
                  {formFieldLabel(metaLayout, field.id)}
                </span>
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={() => onShowField(sectionId, field.id)}
                    className="ml-auto inline-flex h-8 items-center gap-1.5 rounded border border-outline-variant bg-surface px-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                  >
                    Einblenden
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function GridSlotPlaceholder() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 28"
      className="h-7 w-10 text-outline-variant opacity-45 transition-opacity group-hover:opacity-75"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="26"
        rx="3"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeDasharray="3 2"
      />
      <rect
        x="7"
        y="7"
        width="26"
        height="4"
        rx="1"
        fill="currentColor"
        fillOpacity="0.28"
      />
      <rect
        x="7"
        y="14"
        width="18"
        height="3"
        rx="1"
        fill="currentColor"
        fillOpacity="0.18"
      />
    </svg>
  );
}

function allowDrop(event: DragEvent) {
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
}

function SectionCanvas(props: {
  section: LayoutFormSectionDefinition;
  metaLayout: Pick<ManagedLayout, "formSections" | "fields">;
  readOnly: boolean;
  onFieldDragStart: (
    sectionId: string,
    fieldId: string,
    event: DragEvent,
  ) => void;
  onFieldDragEnd: () => void;
  onDropAt: (
    sectionId: string,
    insertIndex: number,
    event: DragEvent,
    options?: { rowBreak?: boolean },
  ) => void;
  onHideField: (sectionId: string, fieldId: string) => void;
  onUpdateField: (
    sectionId: string,
    fieldId: string,
    patch: Partial<LayoutFormFieldDefinition>,
  ) => void;
  onRenameSection: (sectionId: string, title: string) => void;
  onDeleteSection: (sectionId: string) => void;
}) {
  const {
    section,
    metaLayout,
    readOnly,
    onFieldDragStart,
    onFieldDragEnd,
    onDropAt,
    onHideField,
    onUpdateField,
    onRenameSection,
    onDeleteSection,
  } = props;

  const catalogMeta = metaLayout.formSections.find(
    (entry) => entry.id === section.id,
  );
  const title = resolveSectionTitle(section, metaLayout);
  const IconComponent = sectionIcon(
    section.custom ? "forms" : catalogMeta?.icon,
  );
  const isMisc = section.id === "misc";
  const visibleFields = useMemo(
    () => section.fields.filter((field) => field.visible),
    [section.fields],
  );
  const gridItems = useMemo(
    () => buildGridItems(visibleFields),
    [visibleFields],
  );

  const heading =
    !readOnly && !isMisc ? (
      <span className="inline-flex min-w-0 flex-1 items-center gap-2">
        <input
          type="text"
          aria-label="Sektionsname"
          value={section.title ?? title}
          onChange={(event) => onRenameSection(section.id, event.target.value)}
          onClick={(event) => event.stopPropagation()}
          className="min-w-0 flex-1 rounded border border-outline-variant bg-surface-container-lowest px-2 py-1 text-sm font-semibold tracking-wide text-on-surface uppercase focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          placeholder={catalogMeta?.title ?? "Sektionsname"}
        />
        {section.custom ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDeleteSection(section.id);
            }}
            className="inline-flex h-8 items-center gap-1 rounded border border-error/40 bg-surface px-2 text-xs font-semibold text-error transition-colors hover:bg-error-container/40"
          >
            <IconTrash size={14} stroke={1.75} />
            Löschen
          </button>
        ) : null}
      </span>
    ) : (
      title
    );

  const isEmpty = visibleFields.length === 0 && !isMisc;

  return (
    <FormSection
      headingId={`layout-ep-section-${section.id}`}
      title={heading}
      icon={IconComponent}
      defaultOpen={!isMisc}
    >
      {isEmpty ? (
        <p className="mb-3 flex items-start gap-2 text-sm text-error/80">
          <IconAlertTriangle
            size={16}
            stroke={1.75}
            className="mt-0.5 shrink-0"
            aria-hidden
          />
          <span>Leere Sektionen werden nicht im Layout dargestellt</span>
        </p>
      ) : null}
      <div
        className="grid w-full grid-cols-3 gap-5"
        onDragOver={readOnly ? undefined : allowDrop}
        onDrop={
          readOnly
            ? undefined
            : (event) =>
                onDropAt(section.id, visibleFields.length, event)
        }
      >
        {gridItems.map((item) => {
          if (item.type === "slot") {
            return (
              <div
                key={item.key}
                role="button"
                tabIndex={readOnly ? -1 : 0}
                aria-disabled={readOnly}
                onDragOver={readOnly ? undefined : allowDrop}
                onDrop={
                  readOnly
                    ? undefined
                    : (event) =>
                        onDropAt(section.id, item.insertIndex, event, {
                          rowBreak: Boolean(item.trailingRow),
                        })
                }
                className={[
                  "group relative flex min-h-12 items-center justify-center rounded border border-dashed border-outline-variant bg-surface-container-lowest/40 transition-colors",
                  readOnly
                    ? "opacity-40"
                    : "hover:border-primary hover:bg-primary/5",
                  item.trailingRow ? "border-primary/30" : "",
                ].join(" ")}
                aria-label={
                  item.trailingRow
                    ? "Neue Zeile — Feld hier ablegen"
                    : "Freies Feld — hier ablegen"
                }
              >
                <GridSlotPlaceholder />
              </div>
            );
          }

          const field = item.field;
          const lockedVisible = isFormFieldRequired(metaLayout, field.id);
          const attributesLocked = hasSystemFieldAttributes(
            metaLayout,
            field.id,
          );
          const requiredChecked = resolveFieldRequired(metaLayout, field);
          const activeChecked = resolveFieldActive(metaLayout, field);
          const label = formFieldLabel(metaLayout, field.id);
          return (
            <div
              key={field.id}
              draggable={!readOnly}
              onDragStart={(event) =>
                onFieldDragStart(section.id, field.id, event)
              }
              onDragEnd={onFieldDragEnd}
              onDragOver={readOnly ? undefined : allowDrop}
              onDrop={
                readOnly
                  ? undefined
                  : (event) =>
                      onDropAt(section.id, item.insertIndex, event)
              }
              className={[
                "rounded border border-outline-variant bg-surface-container-lowest p-3",
                colSpanClass(field.colSpan),
              ].join(" ")}
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {!readOnly ? (
                  <IconGripVertical
                    size={16}
                    stroke={1.75}
                    className="text-on-surface-variant"
                    aria-hidden
                  />
                ) : null}
                <span className="text-sm font-semibold text-on-surface">
                  {label}
                </span>
                <label className="ml-auto flex items-center gap-2 text-xs text-on-surface-variant">
                  Breite
                  <select
                    aria-label={`Spaltenbreite ${label}`}
                    value={field.colSpan}
                    disabled={readOnly}
                    onChange={(event) =>
                      onUpdateField(section.id, field.id, {
                        colSpan: Number(event.target.value) as LayoutColSpan,
                      })
                    }
                    className="rounded border border-outline-variant bg-surface px-2 py-1 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                  </select>
                </label>
                {!readOnly ? (
                  <button
                    type="button"
                    disabled={lockedVisible}
                    title={
                      lockedVisible
                        ? "Feld kann nicht entfernt werden"
                        : "Aus dem Formular entfernen"
                    }
                    onClick={() => onHideField(section.id, field.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded border border-outline-variant bg-surface px-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-40"
                  >
                    <IconEyeOff size={14} stroke={1.75} />
                    Entfernen
                  </button>
                ) : null}
              </div>
              <div className="mb-3 flex flex-wrap items-center gap-4">
                <label
                  className={[
                    "inline-flex items-center gap-2 text-xs font-semibold text-on-surface",
                    readOnly || attributesLocked
                      ? "pointer-events-none opacity-60"
                      : "",
                  ].join(" ")}
                  title={
                    attributesLocked
                      ? "Systemfeld — Pflicht nicht änderbar"
                      : undefined
                  }
                >
                  <input
                    type="checkbox"
                    checked={requiredChecked}
                    disabled={readOnly || attributesLocked}
                    readOnly={attributesLocked}
                    onChange={(event) =>
                      onUpdateField(section.id, field.id, {
                        required: event.target.checked,
                      })
                    }
                    className="size-4 rounded border-outline-variant text-primary focus:ring-primary disabled:cursor-not-allowed"
                  />
                  Pflicht
                </label>
                <label
                  className={[
                    "inline-flex items-center gap-2 text-xs font-semibold text-on-surface",
                    readOnly || attributesLocked
                      ? "pointer-events-none opacity-60"
                      : "",
                  ].join(" ")}
                  title={
                    attributesLocked
                      ? "Systemfeld — Aktiv nicht änderbar"
                      : undefined
                  }
                >
                  <input
                    type="checkbox"
                    checked={activeChecked}
                    disabled={readOnly || attributesLocked}
                    readOnly={attributesLocked}
                    onChange={(event) =>
                      onUpdateField(section.id, field.id, {
                        active: event.target.checked,
                      })
                    }
                    className="size-4 rounded border-outline-variant text-primary focus:ring-primary disabled:cursor-not-allowed"
                  />
                  Aktiv
                </label>
              </div>
              <FloatingField
                id={`layout-ep-preview-${section.id}-${field.id}`}
                label={label}
                value="Beispiel"
                onChange={() => undefined}
                required={requiredChecked}
                readOnly={!activeChecked}
              />
            </div>
          );
        })}
        {isMisc ? (
          <div className="col-span-1 rounded border border-dashed border-outline-variant bg-surface-container-lowest p-3 opacity-80">
            <p className="mb-2 text-xs font-semibold text-on-surface-variant">
              Fest (nicht im Layout)
            </p>
            <FloatingField
              id="layout-ep-preview-misc-guid"
              label="GUID"
              value="—"
              onChange={() => undefined}
              readOnly
            />
          </div>
        ) : null}
      </div>
    </FormSection>
  );
}
