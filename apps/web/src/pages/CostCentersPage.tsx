import {
  IconChevronDown,
  IconChevronRight,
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
  resolveLayout,
  LayoutsApiError,
  type LayoutSortDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import {
  CostCentersApiError,
  deleteCostCenter,
  listCostCenters,
  type ManagedCostCenter,
} from "../lib/costCenters";
import { tokenTone } from "../lib/tokenTone";

type CostCenterColumnId = "key" | "name" | "site";
type SortDirection = "asc" | "desc";

type ColumnFilters = Record<CostCenterColumnId, string>;

const EMPTY_FILTERS: ColumnFilters = {
  key: "",
  name: "",
  site: "",
};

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
    requiredListVisible: false,
    requiredFormVisible: true,
    required: true,
    active: true,
    systemAttributes: true,
  },
  {
    id: "site",
    label: "Mandant",
    sectionId: "misc",
    requiredListVisible: false,
    requiredFormVisible: false,
    required: true,
    active: false,
    systemAttributes: true,
  },
];

function cellValue(
  costCenter: ManagedCostCenter,
  columnId: CostCenterColumnId,
): string {
  switch (columnId) {
    case "key":
      return costCenter.key;
    case "name":
      return costCenter.name;
    case "site":
      return costCenter.site.key;
  }
}

function compareCostCenters(
  a: ManagedCostCenter,
  b: ManagedCostCenter,
  columnId: CostCenterColumnId,
): number {
  return cellValue(a, columnId).localeCompare(cellValue(b, columnId), "de");
}

function compareBySort(
  a: ManagedCostCenter,
  b: ManagedCostCenter,
  sort: LayoutSortDefinition[],
): number {
  for (const entry of sort) {
    if (!isCostCenterColumnId(entry.columnId)) continue;
    const result = compareCostCenters(a, b, entry.columnId);
    if (result !== 0) {
      return entry.direction === "asc" ? result : -result;
    }
  }
  return 0;
}

function matchesFilters(
  costCenter: ManagedCostCenter,
  filters: ColumnFilters,
  visibleColumnIds: CostCenterColumnId[],
): boolean {
  for (const columnId of visibleColumnIds) {
    const haystack =
      columnId === "site"
        ? `${costCenter.site.key} ${costCenter.site.name}`
        : cellValue(costCenter, columnId);
    if (!textIncludes(haystack, filters[columnId])) {
      return false;
    }
  }
  return true;
}

function searchableCostCenterText(costCenter: ManagedCostCenter): string[] {
  return [
    costCenter.key,
    costCenter.name,
    costCenter.site.key,
    costCenter.site.name,
  ];
}

function isCostCenterColumnId(id: string): id is CostCenterColumnId {
  return id === "key" || id === "name" || id === "site";
}

function SiteToken(props: { site: ManagedCostCenter["site"] }) {
  const tone = tokenTone(props.site.colorCode);
  return (
    <TruncatedCell
      tooltip={`${props.site.key} — ${props.site.name}`}
      overlayEllipsis
    >
      <span
        className={[
          "inline-flex h-6 shrink-0 items-center rounded px-2 text-xs font-semibold",
          tone ? "" : "bg-surface-container-high text-on-surface",
        ]
          .filter(Boolean)
          .join(" ")}
        style={tone ?? undefined}
      >
        {props.site.key}
      </span>
    </TruncatedCell>
  );
}

export function CostCentersPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [costCenters, setCostCenters] = useState<ManagedCostCenter[]>([]);
  const [layout, setLayout] = useState<ManagedLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sessionSort, setSessionSort] = useState<LayoutSortDefinition[] | null>(
    null,
  );
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    new Set(),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [next, nextLayout] = await Promise.all([
        listCostCenters(),
        resolveLayout("cost-centers"),
      ]);
      setCostCenters(next);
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
        err instanceof CostCentersApiError || err instanceof LayoutsApiError
          ? err.message
          : "Kostenstellen konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleColumns = useMemo(() => {
    if (!layout) {
      return [
        { id: "key" as const, width: null as number | null },
        { id: "name" as const, width: null as number | null },
      ];
    }
    return layout.definition.list.columns
      .filter((column) => column.visible && isCostCenterColumnId(column.id))
      .map((column) => ({
        id: column.id as CostCenterColumnId,
        width: column.width,
      }));
  }, [layout]);

  const visibleColumnIds = useMemo(
    () => visibleColumns.map((column) => column.id),
    [visibleColumns],
  );

  const activeSort = useMemo(() => {
    if (sessionSort && sessionSort.length > 0) return sessionSort;
    if (layout?.definition.list.sort.length) return layout.definition.list.sort;
    return [{ columnId: "key", direction: "asc" as const }];
  }, [layout, sessionSort]);

  const primarySort = activeSort[0] ?? {
    columnId: "key",
    direction: "asc" as const,
  };

  const groupBy = useMemo(() => {
    if (!layout) return [] as CostCenterColumnId[];
    return layout.definition.list.groupBy.filter(isCostCenterColumnId);
  }, [layout]);

  const sortedCostCenters = useMemo(() => {
    const filtered = costCenters.filter(
      (item) =>
        matchesFilters(item, filters, visibleColumnIds) &&
        matchesAnyField(searchQuery, searchableCostCenterText(item)),
    );
    filtered.sort((a, b) => compareBySort(a, b, activeSort));
    return filtered;
  }, [activeSort, costCenters, filters, searchQuery, visibleColumnIds]);

  type FlatRow =
    | {
        type: "group";
        id: string;
        label: string;
        count: number;
        depth: number;
      }
    | {
        type: "row";
        item: ManagedCostCenter;
        index: number;
      };

  const flatRows = useMemo(() => {
    if (groupBy.length === 0) {
      return sortedCostCenters.map((item, index) => ({
        type: "row" as const,
        item,
        index,
      }));
    }

    const rows: FlatRow[] = [];
    let rowIndex = 0;

    function walk(
      items: ManagedCostCenter[],
      depth: number,
      pathPrefix: string,
    ) {
      if (depth >= groupBy.length) {
        for (const item of items) {
          rows.push({ type: "row", item, index: rowIndex });
          rowIndex += 1;
        }
        return;
      }

      const columnId = groupBy[depth];
      if (!columnId) return;
      const groups = new Map<string, ManagedCostCenter[]>();
      for (const item of items) {
        const value = cellValue(item, columnId) || "—";
        const list = groups.get(value) ?? [];
        list.push(item);
        groups.set(value, list);
      }

      for (const [value, groupItems] of groups) {
        const groupId = `${pathPrefix}/${columnId}:${value}`;
        rows.push({
          type: "group",
          id: groupId,
          label: `${columnLabel(
            layout ?? { fields: FALLBACK_FIELDS },
            columnId,
          )}: ${value}`,
          count: groupItems.length,
          depth,
        });
        if (!collapsedGroups.has(groupId)) {
          walk(groupItems, depth + 1, groupId);
        }
      }
    }

    walk(sortedCostCenters, 0, "");
    return rows;
  }, [collapsedGroups, groupBy, layout, sortedCostCenters]);

  const visibleCostCenters = useMemo(() => {
    return flatRows
      .filter(
        (row): row is Extract<FlatRow, { type: "row" }> => row.type === "row",
      )
      .map((row) => row.item);
  }, [flatRows]);

  useEffect(() => {
    const visible = new Set(visibleCostCenters.map((item) => item.key));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (visible.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleCostCenters]);

  function setFilter(column: CostCenterColumnId, value: string) {
    setFilters((prev) => ({ ...prev, [column]: value }));
  }

  function toggleSort(column: CostCenterColumnId) {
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

  function toggleGroup(groupId: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function selectRow(event: MouseEvent, index: number, key: string) {
    if (event.shiftKey) {
      const start = Math.min(selectionAnchorIndex, index);
      const end = Math.max(selectionAnchorIndex, index);
      const rangeKeys = visibleCostCenters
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
      navigate(`/cost-centers/${encodeURIComponent(key)}/edit`, {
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
        ? "Diese Kostenstelle wirklich löschen?"
        : `${count} Kostenstellen wirklich löschen?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const key of selectedKeys) {
        await deleteCostCenter(key);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof CostCentersApiError
          ? err.message
          : "Kostenstellen konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [load, selectedKeys]);

  const emptyMessage =
    costCenters.length === 0
      ? "Noch keine Kostenstellen vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";

  const colSpan = Math.max(visibleColumns.length, 1);
  const hasExplicitWidths = visibleColumns.some(
    (column) => column.width != null,
  );

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Kostenstellen"
          count={loading ? null : visibleCostCenters.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Kostenstellen-Aktionen"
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
                to="/cost-centers/new"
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
        <table
          className={[
            "table-fixed border-collapse text-left text-sm",
            hasExplicitWidths ? "" : "w-full min-w-[640px]",
          ].join(" ")}
          style={
            hasExplicitWidths
              ? {
                  width: visibleColumns.reduce(
                    (sum, column) => sum + (column.width ?? 160),
                    0,
                  ),
                }
              : undefined
          }
        >
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              {visibleColumns.map((column) => (
                <SortableHeader
                  key={column.id}
                  label={columnLabel(
                    layout ?? { fields: FALLBACK_FIELDS },
                    column.id,
                  )}
                  column={column.id}
                  activeColumn={primarySort.columnId}
                  direction={primarySort.direction}
                  width={column.width}
                  onSort={toggleSort}
                />
              ))}
            </tr>
            <tr
              className="border-b border-outline-variant bg-surface-container-low"
              onClick={(event) => event.stopPropagation()}
            >
              {visibleColumns.map((column) => (
                <th
                  key={column.id}
                  className="px-3 py-2 font-normal"
                  style={
                    column.width != null
                      ? { width: column.width, minWidth: column.width }
                      : undefined
                  }
                >
                  <ColumnFilterInput
                    label={`${columnLabel(
                      layout ?? { fields: FALLBACK_FIELDS },
                      column.id,
                    )} filtern`}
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
                  colSpan={colSpan}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  Laden…
                </td>
              </tr>
            ) : visibleCostCenters.length === 0 &&
              flatRows.every((row) => row.type !== "group") ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              flatRows.map((row) => {
                if (row.type === "group") {
                  const collapsed = collapsedGroups.has(row.id);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-outline-variant bg-surface-container-low"
                    >
                      <td
                        colSpan={colSpan}
                        className="px-3 py-2"
                        style={{ paddingLeft: 12 + row.depth * 16 }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleGroup(row.id)}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface"
                          aria-expanded={!collapsed}
                        >
                          {collapsed ? (
                            <IconChevronRight size={16} stroke={1.75} />
                          ) : (
                            <IconChevronDown size={16} stroke={1.75} />
                          )}
                          <span>{row.label}</span>
                          <span className="text-xs font-semibold text-on-surface-variant">
                            [{row.count}]
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                }

                const { item, index } = row;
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
                    {visibleColumns.map((column) => (
                      <td
                        key={column.id}
                        className={[
                          "px-3 py-3",
                          column.id === "key" ? "font-semibold" : "",
                        ].join(" ")}
                        style={
                          column.width != null
                            ? { width: column.width, minWidth: column.width }
                            : undefined
                        }
                      >
                        {column.id === "site" ? (
                          <SiteToken site={item.site} />
                        ) : (
                          <TruncatedCell tooltip={cellValue(item, column.id)}>
                            {cellValue(item, column.id)}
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
  column: CostCenterColumnId;
  activeColumn: string;
  direction: SortDirection;
  width: number | null;
  onSort: (column: CostCenterColumnId) => void;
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
      style={
        props.width != null
          ? { width: props.width, minWidth: props.width }
          : undefined
      }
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
