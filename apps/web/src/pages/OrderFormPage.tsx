import {
  IconCalendarEvent,
  IconClipboardList,
  IconLink,
  IconX,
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
import { OrderProcessButtonGroup } from "../components/OrderProcessButtonGroup";
import { SaveButtonGroup } from "../components/SaveButtonGroup";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import { listAssets, type ManagedAsset } from "../lib/assets";
import { getStoredUser } from "../lib/auth";
import {
  listCostCenters,
  type ManagedCostCenter,
} from "../lib/costCenters";
import {
  listDepartments,
  type ManagedDepartment,
} from "../lib/departments";
import { listEmployees, type ManagedEmployee } from "../lib/employees";
import { SearchableField, useRegisterGlobalSearch } from "../lib/globalSearch";
import {
  ORDER_STATUS_META,
  ORDER_TYPES,
  ORDER_TYPE_META,
  OrdersApiError,
  applyOrderStep,
  createOrder,
  fromDatetimeLocalValue,
  getOrder,
  peekNextOrderKey,
  toDatetimeLocalValue,
  updateOrder,
  type OrderStep,
  type OrderType,
} from "../lib/orders";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import {
  listSuppliers,
  type ManagedSupplier,
} from "../lib/suppliers";
import { tokenTone } from "../lib/tokenTone";

type Mode = "create" | "edit";

const FORM_ID = "order-form";

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function employeeLabel(employee: ManagedEmployee): string {
  return `${employee.firstName} ${employee.lastName}`.trim();
}

export function OrderFormPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("ep");
  const { key: routeKey } = useParams<{ key: string }>();
  const mode: Mode = routeKey ? "edit" : "create";
  const currentUser = getStoredUser();
  const closeAfterSaveRef = useRef(false);

  const [key, setKey] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<OrderType>("fault");
  const [external, setExternal] = useState(false);
  const [status, setStatus] = useState<string>("open");
  const [allowedSteps, setAllowedSteps] = useState<OrderStep[]>([]);
  const [assetKey, setAssetKey] = useState("");
  const [costCenterKey, setCostCenterKey] = useState("");
  const [departmentKey, setDepartmentKey] = useState("");
  const [employeeKey, setEmployeeKey] = useState("");
  const [supplierKey, setSupplierKey] = useState("");
  const [plannedStartLocal, setPlannedStartLocal] = useState(
    toDatetimeLocalValue(new Date()),
  );
  const [plannedDurationHours, setPlannedDurationHours] = useState("24");
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [stepping, setStepping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originalKey, setOriginalKey] = useState<string | null>(
    routeKey ?? null,
  );
  const [dirty, setDirty] = useState(false);

  const [assetOptions, setAssetOptions] = useState<ManagedAsset[]>([]);
  const [costCenterOptions, setCostCenterOptions] = useState<
    ManagedCostCenter[]
  >([]);
  const [departmentOptions, setDepartmentOptions] = useState<
    ManagedDepartment[]
  >([]);
  const [employeeOptions, setEmployeeOptions] = useState<ManagedEmployee[]>(
    [],
  );
  const [supplierOptions, setSupplierOptions] = useState<ManagedSupplier[]>(
    [],
  );

  const markDirty = useCallback(() => setDirty(true), []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      try {
        const [assets, costCenters, departments, employees, suppliers] =
          await Promise.all([
            listAssets(),
            listCostCenters(),
            listDepartments(),
            listEmployees(),
            listSuppliers(),
          ]);
        if (cancelled) return;
        setAssetOptions(assets);
        setCostCenterOptions(costCenters);
        setDepartmentOptions(departments);
        setEmployeeOptions(employees);
        setSupplierOptions(suppliers);

        if (mode === "edit" && routeKey) {
          const order = await getOrder(routeKey);
          if (cancelled) return;
          setOriginalKey(order.key);
          setUid(order.uid);
          setKey(order.key);
          setTitle(order.title);
          setType(order.type);
          setExternal(order.external);
          setStatus(order.status);
          setAllowedSteps(order.allowedSteps);
          setAssetKey(order.assetKey);
          setCostCenterKey(order.costCenterKey);
          setDepartmentKey(order.departmentKey ?? "");
          setEmployeeKey(order.employeeKey ?? "");
          setSupplierKey(order.supplierKey ?? "");
          setPlannedStartLocal(toDatetimeLocalValue(order.plannedStart));
          setPlannedDurationHours(String(order.plannedDurationHours));
          setDirty(false);
        } else {
          const nextKey = await peekNextOrderKey();
          if (cancelled) return;
          setKey(nextKey);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof OrdersApiError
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

  const plannedEndDisplay = useMemo(() => {
    const start = new Date(plannedStartLocal);
    const hours = Number(plannedDurationHours);
    if (Number.isNaN(start.getTime()) || !Number.isFinite(hours) || hours <= 0) {
      return "—";
    }
    const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
    return end.toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [plannedStartLocal, plannedDurationHours]);

  const typeOptions = useMemo(
    () =>
      ORDER_TYPES.map((value) => {
        const meta = ORDER_TYPE_META[value];
        return {
          value,
          label: meta.label,
          keywords: [value, meta.label],
          color: meta.color,
        };
      }),
    [],
  );

  const assetComboboxOptions = useMemo(
    () =>
      assetOptions.map((item) => ({
        value: item.key,
        label: item.key,
        keywords: [item.key, item.manufacturer ?? "", item.serialNumber ?? ""],
      })),
    [assetOptions],
  );

  const costCenterComboboxOptions = useMemo(
    () =>
      costCenterOptions.map((item) => ({
        value: item.key,
        label: `${item.key} — ${item.name}`,
        keywords: [item.key, item.name],
      })),
    [costCenterOptions],
  );

  const departmentComboboxOptions = useMemo(
    () =>
      departmentOptions.map((item) => ({
        value: item.key,
        label: `${item.key} — ${item.name}`,
        keywords: [item.key, item.name],
      })),
    [departmentOptions],
  );

  const employeeComboboxOptions = useMemo(
    () =>
      employeeOptions.map((item) => ({
        value: item.key,
        label: `${item.key} — ${employeeLabel(item)}`,
        keywords: [item.key, item.firstName, item.lastName],
      })),
    [employeeOptions],
  );

  const supplierComboboxOptions = useMemo(
    () =>
      supplierOptions.map((item) => ({
        value: item.key,
        label: `${item.key} — ${item.name}`,
        keywords: [item.key, item.name, item.city ?? ""],
      })),
    [supplierOptions],
  );

  const statusMeta =
    status in ORDER_STATUS_META
      ? ORDER_STATUS_META[status as keyof typeof ORDER_STATUS_META]
      : null;
  const statusTone = statusMeta ? tokenTone(statusMeta.color) : null;

  const goBack = useCallback(() => {
    setPanelTransitionDirection("back");
    navigate("/orders", { viewTransition: true });
  }, [navigate]);

  const requestSaveAndClose = useCallback(() => {
    closeAfterSaveRef.current = true;
    const form = document.getElementById(FORM_ID);
    if (form instanceof HTMLFormElement) {
      form.requestSubmit();
    }
  }, []);

  function buildPayload() {
    const hours = Number(plannedDurationHours);
    return {
      title: title.trim(),
      type,
      external,
      assetKey: assetKey.trim(),
      costCenterKey: costCenterKey.trim(),
      employeeKey: emptyToNull(employeeKey),
      departmentKey: emptyToNull(departmentKey),
      supplierKey: external ? emptyToNull(supplierKey) : null,
      plannedStart: fromDatetimeLocalValue(plannedStartLocal),
      plannedDurationHours:
        Number.isFinite(hours) && hours > 0 ? hours : 24,
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const shouldClose = closeAfterSaveRef.current;
    closeAfterSaveRef.current = false;
    setError(null);
    setSubmitting(true);

    try {
      const payload = buildPayload();
      const previousKey = originalKey ?? routeKey;
      const saved =
        mode === "create"
          ? await createOrder(payload)
          : await updateOrder(previousKey!, payload);

      if (shouldClose) {
        setPanelTransitionDirection("back");
        navigate("/orders", { replace: true, viewTransition: true });
        return;
      }

      setOriginalKey(saved.key);
      setUid(saved.uid);
      setKey(saved.key);
      setTitle(saved.title);
      setType(saved.type);
      setExternal(saved.external);
      setStatus(saved.status);
      setAllowedSteps(saved.allowedSteps);
      setAssetKey(saved.assetKey);
      setCostCenterKey(saved.costCenterKey);
      setDepartmentKey(saved.departmentKey ?? "");
      setEmployeeKey(saved.employeeKey ?? "");
      setSupplierKey(saved.supplierKey ?? "");
      setPlannedStartLocal(toDatetimeLocalValue(saved.plannedStart));
      setPlannedDurationHours(String(saved.plannedDurationHours));
      setDirty(false);

      if (mode === "create" || previousKey !== saved.key) {
        navigate(`/orders/${encodeURIComponent(saved.key)}/edit`, {
          replace: true,
        });
      }
    } catch (err) {
      setError(
        err instanceof OrdersApiError
          ? err.message
          : "Speichern ist fehlgeschlagen",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function onStep(step: OrderStep) {
    if (mode !== "edit" || !originalKey || dirty) return;
    setError(null);
    setStepping(true);
    try {
      const saved = await applyOrderStep(originalKey, step);
      setStatus(saved.status);
      setAllowedSteps(saved.allowedSteps);
      setOriginalKey(saved.key);
    } catch (err) {
      setError(
        err instanceof OrdersApiError
          ? err.message
          : "Prozessschritt ist fehlgeschlagen",
      );
    } finally {
      setStepping(false);
    }
  }

  const pageTitle =
    mode === "create" ? "Auftrag anlegen" : "Auftrag bearbeiten";
  const processDisabled = loading || submitting || stepping || dirty;
  const processHint = dirty
    ? "Zuerst speichern, dann Prozessschritt"
    : undefined;

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title={pageTitle}
          badge={
            <span
              title={statusMeta?.label ?? status}
              className={[
                "inline-flex h-6 max-w-full items-center rounded px-2 text-xs font-semibold",
                statusTone
                  ? ""
                  : "bg-surface-container-high text-on-surface",
              ]
                .filter(Boolean)
                .join(" ")}
              style={statusTone ?? undefined}
            >
              <span className="truncate">{statusMeta?.label ?? status}</span>
            </span>
          }
        />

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
                disabled={loading || stepping}
                submitting={submitting}
                onSaveAndClose={requestSaveAndClose}
              />

              <button
                type="button"
                onClick={goBack}
                disabled={submitting || stepping}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
              >
                <IconX size={18} stroke={1.75} />
                Abbrechen
              </button>

              <OrderProcessButtonGroup
                allowedSteps={mode === "edit" ? allowedSteps : []}
                disabled={mode !== "edit" || processDisabled}
                disabledHint={
                  mode !== "edit"
                    ? "Zuerst speichern, dann Prozessschritt"
                    : processHint
                }
                onStep={(step) => void onStep(step)}
              />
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
          <FormSection
            headingId="order-base-heading"
            title="Auftrag"
            icon={IconClipboardList}
          >
            <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              <SearchableField texts={["Bezeichnung", title]}>
                <FloatingField
                  id="order-title"
                  label="Bezeichnung"
                  value={title}
                  onChange={(value) => {
                    setTitle(value);
                    markDirty();
                  }}
                  required
                  autoComplete="off"
                />
              </SearchableField>
              <SearchableField
                texts={[
                  "Art",
                  ORDER_TYPE_META[type]?.label ?? "",
                  ...ORDER_TYPES.map((value) => ORDER_TYPE_META[value].label),
                ]}
              >
                <Combobox
                  id="order-type"
                  label="Art"
                  value={type}
                  onChange={(value) => {
                    if (!(ORDER_TYPES as readonly string[]).includes(value)) {
                      return;
                    }
                    setType(value as OrderType);
                    markDirty();
                  }}
                  options={typeOptions}
                  required
                />
              </SearchableField>

              <SearchableField texts={["Vergabe", "Intern", "Extern"]}>
                <AssignmentToggle
                  external={external}
                  onChange={(next) => {
                    setExternal(next);
                    if (!next) setSupplierKey("");
                    markDirty();
                  }}
                />
              </SearchableField>
            </div>
          </FormSection>

          <FormSection
            headingId="order-refs-heading"
            title="Zuordnung"
            icon={IconLink}
          >
            <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              <SearchableField
                texts={[
                  "Asset",
                  assetKey,
                  ...assetOptions.map((item) => item.key),
                ]}
              >
                <Combobox
                  id="order-asset"
                  label="Asset"
                  value={assetKey}
                  onChange={(value) => {
                    setAssetKey(value);
                    const asset = assetOptions.find((item) => item.key === value);
                    if (asset) {
                      setCostCenterKey(asset.costCenterKey);
                    }
                    markDirty();
                  }}
                  options={assetComboboxOptions}
                  required
                  emptyText={
                    assetOptions.length === 0
                      ? "Keine Assets verfügbar."
                      : "Keine Treffer"
                  }
                />
              </SearchableField>

              <SearchableField
                texts={[
                  "Kostenstelle",
                  costCenterKey,
                  ...costCenterOptions.flatMap((item) => [
                    item.key,
                    item.name,
                  ]),
                ]}
              >
                <Combobox
                  id="order-cost-center"
                  label="Kostenstelle"
                  value={costCenterKey}
                  onChange={(value) => {
                    setCostCenterKey(value);
                    markDirty();
                  }}
                  options={costCenterComboboxOptions}
                  required
                  emptyText={
                    costCenterOptions.length === 0
                      ? "Keine Kostenstellen verfügbar."
                      : "Keine Treffer"
                  }
                />
              </SearchableField>

              <SearchableField
                texts={[
                  "Abteilung",
                  departmentKey,
                  ...departmentOptions.flatMap((item) => [item.key, item.name]),
                ]}
              >
                <Combobox
                  id="order-department"
                  label="Abteilung"
                  value={departmentKey}
                  onChange={(value) => {
                    setDepartmentKey(value);
                    markDirty();
                  }}
                  options={departmentComboboxOptions}
                  emptyText={
                    departmentOptions.length === 0
                      ? "Keine Abteilungen verfügbar."
                      : "Keine Treffer"
                  }
                />
              </SearchableField>

              <SearchableField
                texts={[
                  "Verantwortlich",
                  employeeKey,
                  ...employeeOptions.flatMap((item) => [
                    item.key,
                    employeeLabel(item),
                  ]),
                ]}
              >
                <Combobox
                  id="order-employee"
                  label="Verantwortlich"
                  value={employeeKey}
                  onChange={(value) => {
                    setEmployeeKey(value);
                    markDirty();
                  }}
                  options={employeeComboboxOptions}
                  emptyText={
                    employeeOptions.length === 0
                      ? "Keine Mitarbeiter verfügbar."
                      : "Keine Treffer"
                  }
                />
              </SearchableField>

              {external ? (
                <SearchableField
                  texts={[
                    "Lieferant",
                    supplierKey,
                    ...supplierOptions.flatMap((item) => [
                      item.key,
                      item.name,
                    ]),
                  ]}
                >
                  <Combobox
                    id="order-supplier"
                    label="Lieferant"
                    value={supplierKey}
                    onChange={(value) => {
                      setSupplierKey(value);
                      markDirty();
                    }}
                    options={supplierComboboxOptions}
                    emptyText={
                      supplierOptions.length === 0
                        ? "Keine Lieferanten verfügbar."
                        : "Keine Treffer"
                    }
                  />
                </SearchableField>
              ) : null}
            </div>
          </FormSection>

          <FormSection
            headingId="order-schedule-heading"
            title="Termin"
            icon={IconCalendarEvent}
          >
            <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              <SearchableField texts={["Start", plannedStartLocal]}>
                <FloatingField
                  id="order-planned-start"
                  label="Geplanter Start"
                  type="datetime-local"
                  value={plannedStartLocal}
                  onChange={(value) => {
                    setPlannedStartLocal(value);
                    markDirty();
                  }}
                  required
                />
              </SearchableField>
              <SearchableField texts={["Plandauer", plannedDurationHours]}>
                <FloatingField
                  id="order-planned-duration"
                  label="Plandauer (Stunden)"
                  type="number"
                  min={0.01}
                  step="any"
                  value={plannedDurationHours}
                  onChange={(value) => {
                    setPlannedDurationHours(value);
                    markDirty();
                  }}
                  required
                />
              </SearchableField>
              <SearchableField texts={["Ende", plannedEndDisplay]}>
                <FloatingField
                  id="order-planned-end"
                  label="Geplantes Ende"
                  value={plannedEndDisplay}
                  readOnly
                />
              </SearchableField>
            </div>
          </FormSection>

          <MiscFormSection
            headingId="order-misc-heading"
            uid={uid}
            site={currentUser?.primarySite ?? null}
          >
            <SearchableField texts={["Schlüssel", key]}>
              <FloatingField
                id="order-key"
                label="Schlüssel"
                value={key || "—"}
                readOnly
              />
            </SearchableField>
          </MiscFormSection>
        </form>
      )}
    </div>
  );
}

const ASSIGNMENT_INTERNAL = "#BBF7D0";
const ASSIGNMENT_EXTERNAL = "#FED7AA";

function AssignmentToggle(props: {
  external: boolean;
  onChange: (external: boolean) => void;
}) {
  const internalTone = tokenTone(ASSIGNMENT_INTERNAL);
  const externalTone = tokenTone(ASSIGNMENT_EXTERNAL);

  return (
    <div>
      <div
        className="relative flex min-h-11 items-center rounded border border-outline-variant bg-surface-container-lowest p-1"
        role="radiogroup"
        aria-label="Vergabe"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!props.external}
          onClick={() => props.onChange(false)}
          className={[
            "inline-flex h-8 flex-1 items-center justify-center rounded px-3 text-xs font-semibold transition-colors",
            props.external
              ? "text-on-surface-variant hover:bg-surface-container-low"
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={
            !props.external && internalTone
              ? {
                  backgroundColor: internalTone.backgroundColor,
                  color: internalTone.color,
                }
              : undefined
          }
        >
          Intern
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={props.external}
          onClick={() => props.onChange(true)}
          className={[
            "inline-flex h-8 flex-1 items-center justify-center rounded px-3 text-xs font-semibold transition-colors",
            !props.external
              ? "text-on-surface-variant hover:bg-surface-container-low"
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={
            props.external && externalTone
              ? {
                  backgroundColor: externalTone.backgroundColor,
                  color: externalTone.color,
                }
              : undefined
          }
        >
          Extern
        </button>
        <span className="pointer-events-none absolute top-0 left-3 origin-left -translate-y-1/2 scale-75 bg-background px-1 text-sm font-medium text-on-surface-variant">
          Vergabe
        </span>
      </div>
    </div>
  );
}
