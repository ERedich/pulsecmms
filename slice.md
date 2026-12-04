# Pulse – Software-Slice (Ist-Zustand)

Vertikaler Schnitt der heutigen Software: von der Web-Oberfläche über die API bis zur Datenbank. UI-Regeln stehen in [guidelines.md](guidelines.md), Design-Tokens in [DESIGN_pulse.md](DESIGN_pulse.md).

## Rahmen

Pulse ist ein CMMS (Computerized Maintenance Management System) als Monorepo:

| App | Technologie | Stand |
| --- | --- | --- |
| `apps/web` | Vite, React, TypeScript | Login + Fach-Apps inkl. Dokumente |
| `apps/api` | NestJS, `pg` | Auth, CRUD, Uploads, Dokumente |
| `apps/mobile` | Expo (React Native) | Login, Assets, Baumstruktur, Aufträge |

Datenbank: Postgres `pulse_dev` auf dem NAS. Migrationen unter `apps/api/db/migrations/`. Kein ORM.

## Schichten

```mermaid
flowchart LR
  Browser["Web Browser\nVite React :5173"]
  Mobile["Expo Mobile\nMetro :8081"]
  Api["NestJS API\n/api :3010 JWT"]
  Db["Postgres\npulse_dev"]
  Files["Uploads\napps/api/uploads/assets"]
  Docs["Dokumente\napps/api/doc"]

  Browser -->|"Proxy /api"| Api
  Mobile -->|"EXPO_PUBLIC_API_URL"| Api
  Api --> Db
  Api --> Files
  Api --> Docs
```

- Der Vite-Dev-Proxy leitet `/api` nach `http://127.0.0.1:3010` weiter.
- Mobile spricht die API direkt über `EXPO_PUBLIC_API_URL` an (LAN-IP + Port `3010`).
- Fachzugriff läuft über Bearer-JWT. Passwort-Hashes: argon2.
- Dateien (Asset-Thumbnails) liegen außerhalb der DB unter `apps/api/uploads/assets/` (gitignoriert).
- Dokumente liegen außerhalb der DB unter `apps/api/doc/{siteUid}/assets/{assetUid}/` (gitignoriert, ohne Tabelle).

## Querschnitt: Auth und Mandant

1. Login: `POST /api/auth/login` mit `loginName`, `password`, optional `rememberMe` → JWT + User (ohne `uid`).
2. Session prüfen: `GET /api/auth/me` (Bearer).
3. JWT trägt den Hauptmandanten als `siteUid`.
4. Sichtbar und pflegbar sind Datensätze mit `fk_site` = Hauptmandant des Aufrufers.
   - Ausnahme **Mandanten**: alle Sites.
5. `uid` bleibt intern. Navigation und Anzeige laufen über `key`.
6. Neue Datensätze erhalten `fk_site` des Aufrufers (nicht wählbar).

## Shell

Nach Login Start auf `/sites`. Sidebar aus `apps/web/src/components/layout/nav.ts`:

| Pfad | Label |
| --- | --- |
| `/sites` | Mandanten |
| `/cost-centers` | Kostenstellen |
| `/departments` | Abteilungen |
| `/suppliers` | Lieferanten |
| `/assets` | Assets |
| `/asset-tree` | Baumstruktur |
| `/documents` | Dokumente |
| `/orders` | Aufträge |
| `/employees` | Mitarbeiter |
| `/users` | Benutzer |
| `/layouts` | Layouteditor |
| `/settings` | Einstellungen |

Jede Fach-App folgt dem Muster **LP** (Liste) und **EP** (Anlegen/Bearbeiten):

- Liste: `/{entity}`
- Anlegen: `/{entity}/new`
- Bearbeiten: `/{entity}/:key/edit`

Ausnahme **Einstellungen**: Reiter statt CRUD; nur Bearbeiten-EP.
Ausnahme **Layouteditor**: Systemlayouts nur lesbar (`/layouts/system/:key`); Anlegen nur als Kopie (`/layouts/new?source=`).

Router: `apps/web/src/App.tsx`. Aufbau von Optionsleiste, Tabelle, Formular und Animation: [App Guidelines](guidelines.md#app-guidelines).

## App-Schnitte

### Mandanten

| Schicht | Inhalt |
| --- | --- |
| Route | `/sites`, `/sites/new`, `/sites/:key/edit` |
| LP | Schlüssel, Name, Farbcode |
| EP | Schlüssel, Name, Farbcode (`#RRGGBB`) |
| API | `GET/POST /api/sites`, `GET/PATCH/DELETE /api/sites/:key` |
| Tabelle | `sites` (Wurzel, ohne `fk_site`) |
| Löschen | `409`, solange Referenz in `users`, `user_secondary_sites`, `cost_centers`, `employees`, `assets`, `settings` oder `layouts` |

Alle Sites sind sichtbar und pflegbar. `colorCode` steckt auch in Auth-/User-Antworten (`SiteRef`).

### Kostenstellen

| Schicht | Inhalt |
| --- | --- |
| Route | `/cost-centers`, `/cost-centers/new`, `/cost-centers/:key/edit` |
| LP | aus aufgelöstem Layout (`cost-centers`); Baselayout Schlüssel, Name; Mandant ausgeblendet |
| EP | aus `definition.form` des aufgelösten Layouts; Default Schlüssel, Name; Mandant nur lesbar |
| API | `GET/POST /api/cost-centers`, `GET/PATCH/DELETE /api/cost-centers/:key` |
| Tabelle | `cost_centers` |
| Löschen | `409`, solange `assets.fk_cost_center` darauf zeigt |

Scope: nur `fk_site` = Hauptmandant. LP und EP über Layouts (`list` / `form`).

### Layouteditor

| Schicht | Inhalt |
| --- | --- |
| Route | `/layouts`, `/layouts/new?source=&view=`, `/layouts/system/:key?view=`, `/layouts/:key/edit?view=` |
| LP | Art, Ansicht (LP/EP), Schlüssel, Name, App, Zugewiesene; nach App gruppiert |
| EP | LP/EP-Umschalter; LP: Spalten/Sort/Gruppe; EP: FormSections-Grid; Zuweisung gemeinsam; Sonstiges |
| API | `GET/POST /api/layouts`, `GET /api/layouts/resolved`, `GET /api/layouts/system/:key`, `GET/PATCH/DELETE /api/layouts/:key` |
| Tabellen | `layouts` (`definition` = `{list,form}`), `user_layout_assignments`; Systemlayouts im Code |
| Löschen | nur Kundenlayouts (LP+EP); Zuweisungen fallen auf Systemlayout zurück |

Scope: Kundenlayouts nur `fk_site` = Hauptmandant. Zuweisung pro App gilt für LP und EP. Systemlayout `cost-centers` mit list+form.

### Abteilungen

| Schicht | Inhalt |
| --- | --- |
| Route | `/departments`, `/departments/new`, `/departments/:key/edit` |
| LP | Schlüssel, Name |
| EP | Schlüssel, Name; Mandant nur lesbar |
| API | `GET/POST /api/departments`, `GET/PATCH/DELETE /api/departments/:key` |
| Tabelle | `departments` |
| Löschen | `409`, solange `orders.fk_department` darauf zeigt |

Scope: nur `fk_site` = Hauptmandant.

### Lieferanten

| Schicht | Inhalt |
| --- | --- |
| Route | `/suppliers`, `/suppliers/new`, `/suppliers/:key/edit` |
| LP | Schlüssel, Name, Ort |
| EP | Schlüssel, Name; Adresse (Straße, PLZ, Ort, Land); Mandant nur lesbar |
| API | `GET/POST /api/suppliers`, `GET/PATCH/DELETE /api/suppliers/:key` |
| Tabelle | `suppliers` |
| Löschen | `409`, solange `orders.fk_supplier` darauf zeigt |

Scope: nur `fk_site` = Hauptmandant.

### Assets

| Schicht | Inhalt |
| --- | --- |
| Route | `/assets`, `/assets/new`, `/assets/:key/edit` |
| LP | Bild, Schlüssel, Typ (Art), Typ (Eltern), Kostenstelle, Seriennummer, Hersteller, Dokumente (Icon + Anzahl) |
| EP | Schlüssel, Art, Seriennummer, Hersteller, Thumbnail; Eltern-Asset, Kostenstelle; Dokumente (Liste + Drop-Zone, nur Bearbeiten); Mandant nur lesbar; Aktion Dokumente |
| API | `GET/POST /api/assets`, `GET/PATCH/DELETE /api/assets/:key`, Thumbnail `POST/DELETE /api/assets/:key/thumbnail`, Auslieferung `GET /api/uploads/assets/:filename` |
| Tabelle | `assets` (`type`, `fk_parent`, `fk_cost_center`, `thumbnail_path`, …) |
| Löschen | `409`, solange Kinder (`fk_parent`) oder Aufträge (`orders.fk_asset`) existieren; Thumbnail und Dokumentenverzeichnis werden mit entfernt |

Arten (DB englisch): `location` → `building` → `area` → `assembly` → `maintenance_object`. Eltern darf gleiche oder tiefere Stufe hosten. Standort darf Wurzel sein; andere Arten brauchen ein Eltern-Asset. Scope: eigener Hauptmandant.

### Aufträge

| Schicht | Inhalt |
| --- | --- |
| Route | `/orders`, `/orders/new`, `/orders/:key/edit`; Navbar „Neuer Auftrag“ → `/orders/new` |
| LP | Schlüssel, Bezeichnung, Art, Status, Vergabe, Asset, Kostenstelle, Abteilung, Verantwortlich, Lieferant, Start, Ende |
| EP | Auftrag (Bezeichnung, Art, Intern/Extern); Status-Badge im App-Titel; Zuordnung (Asset Pflicht, Kostenstelle Pflicht vom Asset/überschreibbar, Abteilung, Verantwortlich, Lieferant nur bei Extern); Termin (Start, Plandauer Stunden, Ende lesbar); Sonstiges (Schlüssel vorausgefüllt, Mandant, GUID); Prozess-Icon-Gruppe Start/Pause/Stop neben Abbrechen |
| API | `GET/POST /api/orders`, `GET /api/orders/next-key`, `GET/PATCH/DELETE /api/orders/:key`, `POST /api/orders/:key/steps` |
| Tabelle | `orders` (`fk_site` vom Asset, `status` Default `open`); Zähler `order_number_counters` → `100000` … |
| Löschen | erlaubt |

Arten: `fault`, `planned_repair`, `unplanned_repair`, `maintenance`, `inspection`. Schlüssel sechsstellig ab `100000` je Mandant. Statuswechsel nur über Schritte (`start`, `wait`, `resume`, `complete`, `close`). Scope: eigener Hauptmandant.

### Dokumente

| Schicht | Inhalt |
| --- | --- |
| Route | `/documents`, `/documents/assets/:key` |
| LP | Name, Art, Größe, Datum, Bezug; kein EP, kein Neu |
| API | `GET /api/documents`, `GET /api/documents/counts`, `POST/GET/DELETE /api/documents/assets/:key[/:filename]` |
| Speicher | `apps/api/doc/{siteUid}/assets/{assetUid}/` (keine Tabelle) |
| Scope | nur App `assets`, eigener Hauptmandant |

Hochladen nur unter `/documents/assets/:key`. Globale Liste öffnet und löscht.

### Mitarbeiter

| Schicht | Inhalt |
| --- | --- |
| Route | `/employees`, `/employees/new`, `/employees/:key/edit` |
| LP | Schlüssel, Name (Vorname Nachname) |
| EP | Schlüssel, Vorname, Nachname; Mandant nur lesbar |
| API | `GET/POST /api/employees`, `GET/PATCH/DELETE /api/employees/:key` |
| Tabelle | `employees` |
| Löschen | `409`, solange `users.fk_employee` darauf zeigt |

Scope: nur `fk_site` = Hauptmandant.

### Benutzer

| Schicht | Inhalt |
| --- | --- |
| Route | `/users`, `/users/new`, `/users/:key/edit` |
| LP | Schlüssel, Login, Name, Nebenmandanten, Mitarbeiter |
| EP | Schlüssel, Login, Vorname, Nachname, Passwort (nur Anlegen bzw. optional ändern); Hauptmandant fix; Nebenmandanten; optional ein Mitarbeiter |
| API | `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:key`, Optionen `GET /api/users/site-options`, `GET /api/users/employee-options` |
| Tabellen | `users`, `user_secondary_sites` |
| Löschen | eigener Account verboten; Mitarbeiter-Zuordnung 1:1 (`UNIQUE` auf `users.fk_employee`) |

Scope: nur Benutzer mit `users.fk_site` = Hauptmandant. Nebenmandanten erweitern den Zugang, sind aber nicht Default für neue Records.

### Einstellungen

| Schicht | Inhalt |
| --- | --- |
| Route | `/settings`, `/settings/:key/edit` (`?category=general\|lists\|orders`) |
| LP | Reiter Allgemein / Listen / Aufträge; Spalten Schlüssel, Name, Beschreibung, Wert; kein Neu/Löschen |
| EP | Schlüssel, Name, Beschreibung, Erläuterung nur lesbar; Wert editierbar; Mandant nur lesbar |
| API | `GET /api/settings`, `GET/PATCH /api/settings/:key` |
| Tabelle | `settings` (`value` jsonb); Metadaten im Katalog `setting-catalog.ts` |
| Scope | Mandantenbezogene Werte: Hauptmandant; globale Werte: `fk_site` NULL |

Erster Parameter: `DWH` (Allgemein, site, Zahl, Default 8). Ohne gespeicherte Zeile gilt der Katalog-Default.

## Beispiel-Durchlauf

Benutzer legt eine Kostenstelle an:

```mermaid
sequenceDiagram
  participant UI as Web EP
  participant API as NestJS
  participant DB as Postgres

  UI->>API: POST /api/cost-centers JWT
  API->>API: siteUid aus JWT
  API->>DB: INSERT cost_centers fk_site=siteUid
  DB-->>API: row
  API-->>UI: key, name
  UI->>UI: zurück zum LP
```

## Datenmodell

```mermaid
erDiagram
  sites ||--o{ users : fk_site
  sites ||--o{ cost_centers : fk_site
  sites ||--o{ departments : fk_site
  sites ||--o{ suppliers : fk_site
  sites ||--o{ employees : fk_site
  sites ||--o{ assets : fk_site
  sites ||--o{ orders : fk_site
  sites ||--o{ settings : fk_site
  sites ||--o{ layouts : fk_site
  users ||--o{ user_secondary_sites : fk_user
  users ||--o{ user_layout_assignments : fk_user
  layouts ||--o{ user_layout_assignments : fk_layout
  sites ||--o{ user_secondary_sites : fk_secondary_site
  employees |o--o| users : fk_employee
  cost_centers ||--o{ assets : fk_cost_center
  assets |o--o{ assets : fk_parent
  assets ||--o{ orders : fk_asset
  employees |o--o{ orders : fk_employee
  departments |o--o{ orders : fk_department
  suppliers |o--o{ orders : fk_supplier

  sites {
    uuid uid PK
    text key UK
    text name
    text color_code
  }
  users {
    uuid uid PK
    text key
    uuid fk_site FK
    uuid fk_employee FK
    text login_name
  }
  user_secondary_sites {
    uuid uid PK
    uuid fk_user FK
    uuid fk_secondary_site FK
  }
  cost_centers {
    uuid uid PK
    text key
    uuid fk_site FK
    text name
  }
  departments {
    uuid uid PK
    text key
    uuid fk_site FK
    text name
  }
  suppliers {
    uuid uid PK
    text key
    uuid fk_site FK
    text name
  }
  employees {
    uuid uid PK
    text key
    uuid fk_site FK
    text first_name
    text last_name
  }
  assets {
    uuid uid PK
    text key
    uuid fk_site FK
    text type
    uuid fk_parent FK
    uuid fk_cost_center FK
    text thumbnail_path
  }
  orders {
    uuid uid PK
    text key
    uuid fk_site FK
    text title
    text type
    boolean external
    text status
    uuid fk_asset FK
    interval planned_duration
  }
  settings {
    uuid uid PK
    text key
    uuid fk_site FK
    jsonb value
  }
  layouts {
    uuid uid PK
    text key
    text name
    text app_key
    uuid fk_site FK
    text source_system_key
    jsonb definition
  }
  user_layout_assignments {
    uuid uid PK
    uuid fk_user FK
    text app_key
    uuid fk_layout FK
  }
```

Konsistenzregeln und Constraints: [Datenkonsistenz](guidelines.md#datenkonsistenz).

## Mobile

Expo-Router in `apps/mobile`:

| Route | Inhalt |
| --- | --- |
| `/login` | Anmeldung (`rememberMe` → SecureStore, sonst Speicher) |
| `/(app)/(tabs)/assets` | Assets-LP |
| `/(app)/(tabs)/tree` | Baumstruktur |
| `/(app)/(tabs)/orders` | Aufträge-LP |
| `/(app)/asset/new`, `/(app)/asset/[key]` | Asset-EP |
| `/(app)/order/new`, `/(app)/order/[key]` | Auftrags-EP |

Dieselbe API wie Web. Abweichungen (Listen ohne Tabelle, kein Thumbnail-Upload, kein Dokumenten-EP): [Mobile](guidelines.md#mobile).

## Bewusst nicht im Schnitt

- Site-Umschalter
- Weitere Mobile-Apps (Stammdaten, Dokumente, Einstellungen)
- Weitere CMMS-Fachmodule
- Shared-Packages

Siehe [Nächste Schritte](guidelines.md#nächste-schritte-nur-nach-absprache) in den Guidelines.
