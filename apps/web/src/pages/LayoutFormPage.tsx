import {
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconColumns,
  IconCopy,
  IconEye,
  IconEyeOff,
  IconGripVertical,
  IconLayoutList,
  IconPlus,
  IconSelector,
  IconSortAscending,
  IconTrash,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  useMatch,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { FloatingField } from "../components/FloatingField";
import { FormSection } from "../components/FormSection";
import { LayoutEpCanvas } from "../components/LayoutEpCanvas";
import { LayoutFormPreviewModal } from "../components/LayoutFormPreviewModal";
import { MiscFormSection } from "../components/MiscFormSection";
import { MultiSelect } from "../components/MultiSelect";
import { SaveButtonGroup } from "../components/SaveButtonGroup";
import { TruncatedCell } from "../components/TruncatedCell";
import { AppTitle } from "../components/layout/AppTitle";
import { OptionsActions } from "../components/layout/OptionsActions";
import { getStoredUser } from "../lib/auth";
import {
  SearchableField,
  textIncludes,
  useRegisterGlobalSearch,
} from "../lib/globalSearch";
import {
  columnLabel,
  createLayout,
  listColumnWidthStyle,
  emptyDefinition,
  formFieldLabel,
  getLayout,
  getSystemLayout,
  hasSystemFieldAttributes,
  isColumnRequired,
  isFormFieldRequired,
  LayoutsApiError,
  parseLayoutView,
  syncSystemFieldAttributes,
  updateLayout,
  viewLabel,
  type LayoutColumnDefinition,
  type LayoutDefinition,
  type LayoutFormFieldDefinition,
  type LayoutSortDefinition,
  type LayoutView,
  type ManagedLayout,
} from "../lib/layouts";
import { setPanelTransitionDirection } from "../lib/panelTransition";
import { listUsers, type ManagedUser } from "../lib/users";

type Mode = "create" | "edit" | "system";

const FORM_ID = "layout-form";

export function LayoutFormPage() {
  const navigate = useNavigate();
  useRegisterGlobalSearch("ep");
  const { key: routeKey } = useParams<{ key: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const sourceSystemKey = searchParams.get("source")?.trim() ?? "";
  const view = parseLayoutView(searchParams.get("view"));
  const systemMatch = useMatch("/layouts/system/:key");
  const mode: Mode = systemMatch
    ? "system"
    : routeKey
      ? "edit"
      : "create";
  const storedUser = getStoredUser();
  const currentUserKey = storedUser?.key ?? null;
  const closeAfterSaveRef = useRef(false);
  const dragColumnIdRef = useRef<string | null>(null);
  const dragFieldRef = useRef<{ sectionId: string; fieldId: string } | null>(
    null,
  );

  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [uid, setUid] = useState<string | null>(null);
  const [sourceKey, setSourceKey] = useState<string | null>(null);
  const [definition, setDefinition] = useState<LayoutDefinition>(
    emptyDefinition(),
  );
  const [fieldsMeta, setFieldsMeta] = useState<ManagedLayout["fields"]>([]);
  const [formSectionsMeta, setFormSectionsMeta] = useState<
    ManagedLayout["formSections"]
  >([]);
  const [assignedUserKeys, setAssignedUserKeys] = useState<string[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [site, setSite] = useState<ManagedLayout["site"]>(
    storedUser?.primarySite ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hiddenColumnQuery, setHiddenColumnQuery] = useState("");
  const [visibleColumnQuery, setVisibleColumnQuery] = useState("");
  const [hiddenFieldQuery, setHiddenFieldQuery] = useState("");
  const [epPreviewOpen, setEpPreviewOpen] = useState(false);
  const [originalKey, setOriginalKey] = useState<string | null>(
    routeKey ?? null,
  );

  const metaLayout = useMemo(
    () => ({
      fields: fieldsMeta,
      formSections: formSectionsMeta,
    }),
    [fieldsMeta, formSectionsMeta],
  );

  useEffect(() => {
    let cancelled = false;
    const sessionUser = getStoredUser();

    async function load() {
      setError(null);
      setLoading(true);
      try {
        const userList = await listUsers();
        if (cancelled) return;
        setUsers(userList);

        if (mode === "create") {
          if (!sourceSystemKey) {
            throw new LayoutsApiError(
              "Kein Systemlayout zum Kopieren angegeben",
              400,
            );
          }
          const system = await getSystemLayout(sourceSystemKey);
          if (cancelled) return;
          setUid(null);
          setKey("");
          setName(`${system.name} (Kopie)`);
          setSourceKey(system.key);
          setFieldsMeta(system.fields);
          setFormSectionsMeta(system.formSections);
          setDefinition(
            syncSystemFieldAttributes(system.definition, system.fields),
          );
          setAssignedUserKeys(sessionUser ? [sessionUser.key] : []);
          setSite(system.site ?? sessionUser?.primarySite ?? null);
          setOriginalKey(null);
          return;
        }

        if (mode === "system") {
          if (!routeKey) {
            throw new LayoutsApiError("Systemlayout fehlt", 400);
          }
          const system = await getSystemLayout(routeKey);
          if (cancelled) return;
          applyLayout(system, sessionUser?.primarySite ?? null);
          return;
        }

        if (!routeKey) {
          throw new LayoutsApiError("Layout fehlt", 400);
        }
        const layout = await getLayout(routeKey);
        if (cancelled) return;
        applyLayout(layout, sessionUser?.primarySite ?? null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof LayoutsApiError
              ? err.message
              : "Formular konnte nicht geladen werden",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    function applyLayout(
      layout: ManagedLayout,
      fallbackSite: ManagedLayout["site"],
    ) {
      setUid(layout.uid);
      setKey(layout.key);
      setName(layout.name);
      setSourceKey(layout.sourceSystemKey);
      setFieldsMeta(layout.fields);
      setFormSectionsMeta(layout.formSections);
      setDefinition(
        syncSystemFieldAttributes(layout.definition, layout.fields),
      );
      setAssignedUserKeys(layout.assignedUserKeys);
      setSite(layout.site ?? fallbackSite);
      setOriginalKey(layout.key);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, routeKey, sourceSystemKey, currentUserKey]);

  useEffect(() => {
    if (view !== "ep") setEpPreviewOpen(false);
  }, [view]);

  const goBack = useCallback(() => {
    setPanelTransitionDirection("back");
    navigate("/layouts", { viewTransition: true });
  }, [navigate]);

  const requestSaveAndClose = useCallback(() => {
    closeAfterSaveRef.current = true;
    const form = document.getElementById(FORM_ID);
    if (form instanceof HTMLFormElement) {
      form.requestSubmit();
    }
  }, []);

  const copySystem = useCallback(() => {
    if (!routeKey) return;
    setPanelTransitionDirection("forward");
    navigate(
      `/layouts/new?source=${encodeURIComponent(routeKey)}&view=${view}`,
      { viewTransition: true },
    );
  }, [navigate, routeKey, view]);

  const setView = useCallback(
    (next: LayoutView) => {
      const params = new URLSearchParams(searchParams);
      params.set("view", next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const listDefinition = definition.list;
  const formDefinition = definition.form;

  const visibleColumns = useMemo(
    () => listDefinition.columns.filter((column) => column.visible),
    [listDefinition.columns],
  );
  const hiddenColumns = useMemo(
    () => listDefinition.columns.filter((column) => !column.visible),
    [listDefinition.columns],
  );
  const filteredHiddenColumns = useMemo(
    () =>
      hiddenColumns.filter((column) =>
        textIncludes(columnLabel(metaLayout, column.id), hiddenColumnQuery),
      ),
    [hiddenColumnQuery, hiddenColumns, metaLayout],
  );
  const filteredVisibleColumns = useMemo(
    () =>
      visibleColumns.filter((column) =>
        textIncludes(columnLabel(metaLayout, column.id), visibleColumnQuery),
      ),
    [metaLayout, visibleColumnQuery, visibleColumns],
  );

  function updateList(
    updater: (list: LayoutDefinition["list"]) => LayoutDefinition["list"],
  ) {
    setDefinition((prev) => ({ ...prev, list: updater(prev.list) }));
  }

  function updateForm(
    updater: (form: LayoutDefinition["form"]) => LayoutDefinition["form"],
  ) {
    setDefinition((prev) => ({ ...prev, form: updater(prev.form) }));
  }

  function updateColumn(
    columnId: string,
    patch: Partial<LayoutColumnDefinition>,
  ) {
    updateList((list) => ({
      ...list,
      columns: list.columns.map((column) =>
        column.id === columnId ? { ...column, ...patch } : column,
      ),
    }));
  }

  function hideColumn(columnId: string) {
    if (isColumnRequired(metaLayout, columnId)) return;
    updateList((list) => ({
      ...list,
      columns: list.columns.map((column) =>
        column.id === columnId ? { ...column, visible: false } : column,
      ),
      groupBy: list.groupBy.filter((id) => id !== columnId),
    }));
  }

  function showColumn(columnId: string) {
    updateColumn(columnId, { visible: true });
  }

  function moveVisibleColumn(fromId: string, toId: string) {
    if (fromId === toId) return;
    updateList((list) => {
      const visibleIds = list.columns
        .filter((column) => column.visible)
        .map((column) => column.id);
      const fromIndex = visibleIds.indexOf(fromId);
      const toIndex = visibleIds.indexOf(toId);
      if (fromIndex < 0 || toIndex < 0) return list;
      const nextVisible = [...visibleIds];
      nextVisible.splice(fromIndex, 1);
      nextVisible.splice(toIndex, 0, fromId);

      const byId = new Map(list.columns.map((column) => [column.id, column]));
      const nextColumns: LayoutColumnDefinition[] = [];
      for (const id of nextVisible) {
        const column = byId.get(id);
        if (column) nextColumns.push(column);
      }
      for (const column of list.columns) {
        if (!column.visible) nextColumns.push(column);
      }
      return { ...list, columns: nextColumns };
    });
  }

  function onDragStart(columnId: string) {
    dragColumnIdRef.current = columnId;
  }

  function onDragOver(event: DragEvent, columnId: string) {
    event.preventDefault();
    const fromId = dragColumnIdRef.current;
    if (!fromId || fromId === columnId) return;
  }

  function onDrop(event: DragEvent, columnId: string) {
    event.preventDefault();
    const fromId = dragColumnIdRef.current;
    dragColumnIdRef.current = null;
    if (!fromId) return;
    moveVisibleColumn(fromId, columnId);
  }

  function setSortEntry(index: number, patch: Partial<LayoutSortDefinition>) {
    updateList((list) => ({
      ...list,
      sort: list.sort.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    }));
  }

  function addSortEntry() {
    const unused = listDefinition.columns.find(
      (column) =>
        column.visible &&
        !listDefinition.sort.some((entry) => entry.columnId === column.id),
    );
    if (!unused) return;
    updateList((list) => ({
      ...list,
      sort: [...list.sort, { columnId: unused.id, direction: "asc" }],
    }));
  }

  function removeSortEntry(index: number) {
    updateList((list) => ({
      ...list,
      sort: list.sort.filter((_, entryIndex) => entryIndex !== index),
    }));
  }

  function setGroupBy(values: string[]) {
    updateList((list) => ({
      ...list,
      groupBy: values,
      columns: list.columns.map((column) =>
        values.includes(column.id) ? { ...column, visible: true } : column,
      ),
    }));
  }

  function updateFormField(
    sectionId: string,
    fieldId: string,
    patch: Partial<LayoutFormFieldDefinition>,
  ) {
    const locked = hasSystemFieldAttributes(metaLayout, fieldId);
    const safePatch = locked
      ? Object.fromEntries(
          Object.entries(patch).filter(
            ([key]) => key !== "required" && key !== "active",
          ),
        )
      : patch;
    if (Object.keys(safePatch).length === 0) return;
    updateForm((form) => ({
      sections: form.sections.map((section) =>
        section.id !== sectionId
          ? section
          : {
              ...section,
              fields: section.fields.map((field) =>
                field.id === fieldId ? { ...field, ...safePatch } : field,
              ),
            },
      ),
    }));
  }

  function hideFormField(_sectionId: string, fieldId: string) {
    if (isFormFieldRequired(metaLayout, fieldId)) return;
    updateForm((form) => ({
      sections: form.sections.map((section) => ({
        ...section,
        fields: section.fields.map((field) =>
          field.id === fieldId ? { ...field, visible: false } : field,
        ),
      })),
    }));
  }

  function showFormField(sectionId: string, fieldId: string) {
    updateForm((form) => {
      let moved: LayoutFormFieldDefinition | null = null;
      const stripped = form.sections.map((section) => ({
        ...section,
        fields: section.fields.filter((field) => {
          if (field.id !== fieldId) return true;
          moved = { ...field, visible: true };
          return false;
        }),
      }));
      if (!moved) return form;
      return {
        sections: stripped.map((section) => {
          if (section.id !== sectionId) return section;
          const visible = section.fields.filter((field) => field.visible);
          const hidden = section.fields.filter((field) => !field.visible);
          return {
            ...section,
            fields: [...visible, moved!, ...hidden],
          };
        }),
      };
    });
  }

  function placeFieldAt(
    targetSectionId: string,
    fieldId: string,
    insertIndex: number,
    options?: { rowBreak?: boolean },
  ) {
    updateForm((form) => {
      let fromSectionId: string | null = null;
      let fromVisibleIndex = -1;
      for (const section of form.sections) {
        const visibleIds = section.fields
          .filter((field) => field.visible)
          .map((field) => field.id);
        const index = visibleIds.indexOf(fieldId);
        if (index >= 0) {
          fromSectionId = section.id;
          fromVisibleIndex = index;
        }
      }

      let moved: LayoutFormFieldDefinition | null = null;
      const stripped = form.sections.map((section) => ({
        ...section,
        fields: section.fields.filter((field) => {
          if (field.id !== fieldId) return true;
          moved = {
            ...field,
            visible: true,
            rowBreak: Boolean(options?.rowBreak),
          };
          return false;
        }),
      }));
      if (!moved) return form;

      let targetIndex = insertIndex;
      if (
        fromSectionId === targetSectionId &&
        fromVisibleIndex >= 0 &&
        fromVisibleIndex < insertIndex
      ) {
        targetIndex = insertIndex - 1;
      }

      return {
        sections: stripped.map((section) => {
          if (section.id !== targetSectionId) return section;
          const visible = section.fields.filter((field) => field.visible);
          const hidden = section.fields.filter((field) => !field.visible);
          const nextVisible = [...visible];
          nextVisible.splice(
            Math.max(0, Math.min(targetIndex, nextVisible.length)),
            0,
            moved!,
          );
          return { ...section, fields: [...nextVisible, ...hidden] };
        }),
      };
    });
  }

  function onFieldDragStart(
    sectionId: string,
    fieldId: string,
    event: DragEvent,
  ) {
    const target = event.target;
    if (target instanceof Element) {
      if (
        target.closest(
          "input, select, textarea, button, a, label",
        )
      ) {
        event.preventDefault();
        return;
      }
    }
    dragFieldRef.current = { sectionId, fieldId };
    event.dataTransfer.setData("text/plain", fieldId);
    event.dataTransfer.setData(
      "application/x-pulse-layout-field",
      fieldId,
    );
    event.dataTransfer.effectAllowed = "move";
  }

  function readDraggedFieldId(event: DragEvent): string | null {
    const fromData =
      event.dataTransfer.getData("application/x-pulse-layout-field") ||
      event.dataTransfer.getData("text/plain");
    if (fromData) return fromData;
    return dragFieldRef.current?.fieldId ?? null;
  }

  function onDropAt(
    sectionId: string,
    insertIndex: number,
    event: DragEvent,
    options?: { rowBreak?: boolean },
  ) {
    event.preventDefault();
    event.stopPropagation();
    const fieldId = readDraggedFieldId(event);
    dragFieldRef.current = null;
    if (!fieldId) return;
    placeFieldAt(sectionId, fieldId, insertIndex, options);
  }

  function onPoolDragOver(event: DragEvent) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function onPoolDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    const fieldId = readDraggedFieldId(event);
    const sectionId = dragFieldRef.current?.sectionId ?? "";
    dragFieldRef.current = null;
    if (!fieldId) return;
    hideFormField(sectionId, fieldId);
  }

  function onFieldDragEnd() {
    dragFieldRef.current = null;
  }

  function addCustomSection() {
    updateForm((form) => {
      const custom = {
        id: `custom-${crypto.randomUUID()}`,
        title: "Neue Sektion",
        custom: true,
        fields: [] as LayoutFormFieldDefinition[],
      };
      const miscIndex = form.sections.findIndex(
        (section) => section.id === "misc",
      );
      if (miscIndex < 0) {
        return { sections: [...form.sections, custom] };
      }
      const next = [...form.sections];
      next.splice(miscIndex, 0, custom);
      return { sections: next };
    });
  }

  function renameSection(sectionId: string, title: string) {
    if (sectionId === "misc") return;
    updateForm((form) => ({
      sections: form.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              title: title.trim().length > 0 ? title : null,
            }
          : section,
      ),
    }));
  }

  function deleteCustomSection(sectionId: string) {
    updateForm((form) => {
      const target = form.sections.find((section) => section.id === sectionId);
      if (!target?.custom) return form;
      const defaultSectionId =
        metaLayout.fields.find((field) => field.sectionId)?.sectionId ?? "base";
      const moving = target.fields;
      return {
        sections: form.sections
          .filter((section) => section.id !== sectionId)
          .map((section) => {
            if (section.id !== defaultSectionId) return section;
            const existingIds = new Set(section.fields.map((field) => field.id));
            const extras = moving.filter((field) => !existingIds.has(field.id));
            return {
              ...section,
              fields: [...section.fields, ...extras],
            };
          }),
      };
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (mode === "system") return;
    const shouldClose = closeAfterSaveRef.current;
    closeAfterSaveRef.current = false;
    setError(null);
    setSubmitting(true);

    try {
      const payloadKey = key.trim();
      const payloadName = name.trim();

      const saved =
        mode === "create"
          ? await createLayout({
              sourceSystemKey,
              key: payloadKey,
              name: payloadName,
              definition,
              assignedUserKeys,
            })
          : await updateLayout(originalKey ?? routeKey ?? payloadKey, {
              key: payloadKey,
              name: payloadName,
              definition,
              assignedUserKeys,
            });

      if (shouldClose) {
        setPanelTransitionDirection("back");
        navigate("/layouts", { replace: true, viewTransition: true });
        return;
      }

      setOriginalKey(saved.key);
      setUid(saved.uid);
      setKey(saved.key);
      setName(saved.name);
      setFieldsMeta(saved.fields);
      setFormSectionsMeta(saved.formSections);
      setDefinition(
        syncSystemFieldAttributes(saved.definition, saved.fields),
      );
      setAssignedUserKeys(saved.assignedUserKeys);
      setSourceKey(saved.sourceSystemKey);

      if (mode === "create" || (originalKey ?? routeKey) !== saved.key) {
        navigate(
          `/layouts/${encodeURIComponent(saved.key)}/edit?view=${view}`,
          { replace: true },
        );
      }
    } catch (err) {
      setError(
        err instanceof LayoutsApiError
          ? err.message
          : "Speichern ist fehlgeschlagen",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const pageTitle =
    mode === "create"
      ? "Layout anlegen"
      : mode === "system"
        ? "Systemlayout"
        : "Layout bearbeiten";
  const readOnly = mode === "system";
  const userOptions = users.map((user) => ({
    value: user.key,
    label: `${user.key} — ${user.loginName}`,
    keywords: [user.firstName, user.lastName, user.email],
  }));
  const groupOptions = listDefinition.columns
    .filter((column) => column.visible)
    .map((column) => ({
      value: column.id,
      label: columnLabel(metaLayout, column.id),
    }));
  const sortColumnOptions = listDefinition.columns
    .filter((column) => column.visible)
    .map((column) => ({
      value: column.id,
      label: columnLabel(metaLayout, column.id),
    }));

  const allHiddenFormFields = useMemo(() => {
    const fields: Array<{ sectionId: string; field: LayoutFormFieldDefinition }> =
      [];
    for (const section of formDefinition.sections) {
      for (const field of section.fields) {
        if (!field.visible) fields.push({ sectionId: section.id, field });
      }
    }
    return fields.filter(({ field }) =>
      textIncludes(formFieldLabel(metaLayout, field.id), hiddenFieldQuery),
    );
  }, [formDefinition.sections, hiddenFieldQuery, metaLayout]);

  return (
    <div className="panel-transition">
      <div className="@container flex h-16 w-full items-center gap-3 border-b border-outline-variant px-3">
        <AppTitle title={pageTitle} />

        <div className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />

        <div className="flex items-center gap-1 rounded border border-outline-variant bg-surface p-0.5">
          {(["lp", "ep"] as LayoutView[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setView(option)}
              className={[
                "inline-flex h-8 items-center rounded px-3 text-xs font-semibold transition-colors",
                view === option
                  ? "bg-primary text-on-primary"
                  : "text-on-surface hover:bg-surface-container-low",
              ].join(" ")}
            >
              {viewLabel(option)}
            </button>
          ))}
        </div>

        <OptionsActions
          label="Formular-Aktionen"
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
          {() =>
            readOnly ? (
              <>
                {view === "ep" ? (
                  <button
                    type="button"
                    onClick={() => setEpPreviewOpen(true)}
                    disabled={loading}
                    className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                  >
                    <IconEye size={18} stroke={1.75} />
                    Vorschau
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={copySystem}
                  disabled={loading}
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-primary bg-primary px-3 text-sm font-semibold text-on-primary transition-colors hover:border-primary-container hover:bg-primary-container disabled:pointer-events-none disabled:opacity-50"
                >
                  <IconCopy size={18} stroke={2} />
                  Kopieren
                </button>
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  <IconX size={18} stroke={1.75} />
                  Abbrechen
                </button>
              </>
            ) : (
              <>
                {view === "ep" ? (
                  <button
                    type="button"
                    onClick={() => setEpPreviewOpen(true)}
                    disabled={loading || submitting}
                    className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                  >
                    <IconEye size={18} stroke={1.75} />
                    Vorschau
                  </button>
                ) : null}
                <SaveButtonGroup
                  formId={FORM_ID}
                  disabled={loading}
                  submitting={submitting}
                  onSaveAndClose={requestSaveAndClose}
                />
                <button
                  type="button"
                  onClick={goBack}
                  disabled={submitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                >
                  <IconX size={18} stroke={1.75} />
                  Abbrechen
                </button>
              </>
            )
          }
        </OptionsActions>
      </div>

      {loading ? (
        <p className="mt-8 px-3 text-sm text-on-surface-variant">Laden…</p>
      ) : (
        <form
          id={FORM_ID}
          className="mt-8 flex w-full flex-col gap-8 px-3"
          onSubmit={onSubmit}
        >
          <FormSection
            headingId="layout-base-heading"
            title="Basis Informationen"
            icon={IconColumns}
          >
            <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              <SearchableField texts={["Schlüssel", key]}>
                <FloatingField
                  id="layout-key"
                  label="Schlüssel"
                  value={key}
                  onChange={setKey}
                  required={!readOnly}
                  readOnly={readOnly}
                  autoComplete="off"
                />
              </SearchableField>
              <SearchableField texts={["Name", name]}>
                <FloatingField
                  id="layout-name"
                  label="Name"
                  value={name}
                  onChange={setName}
                  required={!readOnly}
                  readOnly={readOnly}
                  autoComplete="off"
                />
              </SearchableField>
            </div>
          </FormSection>

          {view === "lp" ? (
            <>
              <FormSection
                headingId="layout-preview-heading"
                title="Vorschau"
                icon={IconLayoutList}
              >
                <LayoutListPreview
                  columns={visibleColumns}
                  sort={listDefinition.sort}
                  groupBy={listDefinition.groupBy}
                  metaLayout={metaLayout}
                />
              </FormSection>

              <FormSection
                headingId="layout-columns-heading"
                title="Spalten"
                icon={IconColumns}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-6 md:flex-row md:gap-0">
                    <div className="flex min-h-40 min-w-0 flex-1 flex-col gap-2 md:pr-5">
                      <p className="text-xs font-semibold tracking-wide text-on-surface-variant uppercase">
                        Ausgeblendet
                      </p>
                      <input
                        type="search"
                        aria-label="Ausgeblendete Spalten suchen"
                        value={hiddenColumnQuery}
                        onChange={(event) =>
                          setHiddenColumnQuery(event.target.value)
                        }
                        placeholder="Suchen…"
                        className="w-full min-w-0 rounded border border-outline-variant bg-surface-container-lowest px-2 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                      {hiddenColumns.length === 0 ? (
                        <p className="text-sm text-on-surface-variant">
                          Keine ausgeblendeten Spalten.
                        </p>
                      ) : filteredHiddenColumns.length === 0 ? (
                        <p className="text-sm text-on-surface-variant">
                          Keine Treffer.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2">
                          {filteredHiddenColumns.map((column) => (
                            <li
                              key={column.id}
                              className="flex items-center gap-3 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
                            >
                              <span className="text-sm text-on-surface-variant">
                                {columnLabel(metaLayout, column.id)}
                              </span>
                              {!readOnly ? (
                                <button
                                  type="button"
                                  onClick={() => showColumn(column.id)}
                                  className="ml-auto inline-flex h-8 items-center gap-1.5 rounded border border-outline-variant bg-surface px-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                                >
                                  <IconEye size={14} stroke={1.75} />
                                  Einblenden
                                </button>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div
                      className="hidden w-px shrink-0 self-stretch bg-outline-variant md:block"
                      aria-hidden
                    />

                    <div className="flex min-h-40 min-w-0 flex-1 flex-col gap-2 border-t border-outline-variant pt-6 md:border-t-0 md:pt-0 md:pl-5">
                      <p className="text-xs font-semibold tracking-wide text-on-surface-variant uppercase">
                        Eingeblendet
                      </p>
                      <input
                        type="search"
                        aria-label="Eingeblendete Spalten suchen"
                        value={visibleColumnQuery}
                        onChange={(event) =>
                          setVisibleColumnQuery(event.target.value)
                        }
                        placeholder="Suchen…"
                        className="w-full min-w-0 rounded border border-outline-variant bg-surface-container-lowest px-2 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                      {visibleColumns.length === 0 ? (
                        <p className="text-sm text-on-surface-variant">
                          Keine sichtbaren Spalten.
                        </p>
                      ) : filteredVisibleColumns.length === 0 ? (
                        <p className="text-sm text-on-surface-variant">
                          Keine Treffer.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2">
                          {filteredVisibleColumns.map((column) => {
                            const required = isColumnRequired(
                              metaLayout,
                              column.id,
                            );
                            const label = columnLabel(metaLayout, column.id);
                            return (
                              <li
                                key={column.id}
                                draggable={!readOnly}
                                onDragStart={() => onDragStart(column.id)}
                                onDragOver={(event) =>
                                  onDragOver(event, column.id)
                                }
                                onDrop={(event) => onDrop(event, column.id)}
                                className="flex flex-wrap items-center gap-3 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2"
                              >
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface">
                                  {!readOnly ? (
                                    <IconGripVertical
                                      size={16}
                                      stroke={1.75}
                                      className="text-on-surface-variant"
                                      aria-hidden
                                    />
                                  ) : null}
                                  {label}
                                </span>
                                <label className="ml-auto flex items-center gap-2 text-xs text-on-surface-variant">
                                  Breite
                                  <input
                                    type="number"
                                    min={1}
                                    value={column.width ?? ""}
                                    disabled={readOnly}
                                    onChange={(event) => {
                                      const raw = event.target.value.trim();
                                      updateColumn(column.id, {
                                        width: raw === "" ? null : Number(raw),
                                      });
                                    }}
                                    className="w-24 rounded border border-outline-variant bg-surface px-2 py-1 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
                                    placeholder="auto"
                                  />
                                </label>
                                {!readOnly && !required ? (
                                  <button
                                    type="button"
                                    onClick={() => hideColumn(column.id)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded border border-outline-variant bg-surface px-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
                                  >
                                    <IconEyeOff size={14} stroke={1.75} />
                                    Ausblenden
                                  </button>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </FormSection>

              <FormSection
                headingId="layout-sort-heading"
                title="Sortierung"
                icon={IconSortAscending}
              >
                <div className="flex flex-col gap-3">
                  {listDefinition.sort.map((entry, index) => (
                    <div
                      key={`${entry.columnId}-${index}`}
                      className="flex flex-wrap items-center gap-3"
                    >
                      <select
                        aria-label={`Sortierspalte ${index + 1}`}
                        value={entry.columnId}
                        disabled={readOnly}
                        onChange={(event) =>
                          setSortEntry(index, { columnId: event.target.value })
                        }
                        className="min-w-40 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
                      >
                        {sortColumnOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`Sortierrichtung ${index + 1}`}
                        value={entry.direction}
                        disabled={readOnly}
                        onChange={(event) =>
                          setSortEntry(index, {
                            direction:
                              event.target.value === "desc" ? "desc" : "asc",
                          })
                        }
                        className="min-w-32 rounded border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
                      >
                        <option value="asc">Aufsteigend</option>
                        <option value="desc">Absteigend</option>
                      </select>
                      {!readOnly && listDefinition.sort.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeSortEntry(index)}
                          className="inline-flex h-9 items-center gap-1.5 rounded border border-error/40 bg-surface px-3 text-sm font-semibold text-error transition-colors hover:bg-error-container/40"
                        >
                          <IconTrash size={16} stroke={1.75} />
                          Entfernen
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={addSortEntry}
                      disabled={
                        sortColumnOptions.length === 0 ||
                        listDefinition.sort.length >= sortColumnOptions.length
                      }
                      className="inline-flex h-9 w-fit items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-50"
                    >
                      <IconPlus size={16} stroke={1.75} />
                      Sortierung hinzufügen
                    </button>
                  ) : null}
                </div>
              </FormSection>

              <FormSection
                headingId="layout-group-heading"
                title="Gruppierung"
                icon={IconColumns}
              >
                <SearchableField
                  texts={[
                    "Gruppierung",
                    ...listDefinition.groupBy.map((id) =>
                      columnLabel(metaLayout, id),
                    ),
                  ]}
                >
                  <MultiSelect
                    id="layout-group-by"
                    label="Gruppieren nach"
                    values={listDefinition.groupBy}
                    onChange={readOnly ? () => undefined : setGroupBy}
                    options={groupOptions}
                    emptyText="Keine Gruppierung"
                  />
                </SearchableField>
              </FormSection>
            </>
          ) : (
            <FormSection
              headingId="layout-ep-canvas-heading"
              title="Formular"
              icon={IconLayoutList}
            >
              <LayoutEpCanvas
                definition={formDefinition}
                metaLayout={metaLayout}
                readOnly={readOnly}
                onFieldDragStart={onFieldDragStart}
                onFieldDragEnd={onFieldDragEnd}
                onDropAt={onDropAt}
                onHideField={hideFormField}
                onUpdateField={updateFormField}
                onAddSection={addCustomSection}
                onRenameSection={renameSection}
                onDeleteSection={deleteCustomSection}
                onPoolDragOver={onPoolDragOver}
                onPoolDrop={onPoolDrop}
                hiddenFields={allHiddenFormFields}
                onShowField={showFormField}
                hiddenFieldQuery={hiddenFieldQuery}
                onHiddenFieldQueryChange={setHiddenFieldQuery}
              />
            </FormSection>
          )}

          {!readOnly || assignedUserKeys.length > 0 ? (
            <FormSection
              headingId="layout-users-heading"
              title="Zuweisung"
              icon={IconUsers}
            >
              {readOnly ? (
                <p className="text-sm text-on-surface-variant">
                  Systemlayouts werden nicht zugewiesen.
                </p>
              ) : (
                <SearchableField texts={["Zuweisung", ...assignedUserKeys]}>
                  <MultiSelect
                    id="layout-assigned-users"
                    label="Benutzer"
                    values={assignedUserKeys}
                    onChange={setAssignedUserKeys}
                    options={userOptions}
                    emptyText="Keine Benutzer"
                  />
                </SearchableField>
              )}
              <p className="mt-2 text-xs text-on-surface-variant">
                Die Zuweisung gilt für LP und EP dieser App.
              </p>
            </FormSection>
          ) : null}

          <MiscFormSection
            headingId="layout-misc-heading"
            uid={uid}
            site={site}
          >
            <SearchableField texts={["Quell-Systemlayout", sourceKey ?? "—"]}>
              <FloatingField
                id="layout-source"
                label="Quell-Systemlayout"
                value={sourceKey ?? "—"}
                onChange={() => undefined}
                readOnly
              />
            </SearchableField>
          </MiscFormSection>
        </form>
      )}

      {epPreviewOpen ? (
        <LayoutFormPreviewModal
          definition={formDefinition}
          metaLayout={metaLayout}
          title={name.trim() || pageTitle}
          site={site}
          onClose={() => setEpPreviewOpen(false)}
        />
      ) : null}
    </div>
  );
}

const PREVIEW_SAMPLE_ROWS: Record<string, string>[] = [
  { key: "KS-1000", name: "Produktion", site: "DEMO" },
  { key: "KS-1100", name: "Montage", site: "DEMO" },
  { key: "KS-2000", name: "Logistik", site: "DEMO" },
];

function previewCellValue(
  columnId: string,
  row: Record<string, string>,
  index: number,
): string {
  const value = row[columnId];
  if (value) return value;
  return `Beispiel ${index + 1}`;
}

function LayoutListPreview(props: {
  columns: LayoutColumnDefinition[];
  sort: LayoutSortDefinition[];
  groupBy: string[];
  metaLayout: Pick<ManagedLayout, "fields">;
}) {
  const { columns, sort, groupBy, metaLayout } = props;
  const colSpan = Math.max(columns.length, 1);
  const primaryGroupId = groupBy[0] ?? null;

  const sortIndexByColumn = useMemo(() => {
    const map = new Map<string, number>();
    sort.forEach((entry, index) => {
      if (!map.has(entry.columnId)) map.set(entry.columnId, index);
    });
    return map;
  }, [sort]);

  const sampleRows = useMemo(() => {
    if (columns.length === 0) return [];
    return PREVIEW_SAMPLE_ROWS.map((row, index) => {
      const next: Record<string, string> = {};
      for (const column of columns) {
        next[column.id] = previewCellValue(column.id, row, index);
      }
      return next;
    });
  }, [columns]);

  const previewBody = useMemo(() => {
    if (!primaryGroupId) {
      return sampleRows.map((row, index) => ({
        type: "row" as const,
        key: `row-${index}`,
        row,
        index,
      }));
    }

    const groups = new Map<
      string,
      { row: Record<string, string>; index: number }[]
    >();
    sampleRows.forEach((row, index) => {
      const value = row[primaryGroupId] || "—";
      const list = groups.get(value) ?? [];
      list.push({ row, index });
      groups.set(value, list);
    });

    const body: Array<
      | {
          type: "group";
          key: string;
          label: string;
          count: number;
          collapsed: boolean;
        }
      | {
          type: "row";
          key: string;
          row: Record<string, string>;
          index: number;
        }
    > = [];

    let groupIndex = 0;
    for (const [value, items] of groups) {
      const collapsed = groupIndex > 0;
      body.push({
        type: "group",
        key: `group-${primaryGroupId}-${value}`,
        label: `${columnLabel(metaLayout, primaryGroupId)}: ${value}`,
        count: items.length,
        collapsed,
      });
      if (!collapsed) {
        for (const item of items) {
          body.push({
            type: "row",
            key: `row-${item.index}`,
            row: item.row,
            index: item.index,
          });
        }
      }
      groupIndex += 1;
    }
    return body;
  }, [metaLayout, primaryGroupId, sampleRows]);

  if (columns.length === 0) {
    return (
      <p className="text-sm text-on-surface-variant">
        Keine sichtbaren Spalten.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded border border-outline-variant">
      <table className="table-fixed w-full min-w-[320px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-outline-variant text-xs font-medium tracking-wide text-on-surface-variant uppercase">
            {columns.map((column, index) => {
              const sortIndex = sortIndexByColumn.get(column.id);
              const sortEntry =
                sortIndex != null ? sort[sortIndex] : undefined;
              const isSorted = sortEntry != null;
              return (
                <th
                  key={column.id}
                  className="px-3 py-3 font-medium"
                  aria-sort={
                    isSorted
                      ? sortEntry.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  style={listColumnWidthStyle(columns, index)}
                >
                  <span
                    className={[
                      "inline-flex w-full min-w-0 items-center gap-1 uppercase",
                      isSorted
                        ? "text-on-surface"
                        : "text-on-surface-variant",
                    ].join(" ")}
                  >
                    <TruncatedCell
                      tooltip={columnLabel(metaLayout, column.id)}
                      className="min-w-0 flex-1"
                    >
                      {columnLabel(metaLayout, column.id)}
                    </TruncatedCell>
                    {isSorted ? (
                      <>
                        {sortEntry.direction === "asc" ? (
                          <IconChevronUp
                            size={14}
                            stroke={2}
                            className="shrink-0"
                            aria-hidden
                          />
                        ) : (
                          <IconChevronDown
                            size={14}
                            stroke={2}
                            className="shrink-0"
                            aria-hidden
                          />
                        )}
                        {sort.length > 1 ? (
                          <span className="inline-flex min-w-4 items-center justify-center rounded bg-surface-container-high px-1 text-[10px] leading-4 font-semibold normal-case tracking-normal text-on-surface-variant">
                            {sortIndex! + 1}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <IconSelector
                        size={14}
                        stroke={1.75}
                        className="shrink-0 opacity-40"
                        aria-hidden
                      />
                    )}
                  </span>
                </th>
              );
            })}
          </tr>
          <tr className="border-b border-outline-variant bg-surface-container-low">
            {columns.map((column) => (
              <th
                key={column.id}
                className="px-3 py-2 font-normal text-xs text-on-surface-variant normal-case tracking-normal"
              >
                Filtern…
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {previewBody.map((entry) => {
            if (entry.type === "group") {
              return (
                <tr
                  key={entry.key}
                  className="border-b border-outline-variant bg-surface-container-low"
                >
                  <td colSpan={colSpan} className="px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface">
                      {entry.collapsed ? (
                        <IconChevronRight size={16} stroke={1.75} />
                      ) : (
                        <IconChevronDown size={16} stroke={1.75} />
                      )}
                      <span>{entry.label}</span>
                      <span className="text-xs font-semibold text-on-surface-variant">
                        [{entry.count}]
                      </span>
                    </span>
                  </td>
                </tr>
              );
            }

            return (
              <tr
                key={entry.key}
                className="border-b border-outline-variant/70 text-on-surface"
              >
                {columns.map((column, index) => (
                  <td
                    key={column.id}
                    className={[
                      "px-3 py-3",
                      column.id === "key" ? "font-semibold" : "",
                    ].join(" ")}
                    style={listColumnWidthStyle(columns, index)}
                  >
                    <TruncatedCell tooltip={entry.row[column.id] ?? "—"}>
                      {entry.row[column.id] ?? "—"}
                    </TruncatedCell>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
