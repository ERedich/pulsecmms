import {
  IconDots,
  IconForms,
  IconMapPin,
  IconTruck,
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
import {
  SuppliersApiError,
  createSupplier,
  getSupplier,
  updateSupplier,
} from "../lib/suppliers";

type Mode = "create" | "edit";

const FORM_ID = "supplier-form";

const DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "name", visible: true, colSpan: 2, required: true, active: true, rowBreak: false },
      ],
    },
    {
      id: "address",
      title: null,
      custom: false,
      fields: [
        { id: "street", visible: true, colSpan: 3, required: false, active: true, rowBreak: false },
        { id: "postalCode", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "city", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "country", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const SECTION_ICONS: Record<string, Icon> = {
  cash: IconTruck,
  dots: IconDots,
  forms: IconForms,
};

function sectionIcon(iconKey: string): Icon {
  if (iconKey === "address") return IconMapPin;
  return SECTION_ICONS[iconKey] ?? IconForms;
}

function isSupplierFieldId(
  value: string,
): value is "key" | "name" | "street" | "postalCode" | "city" | "country" {
  return (
    value === "key" ||
    value === "name" ||
    value === "street" ||
    value === "postalCode" ||
    value === "city" ||
    value === "country"
  );
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function SupplierFormPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("ep");
  const { key: routeKey } = useParams<{ key: string }>();
  const mode: Mode = routeKey ? "edit" : "create";
  const currentUser = getStoredUser();
  const closeAfterSaveRef = useRef(false);

  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [street, setStreet] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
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
        const resolved = await resolveLayout("suppliers");
        if (cancelled) return;
        setLayout(resolved);

        if (mode !== "edit" || !routeKey) {
          return;
        }

        const supplier = await getSupplier(routeKey);
        if (cancelled) return;
        setOriginalKey(supplier.key);
        setUid(supplier.uid);
        setKey(supplier.key);
        setName(supplier.name);
        setStreet(supplier.street ?? "");
        setPostalCode(supplier.postalCode ?? "");
        setCity(supplier.city ?? "");
        setCountry(supplier.country ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof SuppliersApiError || err instanceof LayoutsApiError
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
    navigate("/suppliers", { viewTransition: true });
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
        street: emptyToNull(street),
        postalCode: emptyToNull(postalCode),
        city: emptyToNull(city),
        country: emptyToNull(country),
      };

      const previousKey = originalKey ?? routeKey ?? payload.key;
      const saved =
        mode === "create"
          ? await createSupplier(payload)
          : await updateSupplier(previousKey, payload);

      if (shouldClose) {
        setPanelTransitionDirection("back");
        navigate("/suppliers", { replace: true, viewTransition: true });
        return;
      }

      setOriginalKey(saved.key);
      setUid(saved.uid);
      setKey(saved.key);
      setName(saved.name);
      setStreet(saved.street ?? "");
      setPostalCode(saved.postalCode ?? "");
      setCity(saved.city ?? "");
      setCountry(saved.country ?? "");

      if (mode === "create" || previousKey !== saved.key) {
        navigate(`/suppliers/${encodeURIComponent(saved.key)}/edit`, {
          replace: true,
        });
      }
    } catch (err) {
      setError(
        err instanceof SuppliersApiError
          ? err.message
          : "Speichern ist fehlgeschlagen",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const pageTitle =
    mode === "create" ? "Lieferant anlegen" : "Lieferant bearbeiten";
  const formDefinition = layout?.definition.form ?? DEFAULT_FORM;
  const metaLayout = {
    formSections: layout?.formSections ?? [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "address", title: "Adresse", icon: "address" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: layout?.fields ?? [
      { id: "key", label: "Schlüssel", sectionId: "base", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "name", label: "Name", sectionId: "base", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "street", label: "Straße", sectionId: "address", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "postalCode", label: "PLZ", sectionId: "address", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "city", label: "Ort", sectionId: "address", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "country", label: "Land", sectionId: "address", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
    ],
  };
  const fieldValues: Record<
    "key" | "name" | "street" | "postalCode" | "city" | "country",
    string
  > = {
    key,
    name,
    street,
    postalCode,
    city,
    country,
  };
  const fieldSetters: Record<
    "key" | "name" | "street" | "postalCode" | "city" | "country",
    (value: string) => void
  > = {
    key: setKey,
    name: setName,
    street: setStreet,
    postalCode: setPostalCode,
    city: setCity,
    country: setCountry,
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
            const IconComponent =
              section.id === "address"
                ? IconMapPin
                : sectionIcon(section.custom ? "forms" : (meta?.icon ?? "cash"));
            const isMisc = section.id === "misc";
            const visibleFields = section.fields.filter(
              (field) => field.visible && isSupplierFieldId(field.id),
            );
            if (visibleFields.length === 0 && !isMisc) return null;

            if (isMisc) {
              return (
                <MiscFormSection
                  key={section.id}
                  headingId={`supplier-${section.id}-heading`}
                  uid={uid}
                  site={currentUser?.primarySite ?? null}
                  icon={IconComponent}
                />
              );
            }

            return (
              <FormSection
                key={section.id}
                headingId={`supplier-${section.id}-heading`}
                title={title}
                icon={IconComponent}
              >
                <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleFields.map((field) => {
                    const fieldId = field.id as
                      | "key"
                      | "name"
                      | "street"
                      | "postalCode"
                      | "city"
                      | "country";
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
                        id={`supplier-${fieldId}`}
                        label={formFieldLabel(metaLayout, fieldId)}
                        value={fieldValues[fieldId]}
                        onChange={fieldSetters[fieldId]}
                        required={resolveFieldRequired(metaLayout, field)}
                        readOnly={!resolveFieldActive(metaLayout, field)}
                        autoComplete={
                          fieldId === "name"
                            ? "organization"
                            : fieldId === "street"
                              ? "street-address"
                              : fieldId === "postalCode"
                                ? "postal-code"
                                : fieldId === "city"
                                  ? "address-level2"
                                  : fieldId === "country"
                                    ? "country-name"
                                    : "off"
                        }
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
