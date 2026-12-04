import {
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconFold,
  IconFoldDown,
  IconPaperclip,
  IconPencil,
  IconSelector,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { TruncatedCell } from "../components/TruncatedCell";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import {
  buildAssetTree,
  collectExpandableKeys,
  collectForcedExpandKeys,
  filterAssetTree,
  flattenVisibleRows,
} from "../lib/assetTree";
import {
  ASSET_TYPE_LABELS,
  AssetsApiError,
  assetTypeLabel,
  assetTypeMeta,
  listAssets,
  type AssetType,
  type ManagedAsset,
} from "../lib/assets";
import { getDocumentCounts } from "../lib/documents";
import {
  matchesAnyField,
  textIncludes,
  useGlobalSearchQuery,
  useRegisterGlobalSearch,
} from "../lib/globalSearch";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import { tokenTone } from "../lib/tokenTone";

type SortColumn =
  | "key"
  | "type"
  | "costCenterKey"
  | "serialNumber"
  | "manufacturer"
  | "documents";
type SortDirection = "asc" | "desc";

type ColumnFilters = {
  key: string;
  type: string;
  costCenterKey: string;
  serialNumber: string;
  manufacturer: string;
  documents: string;
};

const EMPTY_FILTERS: ColumnFilters = {
  key: "",
  type: "",
  costCenterKey: "",
  serialNumber: "",
  manufacturer: "",
  documents: "",
};

const RETURN_TO_TREE = { returnTo: "/asset-tree" } as const;

function displayOptional(value: string | null): string {
  return value && value.length > 0 ? value : "—";
}

function documentCountLabel(count: number): string {
  return count > 0 ? String(count) : "—";
}

function compareAssets(
  a: ManagedAsset,
  b: ManagedAsset,
  column: SortColumn,
  documentCounts: Record<string, number>,
): number {
  switch (column) {
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "type":
      return assetTypeLabel(a.type).localeCompare(assetTypeLabel(b.type), "de");
    case "costCenterKey":
      return a.costCenterKey.localeCompare(b.costCenterKey, "de");
    case "serialNumber":
      return displayOptional(a.serialNumber).localeCompare(
        displayOptional(b.serialNumber),
        "de",
      );
    case "manufacturer":
      return displayOptional(a.manufacturer).localeCompare(
        displayOptional(b.manufacturer),
        "de",
      );
    case "documents":
      return (documentCounts[a.key] ?? 0) - (documentCounts[b.key] ?? 0);
  }
}

function matchesFilters(
  asset: ManagedAsset,
  filters: ColumnFilters,
  documentCounts: Record<string, number>,
): boolean {
  return (
    textIncludes(asset.key, filters.key) &&
    textIncludes(assetTypeLabel(asset.type), filters.type) &&
    textIncludes(asset.costCenterKey, filters.costCenterKey) &&
    textIncludes(displayOptional(asset.serialNumber), filters.serialNumber) &&
    textIncludes(displayOptional(asset.manufacturer), filters.manufacturer) &&
    textIncludes(
      documentCountLabel(documentCounts[asset.key] ?? 0),
      filters.documents,
    )
  );
}

function searchableAssetText(
  asset: ManagedAsset,
  documentCounts: Record<string, number>,
): string[] {
  return [
    asset.key,
    assetTypeLabel(asset.type),
    ASSET_TYPE_LABELS[asset.type],
    asset.costCenterKey,
    displayOptional(asset.serialNumber),
    displayOptional(asset.manufacturer),
    documentCountLabel(documentCounts[asset.key] ?? 0),
  ];
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function AssetTreePage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [assets, setAssets] = useState<ManagedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sortColumn, setSortColumn] = useState<SortColumn>("key");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [documentCounts, setDocumentCounts] = useState<Record<string, number>>(
    {},
  );
  const initializedExpandRef = useRef(false);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await listAssets();
      setAssets(next);
      setSelectedKeys((prev) => {
        const valid = new Set(next.map((item) => item.key));
        const kept = new Set<string>();
        for (const key of prev) {
          if (valid.has(key)) kept.add(key);
        }
        return kept;
      });
      void getDocumentCounts("assets")
        .then((counts) => setDocumentCounts(counts))
        .catch(() => setDocumentCounts({}));
    } catch (err) {
      setError(
        err instanceof AssetsApiError
          ? err.message
          : "Assets konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const siblingCompare = useCallback(
    (a: ManagedAsset, b: ManagedAsset) => {
      const result = compareAssets(a, b, sortColumn, documentCounts);
      return sortDirection === "asc" ? result : -result;
    },
    [documentCounts, sortColumn, sortDirection],
  );

  const fullTree = useMemo(
    () => buildAssetTree(assets, siblingCompare),
    [assets, siblingCompare],
  );

  useEffect(() => {
    if (loading || initializedExpandRef.current) return;
    if (assets.length === 0) return;
    setExpandedKeys(new Set(collectExpandableKeys(fullTree)));
    initializedExpandRef.current = true;
  }, [assets.length, fullTree, loading]);

  useEffect(() => {
    const valid = new Set(collectExpandableKeys(fullTree));
    setExpandedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (valid.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [fullTree]);

  const hasActiveConstraint =
    searchQuery.trim().length > 0 ||
    Object.values(filters).some((value) => value.trim().length > 0);

  const displayTree = useMemo(() => {
    if (!hasActiveConstraint) return fullTree;
    return filterAssetTree(
      fullTree,
      (asset) =>
        matchesFilters(asset, filters, documentCounts) &&
        matchesAnyField(
          searchQuery,
          searchableAssetText(asset, documentCounts),
        ),
    );
  }, [documentCounts, filters, fullTree, hasActiveConstraint, searchQuery]);

  const forcedExpandKeys = useMemo(() => {
    if (!hasActiveConstraint) return new Set<string>();
    return new Set(collectForcedExpandKeys(displayTree));
  }, [displayTree, hasActiveConstraint]);

  const effectiveExpanded = useMemo(() => {
    if (forcedExpandKeys.size === 0) return expandedKeys;
    const next = new Set(expandedKeys);
    for (const key of forcedExpandKeys) next.add(key);
    return next;
  }, [expandedKeys, forcedExpandKeys]);

  const visibleRows = useMemo(
    () => flattenVisibleRows(displayTree, effectiveExpanded),
    [displayTree, effectiveExpanded],
  );

  useEffect(() => {
    const visible = new Set(visibleRows.map((row) => row.asset.key));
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

  function setExpanded(key: string, expanded: boolean) {
    setExpandedKeys((prev) => {
      const isExpanded = prev.has(key);
      if (expanded === isExpanded) return prev;
      const next = new Set(prev);
      if (expanded) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function toggleExpand(key: string, event: MouseEvent) {
    event.stopPropagation();
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function expandAll() {
    setExpandedKeys(new Set(collectExpandableKeys(fullTree)));
  }

  function collapseAll() {
    setExpandedKeys(new Set());
  }

  function selectRow(event: MouseEvent, index: number, key: string) {
    if (event.shiftKey) {
      const start = Math.min(selectionAnchorIndex, index);
      const end = Math.max(selectionAnchorIndex, index);
      const rangeKeys = visibleRows
        .slice(start, end + 1)
        .map((row) => row.asset.key);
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

  const focusRow = useCallback(
    (index: number) => {
      const row = visibleRows[index];
      if (!row) return;
      setSelectedKeys(new Set([row.asset.key]));
      setSelectionAnchorIndex(index);
      requestAnimationFrame(() => {
        rowRefs.current.get(row.asset.key)?.scrollIntoView({
          block: "nearest",
          inline: "nearest",
        });
      });
    },
    [visibleRows],
  );

  const currentRowIndex = useCallback((): number | null => {
    if (visibleRows.length === 0) return null;
    const anchorRow = visibleRows[selectionAnchorIndex];
    if (anchorRow && selectedKeys.has(anchorRow.asset.key)) {
      return selectionAnchorIndex;
    }
    for (let index = 0; index < visibleRows.length; index += 1) {
      if (selectedKeys.has(visibleRows[index]!.asset.key)) return index;
    }
    return null;
  }, [selectedKeys, selectionAnchorIndex, visibleRows]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "ArrowUp" &&
        event.key !== "ArrowDown" &&
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight"
      ) {
        return;
      }
      if (isEditableKeyboardTarget(event.target)) return;
      if (visibleRows.length === 0) return;

      event.preventDefault();

      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const current = currentRowIndex();
        if (current === null) {
          focusRow(event.key === "ArrowDown" ? 0 : visibleRows.length - 1);
          return;
        }
        const nextIndex =
          event.key === "ArrowDown"
            ? Math.min(current + 1, visibleRows.length - 1)
            : Math.max(current - 1, 0);
        focusRow(nextIndex);
        return;
      }

      const current = currentRowIndex();
      if (current === null) return;
      const row = visibleRows[current];
      if (!row?.hasChildren) return;

      if (event.key === "ArrowRight") {
        if (!effectiveExpanded.has(row.asset.key)) {
          setExpanded(row.asset.key, true);
        }
        return;
      }

      if (
        effectiveExpanded.has(row.asset.key) &&
        !forcedExpandKeys.has(row.asset.key)
      ) {
        setExpanded(row.asset.key, false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentRowIndex,
    effectiveExpanded,
    focusRow,
    forcedExpandKeys,
    visibleRows,
  ]);

  const openEdit = useCallback(
    (key: string) => {
      setPanelTransitionDirection("forward");
      navigate(`/assets/${encodeURIComponent(key)}/edit`, {
        viewTransition: true,
        state: RETURN_TO_TREE,
      });
    },
    [navigate],
  );

  const selectionCount = selectedKeys.size;
  const canEdit = selectionCount === 1;

  const editSelected = useCallback(() => {
    if (selectedKeys.size !== 1) return;
    const [key] = selectedKeys;
    if (key) openEdit(key);
  }, [openEdit, selectedKeys]);

  const emptyMessage =
    assets.length === 0
      ? "Noch keine Assets vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Baumstruktur"
          count={loading ? null : visibleRows.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Baumstruktur-Aktionen"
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
                onClick={expandAll}
                disabled={loading || assets.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
              >
                <IconFoldDown size={18} stroke={1.75} />
                Aufklappen
              </button>

              <button
                type="button"
                onClick={collapseAll}
                disabled={loading || assets.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
              >
                <IconFold size={18} stroke={1.75} />
                Zuklappen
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
            </>
          )}
        </OptionsActions>
      </div>

      <div className="overflow-x-auto">
        <table className="table-fixed w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              <th className="w-14 px-3 py-3 font-medium">Bild</th>
              <SortableHeader
                label="Schlüssel"
                column="key"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Typ"
                column="type"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Kostenstelle"
                column="costCenterKey"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Seriennummer"
                column="serialNumber"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Hersteller"
                column="manufacturer"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Dokumente"
                column="documents"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
            </tr>
            <tr
              className="border-b border-outline-variant bg-surface-container-low"
              onClick={(event) => event.stopPropagation()}
            >
              <th className="px-3 py-2 font-normal" aria-hidden />
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Schlüssel filtern"
                  value={filters.key}
                  onChange={(value) => setFilter("key", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Typ filtern"
                  value={filters.type}
                  onChange={(value) => setFilter("type", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Kostenstelle filtern"
                  value={filters.costCenterKey}
                  onChange={(value) => setFilter("costCenterKey", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Seriennummer filtern"
                  value={filters.serialNumber}
                  onChange={(value) => setFilter("serialNumber", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Hersteller filtern"
                  value={filters.manufacturer}
                  onChange={(value) => setFilter("manufacturer", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Dokumente filtern"
                  value={filters.documents}
                  onChange={(value) => setFilter("documents", value)}
                />
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-on-surface-variant">
                  Laden…
                </td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-on-surface-variant">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, index) => {
                const isSelected = selectedKeys.has(row.asset.key);
                const isExpanded = effectiveExpanded.has(row.asset.key);
                const docCount = documentCounts[row.asset.key] ?? 0;
                return (
                  <tr
                    key={row.asset.key}
                    ref={(node) => {
                      if (node) rowRefs.current.set(row.asset.key, node);
                      else rowRefs.current.delete(row.asset.key);
                    }}
                    onClick={(event) =>
                      selectRow(event, index, row.asset.key)
                    }
                    onDoubleClick={() => openEdit(row.asset.key)}
                    className={[
                      "scroll-mt-16 cursor-pointer border-b border-outline-variant/70 text-on-surface",
                      isSelected
                        ? "bg-surface-container"
                        : "hover:bg-surface-container-low",
                    ].join(" ")}
                    aria-selected={isSelected}
                  >
                    <td className="px-3 py-2">
                      <AssetThumbnail
                        src={row.asset.thumbnailUrl}
                        alt={row.asset.key}
                      />
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      <div
                        className="flex min-w-0 items-center gap-1"
                        style={{ paddingLeft: `${row.depth * 1.25}rem` }}
                      >
                        {row.hasChildren ? (
                          <button
                            type="button"
                            aria-label={
                              isExpanded
                                ? `${row.asset.key} zuklappen`
                                : `${row.asset.key} aufklappen`
                            }
                            aria-expanded={isExpanded}
                            onClick={(event) =>
                              toggleExpand(row.asset.key, event)
                            }
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
                          >
                            {isExpanded ? (
                              <IconChevronDown size={16} stroke={2} />
                            ) : (
                              <IconChevronRight size={16} stroke={2} />
                            )}
                          </button>
                        ) : (
                          <span className="inline-block h-6 w-6 shrink-0" />
                        )}
                        <TruncatedCell
                          tooltip={row.asset.key}
                          className="min-w-0 flex-1"
                        >
                          {row.asset.key}
                        </TruncatedCell>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <AssetTypeChip type={row.asset.type} />
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={row.asset.costCenterKey}>
                        {row.asset.costCenterKey}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={displayOptional(row.asset.serialNumber)}>
                        {displayOptional(row.asset.serialNumber)}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={displayOptional(row.asset.manufacturer)}>
                        {displayOptional(row.asset.manufacturer)}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <DocumentCountCell count={docCount} />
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

function AssetThumbnail(props: { src: string | null; alt: string }) {
  if (!props.src) {
    return (
      <span
        className="inline-flex h-10 w-10 items-center justify-center rounded border border-outline-variant/70 bg-surface-container-low text-[10px] font-semibold text-on-surface-variant"
        aria-hidden
      >
        —
      </span>
    );
  }
  return (
    <img
      src={props.src}
      alt={props.alt}
      className="h-10 w-10 rounded border border-outline-variant/70 object-cover"
    />
  );
}

function DocumentCountCell(props: { count: number }) {
  if (props.count <= 0) {
    return <span aria-label="Keine Dokumente">—</span>;
  }
  return (
    <span
      className="inline-flex items-center gap-1 text-on-surface"
      title={`${props.count} Dokumente`}
    >
      <IconPaperclip size={16} stroke={1.75} aria-hidden />
      <span className="text-sm font-semibold">{props.count}</span>
    </span>
  );
}

function AssetTypeChip(props: { type: AssetType }) {
  const meta = assetTypeMeta(props.type);
  const tone = tokenTone(meta.color);
  const Icon = meta.icon;
  return (
    <TruncatedCell tooltip={meta.label}>
      <span
        className={[
          "inline-flex h-6 min-w-0 max-w-full items-center gap-1 rounded px-2 text-xs font-semibold",
          tone ? "" : "bg-surface-container-high text-on-surface",
        ]
          .filter(Boolean)
          .join(" ")}
        style={tone ?? undefined}
      >
        <Icon size={14} stroke={1.75} aria-hidden className="shrink-0" />
        <span className="truncate">{meta.label}</span>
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
