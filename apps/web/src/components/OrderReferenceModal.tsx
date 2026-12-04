import {
  IconChecklist,
  IconPaperclip,
  IconTrash,
  IconUpload,
  IconVersions,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  DocumentsApiError,
  deleteDocument,
  documentKind,
  formatDocumentSize,
  listDocuments,
  openDocument,
  uploadDocuments,
  type ManagedDocument,
} from "../lib/documents";
import { DocumentFileGlyph } from "./DocumentFileGlyph";
import { Modal, useModalClose } from "./Modal";

export type OrderReferenceType = "documents" | "bom" | "checklist";

export type OrderReferenceModalProps = {
  type: OrderReferenceType;
  orderKey: string;
  assetKey: string;
  onClose: () => void;
  onDocumentsChanged?: () => void;
};

const REFERENCE_META: Record<
  OrderReferenceType,
  { title: string; empty: string; icon: Icon }
> = {
  documents: {
    title: "Dokumente",
    empty: "Keine Dokumente — Dateien hierher ziehen.",
    icon: IconPaperclip,
  },
  bom: {
    title: "Stücklisten",
    empty: "Noch keine Stücklisten vorhanden.",
    icon: IconVersions,
  },
  checklist: {
    title: "Checklisten",
    empty: "Noch keine Checklisten vorhanden.",
    icon: IconChecklist,
  },
};

function OrderReferenceModalBody(props: {
  type: OrderReferenceType;
  orderKey: string;
  assetKey: string;
  onDocumentsChanged?: () => void;
}) {
  const { type, orderKey, assetKey, onDocumentsChanged } = props;
  const requestClose = useModalClose();
  const meta = REFERENCE_META[type];
  const TitleIcon = meta.icon;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  const [orderDocuments, setOrderDocuments] = useState<ManagedDocument[]>([]);
  const [assetDocuments, setAssetDocuments] = useState<ManagedDocument[]>([]);
  const [loading, setLoading] = useState(type === "documents");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [imagePreview, setImagePreview] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const imagePreviewRef = useRef<{ url: string; name: string } | null>(null);

  const documentCount = orderDocuments.length + assetDocuments.length;

  const refreshDocuments = useCallback(async () => {
    const [nextOrderDocuments, nextAssetDocuments] = await Promise.all([
      listDocuments({ app: "orders", recordKey: orderKey }),
      assetKey
        ? listDocuments({ app: "assets", recordKey: assetKey })
        : Promise.resolve([]),
    ]);
    nextOrderDocuments.sort((a, b) => a.name.localeCompare(b.name, "de"));
    nextAssetDocuments.sort((a, b) => a.name.localeCompare(b.name, "de"));
    setOrderDocuments(nextOrderDocuments);
    setAssetDocuments(nextAssetDocuments);
  }, [assetKey, orderKey]);

  useEffect(() => {
    if (type !== "documents") {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void refreshDocuments()
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof DocumentsApiError
              ? err.message
              : "Dokumente konnten nicht geladen werden",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshDocuments, type]);

  useEffect(() => {
    imagePreviewRef.current = imagePreview;
  }, [imagePreview]);

  useEffect(() => {
    return () => {
      if (imagePreviewRef.current) {
        URL.revokeObjectURL(imagePreviewRef.current.url);
      }
    };
  }, []);

  const notifyDocumentsChanged = useCallback(() => {
    onDocumentsChanged?.();
  }, [onDocumentsChanged]);

  const closeImagePreview = useCallback(() => {
    setImagePreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      imagePreviewRef.current = null;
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
      const confirmed = window.confirm("Dieses Dokument wirklich löschen?");
      if (!confirmed) return;
      setBusy(true);
      setError(null);
      try {
        await deleteDocument(doc.app, doc.recordKey, doc.name);
        await refreshDocuments();
        notifyDocumentsChanged();
      } catch (err) {
        setError(
          err instanceof DocumentsApiError
            ? err.message
            : "Dokument konnte nicht gelöscht werden",
        );
      } finally {
        setBusy(false);
      }
    },
    [notifyDocumentsChanged, refreshDocuments],
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setBusy(true);
      setError(null);
      try {
        await uploadDocuments("orders", orderKey, files);
        await refreshDocuments();
        notifyDocumentsChanged();
      } catch (err) {
        setError(
          err instanceof DocumentsApiError
            ? err.message
            : "Dokumente konnten nicht hochgeladen werden",
        );
      } finally {
        setBusy(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    },
    [notifyDocumentsChanged, orderKey, refreshDocuments],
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
      if (busy || loading) return;
      void uploadFiles(Array.from(event.dataTransfer.files));
    },
    [busy, loading, uploadFiles],
  );

  if (imagePreview) {
    return (
      <div className="flex max-h-[min(100vh-2rem,40rem)] w-[min(100vw-2rem,40rem)] flex-col overflow-hidden rounded border border-outline-variant bg-background shadow-lg">
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-outline-variant px-4">
          <h2
            id="order-reference-modal-title"
            className="min-w-0 flex-1 truncate text-sm font-semibold text-on-surface"
          >
            {imagePreview.name}
          </h2>
          <button
            type="button"
            onClick={closeImagePreview}
            className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            Zurück
          </button>
          <button
            type="button"
            onClick={requestClose}
            className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
          >
            <IconX size={18} stroke={1.75} />
            Schließen
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-on-surface/5 p-4">
          <img
            src={imagePreview.url}
            alt={imagePreview.name}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex max-h-[min(100vh-2rem,40rem)] w-[min(100vw-2rem,40rem)] flex-col overflow-hidden rounded border border-outline-variant bg-background shadow-lg">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-outline-variant px-4">
        <TitleIcon
          size={18}
          stroke={1.75}
          className="shrink-0 text-on-surface"
          aria-hidden
        />
        <h2
          id="order-reference-modal-title"
          className="min-w-0 flex-1 truncate text-sm font-semibold text-on-surface"
        >
          {meta.title}
          {type === "documents" && !loading ? (
            <span className="font-normal text-on-surface-variant">
              {" "}
              [{documentCount}]
            </span>
          ) : null}
          <span className="ml-2 font-normal text-on-surface-variant">
            {orderKey}
          </span>
        </h2>
        {type === "documents" ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              multiple
              onChange={(event) => {
                const files = event.target.files;
                if (!files) return;
                void uploadFiles(Array.from(files));
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || loading}
              className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
            >
              <IconUpload size={18} stroke={1.75} />
              {busy ? "Hochladen…" : "Hochladen"}
            </button>
          </>
        ) : null}
        <button
          type="button"
          onClick={requestClose}
          className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
        >
          <IconX size={18} stroke={1.75} />
          Schließen
        </button>
      </div>

      {error ? (
        <p
          className="shrink-0 border-b border-outline-variant px-4 py-2 text-sm text-error"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {type === "documents" ? (
        <div
          className={[
            "min-h-0 flex-1 overflow-y-auto p-4 transition-colors",
            dragActive ? "bg-primary/5 ring-1 ring-inset ring-primary" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onDragEnter={onDocumentDragEnter}
          onDragLeave={onDocumentDragLeave}
          onDragOver={onDocumentDragOver}
          onDrop={onDocumentDrop}
        >
          {loading ? (
            <p className="py-8 text-center text-sm text-on-surface-variant">
              Laden…
            </p>
          ) : orderDocuments.length === 0 && assetDocuments.length === 0 ? (
            <p className="py-8 text-center text-sm text-on-surface-variant">
              {meta.empty}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant/70 border-y border-outline-variant/70">
              {orderDocuments.map((doc) => (
                <li key={`order:${doc.name}`}>
                  <div className="flex items-center gap-3 px-1 py-2.5 text-sm text-on-surface">
                    <button
                      type="button"
                      onClick={() => void openDocumentFile(doc)}
                      disabled={busy}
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
                      disabled={busy}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-error/40 text-error transition-colors hover:bg-error-container/30 disabled:pointer-events-none disabled:opacity-50"
                      aria-label={`${doc.name} löschen`}
                      title="Dokument löschen"
                    >
                      <IconTrash size={16} stroke={1.75} />
                    </button>
                  </div>
                </li>
              ))}
              {assetDocuments.map((doc) => (
                <li key={`asset:${doc.recordKey}:${doc.name}`}>
                  <button
                    type="button"
                    onClick={() => void openDocumentFile(doc)}
                    disabled={busy}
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
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <p className="py-8 text-center text-sm text-on-surface-variant">
            {meta.empty}
          </p>
        </div>
      )}
    </div>
  );
}

export function OrderReferenceModal(props: OrderReferenceModalProps) {
  return (
    <Modal
      onClose={props.onClose}
      labelledBy="order-reference-modal-title"
      contentClassName="flex max-h-full items-center justify-center"
    >
      <OrderReferenceModalBody
        type={props.type}
        orderKey={props.orderKey}
        assetKey={props.assetKey}
        onDocumentsChanged={props.onDocumentsChanged}
      />
    </Modal>
  );
}
