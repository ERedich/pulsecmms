import {
  IconBuildingCommunity,
  IconDots,
  IconForms,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FloatingField } from "../components/FloatingField";
import { FormSection } from "../components/FormSection";
import { MiscFormSection } from "../components/MiscFormSection";
import { SaveButtonGroup } from "../components/SaveButtonGroup";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import { getStoredUser } from "../lib/auth";
import {
  DepartmentsApiError,
  createDepartment,
  getDepartment,
  updateDepartment,
} from "../lib/departments";
import { SearchableField, useRegisterGlobalSearch } from "../lib/globalSearch";
import {
  colSpanClass,
  formFieldLabel,
  formSectionMeta,
  LayoutsApiError,
  resolveFieldActive,
  resolveFieldRequired,
  resolveLayout,
  resolveSectionTitle,
  type LayoutFormDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import { setPanelTransitionDirection } from "../lib/panelTransition";

type Mode = "create" | "edit";

const FORM_ID = "department-form";

const DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "name", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const SECTION_ICONS: Record<string, Icon> = {
  cash: IconBuildingCommunity,
  dots: IconDots,
  forms: IconForms,
};

function sectionIcon(iconKey: string): Icon {
  return SECTION_ICONS[iconKey] ?? IconForms;
}

function isDepartmentFieldId(value: string): value is "key" | "name" {
  return value === "key" || value === "name";
}

export function DepartmentFormPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("ep");
  const { key: routeKey } = useParams<{ key: string }>();
  const mode: Mode = routeKey ? "edit" : "create";
  const currentUser = getStoredUser();
  const closeAfterSaveRef = useRef(false);

  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [uid, setUid] = useState<string | null>(null);
  const [layout, setLayout] = useState<ManagedLayout | null>(null);
  const [loading, setLoading] = useState(mode === "edit");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originalKey, setOriginalKey] = useState<string | null>(
    routeKey ?? null,
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      try {
        const resolved = await resolveLayout("departments");
        if (cancelled) return;
        setLayout(resolved);

        if (mode !== "edit" || !routeKey) {
          return;
        }

        const department = await getDepartment(routeKey);
        if (cancelled) return;
        setOriginalKey(department.key);
        setUid(department.uid);
        setKey(department.key);
        setName(department.name);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof DepartmentsApiError || err instanceof LayoutsApiError
              ? err.message
              : "Formular konnte nicht geladen werden",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, routeKey]);

  const goBack = useCallback(() => {
    setPanelTransitionDirection("back");
    navigate("/departments", { viewTransition: true });
  }, [navigate]);

  const requestSaveAndClose = useCallback(() => {
    closeAfterSaveRef.current = true;
    const form = document.getElementById(FORM_ID);
    if (form instanceof HTMLFormElement) {
      form.requestSubmit();
    }
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const shouldClose = closeAfterSaveRef.current;
    closeAfterSaveRef.current = false;
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        key: key.trim(),
        name: name.trim(),
      };

      const previousKey = originalKey ?? routeKey ?? payload.key;
      const saved =
        mode === "create"
          ? await createDepartment(payload)
          : await updateDepartment(previousKey, payload);

      if (shouldClose) {
        setPanelTransitionDirection("back");
        navigate("/departments", { replace: true, viewTransition: true });
        return;
      }

      setOriginalKey(saved.key);
      setUid(saved.uid);
      setKey(saved.key);
      setName(saved.name);

      if (mode === "create" || previousKey !== saved.key) {
        navigate(`/departments/${encodeURIComponent(saved.key)}/edit`, {
          replace: true,
        });
      }
    } catch (err) {
      setError(
        err instanceof DepartmentsApiError
          ? err.message
          : "Speichern ist fehlgeschlagen",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const pageTitle =
    mode === "create" ? "Abteilung anlegen" : "Abteilung bearbeiten";
  const formDefinition = layout?.definition.form ?? DEFAULT_FORM;
  const metaLayout = {
    formSections: layout?.formSections ?? [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: layout?.fields ?? [
      {
        id: "key",
        label: "Schlüssel",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "name",
        label: "Name",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
    ],
  };
  const fieldValues: Record<"key" | "name", string> = { key, name };
  const fieldSetters: Record<"key" | "name", (value: string) => void> = {
    key: setKey,
    name: setName,
  };

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle title={pageTitle} />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Formular-Aktionen"
          aside={
            error ? (
              <>
                <div
                  className="hidden h-5 w-px shrink-0 bg-outline-variant @[36rem]:block"
                  aria-hidden
                />
                <p
                  className="min-w-0 flex-1 truncate text-sm text-error"
                  role="alert"
                  title={error}
                >
                  {error}
                </p>
              </>
            ) : null
          }
        >
          {() => (
            <>
              <SaveButtonGroup
                formId={FORM_ID}
                disabled={loading}
                submitting={submitting}
                onSaveAndClose={requestSaveAndClose}
              />

              <button
                type="button"
                onClick={goBack}
                disabled={submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
              >
                <IconX size={18} stroke={1.75} />
                Abbrechen
              </button>
            </>
          )}
        </OptionsActions>
      </div>

      {loading ? (
        <p className="mt-8 px-3 text-sm text-on-surface-variant">Laden…</p>
      ) : (
        <form
          id={FORM_ID}
          className="mt-8 flex w-full flex-col gap-8 px-3"
          onSubmit={onSubmit}
        >
          {formDefinition.sections.map((section) => {
            const meta = formSectionMeta(metaLayout, section.id);
            const title = resolveSectionTitle(section, metaLayout);
            const IconComponent = sectionIcon(
              section.custom ? "forms" : (meta?.icon ?? "cash"),
            );
            const isMisc = section.id === "misc";
            const visibleFields = section.fields.filter(
              (field) => field.visible && isDepartmentFieldId(field.id),
            );
            if (visibleFields.length === 0 && !isMisc) return null;

            if (isMisc) {
              return (
                <MiscFormSection
                  key={section.id}
                  headingId={`department-${section.id}-heading`}
                  uid={uid}
                  site={currentUser?.primarySite ?? null}
                  icon={IconComponent}
                />
              );
            }

            return (
              <FormSection
                key={section.id}
                headingId={`department-${section.id}-heading`}
                title={title}
                icon={IconComponent}
              >
                <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleFields.map((field) => {
                    const fieldId = field.id as "key" | "name";
                    return (
                    <div
                      key={fieldId}
                      className={[
                        colSpanClass(field.colSpan),
                        field.rowBreak ? "col-start-1" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <Field
                        id={`department-${fieldId}`}
                        label={formFieldLabel(metaLayout, fieldId)}
                        value={fieldValues[fieldId]}
                        onChange={fieldSetters[fieldId]}
                        required={resolveFieldRequired(metaLayout, field)}
                        readOnly={!resolveFieldActive(metaLayout, field)}
                        autoComplete="off"
                      />
                    </div>
                    );
                  })}
                </div>
              </FormSection>
            );
          })}
        </form>
      )}
    </div>
  );
}

function Field(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  readOnly?: boolean;
  autoComplete?: string;
}) {
  return (
    <SearchableField texts={[props.label, props.value]}>
      <FloatingField
        id={props.id}
        label={props.label}
        value={props.value}
        onChange={props.onChange}
        required={props.required}
        readOnly={props.readOnly}
        autoComplete={props.autoComplete}
      />
    </SearchableField>
  );
}
