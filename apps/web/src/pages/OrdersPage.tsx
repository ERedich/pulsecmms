import {
  IconChevronDown,
  IconChevronUp,
  IconPencil,
  IconPlus,
  IconSelector,
  IconTrash,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import {
  matchesAnyField,
  textIncludes,
  useGlobalSearchQuery,
  useRegisterGlobalSearch,
} from "../lib/globalSearch";
import {
  ORDER_STATUS_META,
  ORDER_TYPE_META,
  OrdersApiError,
  deleteOrder,
  formatDateTime,
  listOrders,
  type ManagedOrder,
} from "../lib/orders";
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
  | "plannedStart"
  | "plannedEnd";
type SortDirection = "asc" | "desc";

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
  plannedStart: "",
  plannedEnd: "",
};

function assignmentLabel(external: boolean): string {
  return external ? "Extern" : "Intern";
}

function compareOrders(
  a: ManagedOrder,
  b: ManagedOrder,
  column: SortColumn,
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

function matchesFilters(order: ManagedOrder, filters: ColumnFilters): boolean {
  return (
    textIncludes(order.key, filters.key) &&
    textIncludes(order.title, filters.title) &&
    textIncludes(ORDER_TYPE_META[order.type].label, filters.type) &&
    textIncludes(ORDER_STATUS_META[order.status].label, filters.status) &&
    textIncludes(assignmentLabel(order.external), filters.external) &&
    textIncludes(order.assetKey, filters.assetKey) &&
    textIncludes(order.costCenterKey, filters.costCenterKey) &&
    textIncludes(order.departmentKey ?? "", filters.departmentKey) &&
    textIncludes(order.employeeName ?? "", filters.employeeName) &&
    textIncludes(order.supplierName ?? "", filters.supplierName) &&
    textIncludes(formatDateTime(order.plannedStart), filters.plannedStart) &&
    textIncludes(formatDateTime(order.plannedEnd), filters.plannedEnd)
  );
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

export function OrdersPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [orders, setOrders] = useState<ManagedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sortColumn, setSortColumn] = useState<SortColumn>("plannedStart");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await listOrders();
      setOrders(next);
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
        err instanceof OrdersApiError
          ? err.message
          : "Aufträge konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleOrders = useMemo(() => {
    const filtered = orders.filter(
      (item) =>
        matchesFilters(item, filters) &&
        matchesAnyField(searchQuery, searchableOrderText(item)),
    );
    filtered.sort((a, b) => {
      const result = compareOrders(a, b, sortColumn);
      return sortDirection === "asc" ? result : -result;
    });
    return filtered;
  }, [orders, filters, searchQuery, sortColumn, sortDirection]);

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
    if (sortColumn === column) {
      setSortDirection((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortColumn(column);
    setSortDirection(column === "plannedStart" ? "desc" : "asc");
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

  const columns: Array<{ column: SortColumn; label: string; filter: string }> =
    [
      { column: "key", label: "Schlüssel", filter: "Schlüssel filtern" },
      { column: "title", label: "Bezeichnung", filter: "Bezeichnung filtern" },
      { column: "type", label: "Art", filter: "Art filtern" },
      { column: "status", label: "Status", filter: "Status filtern" },
      { column: "external", label: "Vergabe", filter: "Vergabe filtern" },
      { column: "assetKey", label: "Asset", filter: "Asset filtern" },
      {
        column: "costCenterKey",
        label: "Kostenstelle",
        filter: "Kostenstelle filtern",
      },
      { column: "departmentKey", label: "Abteilung", filter: "Abteilung filtern" },
      {
        column: "employeeName",
        label: "Verantwortlich",
        filter: "Verantwortlich filtern",
      },
      { column: "supplierName", label: "Lieferant", filter: "Lieferant filtern" },
      { column: "plannedStart", label: "Start", filter: "Start filtern" },
      { column: "plannedEnd", label: "Ende", filter: "Ende filtern" },
    ];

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
        <table className="w-full min-w-[1280px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              {columns.map((col) => (
                <SortableHeader
                  key={col.column}
                  label={col.label}
                  column={col.column}
                  activeColumn={sortColumn}
                  direction={sortDirection}
                  onSort={toggleSort}
                />
              ))}
            </tr>
            <tr
              className="border-b border-outline-variant bg-surface-container-low"
              onClick={(event) => event.stopPropagation()}
            >
              {columns.map((col) => (
                <th key={col.column} className="px-3 py-2 font-normal">
                  <ColumnFilterInput
                    label={col.filter}
                    value={filters[col.column]}
                    onChange={(value) => setFilter(col.column, value)}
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
                    <td className="px-3 py-3 font-semibold">{item.key}</td>
                    <td className="px-3 py-3">{item.title}</td>
                    <td className="px-3 py-3">
                      <OrderChip
                        label={ORDER_TYPE_META[item.type].label}
                        color={ORDER_TYPE_META[item.type].color}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <OrderChip
                        label={ORDER_STATUS_META[item.status].label}
                        color={ORDER_STATUS_META[item.status].color}
                      />
                    </td>
                    <td className="px-3 py-3">
                      {assignmentLabel(item.external)}
                    </td>
                    <td className="px-3 py-3">{item.assetKey}</td>
                    <td className="px-3 py-3">{item.costCenterKey}</td>
                    <td className="px-3 py-3">{item.departmentKey ?? "—"}</td>
                    <td className="px-3 py-3">{item.employeeName ?? "—"}</td>
                    <td className="px-3 py-3">{item.supplierName ?? "—"}</td>
                    <td className="px-3 py-3">
                      {formatDateTime(item.plannedStart)}
                    </td>
                    <td className="px-3 py-3">
                      {formatDateTime(item.plannedEnd)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OrderChip(props: { label: string; color: string }) {
  const tone = tokenTone(props.color);
  return (
    <span
      title={props.label}
      className={[
        "inline-flex h-6 max-w-full items-center rounded px-2 text-xs font-semibold",
        tone ? "" : "bg-surface-container-high text-on-surface",
      ]
        .filter(Boolean)
        .join(" ")}
      style={tone ?? undefined}
    >
      <span className="truncate">{props.label}</span>
    </span>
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
  direction: SortDirection;
  onSort: (column: SortColumn) => void;
}) {
  const isActive = props.activeColumn === props.column;
  const ariaSort = isActive
    ? props.direction === "asc"
      ? "ascending"
      : "descending"
    : "none";

  return (
    <th className="px-3 py-3 font-medium" aria-sort={ariaSort}>
      <button
        type="button"
        onClick={() => props.onSort(props.column)}
        className={[
          "inline-flex items-center gap-1 uppercase transition-colors",
          isActive
            ? "text-on-surface"
            : "text-on-surface-variant hover:text-on-surface",
        ].join(" ")}
      >
        <span>{props.label}</span>
        {isActive ? (
          props.direction === "asc" ? (
            <IconChevronUp size={14} stroke={2} aria-hidden />
          ) : (
            <IconChevronDown size={14} stroke={2} aria-hidden />
          )
        ) : (
          <IconSelector
            size={14}
            stroke={1.75}
            className="opacity-40"
            aria-hidden
          />
        )}
      </button>
    </th>
  );
}
