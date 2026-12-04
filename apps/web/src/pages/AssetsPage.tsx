import {
  IconChevronDown,
  IconChevronUp,
  IconPaperclip,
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
  ASSET_TYPE_LABELS,
  AssetsApiError,
  assetTypeLabel,
  assetTypeMeta,
  deleteAsset,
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
import {
  columnLabel,
  LayoutsApiError,
  resolveLayout,
  type LayoutSortDefinition,
  type ManagedLayout,
} from "../lib/layouts";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import { tokenTone } from "../lib/tokenTone";

type SortColumn =
  | "thumbnail"
  | "key"
  | "type"
  | "parentKey"
  | "costCenterKey"
  | "serialNumber"
  | "manufacturer"
  | "documents";
type ColumnFilters = {
  thumbnail: string;
  key: string;
  type: string;
  parentKey: string;
  costCenterKey: string;
  serialNumber: string;
  manufacturer: string;
  documents: string;
};

const EMPTY_FILTERS: ColumnFilters = {
  thumbnail: "",
  key: "",
  type: "",
  parentKey: "",
  costCenterKey: "",
  serialNumber: "",
  manufacturer: "",
  documents: "",
};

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
    case "thumbnail":
      return Number(Boolean(a.thumbnailUrl)) - Number(Boolean(b.thumbnailUrl));
    case "key":
      return a.key.localeCompare(b.key, "de");
    case "type":
      return assetTypeLabel(a.type).localeCompare(assetTypeLabel(b.type), "de");
    case "parentKey":
      return displayOptional(a.parentKey).localeCompare(
        displayOptional(b.parentKey),
        "de",
      );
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

function compareBySort(
  a: ManagedAsset,
  b: ManagedAsset,
  sort: LayoutSortDefinition[],
  documentCounts: Record<string, number>,
): number {
  for (const entry of sort) {
    if (!isAssetColumnId(entry.columnId)) continue;
    const result = compareAssets(a, b, entry.columnId, documentCounts);
    if (result !== 0) {
      return entry.direction === "asc" ? result : -result;
    }
  }
  return 0;
}

function matchesFilters(
  asset: ManagedAsset,
  filters: ColumnFilters,
  documentCounts: Record<string, number>,
  visibleColumns: SortColumn[],
): boolean {
  for (const column of visibleColumns) {
    if (
      !textIncludes(
        assetCellText(asset, column, documentCounts[asset.key] ?? 0),
        filters[column],
      )
    ) {
      return false;
    }
  }
  return true;
}

function searchableAssetText(
  asset: ManagedAsset,
  documentCounts: Record<string, number>,
): string[] {
  return [
    asset.key,
    assetTypeLabel(asset.type),
    ASSET_TYPE_LABELS[asset.type],
    displayOptional(asset.parentKey),
    asset.costCenterKey,
    displayOptional(asset.serialNumber),
    displayOptional(asset.manufacturer),
    documentCountLabel(documentCounts[asset.key] ?? 0),
  ];
}

function isAssetColumnId(value: string): value is SortColumn {
  return (
    value === "thumbnail" ||
    value === "key" ||
    value === "type" ||
    value === "parentKey" ||
    value === "costCenterKey" ||
    value === "serialNumber" ||
    value === "manufacturer" ||
    value === "documents"
  );
}

function assetCellText(
  asset: ManagedAsset,
  column: SortColumn,
  documentCount: number,
): string {
  switch (column) {
    case "thumbnail":
      return asset.thumbnailUrl ? "Bild" : "—";
    case "key":
      return asset.key;
    case "type":
      return assetTypeLabel(asset.type);
    case "parentKey":
      return displayOptional(asset.parentKey);
    case "costCenterKey":
      return asset.costCenterKey;
    case "serialNumber":
      return displayOptional(asset.serialNumber);
    case "manufacturer":
      return displayOptional(asset.manufacturer);
    case "documents":
      return documentCountLabel(documentCount);
  }
}

const FALLBACK_FIELDS: ManagedLayout["fields"] = [
  { id: "thumbnail", label: "Bild", sectionId: "base", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
  { id: "key", label: "Schlüssel", sectionId: "base", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "type", label: "Typ", sectionId: "base", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "parentKey", label: "Typ", sectionId: "references", requiredListVisible: true, requiredFormVisible: true, required: false, active: true, systemAttributes: false },
  { id: "costCenterKey", label: "Kostenstelle", sectionId: "references", requiredListVisible: true, requiredFormVisible: true, required: true, active: true, systemAttributes: true },
  { id: "serialNumber", label: "Seriennummer", sectionId: "base", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
  { id: "manufacturer", label: "Hersteller", sectionId: "base", requiredListVisible: true, requiredFormVisible: false, required: false, active: true, systemAttributes: false },
  { id: "documents", label: "Dokumente", sectionId: "misc", requiredListVisible: true, requiredFormVisible: false, required: false, active: false, systemAttributes: false },
];

export function AssetsPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();
  const [assets, setAssets] = useState<ManagedAsset[]>([]);
  const [layout, setLayout] = useState<ManagedLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sessionSort, setSessionSort] = useState<LayoutSortDefinition[] | null>(
    null,
  );
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [documentCounts, setDocumentCounts] = useState<Record<string, number>>(
    {},
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [next, nextLayout] = await Promise.all([
        listAssets(),
        resolveLayout("assets"),
      ]);
      setAssets(next);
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
      void getDocumentCounts("assets")
        .then((counts) => setDocumentCounts(counts))
        .catch(() => setDocumentCounts({}));
    } catch (err) {
      setError(
        err instanceof AssetsApiError || err instanceof LayoutsApiError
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

  const visibleColumns = useMemo(() => {
    if (!layout) {
      return [
        "thumbnail",
        "key",
        "type",
        "parentKey",
        "costCenterKey",
        "serialNumber",
        "manufacturer",
        "documents",
      ] as SortColumn[];
    }
    return layout.definition.list.columns
      .filter((column) => column.visible && isAssetColumnId(column.id))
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

  const visibleAssets = useMemo(() => {
    const filtered = assets.filter(
      (item) =>
        matchesFilters(item, filters, documentCounts, visibleColumns) &&
        matchesAnyField(searchQuery, searchableAssetText(item, documentCounts)),
    );
    filtered.sort((a, b) => compareBySort(a, b, activeSort, documentCounts));
    return filtered;
  }, [activeSort, assets, documentCounts, filters, searchQuery, visibleColumns]);

  useEffect(() => {
    const visible = new Set(visibleAssets.map((item) => item.key));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (visible.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleAssets]);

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
      const rangeKeys = visibleAssets.slice(start, end + 1).map((item) => item.key);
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
      navigate(`/assets/${encodeURIComponent(key)}/edit`, {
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
        ? "Dieses Asset wirklich löschen?"
        : `${count} Assets wirklich löschen?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const key of selectedKeys) {
        await deleteAsset(key);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof AssetsApiError
          ? err.message
          : "Assets konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [load, selectedKeys]);

  const emptyMessage =
    assets.length === 0
      ? "Noch keine Assets vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";
  const columns: SortColumn[] =
    visibleColumns.length > 0
      ? visibleColumns
      : [
          "thumbnail",
          "key",
          "type",
          "parentKey",
          "costCenterKey",
          "serialNumber",
          "manufacturer",
          "documents",
        ];

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Assets"
          count={loading ? null : visibleAssets.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Assets-Aktionen"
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
                to="/assets/new"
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
        <table className="table-fixed w-full min-w-[1040px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              {columns.map((column) => (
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
              {columns.map((column) => (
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
                <td colSpan={columns.length} className="px-3 py-8 text-on-surface-variant">
                  Laden…
                </td>
              </tr>
            ) : visibleAssets.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-on-surface-variant">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleAssets.map((item, index) => {
                const isSelected = selectedKeys.has(item.key);
                const docCount = documentCounts[item.key] ?? 0;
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
                    {columns.map((column) => (
                      <td
                        key={column}
                        className={[
                          column === "thumbnail" ? "px-3 py-2" : "px-3 py-3",
                          column === "key" ? "font-semibold" : "",
                        ].join(" ")}
                      >
                        {column === "thumbnail" ? (
                          <AssetThumbnail src={item.thumbnailUrl} alt={item.key} />
                        ) : column === "type" ? (
                          <AssetTypeChip type={item.type} />
                        ) : column === "documents" ? (
                          <DocumentCountCell count={docCount} />
                        ) : (
                          <TruncatedCell tooltip={assetCellText(item, column, docCount)}>
                            {assetCellText(item, column, docCount)}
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
