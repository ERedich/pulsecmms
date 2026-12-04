import {
  IconChevronDown,
  IconChevronUp,
  IconChecklist,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconSelector,
  IconTrash,
  IconVersions,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  OrderReferenceModal,
  type OrderReferenceType,
} from "../components/OrderReferenceModal";
import { TruncatedCell } from "../components/TruncatedCell";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import {
  matchesAnyField,
  textIncludes,
  useGlobalSearchQuery,
  useRegisterGlobalSearch,
} from "../lib/globalSearch";
import {
  columnLabel,
  LayoutsApiError,
  listColumnWidthStyle,
  resolveLayout,
  type LayoutSortDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import {
  ORDER_STATUS_META,
  ORDER_TYPE_META,
  OrdersApiError,
  deleteOrder,
  formatDateTime,
  listOrders,
  type ManagedOrder,
} from "../lib/orders";
import { getDocumentCounts } from "../lib/documents";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import { tokenTone } from "../lib/tokenTone";

type SortColumn =
  | "key"
  | "title"
  | "type"
  | "status"
  | "external"
  | "assetKey"
  | "costCenterKey"
  | "departmentKey"
  | "employeeName"
  | "supplierName"
  | "references"
  | "plannedStart"
  | "plannedEnd";
type ColumnFilters = Record<SortColumn, string>;

const EMPTY_FILTERS: ColumnFilters = {
  key: "",
  title: "",
  type: "",
  status: "",
  external: "",
  assetKey: "",
  costCenterKey: "",
  departmentKey: "",
  employeeName: "",
  supplierName: "",
  references: "",
  plannedStart: "",
  plannedEnd: "",
};

type ReferenceCounts = {
  documents: number;
  bom: number;
  checklist: number;
};

function assignmentLabel(external: boolean): string {
  return external ? "Extern" : "Intern";
}

function compareOrders(
  a: ManagedOrder,
  b: ManagedOrder,
  column: SortColumn,
  referenceCounts: Record<string, ReferenceCounts>,
): number {
  switch (column) {
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "title":
      return a.title.localeCompare(b.title, "de");
    case "type":
      return ORDER_TYPE_META[a.type].label.localeCompare(
        ORDER_TYPE_META[b.type].label,
        "de",
      );
    case "status":
      return ORDER_STATUS_META[a.status].label.localeCompare(
        ORDER_STATUS_META[b.status].label,
        "de",
      );
    case "external":
      return Number(a.external) - Number(b.external);
    case "assetKey":
      return a.assetKey.localeCompare(b.assetKey, "de");
    case "costCenterKey":
      return a.costCenterKey.localeCompare(b.costCenterKey, "de");
    case "departmentKey":
      return (a.departmentKey ?? "").localeCompare(b.departmentKey ?? "", "de");
    case "employeeName":
      return (a.employeeName ?? "").localeCompare(b.employeeName ?? "", "de");
    case "supplierName":
      return (a.supplierName ?? "").localeCompare(b.supplierName ?? "", "de");
    case "references":
      return (
        (referenceCounts[a.key]?.documents ?? 0) -
        (referenceCounts[b.key]?.documents ?? 0)
      );
    case "plannedStart":
      return (
        new Date(a.plannedStart).getTime() - new Date(b.plannedStart).getTime()
      );
    case "plannedEnd":
      return (
        new Date(a.plannedEnd).getTime() - new Date(b.plannedEnd).getTime()
      );
  }
}

function compareBySort(
  a: ManagedOrder,
  b: ManagedOrder,
  sort: LayoutSortDefinition[],
  referenceCounts: Record<string, ReferenceCounts>,
): number {
  for (const entry of sort) {
    if (!isOrderColumnId(entry.columnId)) continue;
    const result = compareOrders(a, b, entry.columnId, referenceCounts);
    if (result !== 0) {
      return entry.direction === "asc" ? result : -result;
    }
  }
  return 0;
}

function matchesFilters(
  order: ManagedOrder,
  filters: ColumnFilters,
  visibleColumns: SortColumn[],
  referenceCounts: Record<string, ReferenceCounts>,
): boolean {
  for (const column of visibleColumns) {
    if (!textIncludes(orderCellText(order, column, referenceCounts), filters[column])) {
      return false;
    }
  }
  return true;
}

function searchableOrderText(order: ManagedOrder): string[] {
  return [
    order.key,
    order.title,
    ORDER_TYPE_META[order.type].label,
    ORDER_STATUS_META[order.status].label,
    assignmentLabel(order.external),
    order.assetKey,
    order.costCenterKey,
    order.costCenterName,
    order.departmentKey ?? "",
    order.departmentName ?? "",
    order.employeeKey ?? "",
    order.employeeName ?? "",
    order.supplierKey ?? "",
    order.supplierName ?? "",
    formatDateTime(order.plannedStart),
    formatDateTime(order.plannedEnd),
  ];
}

function searchableReferenceText(counts: ReferenceCounts): string[] {
  return [
    `${counts.documents} Dokumente`,
    `${counts.bom} Stücklisten`,
    `${counts.checklist} Checklisten`,
  ];
}

function isOrderColumnId(value: string): value is SortColumn {
  return value in EMPTY_FILTERS;
}

function orderCellText(
  order: ManagedOrder,
  column: SortColumn,
  referenceCounts: Record<string, ReferenceCounts>,
): string {
  const counts = referenceCounts[order.key] ?? {
    documents: 0,
    bom: 0,
    checklist: 0,
  };
  switch (column) {
    case "key":
      return order.key;
    case "title":
      return order.title;
    case "type":
      return ORDER_TYPE_META[order.type].label;
    case "status":
      return ORDER_STATUS_META[order.status].label;
    case "external":
      return assignmentLabel(order.external);
    case "assetKey":
      return order.assetKey;
    case "costCenterKey":
      return order.costCenterKey;
    case "departmentKey":
      return order.departmentKey ?? "—";
    case "employeeName":
      return order.employeeName ?? "—";
    case "supplierName":
      return order.supplierName ?? "—";
    case "references":
      return searchableReferenceText(counts).join(" · ");
    case "plannedStart":
      return formatDateTime(order.plannedStart);
    case "plannedEnd":
      return formatDateTime(order.plannedEnd);
  }
}

const FALLBACK_FIELDS: ManagedLayout["fields"] = [
  { id: "key", label: "Schlüssel", sectionId: "misc", requiredListVisible: true, requiredFormVisible: true, required: true, active: false, systemAttributes: true },
  { id: "title", label: "Bezeichnung", sectionId: "order", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "type", label: "Art", sectionId: "order", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "status", label: "Status", sectionId: "order", requiredListVisible: true, requiredFormVisible: false, required: false, active: false, systemAttributes: false },
  { id: "external", label: "Vergabe", sectionId: "order", requiredListVisible: true, requiredFormVisible: true, required: false, active: true, systemAttributes: false },
  { id: "assetKey", label: "Asset", sectionId: "references", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "costCenterKey", label: "Kostenstelle", sectionId: "references", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "departmentKey", label: "Abteilung", sectionId: "references", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
  { id: "employeeName", label: "Verantwortlich", sectionId: "references", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
  { id: "supplierName", label: "Lieferant", sectionId: "references", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
  { id: "references", label: "Referenzen", sectionId: "misc", requiredListVisible: true, requiredFormVisible: false, required: false, active: false, systemAttributes: false },
  { id: "plannedStart", label: "Start", sectionId: "schedule", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "plannedEnd", label: "Ende", sectionId: "schedule", requiredListVisible: true, requiredFormVisible: true, required: false, active: false, systemAttributes: true },
];

export function OrdersPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [orders, setOrders] = useState<ManagedOrder[]>([]);
  const [layout, setLayout] = useState<ManagedLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sessionSort, setSessionSort] = useState<LayoutSortDefinition[] | null>(
    null,
  );
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [referenceCounts, setReferenceCounts] = useState<
    Record<string, ReferenceCounts>
  >({});
  const [referenceModal, setReferenceModal] = useState<{
    orderKey: string;
    assetKey: string;
    type: OrderReferenceType;
  } | null>(null);

  const refreshReferenceCounts = useCallback(async (orderList: ManagedOrder[]) => {
    const [orderDocumentCounts, assetDocumentCounts] = await Promise.all([
      getDocumentCounts("orders"),
      getDocumentCounts("assets"),
    ]);
    setReferenceCounts(
      Object.fromEntries(
        orderList.map((order) => [
          order.key,
          {
            documents:
              (orderDocumentCounts[order.key] ?? 0) +
              (assetDocumentCounts[order.assetKey] ?? 0),
            bom: 0,
            checklist: 0,
          },
        ]),
      ),
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [next, nextLayout] = await Promise.all([
        listOrders(),
        resolveLayout("orders"),
      ]);
      setOrders(next);
      setLayout(nextLayout);
      await refreshReferenceCounts(next);
      setSessionSort(null);
      setSelectedKeys((prev) => {
        const valid = new Set(next.map((item) => item.key));
        const kept = new Set<string>();
        for (const key of prev) {
          if (valid.has(key)) kept.add(key);
        }
        return kept;
      });
    } catch (err) {
      setError(
        err instanceof OrdersApiError || err instanceof LayoutsApiError
          ? err.message
          : "Aufträge konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, [refreshReferenceCounts]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleColumns = useMemo(() => {
    if (!layout) {
      return [
        "key",
        "title",
        "type",
        "status",
        "external",
        "assetKey",
        "costCenterKey",
        "departmentKey",
        "employeeName",
        "supplierName",
        "references",
        "plannedStart",
        "plannedEnd",
      ] as SortColumn[];
    }
    return layout.definition.list.columns
      .filter((column) => column.visible && isOrderColumnId(column.id))
      .map((column) => column.id as SortColumn);
  }, [layout]);

  const activeSort = useMemo(() => {
    if (sessionSort && sessionSort.length > 0) return sessionSort;
    if (layout?.definition.list.sort.length) return layout.definition.list.sort;
    return [{ columnId: "plannedStart", direction: "desc" as const }];
  }, [layout, sessionSort]);

  const primarySort = activeSort[0] ?? {
    columnId: "plannedStart",
    direction: "desc" as const,
  };

  const visibleOrders = useMemo(() => {
    const filtered = orders.filter(
      (item) =>
        matchesFilters(item, filters, visibleColumns, referenceCounts) &&
        matchesAnyField(searchQuery, [
          ...searchableOrderText(item),
          ...searchableReferenceText(referenceCounts[item.key] ?? {
            documents: 0,
            bom: 0,
            checklist: 0,
          }),
        ]),
    );
    filtered.sort((a, b) => compareBySort(a, b, activeSort, referenceCounts));
    return filtered;
  }, [activeSort, filters, orders, referenceCounts, searchQuery, visibleColumns]);

  useEffect(() => {
    const visible = new Set(visibleOrders.map((item) => item.key));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (visible.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleOrders]);

  function setFilter(column: keyof ColumnFilters, value: string) {
    setFilters((prev) => ({ ...prev, [column]: value }));
  }

  function toggleSort(column: SortColumn) {
    setSessionSort((prev) => {
      const current = prev?.[0] ?? activeSort[0];
      if (current?.columnId === column) {
        return [
          {
            columnId: column,
            direction: current.direction === "asc" ? "desc" : "asc",
          },
        ];
      }
      return [
        {
          columnId: column,
          direction: column === "plannedStart" ? "desc" : "asc",
        },
      ];
    });
  }

  function selectRow(event: MouseEvent, index: number, key: string) {
    if (event.shiftKey) {
      const start = Math.min(selectionAnchorIndex, index);
      const end = Math.max(selectionAnchorIndex, index);
      const rangeKeys = visibleOrders.slice(start, end + 1).map((item) => item.key);
      setSelectedKeys(new Set(rangeKeys));
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
      setSelectionAnchorIndex(index);
      return;
    }

    if (selectedKeys.size === 1 && selectedKeys.has(key)) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set([key]));
    }
    setSelectionAnchorIndex(index);
  }

  const openEdit = useCallback(
    (key: string) => {
      setPanelTransitionDirection("forward");
      navigate(`/orders/${encodeURIComponent(key)}/edit`, {
        viewTransition: true,
      });
    },
    [navigate],
  );

  const selectionCount = selectedKeys.size;
  const canEdit = selectionCount === 1;
  const canDelete = selectionCount >= 1;

  const editSelected = useCallback(() => {
    if (selectedKeys.size !== 1) return;
    const [key] = selectedKeys;
    if (key) openEdit(key);
  }, [openEdit, selectedKeys]);

  const deleteSelected = useCallback(async () => {
    if (selectedKeys.size === 0) return;
    const count = selectedKeys.size;
    const confirmed = window.confirm(
      count === 1
        ? "Diesen Auftrag wirklich löschen?"
        : `${count} Aufträge wirklich löschen?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const key of selectedKeys) {
        await deleteOrder(key);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof OrdersApiError
          ? err.message
          : "Aufträge konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [load, selectedKeys]);

  const emptyMessage =
    orders.length === 0
      ? "Noch keine Aufträge vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";

  const columns: SortColumn[] =
    visibleColumns.length > 0
      ? visibleColumns
      : [
          "key",
          "title",
          "type",
          "status",
          "external",
          "assetKey",
          "costCenterKey",
          "departmentKey",
          "employeeName",
          "supplierName",
          "references",
          "plannedStart",
          "plannedEnd",
        ];
  const widthById = new Map(
    (layout?.definition.list.columns ?? []).map((column) => [
      column.id,
      column.width,
    ]),
  );
  const sizedColumns = columns.map((id) => ({
    id,
    width: widthById.get(id) ?? null,
  }));

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Aufträge"
          count={loading ? null : visibleOrders.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Aufträge-Aktionen"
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
              <Link
                to="/orders/new"
                viewTransition
                onClick={() => setPanelTransitionDirection("forward")}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-primary bg-primary px-3 text-sm font-semibold text-on-primary transition-colors hover:border-primary-container hover:bg-primary-container"
              >
                <IconPlus size={18} stroke={2} />
                Neu
              </Link>

              <button
                type="button"
                onClick={editSelected}
                disabled={!canEdit}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
              >
                <IconPencil size={18} stroke={1.75} />
                Bearbeiten
                <span
                  className={[
                    "grid transition-[grid-template-columns] duration-200 ease-out motion-reduce:transition-none",
                    selectionCount > 0 ? "grid-cols-[1fr]" : "grid-cols-[0fr]",
                  ].join(" ")}
                  aria-hidden={selectionCount === 0}
                >
                  <span className="min-w-0 overflow-hidden">
                    <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded bg-surface-container-high px-1 text-[10px] leading-4 font-semibold text-on-surface-variant">
                      {selectionCount > 0 ? selectionCount : "\u00a0"}
                    </span>
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void deleteSelected()}
                disabled={!canDelete}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-error/40 bg-surface px-3 text-sm font-semibold text-error transition-colors hover:bg-error-container/40 disabled:pointer-events-none disabled:opacity-50"
              >
                <IconTrash size={18} stroke={1.75} />
                Löschen
              </button>
            </>
          )}
        </OptionsActions>
      </div>

      <div className="overflow-x-auto">
        <table className="table-fixed w-full min-w-[1280px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              {sizedColumns.map((column, index) => (
                <SortableHeader
                  key={column.id}
                  label={columnLabel(
                    layout ?? { fields: FALLBACK_FIELDS },
                    column.id,
                  )}
                  column={column.id}
                  activeColumn={primarySort.columnId as SortColumn}
                  direction={primarySort.direction}
                  widthStyle={listColumnWidthStyle(sizedColumns, index)}
                  onSort={toggleSort}
                />
              ))}
            </tr>
            <tr
              className="border-b border-outline-variant bg-surface-container-low"
              onClick={(event) => event.stopPropagation()}
            >
              {sizedColumns.map((column, index) => (
                <th
                  key={column.id}
                  className="px-3 py-2 font-normal"
                  style={listColumnWidthStyle(sizedColumns, index)}
                >
                  <ColumnFilterInput
                    label={`${columnLabel(layout ?? { fields: FALLBACK_FIELDS }, column.id)} filtern`}
                    value={filters[column.id]}
                    onChange={(value) => setFilter(column.id, value)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  Laden…
                </td>
              </tr>
            ) : visibleOrders.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleOrders.map((item, index) => {
                const isSelected = selectedKeys.has(item.key);
                return (
                  <tr
                    key={item.key}
                    onClick={(event) => selectRow(event, index, item.key)}
                    onDoubleClick={() => openEdit(item.key)}
                    className={[
                      "cursor-pointer border-b border-outline-variant/70 text-on-surface",
                      isSelected
                        ? "bg-surface-container"
                        : "hover:bg-surface-container-low",
                    ].join(" ")}
                    aria-selected={isSelected}
                  >
                    {sizedColumns.map((column, index) => (
                      <td
                        key={column.id}
                        className={[
                          "px-3 py-3",
                          column.id === "key" ? "font-semibold" : "",
                        ].join(" ")}
                        style={listColumnWidthStyle(sizedColumns, index)}
                      >
                        {column.id === "type" ? (
                          <OrderChip
                            label={ORDER_TYPE_META[item.type].label}
                            color={ORDER_TYPE_META[item.type].color}
                          />
                        ) : column.id === "status" ? (
                          <OrderChip
                            label={ORDER_STATUS_META[item.status].label}
                            color={ORDER_STATUS_META[item.status].color}
                          />
                        ) : column.id === "references" ? (
                          <ReferenceCell
                            counts={referenceCounts[item.key] ?? {
                              documents: 0,
                              bom: 0,
                              checklist: 0,
                            }}
                            onOpen={(type) =>
                              setReferenceModal({
                                orderKey: item.key,
                                assetKey: item.assetKey,
                                type,
                              })
                            }
                          />
                        ) : (
                          <TruncatedCell
                            tooltip={orderCellText(item, column.id, referenceCounts)}
                          >
                            {orderCellText(item, column.id, referenceCounts)}
                          </TruncatedCell>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {referenceModal ? (
        <OrderReferenceModal
          type={referenceModal.type}
          orderKey={referenceModal.orderKey}
          assetKey={referenceModal.assetKey}
          onClose={() => setReferenceModal(null)}
          onDocumentsChanged={() => {
            void refreshReferenceCounts(orders);
          }}
        />
      ) : null}
    </div>
  );
}

function ReferenceCell(props: {
  counts: ReferenceCounts;
  onOpen: (type: OrderReferenceType) => void;
}) {
  return (
    <div className="inline-flex items-center gap-3">
      <ReferenceIcon
        icon={IconPaperclip}
        count={props.counts.documents}
        title={`${props.counts.documents} Dokumente`}
        onClick={() => props.onOpen("documents")}
      />
      <ReferenceIcon
        icon={IconVersions}
        count={props.counts.bom}
        title={`${props.counts.bom} Stücklisten`}
        onClick={() => props.onOpen("bom")}
      />
      <ReferenceIcon
        icon={IconChecklist}
        count={props.counts.checklist}
        title={`${props.counts.checklist} Checklisten`}
        onClick={() => props.onOpen("checklist")}
      />
    </div>
  );
}

function ReferenceIcon(props: {
  icon: typeof IconPaperclip;
  count: number;
  title: string;
  onClick: () => void;
}) {
  const Icon = props.icon;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        props.onClick();
      }}
      className={[
        "relative inline-flex h-6 w-6 items-center justify-center rounded transition-opacity hover:bg-surface-container-high",
        props.count > 0 ? "opacity-100" : "opacity-30",
      ].join(" ")}
      title={props.title}
      aria-label={props.title}
    >
      <Icon size={16} stroke={1.75} aria-hidden />
      {props.count > 0 ? (
        <span className="absolute -top-1 -right-2 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-on-primary">
          {props.count}
        </span>
      ) : null}
    </button>
  );
}

function OrderChip(props: { label: string; color: string }) {
  const tone = tokenTone(props.color);
  return (
    <TruncatedCell tooltip={props.label}>
      <span
        className={[
          "inline-flex h-6 min-w-0 max-w-full items-center rounded px-2 text-xs font-semibold",
          tone ? "" : "bg-surface-container-high text-on-surface",
        ]
          .filter(Boolean)
          .join(" ")}
        style={tone ?? undefined}
      >
        <span className="truncate">{props.label}</span>
      </span>
    </TruncatedCell>
  );
}

function ColumnFilterInput(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="search"
      aria-label={props.label}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      className="w-full min-w-0 rounded border border-outline-variant bg-surface-container-lowest px-2 py-1.5 text-xs font-normal normal-case tracking-normal text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
      placeholder="Filtern…"
    />
  );
}

function SortableHeader(props: {
  label: string;
  column: SortColumn;
  activeColumn: SortColumn;
  direction: LayoutSortDefinition["direction"];
  widthStyle?: { width: string };
  onSort: (column: SortColumn) => void;
}) {
  const isActive = props.activeColumn === props.column;
  const ariaSort = isActive
    ? props.direction === "asc"
      ? "ascending"
      : "descending"
    : "none";

  return (
    <th
      className="px-3 py-3 font-medium"
      aria-sort={ariaSort}
      style={props.widthStyle}
    >
      <button
        type="button"
        onClick={() => props.onSort(props.column)}
        className={[
          "inline-flex w-full min-w-0 items-center gap-1 uppercase transition-colors",
          isActive
            ? "text-on-surface"
            : "text-on-surface-variant hover:text-on-surface",
        ].join(" ")}
      >
        <TruncatedCell tooltip={props.label} className="min-w-0 flex-1">
          {props.label}
        </TruncatedCell>
        {isActive ? (
          props.direction === "asc" ? (
            <IconChevronUp size={14} stroke={2} aria-hidden className="shrink-0" />
          ) : (
            <IconChevronDown size={14} stroke={2} aria-hidden className="shrink-0" />
          )
        ) : (
          <IconSelector
            size={14}
            stroke={1.75}
            className="shrink-0 opacity-40"
            aria-hidden
          />
        )}
      </button>
    </th>
  );
}
