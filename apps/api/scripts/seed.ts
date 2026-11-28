import { resolve } from "node:path";
import * as argon2 from "argon2";
import { config } from "dotenv";
import { Client } from "pg";
import { PLANT_ASSET_COUNT, seedDemoPlantAssets } from "./plant-assets";

config({ path: resolve(__dirname, "../.env") });
config({ path: resolve(__dirname, "../../../.env") });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

/** Dev-only passwords – change in real environments. */
const DEMO_PASSWORD = "PulseDemo1!";
const ADMIN_PASSWORD = "admin";

async function upsertUser(
  client: Client,
  input: {
    key: string;
    fkSite: string;
    loginName: string;
    firstName: string;
    lastName: string;
    email: string;
    passwordHash: string;
  },
): Promise<string> {
  const user = await client.query<{ uid: string }>(
    `INSERT INTO users (key, fk_site, login_name, first_name, last_name, email, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (fk_site, login_name) DO UPDATE SET
       key = EXCLUDED.key,
       first_name = EXCLUDED.first_name,
       last_name = EXCLUDED.last_name,
       email = EXCLUDED.email,
       password_hash = EXCLUDED.password_hash,
       updated_at = NOW()
     RETURNING uid`,
    [
      input.key,
      input.fkSite,
      input.loginName,
      input.firstName,
      input.lastName,
      input.email,
      input.passwordHash,
    ],
  );
  const uid = user.rows[0]?.uid;
  if (!uid) {
    throw new Error(`Failed to upsert user ${input.loginName}`);
  }
  return uid;
}

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    await client.query("BEGIN");

    const primary = await client.query<{ uid: string }>(
      `INSERT INTO sites (key, name, color_code)
       VALUES ('DEMO', 'Demo Werk', '#2563EB')
       ON CONFLICT (key) DO UPDATE SET
         name = EXCLUDED.name,
         color_code = EXCLUDED.color_code,
         updated_at = NOW()
       RETURNING uid`,
    );
    const primaryUid = primary.rows[0]?.uid;
    if (!primaryUid) {
      throw new Error("Failed to upsert primary site DEMO");
    }

    const secondary = await client.query<{ uid: string }>(
      `INSERT INTO sites (key, name, color_code)
       VALUES ('NORD', 'Werk Nord', '#0D9488')
       ON CONFLICT (key) DO UPDATE SET
         name = EXCLUDED.name,
         color_code = EXCLUDED.color_code,
         updated_at = NOW()
       RETURNING uid`,
    );
    const secondaryUid = secondary.rows[0]?.uid;
    if (!secondaryUid) {
      throw new Error("Failed to upsert secondary site NORD");
    }

    const demoPasswordHash = await argon2.hash(DEMO_PASSWORD);
    const adminPasswordHash = await argon2.hash(ADMIN_PASSWORD);

    const demoUid = await upsertUser(client, {
      key: "U-0001",
      fkSite: primaryUid,
      loginName: "m.weber",
      firstName: "Max",
      lastName: "Weber",
      email: "m.weber@demo.local",
      passwordHash: demoPasswordHash,
    });

    await upsertUser(client, {
      key: "U-ADMIN",
      fkSite: primaryUid,
      loginName: "admin",
      firstName: "Admin",
      lastName: "User",
      email: "admin@demo.local",
      passwordHash: adminPasswordHash,
    });

    await client.query(
      `INSERT INTO user_secondary_sites (key, fk_site, fk_user, fk_secondary_site)
       VALUES ('USS-0001', $1, $2, $3)
       ON CONFLICT (fk_user, fk_secondary_site) DO NOTHING`,
      [primaryUid, demoUid, secondaryUid],
    );

    const costCenters: Array<{ key: string; name: string }> = [
      { key: "KS-1000", name: "Instandhaltung" },
      { key: "KS-1100", name: "Elektrowerkstatt" },
      { key: "KS-1200", name: "Mechanische Werkstatt" },
      { key: "KS-2000", name: "Produktion" },
      { key: "KS-2100", name: "Montage" },
      { key: "KS-2200", name: "Qualitätssicherung" },
      { key: "KS-3000", name: "Logistik" },
      { key: "KS-3100", name: "Lager und Versand" },
      { key: "KS-4000", name: "Verwaltung" },
      { key: "KS-4100", name: "Arbeitssicherheit" },
    ];

    for (const costCenter of costCenters) {
      await client.query(
        `INSERT INTO cost_centers (key, fk_site, name)
         VALUES ($1, $2, $3)
         ON CONFLICT (fk_site, key) DO UPDATE SET
           name = EXCLUDED.name,
           updated_at = NOW()`,
        [costCenter.key, primaryUid, costCenter.name],
      );
    }

    const employees: Array<{
      key: string;
      firstName: string;
      lastName: string;
    }> = [
      { key: "MA-0001", firstName: "Max", lastName: "Weber" },
      { key: "MA-0002", firstName: "Erika", lastName: "Neumann" },
      { key: "MA-0003", firstName: "Lena", lastName: "Hoffmann" },
      { key: "MA-0004", firstName: "Jonas", lastName: "Keller" },
      { key: "MA-0005", firstName: "Sabine", lastName: "Krüger" },
      { key: "MA-0006", firstName: "Thomas", lastName: "Berger" },
      { key: "MA-0007", firstName: "Aylin", lastName: "Yılmaz" },
      { key: "MA-0008", firstName: "Patrick", lastName: "Schulz" },
      { key: "MA-0009", firstName: "Claudia", lastName: "Vogel" },
      { key: "MA-0010", firstName: "Henrik", lastName: "Bauer" },
    ];

    let employeeWeberUid: string | undefined;
    for (const employee of employees) {
      const inserted = await client.query<{ uid: string }>(
        `INSERT INTO employees (key, fk_site, first_name, last_name)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (fk_site, key) DO UPDATE SET
           first_name = EXCLUDED.first_name,
           last_name = EXCLUDED.last_name,
           updated_at = NOW()
         RETURNING uid`,
        [employee.key, primaryUid, employee.firstName, employee.lastName],
      );
      if (employee.key === "MA-0001") {
        employeeWeberUid = inserted.rows[0]?.uid;
      }
    }
    if (!employeeWeberUid) {
      throw new Error("Failed to upsert employee MA-0001");
    }

    await client.query(
      `UPDATE users
       SET fk_employee = $1,
           updated_at = NOW()
       WHERE uid = $2`,
      [employeeWeberUid, demoUid],
    );

    const departments: Array<{ key: string; name: string }> = [
      { key: "ABT-IH", name: "Instandhaltung" },
      { key: "ABT-PROD", name: "Produktion" },
      { key: "ABT-QS", name: "Qualitätssicherung" },
      { key: "ABT-LOG", name: "Logistik" },
    ];

    for (const department of departments) {
      await client.query(
        `INSERT INTO departments (key, fk_site, name)
         VALUES ($1, $2, $3)
         ON CONFLICT (fk_site, key) DO UPDATE SET
           name = EXCLUDED.name,
           updated_at = NOW()`,
        [department.key, primaryUid, department.name],
      );
    }

    const suppliers: Array<{
      key: string;
      name: string;
      street: string;
      postalCode: string;
      city: string;
      country: string;
    }> = [
      {
        key: "LF-001",
        name: "TechnikService GmbH",
        street: "Werkstraße 12",
        postalCode: "70173",
        city: "Stuttgart",
        country: "Deutschland",
      },
      {
        key: "LF-002",
        name: "ElektroPartner AG",
        street: "Industrieweg 4",
        postalCode: "86153",
        city: "Augsburg",
        country: "Deutschland",
      },
      {
        key: "LF-003",
        name: "Hydraulik Nord",
        street: "Hafenallee 9",
        postalCode: "28195",
        city: "Bremen",
        country: "Deutschland",
      },
    ];

    for (const supplier of suppliers) {
      await client.query(
        `INSERT INTO suppliers (key, fk_site, name, street, postal_code, city, country)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (fk_site, key) DO UPDATE SET
           name = EXCLUDED.name,
           street = EXCLUDED.street,
           postal_code = EXCLUDED.postal_code,
           city = EXCLUDED.city,
           country = EXCLUDED.country,
           updated_at = NOW()`,
        [
          supplier.key,
          primaryUid,
          supplier.name,
          supplier.street,
          supplier.postalCode,
          supplier.city,
          supplier.country,
        ],
      );
    }

    const assetCounts = await seedDemoPlantAssets(client, primaryUid);

    await client.query("COMMIT");
    console.log("Seed complete:");
    console.log("  sites: DEMO (primary), NORD (secondary)");
    console.log("  user:  m.weber / PulseDemo1! (key U-0001, employee MA-0001)");
    console.log("  user:  admin / admin (key U-ADMIN)");
    console.log(
      "  cost_centers (DEMO): KS-1000, KS-1100, KS-1200, KS-2000, KS-2100, KS-2200, KS-3000, KS-3100, KS-4000, KS-4100",
    );
    console.log(
      "  departments (DEMO): ABT-IH, ABT-PROD, ABT-QS, ABT-LOG",
    );
    console.log("  suppliers (DEMO): LF-001, LF-002, LF-003");
    console.log(
      "  employees (DEMO): MA-0001 … MA-0010",
    );
    console.log(
      `  assets (DEMO): ${PLANT_ASSET_COUNT} (Standorte ${assetCounts.location}, Gebäude ${assetCounts.building}, Flächen ${assetCounts.area}, Baugruppen ${assetCounts.assembly}, IH-Objekte ${assetCounts.maintenance_object})`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
