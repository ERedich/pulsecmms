export type LayoutSortDirection = "asc" | "desc";
export type LayoutColSpan = 1 | 2 | 3;

export type LayoutColumnDefinition = {
  id: string;
  visible: boolean;
  width: number | null;
};

export type LayoutSortDefinition = {
  columnId: string;
  direction: LayoutSortDirection;
};

export type LayoutListDefinition = {
  columns: LayoutColumnDefinition[];
  sort: LayoutSortDefinition[];
  groupBy: string[];
};

export type LayoutFormFieldDefinition = {
  id: string;
  visible: boolean;
  colSpan: LayoutColSpan;
  /** Pflichtangabe im EP. */
  required: boolean;
  /** Ob der Benutzer das Feld bearbeiten kann. */
  active: boolean;
  /** Feld beginnt in einer neuen Grid-Zeile. */
  rowBreak: boolean;
};

export type LayoutFormSectionDefinition = {
  id: string;
  /** Optional display title; null uses the catalog default (custom: „Neue Sektion“). */
  title: string | null;
  custom: boolean;
  fields: LayoutFormFieldDefinition[];
};

export type LayoutFormDefinition = {
  sections: LayoutFormSectionDefinition[];
};

export type LayoutDefinition = {
  list: LayoutListDefinition;
  form: LayoutFormDefinition;
};

/** Shared field pool for LP and EP of an app. */
export type LayoutFieldCatalogEntry = {
  id: string;
  label: string;
  sectionId: string;
  requiredListVisible: boolean;
  requiredFormVisible: boolean;
  /** Default / fixed Pflicht. */
  required: boolean;
  /** Default / fixed Aktiv. */
  active: boolean;
  /** Pflicht/Aktiv sind systemseitig gesperrt (auch in Kundenlayouts). */
  systemAttributes: boolean;
};

export type LayoutFormSectionCatalogEntry = {
  id: string;
  title: string;
  icon: string;
};

export type LayoutAppCatalogEntry = {
  appKey: string;
  appLabel: string;
  fields: readonly LayoutFieldCatalogEntry[];
  formSections: readonly LayoutFormSectionCatalogEntry[];
};

export type SystemLayoutCatalogEntry = {
  key: string;
  name: string;
  appKey: string;
  definition: LayoutDefinition;
};

export const LAYOUT_APP_CATALOG: readonly LayoutAppCatalogEntry[] = [
  {
    appKey: "users",
    appLabel: "Benutzer",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "sites", title: "Mandanten", icon: "forms" },
      { id: "references", title: "Referenzen", icon: "forms" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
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
        id: "loginName",
        label: "Login",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "email",
        label: "E-Mail",
        sectionId: "base",
        requiredListVisible: false,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "password",
        label: "Passwort",
        sectionId: "base",
        requiredListVisible: false,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "firstName",
        label: "Vorname",
        sectionId: "base",
        requiredListVisible: false,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "lastName",
        label: "Nachname",
        sectionId: "base",
        requiredListVisible: false,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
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
      {
        id: "secondarySites",
        label: "Nebenmandanten",
        sectionId: "sites",
        requiredListVisible: false,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "employee",
        label: "Mitarbeiter",
        sectionId: "references",
        requiredListVisible: false,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
    ],
  },
  {
    appKey: "sites",
    appLabel: "Mandanten",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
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
        id: "colorCode",
        label: "Farbcode",
        sectionId: "misc",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
    ],
  },
  {
    appKey: "departments",
    appLabel: "Abteilungen",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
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
    ],
  },
  {
    appKey: "suppliers",
    appLabel: "Lieferanten",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "address", title: "Adresse", icon: "forms" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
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
    ],
  },
  {
    appKey: "employees",
    appLabel: "Mitarbeiter",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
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
        id: "firstName",
        label: "Vorname",
        sectionId: "base",
        requiredListVisible: false,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "lastName",
        label: "Nachname",
        sectionId: "base",
        requiredListVisible: false,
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
    ],
  },
  {
    appKey: "assets",
    appLabel: "Assets",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "references", title: "Referenzen", icon: "forms" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
      {
        id: "thumbnail",
        label: "Bild",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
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
        id: "type",
        label: "Typ",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "parentKey",
        label: "Typ",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "costCenterKey",
        label: "Kostenstelle",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "serialNumber",
        label: "Seriennummer",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "manufacturer",
        label: "Hersteller",
        sectionId: "base",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "documents",
        label: "Dokumente",
        sectionId: "misc",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: false,
        systemAttributes: false,
      },
    ],
  },
  {
    appKey: "orders",
    appLabel: "Aufträge",
    formSections: [
      { id: "order", title: "Auftrag", icon: "cash" },
      { id: "references", title: "Zuordnung", icon: "forms" },
      { id: "schedule", title: "Termin", icon: "forms" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
      {
        id: "key",
        label: "Schlüssel",
        sectionId: "misc",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: false,
        systemAttributes: true,
      },
      {
        id: "title",
        label: "Bezeichnung",
        sectionId: "order",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "type",
        label: "Art",
        sectionId: "order",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "status",
        label: "Status",
        sectionId: "order",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: false,
        systemAttributes: false,
      },
      {
        id: "external",
        label: "Vergabe",
        sectionId: "order",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "assetKey",
        label: "Asset",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "costCenterKey",
        label: "Kostenstelle",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "departmentKey",
        label: "Abteilung",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "employeeKey",
        label: "Verantwortlich",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "supplierKey",
        label: "Lieferant",
        sectionId: "references",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: true,
        systemAttributes: false,
      },
      {
        id: "references",
        label: "Referenzen",
        sectionId: "misc",
        requiredListVisible: true,
        requiredFormVisible: false,
        required: false,
        active: false,
        systemAttributes: false,
      },
      {
        id: "plannedStart",
        label: "Start",
        sectionId: "schedule",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "plannedDurationHours",
        label: "Plandauer Stunden",
        sectionId: "schedule",
        requiredListVisible: false,
        requiredFormVisible: true,
        required: true,
        active: true,
        systemAttributes: true,
      },
      {
        id: "plannedEnd",
        label: "Ende",
        sectionId: "schedule",
        requiredListVisible: true,
        requiredFormVisible: true,
        required: false,
        active: false,
        systemAttributes: true,
      },
    ],
  },
  {
    appKey: "cost-centers",
    appLabel: "Kostenstellen",
    formSections: [
      { id: "base", title: "Basis Informationen", icon: "cash" },
      { id: "misc", title: "Sonstiges", icon: "dots" },
    ],
    fields: [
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
    ],
  },
] as const;

const COST_CENTERS_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        {
          id: "key",
          visible: true,
          colSpan: 1,
          required: true,
          active: true,
          rowBreak: false,
        },
        {
          id: "name",
          visible: true,
          colSpan: 1,
          required: true,
          active: true,
          rowBreak: false,
        },
      ],
    },
    {
      id: "misc",
      title: null,
      custom: false,
      fields: [
        {
          id: "site",
          visible: true,
          colSpan: 1,
          required: true,
          active: false,
          rowBreak: false,
        },
      ],
    },
  ],
};

const USERS_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "loginName", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "email", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "password", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "firstName", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "lastName", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    {
      id: "sites",
      title: null,
      custom: false,
      fields: [
        { id: "secondarySites", visible: true, colSpan: 3, required: false, active: true, rowBreak: false },
      ],
    },
    {
      id: "references",
      title: null,
      custom: false,
      fields: [
        { id: "employee", visible: true, colSpan: 2, required: false, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const SITES_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "name", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
      ],
    },
    {
      id: "misc",
      title: null,
      custom: false,
      fields: [
        { id: "colorCode", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
      ],
    },
  ],
};

const DEPARTMENTS_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "name", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const SUPPLIERS_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "name", visible: true, colSpan: 2, required: true, active: true, rowBreak: false },
      ],
    },
    {
      id: "address",
      title: null,
      custom: false,
      fields: [
        { id: "street", visible: true, colSpan: 3, required: false, active: true, rowBreak: false },
        { id: "postalCode", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "city", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "country", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const EMPLOYEES_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "firstName", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "lastName", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const ASSETS_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "base",
      title: null,
      custom: false,
      fields: [
        { id: "thumbnail", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "key", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "type", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "serialNumber", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "manufacturer", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    {
      id: "references",
      title: null,
      custom: false,
      fields: [
        { id: "parentKey", visible: true, colSpan: 2, required: false, active: true, rowBreak: false },
        { id: "costCenterKey", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
      ],
    },
    { id: "misc", title: null, custom: false, fields: [] },
  ],
};

const ORDERS_DEFAULT_FORM: LayoutFormDefinition = {
  sections: [
    {
      id: "order",
      title: null,
      custom: false,
      fields: [
        { id: "title", visible: true, colSpan: 2, required: true, active: true, rowBreak: false },
        { id: "type", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "external", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
      ],
    },
    {
      id: "references",
      title: null,
      custom: false,
      fields: [
        { id: "assetKey", visible: true, colSpan: 2, required: true, active: true, rowBreak: false },
        { id: "costCenterKey", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "departmentKey", visible: true, colSpan: 1, required: false, active: true, rowBreak: true },
        { id: "employeeKey", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
        { id: "supplierKey", visible: true, colSpan: 1, required: false, active: true, rowBreak: false },
      ],
    },
    {
      id: "schedule",
      title: null,
      custom: false,
      fields: [
        { id: "plannedStart", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "plannedDurationHours", visible: true, colSpan: 1, required: true, active: true, rowBreak: false },
        { id: "plannedEnd", visible: true, colSpan: 1, required: false, active: false, rowBreak: false },
      ],
    },
    {
      id: "misc",
      title: null,
      custom: false,
      fields: [
        { id: "key", visible: true, colSpan: 1, required: true, active: false, rowBreak: false },
      ],
    },
  ],
};

export const SYSTEM_LAYOUT_CATALOG: readonly SystemLayoutCatalogEntry[] = [
  {
    key: "users",
    name: "Benutzer",
    appKey: "users",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "loginName", visible: true, width: null },
          { id: "name", visible: true, width: null },
          { id: "secondarySites", visible: true, width: null },
          { id: "employee", visible: true, width: null },
          { id: "email", visible: false, width: null },
          { id: "password", visible: false, width: null },
          { id: "firstName", visible: false, width: null },
          { id: "lastName", visible: false, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: USERS_DEFAULT_FORM,
    },
  },
  {
    key: "sites",
    name: "Mandanten",
    appKey: "sites",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "name", visible: true, width: null },
          { id: "colorCode", visible: true, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: SITES_DEFAULT_FORM,
    },
  },
  {
    key: "departments",
    name: "Abteilungen",
    appKey: "departments",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "name", visible: true, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: DEPARTMENTS_DEFAULT_FORM,
    },
  },
  {
    key: "suppliers",
    name: "Lieferanten",
    appKey: "suppliers",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "name", visible: true, width: null },
          { id: "city", visible: true, width: null },
          { id: "street", visible: false, width: null },
          { id: "postalCode", visible: false, width: null },
          { id: "country", visible: false, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: SUPPLIERS_DEFAULT_FORM,
    },
  },
  {
    key: "employees",
    name: "Mitarbeiter",
    appKey: "employees",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "name", visible: true, width: null },
          { id: "firstName", visible: false, width: null },
          { id: "lastName", visible: false, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: EMPLOYEES_DEFAULT_FORM,
    },
  },
  {
    key: "assets",
    name: "Assets",
    appKey: "assets",
    definition: {
      list: {
        columns: [
          { id: "thumbnail", visible: true, width: null },
          { id: "key", visible: true, width: null },
          { id: "type", visible: true, width: null },
          { id: "parentKey", visible: true, width: null },
          { id: "costCenterKey", visible: true, width: null },
          { id: "serialNumber", visible: true, width: null },
          { id: "manufacturer", visible: true, width: null },
          { id: "documents", visible: true, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: ASSETS_DEFAULT_FORM,
    },
  },
  {
    key: "orders",
    name: "Aufträge",
    appKey: "orders",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "title", visible: true, width: 320 },
          { id: "type", visible: true, width: null },
          { id: "status", visible: true, width: null },
          { id: "external", visible: true, width: null },
          { id: "assetKey", visible: true, width: null },
          { id: "costCenterKey", visible: true, width: null },
          { id: "departmentKey", visible: true, width: null },
          { id: "employeeKey", visible: true, width: null },
          { id: "supplierKey", visible: true, width: null },
          { id: "references", visible: true, width: null },
          { id: "plannedStart", visible: true, width: null },
          { id: "plannedEnd", visible: true, width: null },
          { id: "plannedDurationHours", visible: false, width: null },
        ],
        sort: [{ columnId: "plannedStart", direction: "desc" }],
        groupBy: [],
      },
      form: ORDERS_DEFAULT_FORM,
    },
  },
  {
    key: "cost-centers",
    name: "Kostenstellen",
    appKey: "cost-centers",
    definition: {
      list: {
        columns: [
          { id: "key", visible: true, width: null },
          { id: "name", visible: true, width: null },
          { id: "site", visible: false, width: null },
        ],
        sort: [{ columnId: "key", direction: "asc" }],
        groupBy: [],
      },
      form: COST_CENTERS_DEFAULT_FORM,
    },
  },
] as const;

export function findLayoutApp(
  appKey: string,
): LayoutAppCatalogEntry | undefined {
  return LAYOUT_APP_CATALOG.find((entry) => entry.appKey === appKey);
}

export function findSystemLayout(
  key: string,
): SystemLayoutCatalogEntry | undefined {
  return SYSTEM_LAYOUT_CATALOG.find((entry) => entry.key === key);
}

export function cloneListDefinition(
  definition: LayoutListDefinition,
): LayoutListDefinition {
  return {
    columns: definition.columns.map((column) => ({ ...column })),
    sort: definition.sort.map((entry) => ({ ...entry })),
    groupBy: [...definition.groupBy],
  };
}

export function cloneFormDefinition(
  definition: LayoutFormDefinition,
): LayoutFormDefinition {
  return {
    sections: definition.sections.map((section) => ({
      id: section.id,
      title: section.title ?? null,
      custom: Boolean(section.custom),
      fields: section.fields.map((field) => ({
        id: field.id,
        visible: Boolean(field.visible),
        colSpan: normalizeColSpan(field.colSpan),
        required: Boolean(field.required),
        active: field.active !== false,
        rowBreak: Boolean(field.rowBreak),
      })),
    })),
  };
}

function normalizeFieldFlags(
  catalog: LayoutFieldCatalogEntry,
  field: Partial<LayoutFormFieldDefinition> | undefined,
): Pick<LayoutFormFieldDefinition, "required" | "active"> {
  if (catalog.systemAttributes) {
    return { required: catalog.required, active: catalog.active };
  }
  return {
    required:
      field?.required == null ? catalog.required : Boolean(field.required),
    active: field?.active == null ? catalog.active : Boolean(field.active),
  };
}

export function cloneDefinition(
  definition: LayoutDefinition,
): LayoutDefinition {
  return {
    list: cloneListDefinition(definition.list),
    form: cloneFormDefinition(definition.form),
  };
}

function defaultFormDefinition(appKey: string): LayoutFormDefinition {
  const app = findLayoutApp(appKey);
  if (!app) {
    return { sections: [] };
  }
  return {
    sections: app.formSections.map((section) => ({
      id: section.id,
      title: null,
      custom: false,
      fields: app.fields
        .filter((field) => field.sectionId === section.id)
        .map((field) => ({
          id: field.id,
          visible: field.requiredFormVisible,
          colSpan: 1 as LayoutColSpan,
          required: field.required,
          active: field.active,
          rowBreak: false,
        })),
    })),
  };
}

function defaultListDefinition(appKey: string): LayoutListDefinition {
  const app = findLayoutApp(appKey);
  if (!app) {
    return { columns: [], sort: [], groupBy: [] };
  }
  const columns = app.fields.map((field) => ({
    id: field.id,
    visible: field.requiredListVisible,
    width: null as number | null,
  }));
  const first = columns[0];
  return {
    columns,
    sort: first ? [{ columnId: first.id, direction: "asc" }] : [],
    groupBy: [],
  };
}

/** Accept dual definitions and legacy { columns, sort, groupBy }. */
export function coerceDefinition(
  appKey: string,
  raw: unknown,
): LayoutDefinition {
  if (
    raw &&
    typeof raw === "object" &&
    "list" in raw &&
    "form" in raw &&
    raw.list &&
    typeof raw.list === "object" &&
    raw.form &&
    typeof raw.form === "object"
  ) {
    const list = raw.list as Partial<LayoutListDefinition>;
    const form = raw.form as Partial<LayoutFormDefinition>;
    return {
      list: {
        columns: Array.isArray(list.columns) ? list.columns : [],
        sort: Array.isArray(list.sort) ? list.sort : [],
        groupBy: Array.isArray(list.groupBy) ? list.groupBy : [],
      },
      form: {
        sections: Array.isArray(form.sections) ? form.sections : [],
      },
    };
  }

  if (raw && typeof raw === "object" && "columns" in raw) {
    const legacy = raw as Partial<LayoutListDefinition>;
    return {
      list: {
        columns: Array.isArray(legacy.columns) ? legacy.columns : [],
        sort: Array.isArray(legacy.sort) ? legacy.sort : [],
        groupBy: Array.isArray(legacy.groupBy) ? legacy.groupBy : [],
      },
      form: defaultFormDefinition(appKey),
    };
  }

  return {
    list: defaultListDefinition(appKey),
    form: defaultFormDefinition(appKey),
  };
}

function normalizeColSpan(value: unknown): LayoutColSpan {
  if (value === 2 || value === 3) return value;
  return 1;
}

function normalizeListDefinition(
  appKey: string,
  definition: LayoutListDefinition,
): LayoutListDefinition {
  const app = findLayoutApp(appKey);
  if (!app) {
    return cloneListDefinition(definition);
  }

  const knownIds = new Set(app.fields.map((field) => field.id));
  const seen = new Set<string>();
  const columns: LayoutColumnDefinition[] = [];

  for (const column of definition.columns) {
    if (!knownIds.has(column.id) || seen.has(column.id)) continue;
    seen.add(column.id);
    const catalog = app.fields.find((entry) => entry.id === column.id);
    columns.push({
      id: column.id,
      visible: catalog?.requiredListVisible ? true : Boolean(column.visible),
      width:
        typeof column.width === "number" &&
        Number.isFinite(column.width) &&
        column.width > 0
          ? column.width
          : null,
    });
  }

  for (const catalog of app.fields) {
    if (seen.has(catalog.id)) continue;
    columns.push({
      id: catalog.id,
      visible: catalog.requiredListVisible,
      width: null,
    });
  }

  const columnIds = new Set(columns.map((column) => column.id));
  const sort: LayoutSortDefinition[] = [];
  const sortSeen = new Set<string>();
  for (const entry of definition.sort) {
    if (!columnIds.has(entry.columnId) || sortSeen.has(entry.columnId)) {
      continue;
    }
    if (entry.direction !== "asc" && entry.direction !== "desc") continue;
    sortSeen.add(entry.columnId);
    sort.push({
      columnId: entry.columnId,
      direction: entry.direction,
    });
  }
  if (sort.length === 0) {
    const first = columns[0];
    if (first) {
      sort.push({ columnId: first.id, direction: "asc" });
    }
  }

  const groupBy: string[] = [];
  const groupSeen = new Set<string>();
  for (const columnId of definition.groupBy) {
    if (!columnIds.has(columnId) || groupSeen.has(columnId)) continue;
    groupSeen.add(columnId);
    groupBy.push(columnId);
    const column = columns.find((entry) => entry.id === columnId);
    if (column) column.visible = true;
  }

  for (const catalog of app.fields) {
    if (!catalog.requiredListVisible) continue;
    const column = columns.find((entry) => entry.id === catalog.id);
    if (column) column.visible = true;
  }

  return { columns, sort, groupBy };
}

function normalizeFormDefinition(
  appKey: string,
  definition: LayoutFormDefinition,
): LayoutFormDefinition {
  const app = findLayoutApp(appKey);
  if (!app) {
    return cloneFormDefinition(definition);
  }

  const catalogSectionIds = new Set(
    app.formSections.map((section) => section.id),
  );
  const knownFieldIds = new Set(app.fields.map((field) => field.id));

  type Placement = {
    sectionId: string;
    field: LayoutFormFieldDefinition;
    order: number;
  };
  const placements = new Map<string, Placement>();
  let orderCounter = 0;
  for (const section of definition.sections) {
    if (!section?.id || !Array.isArray(section.fields)) continue;
    const sectionId = String(section.id);
    for (const field of section.fields) {
      const id = String(field?.id ?? "");
      if (!knownFieldIds.has(id) || placements.has(id)) continue;
      const catalog = app.fields.find((entry) => entry.id === id);
      if (!catalog) continue;
      placements.set(id, {
        sectionId,
        order: orderCounter++,
        field: {
          id,
          visible: Boolean(field.visible),
          colSpan: normalizeColSpan(field.colSpan),
          rowBreak: Boolean(field.rowBreak),
          ...normalizeFieldFlags(catalog, field),
        },
      });
    }
  }

  for (const catalog of app.fields) {
    if (placements.has(catalog.id)) continue;
    placements.set(catalog.id, {
      sectionId: catalog.sectionId,
      order: orderCounter++,
      field: {
        id: catalog.id,
        visible: catalog.requiredFormVisible,
        colSpan: 1,
        required: catalog.required,
        active: catalog.active,
        rowBreak: false,
      },
    });
  }

  for (const catalog of app.fields) {
    if (!catalog.requiredFormVisible) continue;
    const placed = placements.get(catalog.id);
    if (placed) placed.field.visible = true;
  }

  const catalogNonMisc = app.formSections.filter(
    (section) => section.id !== "misc",
  );
  const catalogMisc = app.formSections.find((section) => section.id === "misc");

  const incomingById = new Map(
    definition.sections
      .filter((section) => section?.id)
      .map((section) => [String(section.id), section] as const),
  );

  const sections: LayoutFormSectionDefinition[] = [];
  for (const catalogSection of catalogNonMisc) {
    const incoming = incomingById.get(catalogSection.id);
    const override = String(incoming?.title ?? "").trim();
    sections.push({
      id: catalogSection.id,
      title: override.length > 0 ? override : null,
      custom: false,
      fields: [],
    });
  }

  const seenCustomIds = new Set<string>();
  for (const section of definition.sections) {
    if (!section?.id) continue;
    const id = String(section.id);
    if (catalogSectionIds.has(id) || seenCustomIds.has(id)) continue;
    const title = String(section.title ?? "").trim() || "Neue Sektion";
    seenCustomIds.add(id);
    sections.push({
      id,
      title,
      custom: true,
      fields: [],
    });
  }

  if (catalogMisc) {
    sections.push({
      id: catalogMisc.id,
      title: null,
      custom: false,
      fields: [],
    });
  }

  const validSectionIds = new Set(sections.map((section) => section.id));
  const sortedPlacements = [...placements.values()].sort(
    (a, b) => a.order - b.order,
  );

  for (const placement of sortedPlacements) {
    let sectionId = placement.sectionId;
    if (!validSectionIds.has(sectionId)) {
      const catalog = app.fields.find(
        (field) => field.id === placement.field.id,
      );
      sectionId = catalog?.sectionId ?? sections[0]?.id ?? "base";
    }
    const section = sections.find((entry) => entry.id === sectionId);
    if (!section) continue;
    const catalog = app.fields.find((field) => field.id === placement.field.id);
    const flags = catalog
      ? normalizeFieldFlags(catalog, placement.field)
      : {
          required: Boolean(placement.field.required),
          active: placement.field.active !== false,
        };
    section.fields.push({
      id: placement.field.id,
      visible: catalog?.requiredFormVisible
        ? true
        : Boolean(placement.field.visible),
      colSpan: normalizeColSpan(placement.field.colSpan),
      required: flags.required,
      active: flags.active,
      rowBreak: Boolean(placement.field.rowBreak),
    });
  }

  return { sections };
}

/** Drop unknown entries; append missing catalog entries. */
export function normalizeDefinition(
  appKey: string,
  definition: LayoutDefinition,
): LayoutDefinition {
  const coerced = coerceDefinition(appKey, definition);
  return {
    list: normalizeListDefinition(appKey, coerced.list),
    form: normalizeFormDefinition(appKey, coerced.form),
  };
}
