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
  resolveLayout,
  type LayoutSortDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import {
  SuppliersApiError,
  deleteSupplier,
  listSuppliers,
  type ManagedSupplier,
} from "../lib/suppliers";

type SortColumn = "key" | "name" | "street" | "postalCode" | "city" | "country";
type SortDirection = "asc" | "desc";

type ColumnFilters = {
  key: string;
  name: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
};

const EMPTY_FILTERS: ColumnFilters = {
  key: "",
  name: "",
  street: "",
  postalCode: "",
  city: "",
  country: "",
};

function compareSuppliers(
  a: ManagedSupplier,
  b: ManagedSupplier,
  column: SortColumn,
): number {
  switch (column) {
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "name":
      return a.name.localeCompare(b.name, "de");
    case "street":
      return (a.street ?? "").localeCompare(b.street ?? "", "de");
    case "postalCode":
      return (a.postalCode ?? "").localeCompare(b.postalCode ?? "", "de");
    case "city":
      return (a.city ?? "").localeCompare(b.city ?? "", "de");
    case "country":
      return (a.country ?? "").localeCompare(b.country ?? "", "de");
  }
}

function compareBySort(
  a: ManagedSupplier,
  b: ManagedSupplier,
  sort: LayoutSortDefinition[],
): number {
  for (const entry of sort) {
    if (!isSupplierColumnId(entry.columnId)) continue;
    const result = compareSuppliers(a, b, entry.columnId);
    if (result !== 0) {
      return entry.direction === "asc" ? result : -result;
    }
  }
  return 0;
}

function matchesFilters(
  supplier: ManagedSupplier,
  filters: ColumnFilters,
  visibleColumns: SortColumn[],
): boolean {
  for (const column of visibleColumns) {
    if (!textIncludes(supplierCellText(supplier, column), filters[column])) {
      return false;
    }
  }
  return true;
}

function searchableSupplierText(supplier: ManagedSupplier): string[] {
  return [
    supplier.key,
    supplier.name,
    supplier.street ?? "",
    supplier.postalCode ?? "",
    supplier.city ?? "",
    supplier.country ?? "",
  ];
}

function isSupplierColumnId(value: string): value is SortColumn {
  return (
    value === "key" ||
    value === "name" ||
    value === "street" ||
    value === "postalCode" ||
    value === "city" ||
    value === "country"
  );
}

function supplierCellText(supplier: ManagedSupplier, column: SortColumn): string {
  switch (column) {
    case "key":
      return supplier.key;
    case "name":
      return supplier.name;
    case "street":
      return supplier.street ?? "—";
    case "postalCode":
      return supplier.postalCode ?? "—";
    case "city":
      return supplier.city ?? "—";
    case "country":
      return supplier.country ?? "—";
  }
}

const FALLBACK_FIELDS: ManagedLayout["fields"] = [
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
  {
    id: "street",
    label: "Straße",
    sectionId: "address",
    requiredListVisible: false,
    requiredFormVisible: false,
    required: false,
    active: true,
    systemAttributes: false,
  },
  {
    id: "postalCode",
    label: "PLZ",
    sectionId: "address",
    requiredListVisible: false,
    requiredFormVisible: false,
    required: false,
    active: true,
    systemAttributes: false,
  },
  {
    id: "city",
    label: "Ort",
    sectionId: "address",
    requiredListVisible: true,
    requiredFormVisible: false,
    required: false,
    active: true,
    systemAttributes: false,
  },
  {
    id: "country",
    label: "Land",
    sectionId: "address",
    requiredListVisible: false,
    requiredFormVisible: false,
    required: false,
    active: true,
    systemAttributes: false,
  },
];

export function SuppliersPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [suppliers, setSuppliers] = useState<ManagedSupplier[]>([]);
  const [layout, setLayout] = useState<ManagedLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sessionSort, setSessionSort] = useState<LayoutSortDefinition[] | null>(
    null,
  );
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [next, nextLayout] = await Promise.all([
        listSuppliers(),
        resolveLayout("suppliers"),
      ]);
      setSuppliers(next);
      setLayout(nextLayout);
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
        err instanceof SuppliersApiError || err instanceof LayoutsApiError
          ? err.message
          : "Lieferanten konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleColumns = useMemo(() => {
    if (!layout) return ["key", "name", "city"] as SortColumn[];
    return layout.definition.list.columns
      .filter((column) => column.visible && isSupplierColumnId(column.id))
      .map((column) => column.id as SortColumn);
  }, [layout]);

  const activeSort = useMemo(() => {
    if (sessionSort && sessionSort.length > 0) return sessionSort;
    if (layout?.definition.list.sort.length) return layout.definition.list.sort;
    return [{ columnId: "key", direction: "asc" as const }];
  }, [layout, sessionSort]);

  const primarySort = activeSort[0] ?? {
    columnId: "key",
    direction: "asc" as const,
  };

  const visibleSuppliers = useMemo(() => {
    const filtered = suppliers.filter(
      (item) =>
        matchesFilters(item, filters, visibleColumns) &&
        matchesAnyField(searchQuery, searchableSupplierText(item)),
    );
    filtered.sort((a, b) => compareBySort(a, b, activeSort));
    return filtered;
  }, [activeSort, filters, searchQuery, suppliers, visibleColumns]);

  useEffect(() => {
    const visible = new Set(visibleSuppliers.map((item) => item.key));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (visible.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleSuppliers]);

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
      return [{ columnId: column, direction: "asc" }];
    });
  }

  function selectRow(event: MouseEvent, index: number, key: string) {
    if (event.shiftKey) {
      const start = Math.min(selectionAnchorIndex, index);
      const end = Math.max(selectionAnchorIndex, index);
      const rangeKeys = visibleSuppliers
        .slice(start, end + 1)
        .map((item) => item.key);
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
      navigate(`/suppliers/${encodeURIComponent(key)}/edit`, {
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
        ? "Diese Lieferant wirklich löschen?"
        : `${count} Lieferanten wirklich löschen?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const key of selectedKeys) {
        await deleteSupplier(key);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof SuppliersApiError
          ? err.message
          : "Lieferanten konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [load, selectedKeys]);

  const emptyMessage =
    suppliers.length === 0
      ? "Noch keine Lieferanten vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";
  const headerColumns: SortColumn[] =
    visibleColumns.length > 0 ? visibleColumns : ["key"];

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Lieferanten"
          count={loading ? null : visibleSuppliers.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Lieferanten-Aktionen"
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
                to="/suppliers/new"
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
                    selectionCount > 0
                      ? "grid-cols-[1fr]"
                      : "grid-cols-[0fr]",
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
        <table className="table-fixed w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              {headerColumns.map((column) => (
                <SortableHeader
                  key={column}
                  label={columnLabel(layout ?? { fields: FALLBACK_FIELDS }, column)}
                  column={column}
                  activeColumn={primarySort.columnId as SortColumn}
                  direction={primarySort.direction}
                  onSort={toggleSort}
                />
              ))}
            </tr>
            <tr
              className="border-b border-outline-variant bg-surface-container-low"
              onClick={(event) => event.stopPropagation()}
            >
              {headerColumns.map((column) => (
                <th key={column} className="px-3 py-2 font-normal">
                  <ColumnFilterInput
                    label={`${columnLabel(layout ?? { fields: FALLBACK_FIELDS }, column)} filtern`}
                    value={filters[column]}
                    onChange={(value) => setFilter(column, value)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={headerColumns.length}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  Laden…
                </td>
              </tr>
            ) : visibleSuppliers.length === 0 ? (
              <tr>
                <td
                  colSpan={headerColumns.length}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleSuppliers.map((item, index) => {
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
                    {headerColumns.map((column) => (
                      <td
                        key={column}
                        className={[
                          "px-3 py-3",
                          column === "key" ? "font-semibold" : "",
                        ].join(" ")}
                      >
                        <TruncatedCell tooltip={supplierCellText(item, column)}>
                          {supplierCellText(item, column)}
                        </TruncatedCell>
                      </td>
                    ))}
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
