import {
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconCopy,
  IconPencil,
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
import { useNavigate } from "react-router-dom";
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
  deleteLayout,
  kindLabel,
  listLayouts,
  LayoutsApiError,
  viewLabel,
  type LayoutView,
  type ManagedLayout,
} from "../lib/layouts";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import { tokenTone } from "../lib/tokenTone";

type SortColumn =
  | "kind"
  | "view"
  | "key"
  | "name"
  | "appLabel"
  | "assignedUserKeys";
type SortDirection = "asc" | "desc";

type ColumnFilters = Record<SortColumn, string>;

type LayoutListRow = {
  layout: ManagedLayout;
  view: LayoutView;
  id: string;
};

const EMPTY_FILTERS: ColumnFilters = {
  kind: "",
  view: "",
  key: "",
  name: "",
  appLabel: "",
  assignedUserKeys: "",
};

const VIEWS: LayoutView[] = ["lp", "ep"];

function assignedLabel(layout: ManagedLayout): string {
  return layout.assignedUserKeys.length > 0
    ? layout.assignedUserKeys.join(", ")
    : "—";
}

function rowId(layout: ManagedLayout, view: LayoutView): string {
  return `${layout.kind}:${layout.key}:${view}`;
}

function expandLayouts(layouts: ManagedLayout[]): LayoutListRow[] {
  const rows: LayoutListRow[] = [];
  for (const layout of layouts) {
    for (const view of VIEWS) {
      rows.push({ layout, view, id: rowId(layout, view) });
    }
  }
  return rows;
}

function compareRows(
  a: LayoutListRow,
  b: LayoutListRow,
  column: SortColumn,
): number {
  switch (column) {
    case "kind":
      return kindLabel(a.layout.kind).localeCompare(
        kindLabel(b.layout.kind),
        "de",
      );
    case "view":
      return viewLabel(a.view).localeCompare(viewLabel(b.view), "de");
    case "key":
      return a.layout.key.localeCompare(b.layout.key, "de");
    case "name":
      return a.layout.name.localeCompare(b.layout.name, "de");
    case "appLabel":
      return a.layout.appLabel.localeCompare(b.layout.appLabel, "de");
    case "assignedUserKeys":
      return assignedLabel(a.layout).localeCompare(
        assignedLabel(b.layout),
        "de",
      );
  }
}

function matchesFilters(row: LayoutListRow, filters: ColumnFilters): boolean {
  return (
    textIncludes(kindLabel(row.layout.kind), filters.kind) &&
    textIncludes(viewLabel(row.view), filters.view) &&
    textIncludes(row.layout.key, filters.key) &&
    textIncludes(row.layout.name, filters.name) &&
    textIncludes(row.layout.appLabel, filters.appLabel) &&
    textIncludes(assignedLabel(row.layout), filters.assignedUserKeys)
  );
}

function searchableRowText(row: LayoutListRow): string[] {
  return [
    kindLabel(row.layout.kind),
    viewLabel(row.view),
    row.layout.key,
    row.layout.name,
    row.layout.appKey,
    row.layout.appLabel,
    ...row.layout.assignedUserKeys,
  ];
}

export function LayoutsPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [layouts, setLayouts] = useState<ManagedLayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sortColumn, setSortColumn] = useState<SortColumn>("appLabel");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await listLayouts();
      setLayouts(next);
      setSelectedKeys((prev) => {
        const valid = new Set(
          expandLayouts(next).map((item) => item.id),
        );
        const kept = new Set<string>();
        for (const key of prev) {
          if (valid.has(key)) kept.add(key);
        }
        return kept;
      });
    } catch (err) {
      setError(
        err instanceof LayoutsApiError
          ? err.message
          : "Layouts konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sortedRows = useMemo(() => {
    const filtered = expandLayouts(layouts).filter(
      (item) =>
        matchesFilters(item, filters) &&
        matchesAnyField(searchQuery, searchableRowText(item)),
    );
    filtered.sort((a, b) => {
      const appCmp = a.layout.appLabel.localeCompare(b.layout.appLabel, "de");
      if (sortColumn === "appLabel") {
        if (appCmp !== 0) {
          return sortDirection === "asc" ? appCmp : -appCmp;
        }
        const keyCmp = a.layout.key.localeCompare(b.layout.key, "de");
        if (keyCmp !== 0) return keyCmp;
        return a.view.localeCompare(b.view);
      }
      const result = compareRows(a, b, sortColumn);
      if (result !== 0) {
        return sortDirection === "asc" ? result : -result;
      }
      if (appCmp !== 0) return appCmp;
      const keyCmp = a.layout.key.localeCompare(b.layout.key, "de");
      if (keyCmp !== 0) return keyCmp;
      return a.view.localeCompare(b.view);
    });
    return filtered;
  }, [layouts, filters, searchQuery, sortColumn, sortDirection]);

  type FlatRow =
    | {
        type: "group";
        id: string;
        label: string;
        count: number;
      }
    | {
        type: "row";
        item: LayoutListRow;
        index: number;
      };

  const flatRows = useMemo(() => {
    const rows: FlatRow[] = [];
    let rowIndex = 0;
    const groups = new Map<string, LayoutListRow[]>();
    for (const item of sortedRows) {
      const list = groups.get(item.layout.appKey) ?? [];
      list.push(item);
      groups.set(item.layout.appKey, list);
    }
    for (const [appKey, items] of groups) {
      const groupId = `app:${appKey}`;
      const appLabel = items[0]?.layout.appLabel ?? appKey;
      rows.push({
        type: "group",
        id: groupId,
        label: `App: ${appLabel}`,
        count: items.length,
      });
      if (!collapsedGroups.has(groupId)) {
        for (const item of items) {
          rows.push({ type: "row", item, index: rowIndex });
          rowIndex += 1;
        }
      }
    }
    return rows;
  }, [collapsedGroups, sortedRows]);

  const visibleRows = useMemo(() => {
    return flatRows
      .filter(
        (row): row is Extract<FlatRow, { type: "row" }> => row.type === "row",
      )
      .map((row) => row.item);
  }, [flatRows]);

  useEffect(() => {
    const visible = new Set(visibleRows.map((item) => item.id));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (visible.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleRows]);

  function setFilter(column: keyof ColumnFilters, value: string) {
    setFilters((prev) => ({ ...prev, [column]: value }));
  }

  function toggleSort(column: SortColumn) {
    if (sortColumn === column) {
      setSortDirection((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortColumn(column);
    setSortDirection("asc");
  }

  function toggleGroup(groupId: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function selectRow(event: MouseEvent, index: number, id: string) {
    if (event.shiftKey) {
      const start = Math.min(selectionAnchorIndex, index);
      const end = Math.max(selectionAnchorIndex, index);
      const rangeKeys = visibleRows.slice(start, end + 1).map((item) => item.id);
      setSelectedKeys(new Set(rangeKeys));
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      setSelectionAnchorIndex(index);
      return;
    }

    if (selectedKeys.size === 1 && selectedKeys.has(id)) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set([id]));
    }
    setSelectionAnchorIndex(index);
  }

  const selectedRows = useMemo(() => {
    return visibleRows.filter((item) => selectedKeys.has(item.id));
  }, [selectedKeys, visibleRows]);

  const selectionCount = selectedKeys.size;
  const singleSelected = selectionCount === 1 ? selectedRows[0] : null;
  const canCopy = singleSelected?.layout.kind === "system";
  const canEdit = singleSelected?.layout.kind === "customer";
  const selectedLayoutsUnique = useMemo(() => {
    const map = new Map<string, ManagedLayout>();
    for (const row of selectedRows) {
      map.set(`${row.layout.kind}:${row.layout.key}`, row.layout);
    }
    return [...map.values()];
  }, [selectedRows]);
  const canDelete =
    selectedLayoutsUnique.length >= 1 &&
    selectedLayoutsUnique.every((item) => item.kind === "customer");

  const openRow = useCallback(
    (row: LayoutListRow) => {
      setPanelTransitionDirection("forward");
      const viewQuery = `view=${row.view}`;
      if (row.layout.kind === "system") {
        navigate(
          `/layouts/system/${encodeURIComponent(row.layout.key)}?${viewQuery}`,
          { viewTransition: true },
        );
        return;
      }
      navigate(
        `/layouts/${encodeURIComponent(row.layout.key)}/edit?${viewQuery}`,
        { viewTransition: true },
      );
    },
    [navigate],
  );

  const copySelected = useCallback(() => {
    if (!singleSelected || singleSelected.layout.kind !== "system") return;
    setPanelTransitionDirection("forward");
    navigate(
      `/layouts/new?source=${encodeURIComponent(singleSelected.layout.key)}&view=${singleSelected.view}`,
      { viewTransition: true },
    );
  }, [navigate, singleSelected]);

  const editSelected = useCallback(() => {
    if (!singleSelected || singleSelected.layout.kind !== "customer") return;
    openRow(singleSelected);
  }, [openRow, singleSelected]);

  const deleteSelected = useCallback(async () => {
    if (!canDelete) return;
    const count = selectedLayoutsUnique.length;
    const confirmed = window.confirm(
      count === 1
        ? "Dieses Layout wirklich löschen? (LP und EP)"
        : `${count} Layouts wirklich löschen? (jeweils LP und EP)`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const layout of selectedLayoutsUnique) {
        await deleteLayout(layout.key);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof LayoutsApiError
          ? err.message
          : "Layouts konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [canDelete, load, selectedLayoutsUnique]);

  const emptyMessage =
    layouts.length === 0
      ? "Noch keine Layouts vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Layouteditor"
          count={loading ? null : visibleRows.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Layout-Aktionen"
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
              <button
                type="button"
                onClick={copySelected}
                disabled={!canCopy}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-primary bg-primary px-3 text-sm font-semibold text-on-primary transition-colors hover:border-primary-container hover:bg-primary-container disabled:pointer-events-none disabled:opacity-50"
              >
                <IconCopy size={18} stroke={2} />
                Kopieren
              </button>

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
        <table className="table-fixed w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              <SortableHeader
                label="Art"
                column="kind"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Ansicht"
                column="view"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Schlüssel"
                column="key"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Name"
                column="name"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="App"
                column="appLabel"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Zugewiesene"
                column="assignedUserKeys"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
            </tr>
            <tr
              className="border-b border-outline-variant bg-surface-container-low"
              onClick={(event) => event.stopPropagation()}
            >
              {(
                [
                  "kind",
                  "view",
                  "key",
                  "name",
                  "appLabel",
                  "assignedUserKeys",
                ] as SortColumn[]
              ).map((column) => (
                <th key={column} className="px-3 py-2 font-normal">
                  <ColumnFilterInput
                    label={`${column} filtern`}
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
                  colSpan={6}
                  className="px-3 py-8 text-on-surface-variant"
                >
                  Laden…
                </td>
              </tr>
            ) : visibleRows.length === 0 &&
              flatRows.every((row) => row.type !== "group") ? (
              <tr>
                <td
                  colSpan={6}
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
                      <td colSpan={6} className="px-3 py-2">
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
                const isSelected = selectedKeys.has(item.id);
                return (
                  <tr
                    key={item.id}
                    onClick={(event) => selectRow(event, index, item.id)}
                    onDoubleClick={() => openRow(item)}
                    className={[
                      "cursor-pointer border-b border-outline-variant/70 text-on-surface",
                      isSelected
                        ? "bg-surface-container"
                        : "hover:bg-surface-container-low",
                    ].join(" ")}
                    aria-selected={isSelected}
                  >
                    <td className="px-3 py-3">
                      <KindBadge kind={item.layout.kind} />
                    </td>
                    <td className="px-3 py-3">
                      <ViewBadge view={item.view} />
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      <TruncatedCell tooltip={item.layout.key}>
                        {item.layout.key}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={item.layout.name}>
                        {item.layout.name}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={item.layout.appLabel}>
                        {item.layout.appLabel}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <AssignedTokens keys={item.layout.assignedUserKeys} />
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

function KindBadge(props: { kind: ManagedLayout["kind"] }) {
  const isSystem = props.kind === "system";
  return (
    <span
      className={[
        "inline-flex h-6 items-center rounded px-2 text-xs font-semibold",
        isSystem
          ? "bg-surface-container-high text-on-surface"
          : "bg-primary/15 text-primary",
      ].join(" ")}
    >
      {kindLabel(props.kind)}
    </span>
  );
}

function ViewBadge(props: { view: LayoutView }) {
  return (
    <span className="inline-flex h-6 items-center rounded bg-surface-container-high px-2 text-xs font-semibold text-on-surface">
      {viewLabel(props.view)}
    </span>
  );
}

function AssignedTokens(props: { keys: string[] }) {
  if (props.keys.length === 0) {
    return <TruncatedCell tooltip="—">—</TruncatedCell>;
  }
  return (
    <TruncatedCell tooltip={props.keys.join(", ")} overlayEllipsis>
      <span className="inline-flex min-w-0 items-center gap-1">
        {props.keys.map((key) => {
          const tone = tokenTone("#94A3B8");
          return (
            <span
              key={key}
              className={[
                "inline-flex h-6 shrink-0 items-center rounded px-2 text-xs font-semibold",
                tone ? "" : "bg-surface-container-high text-on-surface",
              ]
                .filter(Boolean)
                .join(" ")}
              style={tone ?? undefined}
            >
              {key}
            </span>
          );
        })}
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
