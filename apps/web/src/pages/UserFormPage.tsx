import {
  IconBuilding,
  IconDots,
  IconEye,
  IconEyeOff,
  IconForms,
  IconId,
  IconLink,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Combobox } from "../components/Combobox";
import { FloatingField } from "../components/FloatingField";
import { FormSection } from "../components/FormSection";
import { MiscFormSection } from "../components/MiscFormSection";
import { MultiSelect } from "../components/MultiSelect";
import { SaveButtonGroup } from "../components/SaveButtonGroup";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import {
  getStoredUser,
  updateStoredUser,
  type SiteRef,
} from "../lib/auth";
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
  createUser,
  getUser,
  listEmployeeOptions,
  listSiteOptions,
  updateUser,
  UsersApiError,
  type EmployeeOption,
} from "../lib/users";

type Mode = "create" | "edit";

const FORM_ID = "user-form";

const DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "loginName", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "email", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "password", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "firstName", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "lastName", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    {
      id: "sites",
      title: null,
      custom: false,
      fields: [{ id: "secondarySites", visible: true, colSpan: 3, required: false, active: true, rowBreak: false }],
    },
    {
      id: "references",
      title: null,
      custom: false,
      fields: [{ id: "employee", visible: true, colSpan: 2, required: false, active: true, rowBreak: false }],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const SECTION_ICONS: Record<string, Icon> = {
  cash: IconId,
  forms: IconForms,
  dots: IconDots,
};

function sectionIcon(iconKey: string): Icon {
  if (iconKey === "sites") return IconBuilding;
  if (iconKey === "references") return IconLink;
  return SECTION_ICONS[iconKey] ?? IconForms;
}

function isUserFieldId(
  value: string,
): value is
  | "key"
  | "loginName"
  | "email"
  | "password"
  | "firstName"
  | "lastName"
  | "secondarySites"
  | "employee" {
  return (
    value === "key" ||
    value === "loginName" ||
    value === "email" ||
    value === "password" ||
    value === "firstName" ||
    value === "lastName" ||
    value === "secondarySites" ||
    value === "employee"
  );
}

export function UserFormPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("ep");
  const { key: routeKey } = useParams<{ key: string }>();
  const mode: Mode = routeKey ? "edit" : "create";
  const currentUser = getStoredUser();
  const closeAfterSaveRef = useRef(false);

  const [key, setKey] = useState("");
  const [loginName, setLoginName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [secondarySiteKeys, setSecondarySiteKeys] = useState<string[]>([]);
  const [siteOptions, setSiteOptions] = useState<SiteRef[]>([]);
  const [employeeKey, setEmployeeKey] = useState<string>("");
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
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
        const resolved = await resolveLayout("users");
        if (cancelled) return;
        setLayout(resolved);

        const [sites, employees] = await Promise.all([
          listSiteOptions(),
          listEmployeeOptions(),
        ]);
        if (cancelled) return;
        setSiteOptions(sites);
        setEmployeeOptions(employees);

        if (mode === "edit" && routeKey) {
          const user = await getUser(routeKey);
          if (cancelled) return;
          setOriginalKey(user.key);
          setUid(user.uid);
          setKey(user.key);
          setLoginName(user.loginName);
          setFirstName(user.firstName);
          setLastName(user.lastName);
          setEmail(user.email);
          setSecondarySiteKeys(user.secondarySites.map((s) => s.key));
          setEmployeeKey(user.employee?.key ?? "");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof UsersApiError || err instanceof LayoutsApiError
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
    navigate("/users", { viewTransition: true });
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
        loginName: loginName.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        secondarySiteKeys,
        employeeKey: employeeKey.trim().length > 0 ? employeeKey.trim() : null,
      };

      const previousKey = originalKey ?? routeKey ?? payload.key;
      const saved =
        mode === "create"
          ? await createUser({ ...payload, password })
          : await updateUser(previousKey, {
              ...payload,
              password: password.trim() || undefined,
            });

      if (
        currentUser &&
        (currentUser.key === previousKey || currentUser.key === saved.key)
      ) {
        const { uid: _uid, ...authUser } = saved;
        updateStoredUser(authUser);
      }

      if (shouldClose) {
        setPanelTransitionDirection("back");
        navigate("/users", { replace: true, viewTransition: true });
        return;
      }

      setOriginalKey(saved.key);
      setUid(saved.uid);
      setKey(saved.key);
      setLoginName(saved.loginName);
      setFirstName(saved.firstName);
      setLastName(saved.lastName);
      setEmail(saved.email);
      setSecondarySiteKeys(saved.secondarySites.map((site) => site.key));
      setEmployeeKey(saved.employee?.key ?? "");
      setPassword("");

      if (mode === "create" || previousKey !== saved.key) {
        navigate(`/users/${encodeURIComponent(saved.key)}/edit`, {
          replace: true,
        });
      }
    } catch (err) {
      setError(
        err instanceof UsersApiError
          ? err.message
          : "Speichern ist fehlgeschlagen",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const siteMultiSelectOptions = useMemo(
    () =>
      siteOptions.map((site) => ({
        value: site.key,
        label: `${site.key} — ${site.name}`,
        keywords: [site.key, site.name],
        color: site.colorCode,
      })),
    [siteOptions],
  );

  const employeeComboboxOptions = useMemo(
    () =>
      employeeOptions.map((option) => {
        const assignedElsewhere =
          option.assignedUserKey !== null &&
          option.assignedUserKey !== originalKey;
        const name = `${option.firstName} ${option.lastName}`.trim();
        const label = `${option.key} — ${name}`;
        return {
          value: option.key,
          label: assignedElsewhere ? `${label} (bereits zugeordnet)` : label,
          disabled: assignedElsewhere,
          keywords: [option.key, option.firstName, option.lastName, name],
        };
      }),
    [employeeOptions, originalKey],
  );

  const pageTitle =
    mode === "create" ? "Benutzer anlegen" : "Benutzer bearbeiten";
  const formDefinition = layout?.definition.form ?? DEFAULT_FORM;
  const metaLayout = {
    formSections: layout?.formSections ?? [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "sites", title: "Mandanten", icon: "sites" },
      { id: "references", title: "Referenzen", icon: "references" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: layout?.fields ?? [
      { id: "key", label: "Schlüssel", sectionId: "base", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "loginName", label: "Login", sectionId: "base", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "email", label: "E-Mail", sectionId: "base", requiredListVisible: false, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "password", label: "Passwort", sectionId: "base", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "firstName", label: "Vorname", sectionId: "base", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "lastName", label: "Nachname", sectionId: "base", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "secondarySites", label: "Nebenmandanten", sectionId: "sites", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "employee", label: "Mitarbeiter", sectionId: "references", requiredListVisible: false, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
    ],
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
              (field) => field.visible && isUserFieldId(field.id),
            );
            if (visibleFields.length === 0 && !isMisc) return null;

            if (isMisc) {
              return (
                <MiscFormSection
                  key={section.id}
                  headingId={`user-${section.id}-heading`}
                  uid={uid}
                  site={currentUser?.primarySite ?? null}
                  icon={IconComponent}
                />
              );
            }

            return (
              <FormSection
                key={section.id}
                headingId={`user-${section.id}-heading`}
                title={title}
                icon={IconComponent}
              >
                <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleFields.map((field) => {
                    const fieldId = field.id as
                      | "key"
                      | "loginName"
                      | "email"
                      | "password"
                      | "firstName"
                      | "lastName"
                      | "secondarySites"
                      | "employee";
                    const cellClass = [
                      colSpanClass(field.colSpan),
                      field.rowBreak ? "col-start-1" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    if (fieldId === "secondarySites") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField
                            texts={[
                              formFieldLabel(metaLayout, fieldId),
                              ...secondarySiteKeys,
                              ...siteOptions.flatMap((site) => [site.key, site.name]),
                            ]}
                          >
                            <MultiSelect
                              id="user-secondary-sites"
                              label={formFieldLabel(metaLayout, fieldId)}
                              values={secondarySiteKeys}
                              onChange={setSecondarySiteKeys}
                              options={siteMultiSelectOptions}
                              emptyText={
                                siteOptions.length === 0
                                  ? "Keine weiteren Mandanten verfügbar."
                                  : "Keine Treffer"
                              }
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "employee") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField
                            texts={[
                              formFieldLabel(metaLayout, fieldId),
                              employeeKey,
                              ...employeeOptions.flatMap((option) => [
                                option.key,
                                option.firstName,
                                option.lastName,
                              ]),
                            ]}
                          >
                            <Combobox
                              id="user-employee"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={employeeKey}
                              onChange={setEmployeeKey}
                              options={employeeComboboxOptions}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "password") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField
                            texts={[
                              formFieldLabel(metaLayout, fieldId),
                              mode === "edit" ? "leer lassen zum Beibehalten" : "",
                            ]}
                          >
                            <FloatingField
                              id="user-password"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={password}
                              onChange={setPassword}
                              required={
                                mode === "create" && resolveFieldRequired(metaLayout, field)
                              }
                              readOnly={!resolveFieldActive(metaLayout, field)}
                              type={showPassword ? "text" : "password"}
                              autoComplete="new-password"
                              hint={
                                mode === "edit"
                                  ? "Leer lassen zum Beibehalten"
                                  : undefined
                              }
                              endAdornment={
                                <button
                                  type="button"
                                  className="absolute inset-y-0 right-0 z-10 flex items-center pr-3 text-on-surface-variant hover:text-on-surface"
                                  onClick={() => setShowPassword((v) => !v)}
                                  aria-label={
                                    showPassword
                                      ? "Passwort verbergen"
                                      : "Passwort anzeigen"
                                  }
                                >
                                  {showPassword ? (
                                    <IconEyeOff size={16} stroke={2} />
                                  ) : (
                                    <IconEye size={16} stroke={2} />
                                  )}
                                </button>
                              }
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    const value =
                      fieldId === "key"
                        ? key
                        : fieldId === "loginName"
                          ? loginName
                          : fieldId === "email"
                            ? email
                            : fieldId === "firstName"
                              ? firstName
                              : lastName;
                    const onChange =
                      fieldId === "key"
                        ? setKey
                        : fieldId === "loginName"
                          ? setLoginName
                          : fieldId === "email"
                            ? setEmail
                            : fieldId === "firstName"
                              ? setFirstName
                              : setLastName;

                    return (
                      <div key={fieldId} className={cellClass}>
                        <Field
                          id={`user-${fieldId}`}
                          label={formFieldLabel(metaLayout, fieldId)}
                          value={value}
                          onChange={onChange}
                          required={resolveFieldRequired(metaLayout, field)}
                          readOnly={!resolveFieldActive(metaLayout, field)}
                          autoComplete={
                            fieldId === "loginName"
                              ? "username"
                              : fieldId === "email"
                                ? "email"
                                : fieldId === "firstName"
                                  ? "given-name"
                                  : fieldId === "lastName"
                                    ? "family-name"
                                    : "off"
                          }
                          type={fieldId === "email" ? "email" : "text"}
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
  type?: "text" | "email";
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
        type={props.type}
      />
    </SearchableField>
  );
}
