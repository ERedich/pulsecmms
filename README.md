# Pulse

CMMS mit Fokus auf Web und Mobile. Web: Login und Fach-Apps inkl. Dokumente. Mobile: Login sowie Assets, Baumstruktur und Aufträge.

Entscheidungen und Regeln: [guidelines.md](guidelines.md) · Ist-Schnitt Web/API/DB: [slice.md](slice.md)

## Stack

- `apps/web` – Vite, React, Tabler Icons (Login, Benutzer, Mandanten, Kostenstellen, Abteilungen, Lieferanten, Assets, Aufträge, Mitarbeiter)
- `apps/mobile` – Expo (React Native), Tabler Icons (Login, Assets, Baumstruktur, Aufträge)
- `apps/api` – NestJS, `pg`, Auth, CRUD für Sites, Users, Cost Centers, Departments, Suppliers, Employees, Assets, Orders
- Postgres auf dem NAS, Datenbank `pulse_dev` (Port 41631)

## Setup

```bash
pnpm install
cp .env.example .env
# Passwort und ggf. EXPO_PUBLIC_API_URL eintragen
cp .env apps/api/.env
```

Datenbank anlegen und Schema:

```bash
pnpm db:create
pnpm db:migrate
pnpm db:seed
```

Demo-Logins: `m.weber` / `PulseDemo1!` · `admin` / `admin`

Starten:

```bash
pnpm dev:api
pnpm dev:web
# Mobile startet der Mensch:
pnpm dev:mobile
```

- Web: `http://localhost:5173/login` · Mandanten: `/sites` · Kostenstellen: `/cost-centers` · Abteilungen: `/departments` · Lieferanten: `/suppliers` · Aufträge: `/orders` · Mitarbeiter: `/employees` · Benutzer: `/users`
- Mobile: Expo Metro `8081` · Tabs Assets / Baumstruktur / Aufträge (API über `EXPO_PUBLIC_API_URL`)
- API: `http://0.0.0.0:3010/api/health`
