import {
  IconCash,
  IconDots,
  IconForms,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import type { SiteRef } from "../lib/auth";
import {
  colSpanClass,
  formFieldLabel,
  formSectionMeta,
  resolveFieldActive,
  resolveFieldRequired,
  resolveSectionTitle,
  type LayoutFormDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import { FloatingField } from "./FloatingField";
import { FormSection } from "./FormSection";
import { MiscFormSection } from "./MiscFormSection";
import { Modal, useModalClose } from "./Modal";

const SECTION_ICONS: Record<string, Icon> = {
  cash: IconCash,
  dots: IconDots,
  forms: IconForms,
};

function sectionIcon(iconKey: string | undefined): Icon {
  if (!iconKey) return IconForms;
  return SECTION_ICONS[iconKey] ?? IconForms;
}

type LayoutFormPreviewModalProps = {
  definition: LayoutFormDefinition;
  metaLayout: Pick<ManagedLayout, "formSections" | "fields">;
  title: string;
  site?: Pick<SiteRef, "key" | "name" | "colorCode"> | null;
  onClose: () => void;
};

function PreviewField(props: {
  id: string;
  label: string;
  value: string;
  required: boolean;
  readOnly: boolean;
}) {
  return (
    <FloatingField
      id={props.id}
      label={props.label}
      value={props.value}
      onChange={() => undefined}
      required={props.required}
      readOnly={props.readOnly}
    />
  );
}

function fieldCellClass(colSpan: 1 | 2 | 3, rowBreak: boolean): string {
  return [colSpanClass(colSpan), rowBreak ? "col-start-1" : ""]
    .filter(Boolean)
    .join(" ");
}

function LayoutFormPreviewBody(props: {
  definition: LayoutFormDefinition;
  metaLayout: Pick<ManagedLayout, "formSections" | "fields">;
  title: string;
  site: Pick<SiteRef, "key" | "name" | "colorCode"> | null;
}) {
  const { definition, metaLayout, title, site } = props;
  const requestClose = useModalClose();

  return (
    <div className="flex max-h-[min(100vh-2rem,56rem)] w-[min(100vw-2rem,64rem)] flex-col overflow-hidden rounded border border-outline-variant bg-background shadow-lg">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-outline-variant px-4">
        <h2
          id="layout-ep-preview-title"
          className="min-w-0 flex-1 truncate text-sm font-semibold text-on-surface"
        >
          Vorschau — {title}
        </h2>
        <button
          type="button"
          onClick={requestClose}
          className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <IconX size={18} stroke={1.75} />
          Schließen
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <div className="flex w-full flex-col gap-8">
          {definition.sections.map((section) => {
            const meta = formSectionMeta(metaLayout, section.id);
            const sectionTitle = resolveSectionTitle(section, metaLayout);
            const IconComponent = sectionIcon(
              section.custom ? "forms" : (meta?.icon ?? "cash"),
            );
            const isMisc = section.id === "misc";
            const visibleFields = section.fields.filter(
              (field) => field.visible,
            );
            if (visibleFields.length === 0 && !isMisc) return null;

            if (isMisc) {
              return (
                <MiscFormSection
                  key={section.id}
                  headingId={`layout-ep-preview-section-${section.id}`}
                  uid={null}
                  site={null}
                  icon={IconComponent}
                  defaultOpen
                >
                  {visibleFields.map((field) => {
                    const label = formFieldLabel(metaLayout, field.id);
                    const required = resolveFieldRequired(metaLayout, field);
                    const active = resolveFieldActive(metaLayout, field);
                    const value =
                      field.id === "site" ? (site?.key ?? "—") : "Beispiel";
                    return (
                      <div
                        key={field.id}
                        className={fieldCellClass(
                          field.colSpan,
                          field.rowBreak,
                        )}
                      >
                        <PreviewField
                          id={`layout-ep-preview-${section.id}-${field.id}`}
                          label={label}
                          value={value}
                          required={required}
                          readOnly={!active || field.id === "site"}
                        />
                      </div>
                    );
                  })}
                </MiscFormSection>
              );
            }

            return (
              <FormSection
                key={section.id}
                headingId={`layout-ep-preview-section-${section.id}`}
                title={sectionTitle}
                icon={IconComponent}
              >
                <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleFields.map((field) => {
                    const label = formFieldLabel(metaLayout, field.id);
                    const required = resolveFieldRequired(metaLayout, field);
                    const active = resolveFieldActive(metaLayout, field);
                    const value =
                      field.id === "site" ? (site?.key ?? "—") : "Beispiel";
                    return (
                      <div
                        key={field.id}
                        className={fieldCellClass(
                          field.colSpan,
                          field.rowBreak,
                        )}
                      >
                        <PreviewField
                          id={`layout-ep-preview-${section.id}-${field.id}`}
                          label={label}
                          value={value}
                          required={required}
                          readOnly={!active || field.id === "site"}
                        />
                      </div>
                    );
                  })}
                </div>
              </FormSection>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function LayoutFormPreviewModal(props: LayoutFormPreviewModalProps) {
  const { definition, metaLayout, title, site = null, onClose } = props;

  return (
    <Modal
      onClose={onClose}
      labelledBy="layout-ep-preview-title"
      contentClassName="flex max-h-full items-center justify-center"
    >
      <LayoutFormPreviewBody
        definition={definition}
        metaLayout={metaLayout}
        title={title}
        site={site}
      />
    </Modal>
  );
}
