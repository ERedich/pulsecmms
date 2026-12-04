import {
  IconCalendarEvent,
  IconClipboardList,
  IconDots,
  IconForms,
  IconLink,
  IconPaperclip,
  IconTrash,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import {
  DragEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Combobox } from "../components/Combobox";
import { DocumentFileGlyph } from "../components/DocumentFileGlyph";
import { DocumentImageLightbox } from "../components/DocumentImageLightbox";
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
import {
  deleteDocument,
  documentKind,
  DocumentsApiError,
  formatDocumentSize,
  listDocuments,
  openDocument,
  uploadDocuments,
  type ManagedDocument,
} from "../lib/documents";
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

const DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "order",
      title: null,
      custom: false,
      fields: [
        { id: "title", visible: true, colSpan: 2, required: true, active: true, rowBreak: false },
        { id: "type", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "external", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
      ],
    },
    {
      id: "references",
      title: null,
      custom: false,
      fields: [
        { id: "assetKey", visible: true, colSpan: 2, required: true, active: true, rowBreak: false },
        { id: "costCenterKey", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "departmentKey", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "employeeKey", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "supplierKey", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    {
      id: "schedule",
      title: null,
      custom: false,
      fields: [
        { id: "plannedStart", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "plannedDurationHours", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "plannedEnd", visible: true, colSpan: 1, required: false, active: false, rowBreak: false },
      ],
    },
    {
      id: "misc",
      title: null,
      custom: false,
      fields: [{ id: "key", visible: true, colSpan: 1, required: true, active: false, rowBreak: false }],
    },
  ],
};

const SECTION_ICONS: Record<string, Icon> = {
  cash: IconClipboardList,
  forms: IconForms,
  dots: IconDots,
};

function sectionIcon(iconKey: string): Icon {
  if (iconKey === "references") return IconLink;
  if (iconKey === "schedule") return IconCalendarEvent;
  return SECTION_ICONS[iconKey] ?? IconForms;
}

function isOrderFieldId(
  value: string,
): value is
  | "key"
  | "title"
  | "type"
  | "external"
  | "assetKey"
  | "costCenterKey"
  | "departmentKey"
  | "employeeKey"
  | "supplierKey"
  | "plannedStart"
  | "plannedDurationHours"
  | "plannedEnd" {
  return (
    value === "key" ||
    value === "title" ||
    value === "type" ||
    value === "external" ||
    value === "assetKey" ||
    value === "costCenterKey" ||
    value === "departmentKey" ||
    value === "employeeKey" ||
    value === "supplierKey" ||
    value === "plannedStart" ||
    value === "plannedDurationHours" ||
    value === "plannedEnd"
  );
}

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
  const [layout, setLayout] = useState<ManagedLayout | null>(null);
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const [orderDocuments, setOrderDocuments] = useState<ManagedDocument[]>([]);
  const [assetDocuments, setAssetDocuments] = useState<ManagedDocument[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [imagePreview, setImagePreview] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const dragDepthRef = useRef(0);

  const markDirty = useCallback(() => setDirty(true), []);
  const documentCount = orderDocuments.length + assetDocuments.length;

  const refreshDocuments = useCallback(async (orderKey: string, assetKeyForDocs: string) => {
    const [nextOrderDocuments, nextAssetDocuments] = await Promise.all([
      listDocuments({ app: "orders", recordKey: orderKey }),
      assetKeyForDocs
        ? listDocuments({ app: "assets", recordKey: assetKeyForDocs })
        : Promise.resolve([]),
    ]);
    nextOrderDocuments.sort((a, b) => a.name.localeCompare(b.name, "de"));
    nextAssetDocuments.sort((a, b) => a.name.localeCompare(b.name, "de"));
    setOrderDocuments(nextOrderDocuments);
    setAssetDocuments(nextAssetDocuments);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      try {
        const resolved = await resolveLayout("orders");
        if (cancelled) return;
        setLayout(resolved);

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
          await refreshDocuments(order.key, order.assetKey);
          if (cancelled) return;
          setDirty(false);
        } else {
          const nextKey = await peekNextOrderKey();
          if (cancelled) return;
          setKey(nextKey);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof OrdersApiError ||
            err instanceof LayoutsApiError ||
            err instanceof DocumentsApiError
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
  }, [mode, refreshDocuments, routeKey]);

  useEffect(() => {
    if (mode !== "edit" || !originalKey) {
      setOrderDocuments([]);
      setAssetDocuments([]);
      return;
    }
    let cancelled = false;
    void refreshDocuments(originalKey, assetKey)
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof DocumentsApiError
              ? err.message
              : "Dokumente konnten nicht geladen werden",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [assetKey, mode, originalKey, refreshDocuments]);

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

  const openDocuments = useCallback(() => {
    if (!originalKey) return;
    setPanelTransitionDirection("forward");
    navigate(`/documents/orders/${encodeURIComponent(originalKey)}`, {
      viewTransition: true,
    });
  }, [navigate, originalKey]);

  const closeImagePreview = useCallback(() => {
    setImagePreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);

  const openDocumentFile = useCallback(async (doc: ManagedDocument) => {
    setError(null);
    try {
      const result = await openDocument(doc.app, doc.recordKey, doc.name);
      if (result.kind === "image") {
        setImagePreview((current) => {
          if (current) URL.revokeObjectURL(current.url);
          return { url: result.url, name: result.name };
        });
      }
    } catch (err) {
      setError(
        err instanceof DocumentsApiError
          ? err.message
          : "Dokument konnte nicht geöffnet werden",
      );
    }
  }, []);

  const deleteOrderDocument = useCallback(
    async (doc: ManagedDocument) => {
      if (!originalKey) return;
      const confirmed = window.confirm("Dieses Dokument wirklich löschen?");
      if (!confirmed) return;
      setDocumentsBusy(true);
      setError(null);
      try {
        await deleteDocument(doc.app, doc.recordKey, doc.name);
        await refreshDocuments(originalKey, assetKey);
      } catch (err) {
        setError(
          err instanceof DocumentsApiError
            ? err.message
            : "Dokument konnte nicht gelöscht werden",
        );
      } finally {
        setDocumentsBusy(false);
      }
    },
    [assetKey, originalKey, refreshDocuments],
  );

  const uploadDroppedFiles = useCallback(
    async (files: File[]) => {
      if (!originalKey || files.length === 0) return;
      setDocumentsBusy(true);
      setError(null);
      try {
        await uploadDocuments("orders", originalKey, files);
        await refreshDocuments(originalKey, assetKey);
      } catch (err) {
        setError(
          err instanceof DocumentsApiError
            ? err.message
            : "Dokumente konnten nicht hochgeladen werden",
        );
      } finally {
        setDocumentsBusy(false);
      }
    },
    [assetKey, originalKey, refreshDocuments],
  );

  const onDocumentDragEnter = useCallback((event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.dataTransfer.types.includes("Files")) return;
    dragDepthRef.current += 1;
    setDragActive(true);
  }, []);

  const onDocumentDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDragActive(false);
    }
  }, []);

  const onDocumentDragOver = useCallback((event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer.types.includes("Files")) {
      event.dataTransfer.dropEffect = "copy";
    }
  }, []);

  const onDocumentDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      dragDepthRef.current = 0;
      setDragActive(false);
      if (documentsBusy || submitting) return;
      const files = Array.from(event.dataTransfer.files);
      void uploadDroppedFiles(files);
    },
    [documentsBusy, submitting, uploadDroppedFiles],
  );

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
      await refreshDocuments(saved.key, saved.assetKey);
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
  const formDefinition = layout?.definition.form ?? DEFAULT_FORM;
  const metaLayout = {
    formSections: layout?.formSections ?? [
      { id: "order", title: "Auftrag", icon: "cash" },
      { id: "references", title: "Zuordnung", icon: "references" },
      { id: "schedule", title: "Termin", icon: "schedule" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: layout?.fields ?? [
      { id: "key", label: "Schlüssel", sectionId: "misc", requiredListVisible: true, requiredFormVisible: true, required: true, active: false, systemAttributes: true },
      { id: "title", label: "Bezeichnung", sectionId: "order", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "type", label: "Art", sectionId: "order", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "external", label: "Vergabe", sectionId: "order", requiredListVisible: true, requiredFormVisible: true, required: false, active: true, systemAttributes: false },
      { id: "assetKey", label: "Asset", sectionId: "references", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "costCenterKey", label: "Kostenstelle", sectionId: "references", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "departmentKey", label: "Abteilung", sectionId: "references", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "employeeKey", label: "Verantwortlich", sectionId: "references", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "supplierKey", label: "Lieferant", sectionId: "references", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
      { id: "references", label: "Referenzen", sectionId: "misc", requiredListVisible: true, requiredFormVisible: false, required: false, active: false, systemAttributes: false },
      { id: "plannedStart", label: "Start", sectionId: "schedule", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "plannedDurationHours", label: "Plandauer Stunden", sectionId: "schedule", requiredListVisible: false, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
      { id: "plannedEnd", label: "Ende", sectionId: "schedule", requiredListVisible: true, requiredFormVisible: true, required: false, active: false, systemAttributes: true },
    ],
  };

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

              {mode === "edit" && originalKey ? (
                <button
                  type="button"
                  onClick={openDocuments}
                  disabled={loading || submitting || stepping || documentsBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                >
                  <IconPaperclip size={18} stroke={1.75} />
                  Dokumente
                  <span
                    className={[
                      "grid transition-[grid-template-columns] duration-200 ease-out motion-reduce:transition-none",
                      documentCount > 0 ? "grid-cols-[1fr]" : "grid-cols-[0fr]",
                    ].join(" ")}
                    aria-hidden={documentCount === 0}
                  >
                    <span className="min-w-0 overflow-hidden">
                      <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded bg-surface-container-high px-1 text-[10px] leading-4 font-semibold text-on-surface-variant">
                        {documentCount > 0 ? documentCount : "\u00a0"}
                      </span>
                    </span>
                  </span>
                </button>
              ) : null}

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
          {formDefinition.sections.map((section) => {
            const meta = formSectionMeta(metaLayout, section.id);
            const title = resolveSectionTitle(section, metaLayout);
            const IconComponent = sectionIcon(
              section.custom ? "forms" : (meta?.icon ?? "cash"),
            );
            const isMisc = section.id === "misc";
            const visibleFields = section.fields.filter(
              (field) => field.visible && isOrderFieldId(field.id),
            );
            if (visibleFields.length === 0 && !isMisc) return null;

            if (isMisc) {
              return (
                <MiscFormSection
                  key={section.id}
                  headingId={`order-${section.id}-heading`}
                  uid={uid}
                  site={currentUser?.primarySite ?? null}
                  icon={IconComponent}
                >
                  {visibleFields.map((field) => (
                    <SearchableField key={field.id} texts={[formFieldLabel(metaLayout, field.id), key]}>
                      <FloatingField
                        id="order-key"
                        label={formFieldLabel(metaLayout, field.id)}
                        value={key || "—"}
                        readOnly
                      />
                    </SearchableField>
                  ))}
                </MiscFormSection>
              );
            }

            return (
              <FormSection
                key={section.id}
                headingId={`order-${section.id}-heading`}
                title={title}
                icon={IconComponent}
              >
                <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleFields.map((field) => {
                    const fieldId = field.id as
                      | "title"
                      | "type"
                      | "external"
                      | "assetKey"
                      | "costCenterKey"
                      | "departmentKey"
                      | "employeeKey"
                      | "supplierKey"
                      | "plannedStart"
                      | "plannedDurationHours"
                      | "plannedEnd";
                    const cellClass = [
                      colSpanClass(field.colSpan),
                      field.rowBreak ? "col-start-1" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    if (fieldId === "title") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), title]}>
                            <FloatingField
                              id="order-title"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={title}
                              onChange={(value) => {
                                setTitle(value);
                                markDirty();
                              }}
                              required={resolveFieldRequired(metaLayout, field)}
                              readOnly={!resolveFieldActive(metaLayout, field)}
                              autoComplete="off"
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "type") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField
                            texts={[
                              formFieldLabel(metaLayout, fieldId),
                              ORDER_TYPE_META[type]?.label ?? "",
                              ...ORDER_TYPES.map((value) => ORDER_TYPE_META[value].label),
                            ]}
                          >
                            <Combobox
                              id="order-type"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={type}
                              onChange={(value) => {
                                if (!(ORDER_TYPES as readonly string[]).includes(value)) {
                                  return;
                                }
                                setType(value as OrderType);
                                markDirty();
                              }}
                              options={typeOptions}
                              required={resolveFieldRequired(metaLayout, field)}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "external") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), "Intern", "Extern"]}>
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
                      );
                    }

                    if (fieldId === "assetKey") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), assetKey, ...assetOptions.map((item) => item.key)]}>
                            <Combobox
                              id="order-asset"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={assetKey}
                              onChange={(value) => {
                                setAssetKey(value);
                                const asset = assetOptions.find((item) => item.key === value);
                                if (asset) setCostCenterKey(asset.costCenterKey);
                                markDirty();
                              }}
                              options={assetComboboxOptions}
                              required={resolveFieldRequired(metaLayout, field)}
                              emptyText={assetOptions.length === 0 ? "Keine Assets verfügbar." : "Keine Treffer"}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "costCenterKey") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), costCenterKey, ...costCenterOptions.flatMap((item) => [item.key, item.name])]}>
                            <Combobox
                              id="order-cost-center"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={costCenterKey}
                              onChange={(value) => {
                                setCostCenterKey(value);
                                markDirty();
                              }}
                              options={costCenterComboboxOptions}
                              required={resolveFieldRequired(metaLayout, field)}
                              emptyText={costCenterOptions.length === 0 ? "Keine Kostenstellen verfügbar." : "Keine Treffer"}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "departmentKey") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), departmentKey, ...departmentOptions.flatMap((item) => [item.key, item.name])]}>
                            <Combobox
                              id="order-department"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={departmentKey}
                              onChange={(value) => {
                                setDepartmentKey(value);
                                markDirty();
                              }}
                              options={departmentComboboxOptions}
                              emptyText={departmentOptions.length === 0 ? "Keine Abteilungen verfügbar." : "Keine Treffer"}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "employeeKey") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), employeeKey, ...employeeOptions.flatMap((item) => [item.key, employeeLabel(item)])]}>
                            <Combobox
                              id="order-employee"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={employeeKey}
                              onChange={(value) => {
                                setEmployeeKey(value);
                                markDirty();
                              }}
                              options={employeeComboboxOptions}
                              emptyText={employeeOptions.length === 0 ? "Keine Mitarbeiter verfügbar." : "Keine Treffer"}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "supplierKey") {
                      if (!external) return null;
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), supplierKey, ...supplierOptions.flatMap((item) => [item.key, item.name])]}>
                            <Combobox
                              id="order-supplier"
                              label={formFieldLabel(metaLayout, fieldId)}
                              value={supplierKey}
                              onChange={(value) => {
                                setSupplierKey(value);
                                markDirty();
                              }}
                              options={supplierComboboxOptions}
                              emptyText={supplierOptions.length === 0 ? "Keine Lieferanten verfügbar." : "Keine Treffer"}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "plannedStart") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), plannedStartLocal]}>
                            <FloatingField
                              id="order-planned-start"
                              label="Geplanter Start"
                              type="datetime-local"
                              value={plannedStartLocal}
                              onChange={(value) => {
                                setPlannedStartLocal(value);
                                markDirty();
                              }}
                              required={resolveFieldRequired(metaLayout, field)}
                              readOnly={!resolveFieldActive(metaLayout, field)}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    if (fieldId === "plannedDurationHours") {
                      return (
                        <div key={fieldId} className={cellClass}>
                          <SearchableField texts={[formFieldLabel(metaLayout, fieldId), plannedDurationHours]}>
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
                              required={resolveFieldRequired(metaLayout, field)}
                              readOnly={!resolveFieldActive(metaLayout, field)}
                            />
                          </SearchableField>
                        </div>
                      );
                    }

                    return (
                      <div key={fieldId} className={cellClass}>
                        <SearchableField texts={[formFieldLabel(metaLayout, fieldId), plannedEndDisplay]}>
                          <FloatingField
                            id="order-planned-end"
                            label="Geplantes Ende"
                            value={plannedEndDisplay}
                            readOnly
                          />
                        </SearchableField>
                      </div>
                    );
                  })}
                </div>
              </FormSection>
            );
          })}

          {mode === "edit" && originalKey ? (
            <FormSection
              headingId="order-documents-heading"
              title={
                <>
                  Dokumente
                  <span className="normal-case tracking-normal text-on-surface-variant">
                    {" "}
                    [{documentCount}]
                  </span>
                  {documentsBusy ? (
                    <span className="normal-case tracking-normal text-on-surface-variant">
                      {" "}
                      · Hochladen…
                    </span>
                  ) : null}
                </>
              }
              icon={IconPaperclip}
              defaultOpen={false}
              className={[
                "rounded border border-transparent p-1 -m-1 transition-colors",
                dragActive ? "border-primary bg-primary/5 ring-1 ring-primary" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onDragEnter={onDocumentDragEnter}
              onDragLeave={onDocumentDragLeave}
              onDragOver={onDocumentDragOver}
              onDrop={onDocumentDrop}
            >
              {orderDocuments.length === 0 && assetDocuments.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-on-surface-variant">
                  Keine Dokumente — Dateien hierher ziehen.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-outline-variant/70 border-y border-outline-variant/70">
                  {orderDocuments.map((doc) => (
                    <li key={`order:${doc.name}`}>
                      <SearchableField
                        texts={[
                          "Dokumente",
                          "Auftrag",
                          doc.name,
                          documentKind(doc.name),
                          formatDocumentSize(doc.size),
                        ]}
                      >
                        <div className="flex items-center gap-3 px-1 py-2.5 text-sm text-on-surface">
                          <button
                            type="button"
                            onClick={() => void openDocumentFile(doc)}
                            disabled={documentsBusy || submitting}
                            className="flex min-w-0 flex-1 items-center gap-3 rounded px-1 py-1 text-left transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                          >
                            <DocumentFileGlyph
                              app={doc.app}
                              recordKey={doc.recordKey}
                              name={doc.name}
                            />
                            <span className="min-w-0 flex-1 truncate font-semibold">
                              {doc.name}
                            </span>
                            <span className="shrink-0 text-on-surface-variant">
                              {documentKind(doc.name)}
                            </span>
                            <span className="w-20 shrink-0 text-right text-on-surface-variant">
                              {formatDocumentSize(doc.size)}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteOrderDocument(doc)}
                            disabled={documentsBusy || submitting}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-error/40 text-error transition-colors hover:bg-error-container/30 disabled:pointer-events-none disabled:opacity-50"
                            aria-label={`${doc.name} löschen`}
                            title="Dokument löschen"
                          >
                            <IconTrash size={16} stroke={1.75} />
                          </button>
                        </div>
                      </SearchableField>
                    </li>
                  ))}
                  {assetDocuments.map((doc) => (
                    <li key={`asset:${doc.recordKey}:${doc.name}`}>
                      <SearchableField
                        texts={[
                          "Dokumente",
                          "Asset",
                          doc.recordKey,
                          doc.name,
                          documentKind(doc.name),
                          formatDocumentSize(doc.size),
                        ]}
                      >
                        <button
                          type="button"
                          onClick={() => void openDocumentFile(doc)}
                          disabled={documentsBusy || submitting}
                          className="flex w-full items-center gap-3 bg-primary/5 px-2 py-2.5 text-left text-sm text-on-surface transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-50"
                        >
                          <DocumentFileGlyph
                            app={doc.app}
                            recordKey={doc.recordKey}
                            name={doc.name}
                          />
                          <span className="inline-flex shrink-0 items-center rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-primary">
                            Asset
                          </span>
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {doc.name}
                          </span>
                          <span className="shrink-0 text-on-surface-variant">
                            {documentKind(doc.name)}
                          </span>
                          <span className="w-20 shrink-0 text-right text-on-surface-variant">
                            {formatDocumentSize(doc.size)}
                          </span>
                        </button>
                      </SearchableField>
                    </li>
                  ))}
                </ul>
              )}
            </FormSection>
          ) : null}
        </form>
      )}

      {imagePreview ? (
        <DocumentImageLightbox
          url={imagePreview.url}
          name={imagePreview.name}
          onClose={closeImagePreview}
        />
      ) : null}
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
