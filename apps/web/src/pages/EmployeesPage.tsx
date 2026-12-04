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
  EmployeesApiError,
  deleteEmployee,
  listEmployees,
  type ManagedEmployee,
} from "../lib/employees";

type SortColumn = "key" | "name";
type SortDirection = "asc" | "desc";

type ColumnFilters = {
  key: string;
  name: string;
};

const EMPTY_FILTERS: ColumnFilters = {
  key: "",
  name: "",
};

function fullName(employee: ManagedEmployee): string {
  const name = `${employee.firstName} ${employee.lastName}`.trim();
  return name.length > 0 ? name : "—";
}

function compareEmployees(
  a: ManagedEmployee,
  b: ManagedEmployee,
  column: SortColumn,
): number {
  switch (column) {
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "name": {
      const byLast = a.lastName.localeCompare(b.lastName, "de");
      if (byLast !== 0) return byLast;
      return a.firstName.localeCompare(b.firstName, "de");
    }
  }
}

function compareBySort(
  a: ManagedEmployee,
  b: ManagedEmployee,
  sort: LayoutSortDefinition[],
): number {
  for (const entry of sort) {
    if (!isEmployeeColumnId(entry.columnId)) continue;
    const result = compareEmployees(a, b, entry.columnId);
    if (result !== 0) {
      return entry.direction === "asc" ? result : -result;
    }
  }
  return 0;
}

function matchesFilters(
  employee: ManagedEmployee,
  filters: ColumnFilters,
  visibleColumns: SortColumn[],
): boolean {
  for (const column of visibleColumns) {
    if (!textIncludes(employeeCellText(employee, column), filters[column])) {
      return false;
    }
  }
  return true;
}

function searchableEmployeeText(employee: ManagedEmployee): string[] {
  return [employee.key, fullName(employee)];
}

function isEmployeeColumnId(value: string): value is SortColumn {
  return value === "key" || value === "name";
}

function employeeCellText(
  employee: ManagedEmployee,
  column: SortColumn,
): string {
  return column === "key" ? employee.key : fullName(employee);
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
    requiredFormVisible: false,
    required: false,
    active: false,
    systemAttributes: false,
  },
];

export function EmployeesPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [employees, setEmployees] = useState<ManagedEmployee[]>([]);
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
        listEmployees(),
        resolveLayout("employees"),
      ]);
      setEmployees(next);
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
        err instanceof EmployeesApiError || err instanceof LayoutsApiError
          ? err.message
          : "Mitarbeiter konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleColumns = useMemo(() => {
    if (!layout) return ["key", "name"] as SortColumn[];
    return layout.definition.list.columns
      .filter((column) => column.visible && isEmployeeColumnId(column.id))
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

  const visibleEmployees = useMemo(() => {
    const filtered = employees.filter(
      (item) =>
        matchesFilters(item, filters, visibleColumns) &&
        matchesAnyField(searchQuery, searchableEmployeeText(item)),
    );
    filtered.sort((a, b) => compareBySort(a, b, activeSort));
    return filtered;
  }, [activeSort, employees, filters, searchQuery, visibleColumns]);

  useEffect(() => {
    const visible = new Set(visibleEmployees.map((item) => item.key));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (visible.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleEmployees]);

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
      const rangeKeys = visibleEmployees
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
      navigate(`/employees/${encodeURIComponent(key)}/edit`, {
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
        ? "Diesen Mitarbeiter wirklich löschen?"
        : `${count} Mitarbeiter wirklich löschen?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const key of selectedKeys) {
        await deleteEmployee(key);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof EmployeesApiError
          ? err.message
          : "Mitarbeiter konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [load, selectedKeys]);

  const emptyMessage =
    employees.length === 0
      ? "Noch keine Mitarbeiter vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";
  const headerColumns: SortColumn[] =
    visibleColumns.length > 0 ? visibleColumns : ["key"];

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Mitarbeiter"
          count={loading ? null : visibleEmployees.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Mitarbeiter-Aktionen"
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
                to="/employees/new"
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
            ) : visibleEmployees.length === 0 ? (
              <tr>
                <td
                  colSpan={headerColumns.length}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleEmployees.map((item, index) => {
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
                        <TruncatedCell tooltip={employeeCellText(item, column)}>
                          {employeeCellText(item, column)}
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
