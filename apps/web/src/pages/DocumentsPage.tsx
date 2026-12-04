import {
  IconChevronDown,
  IconChevronUp,
  IconFileDescription,
  IconSelector,
  IconTrash,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { DocumentFileGlyph } from "../components/DocumentFileGlyph";
import { DocumentImageLightbox } from "../components/DocumentImageLightbox";
import { TruncatedCell } from "../components/TruncatedCell";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import {
  DocumentsApiError,
  deleteDocument,
  documentKind,
  documentRowId,
  formatDocumentDate,
  formatDocumentSize,
  listDocuments,
  openDocument,
  uploadDocuments,
  type DocumentApp,
  type ManagedDocument,
} from "../lib/documents";
import {
  matchesAnyField,
  textIncludes,
  useGlobalSearchQuery,
  useRegisterGlobalSearch,
} from "../lib/globalSearch";
import { getOrder, OrdersApiError } from "../lib/orders";
import { setPanelTransitionDirection } from "../lib/panelTransition";

type SortColumn = "name" | "kind" | "size" | "modifiedAt" | "recordKey";
type SortDirection = "asc" | "desc";

type ColumnFilters = {
  name: string;
  kind: string;
  size: string;
  modifiedAt: string;
  recordKey: string;
};

const EMPTY_FILTERS: ColumnFilters = {
  name: "",
  kind: "",
  size: "",
  modifiedAt: "",
  recordKey: "",
};

type DocumentsLocationState = {
  returnTo?: string;
  returnState?: unknown;
};

type DocumentListItem = ManagedDocument & {
  source: "record" | "asset";
  sourceLabel: string;
  readOnly: boolean;
};

function resolveReturn(
  state: unknown,
  app: DocumentApp | null,
  recordKey: string | undefined,
): { path: string | null; state: unknown } {
  if (state && typeof state === "object") {
    const typed = state as DocumentsLocationState;
    if (typeof typed.returnTo === "string" && typed.returnTo.length > 0) {
      return { path: typed.returnTo, state: typed.returnState };
    }
  }
  if (recordKey) {
    return {
      path:
        app === "orders"
          ? `/orders/${encodeURIComponent(recordKey)}/edit`
          : `/assets/${encodeURIComponent(recordKey)}/edit`,
      state: undefined,
    };
  }
  return { path: null, state: undefined };
}

function compareDocuments(
  a: DocumentListItem,
  b: DocumentListItem,
  column: SortColumn,
): number {
  switch (column) {
    case "name":
      return a.name.localeCompare(b.name, "de");
    case "kind":
      return documentKind(a.name).localeCompare(documentKind(b.name), "de");
    case "size":
      return a.size - b.size;
    case "modifiedAt":
      return a.modifiedAt.localeCompare(b.modifiedAt);
    case "recordKey":
      return a.recordKey.localeCompare(b.recordKey, "de");
  }
}

function matchesFilters(
  doc: DocumentListItem,
  filters: ColumnFilters,
): boolean {
  return (
    textIncludes(doc.name, filters.name) &&
    textIncludes(documentKind(doc.name), filters.kind) &&
    textIncludes(formatDocumentSize(doc.size), filters.size) &&
    textIncludes(formatDocumentDate(doc.modifiedAt), filters.modifiedAt) &&
    textIncludes(doc.recordKey, filters.recordKey)
  );
}

function searchableDocumentText(doc: DocumentListItem): string[] {
  return [
    doc.name,
    documentKind(doc.name),
    formatDocumentSize(doc.size),
    formatDocumentDate(doc.modifiedAt),
    doc.recordKey,
    doc.sourceLabel,
  ];
}

export function DocumentsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { key: recordKey } = useParams<{ key?: string }>();
  const scopedApp = useMemo<DocumentApp | null>(() => {
    if (location.pathname.startsWith("/documents/orders/")) return "orders";
    if (location.pathname.startsWith("/documents/assets/")) return "assets";
    return null;
  }, [location.pathname]);
  const scoped = Boolean(recordKey && scopedApp);
  useRegisterGlobalSearch("lp");
  const searchQuery = useGlobalSearchQuery();

  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionAnchorIndex, setSelectionAnchorIndex] = useState(0);
  const [sortColumn, setSortColumn] = useState<SortColumn>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [filters, setFilters] = useState<ColumnFilters>(EMPTY_FILTERS);
  const [uploading, setUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const returnTarget = resolveReturn(location.state, scopedApp, recordKey);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let next: DocumentListItem[] = [];
      if (!recordKey || !scopedApp) {
        next = (await listDocuments({ app: "assets" })).map((doc) => ({
          ...doc,
          source: "record",
          sourceLabel: "Dokument",
          readOnly: false,
        }));
      } else if (scopedApp === "assets") {
        next = (
          await listDocuments({
            app: "assets",
            recordKey,
          })
        ).map((doc) => ({
          ...doc,
          source: "record",
          sourceLabel: "Dokument",
          readOnly: false,
        }));
      } else {
        const [orderDocuments, order] = await Promise.all([
          listDocuments({ app: "orders", recordKey }),
          getOrder(recordKey),
        ]);
        const assetDocuments = order.assetKey
          ? await listDocuments({ app: "assets", recordKey: order.assetKey })
          : [];
        next = [
          ...orderDocuments.map((doc) => ({
            ...doc,
            source: "record" as const,
            sourceLabel: "Auftrag",
            readOnly: false,
          })),
          ...assetDocuments.map((doc) => ({
            ...doc,
            source: "asset" as const,
            sourceLabel: "Asset",
            readOnly: true,
          })),
        ];
      }
      setDocuments(next);
      setSelectedIds((prev) => {
        const valid = new Set(next.map((item) => documentRowId(item)));
        const kept = new Set<string>();
        for (const id of prev) {
          if (valid.has(id)) kept.add(id);
        }
        return kept;
      });
    } catch (err) {
      setError(
        err instanceof DocumentsApiError || err instanceof OrdersApiError
          ? err.message
          : "Dokumente konnten nicht geladen werden",
      );
    } finally {
      setLoading(false);
    }
  }, [recordKey, scopedApp]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredDocuments = useMemo(() => {
    return documents.filter(
      (doc) =>
        matchesFilters(doc, filters) &&
        matchesAnyField(searchQuery, searchableDocumentText(doc)),
    );
  }, [documents, filters, searchQuery]);

  const visibleDocuments = useMemo(() => {
    const sorted = [...filteredDocuments];
    sorted.sort((a, b) => {
      const result = compareDocuments(a, b, sortColumn);
      return sortDirection === "asc" ? result : -result;
    });
    return sorted;
  }, [filteredDocuments, sortColumn, sortDirection]);

  useEffect(() => {
    const visibleIds = new Set(visibleDocuments.map((item) => documentRowId(item)));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (visibleIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [visibleDocuments]);

  const toggleSort = useCallback((column: SortColumn) => {
    setSortColumn((current) => {
      if (current === column) {
        setSortDirection((direction) =>
          direction === "asc" ? "desc" : "asc",
        );
        return current;
      }
      setSortDirection("asc");
      return column;
    });
  }, []);

  const setFilter = useCallback(
    (column: keyof ColumnFilters, value: string) => {
      setFilters((prev) => ({ ...prev, [column]: value }));
    },
    [],
  );

  const selectRow = useCallback(
    (event: MouseEvent, index: number, id: string) => {
      const multi = event.ctrlKey || event.metaKey;
      const range = event.shiftKey;

      setSelectedIds((prev) => {
        if (range) {
          const start = Math.min(selectionAnchorIndex, index);
          const end = Math.max(selectionAnchorIndex, index);
          const next = multi ? new Set(prev) : new Set<string>();
          for (let i = start; i <= end; i += 1) {
            const row = visibleDocuments[i];
            if (row) next.add(documentRowId(row));
          }
          return next;
        }

        if (multi) {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          setSelectionAnchorIndex(index);
          return next;
        }

        if (prev.size === 1 && prev.has(id)) {
          setSelectionAnchorIndex(index);
          return new Set();
        }

        setSelectionAnchorIndex(index);
        return new Set([id]);
      });
    },
    [selectionAnchorIndex, visibleDocuments],
  );

  const closeImagePreview = useCallback(() => {
    setImagePreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);

  const openDocumentEntry = useCallback(async (doc: ManagedDocument) => {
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

  const deleteSelected = useCallback(async () => {
    const selectedDocs = documents.filter((doc) => selectedIds.has(documentRowId(doc)));
    const deletableDocs = selectedDocs.filter((doc) => !doc.readOnly);
    if (deletableDocs.length === 0) return;
    const count = deletableDocs.length;
    const confirmed = window.confirm(
      count === 1
        ? "Dieses Dokument wirklich löschen?"
        : `${count} Dokumente wirklich löschen?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      for (const doc of deletableDocs) {
        await deleteDocument(doc.app, doc.recordKey, doc.name);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof DocumentsApiError
          ? err.message
          : "Dokumente konnten nicht gelöscht werden",
      );
      await load();
    }
  }, [documents, load, selectedIds]);

  const onUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFilesChosen = useCallback(
    async (fileList: FileList | null) => {
      if (!recordKey || !scopedApp || !fileList || fileList.length === 0) return;
      setUploading(true);
      setError(null);
      try {
        await uploadDocuments(scopedApp, recordKey, Array.from(fileList));
        await load();
      } catch (err) {
        setError(
          err instanceof DocumentsApiError
            ? err.message
            : "Dokumente konnten nicht hochgeladen werden",
        );
      } finally {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    },
    [load, recordKey, scopedApp],
  );

  const closeScoped = useCallback(() => {
    if (!returnTarget.path) {
      navigate("/documents");
      return;
    }
    setPanelTransitionDirection("back");
    navigate(returnTarget.path, {
      viewTransition: true,
      state: returnTarget.state,
    });
  }, [navigate, returnTarget.path, returnTarget.state]);

  const selectedDocuments = useMemo(
    () => documents.filter((doc) => selectedIds.has(documentRowId(doc))),
    [documents, selectedIds],
  );
  const deletableSelectionCount = selectedDocuments.filter(
    (doc) => !doc.readOnly,
  ).length;
  const selectionCount = selectedIds.size;
  const canDelete = deletableSelectionCount > 0 && !uploading;

  const emptyMessage =
    documents.length === 0
      ? "Noch keine Dokumente vorhanden."
      : searchQuery.trim()
        ? "Keine Treffer für die aktuelle Suche."
        : "Keine Treffer für die aktuellen Filter.";

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle
          title="Dokumente"
          count={loading ? null : visibleDocuments.length}
        />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <OptionsActions
          label="Dokumente-Aktionen"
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
              {scoped ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    multiple
                    onChange={(event) =>
                      void onFilesChosen(event.target.files)
                    }
                  />
                  <button
                    type="button"
                    onClick={onUploadClick}
                    disabled={uploading || loading}
                    className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                  >
                    <IconUpload size={18} stroke={1.75} />
                    {uploading ? "Hochladen…" : "Hochladen"}
                  </button>
                </>
              ) : null}

              <button
                type="button"
                onClick={() => void deleteSelected()}
                disabled={!canDelete}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-error/40 bg-surface px-3 text-sm font-semibold text-error transition-colors hover:bg-error-container/40 disabled:pointer-events-none disabled:opacity-50"
              >
                <IconTrash size={18} stroke={1.75} />
                Löschen
                <span
                  className={[
                    "grid transition-[grid-template-columns] duration-200 ease-out motion-reduce:transition-none",
                    selectionCount > 0 ? "grid-cols-[1fr]" : "grid-cols-[0fr]",
                  ].join(" ")}
                  aria-hidden={selectionCount === 0}
                >
                  <span className="min-w-0 overflow-hidden">
                    <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded bg-surface-container-high px-1 text-[10px] leading-4 font-semibold text-on-surface-variant">
                      {deletableSelectionCount > 0 ? deletableSelectionCount : "\u00a0"}
                    </span>
                  </span>
                </span>
              </button>

              {scoped ? (
                <button
                  type="button"
                  onClick={closeScoped}
                  disabled={uploading}
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                >
                  <IconX size={18} stroke={1.75} />
                  Schließen
                </button>
              ) : null}
            </>
          )}
        </OptionsActions>
      </div>

      <div className="overflow-x-auto">
        <table className="table-fixed w-full min-w-[800px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
              <SortableHeader
                label="Name"
                column="name"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Art"
                column="kind"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Größe"
                column="size"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Datum"
                column="modifiedAt"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
              <SortableHeader
                label="Bezug"
                column="recordKey"
                activeColumn={sortColumn}
                direction={sortDirection}
                onSort={toggleSort}
              />
            </tr>
            <tr className="border-b border-outline-variant bg-surface-container-lowest">
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Name filtern"
                  value={filters.name}
                  onChange={(value) => setFilter("name", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Art filtern"
                  value={filters.kind}
                  onChange={(value) => setFilter("kind", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Größe filtern"
                  value={filters.size}
                  onChange={(value) => setFilter("size", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Datum filtern"
                  value={filters.modifiedAt}
                  onChange={(value) => setFilter("modifiedAt", value)}
                />
              </th>
              <th className="px-3 py-2 font-normal">
                <ColumnFilterInput
                  label="Bezug filtern"
                  value={filters.recordKey}
                  onChange={(value) => setFilter("recordKey", value)}
                />
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-on-surface-variant">
                  Laden…
                </td>
              </tr>
            ) : visibleDocuments.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-on-surface-variant">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleDocuments.map((item, index) => {
                const id = documentRowId(item);
                const isSelected = selectedIds.has(id);
                return (
                  <tr
                    key={id}
                    onClick={(event) => selectRow(event, index, id)}
                    onDoubleClick={() => void openDocumentEntry(item)}
                    className={[
                      "cursor-pointer border-b border-outline-variant/70 text-on-surface",
                      item.source === "asset" ? "bg-primary/5" : "",
                      isSelected
                        ? "bg-surface-container"
                        : "hover:bg-surface-container-low",
                    ].join(" ")}
                    aria-selected={isSelected}
                  >
                    <td className="px-3 py-3 font-semibold">
                      <TruncatedCell tooltip={item.name}>
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <DocumentFileGlyph
                            app={item.app}
                            recordKey={item.recordKey}
                            name={item.name}
                          />
                          <span className="truncate">{item.name}</span>
                          {item.source === "asset" ? (
                            <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-primary">
                              Asset
                            </span>
                          ) : null}
                        </span>
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={documentKind(item.name)}>
                        {documentKind(item.name)}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={formatDocumentSize(item.size)}>
                        {formatDocumentSize(item.size)}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell tooltip={formatDocumentDate(item.modifiedAt)}>
                        {formatDocumentDate(item.modifiedAt)}
                      </TruncatedCell>
                    </td>
                    <td className="px-3 py-3">
                      <TruncatedCell
                        tooltip={`${item.recordKey} · ${item.sourceLabel}`}
                      >
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          {item.source === "asset" ? (
                            <IconFileDescription
                              size={14}
                              stroke={1.75}
                              aria-hidden
                              className="shrink-0 text-primary"
                            />
                          ) : null}
                          <span className="truncate">{item.recordKey}</span>
                        </span>
                      </TruncatedCell>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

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

function SortableHeader(props: {
  label: string;
  column: SortColumn;
  activeColumn: SortColumn;
  direction: SortDirection;
  onSort: (column: SortColumn) => void;
}) {
  const active = props.activeColumn === props.column;
  const Icon = active
    ? props.direction === "asc"
      ? IconChevronUp
      : IconChevronDown
    : IconSelector;
  return (
    <th className="px-3 py-2">
      <button
        type="button"
        onClick={() => props.onSort(props.column)}
        className={[
          "inline-flex w-full min-w-0 items-center gap-1 uppercase",
          active ? "text-on-surface" : "text-on-surface-variant",
        ].join(" ")}
        aria-sort={
          active
            ? props.direction === "asc"
              ? "ascending"
              : "descending"
            : "none"
        }
      >
        <TruncatedCell tooltip={props.label} className="min-w-0 flex-1">
          {props.label}
        </TruncatedCell>
        <Icon
          size={14}
          stroke={1.75}
          className={["shrink-0", active ? "opacity-100" : "opacity-40"].join(" ")}
          aria-hidden
        />
      </button>
    </th>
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
