import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DbService, type DbClient } from "../db/db.service";
import type { CreateSupplierDto } from "./dto/create-supplier.dto";
import type { UpdateSupplierDto } from "./dto/update-supplier.dto";

export type SupplierRow = {
  uid: string;
  key: string;
  fk_site: string;
  name: string;
  street: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
};

export type SupplierPublic = {
  uid: string;
  key: string;
  name: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
};

const SUPPLIER_COLUMNS =
  "uid, key, fk_site, name, street, postal_code, city, country";

function emptyToNull(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

@Injectable()
export class SuppliersService {
  constructor(private readonly db: DbService) {}

  async listForSite(siteUid: string): Promise<SupplierPublic[]> {
    const result = await this.db.query<SupplierRow>(
      `SELECT ${SUPPLIER_COLUMNS}
       FROM suppliers
       WHERE fk_site = $1
       ORDER BY key`,
      [siteUid],
    );
    return result.rows.map((row) => this.toPublic(row));
  }

  async getForSite(siteUid: string, key: string): Promise<SupplierPublic> {
    const supplier = await this.findByKeyInSite(siteUid, key);
    if (!supplier) {
      throw new NotFoundException("Lieferant nicht gefunden");
    }
    return this.toPublic(supplier);
  }

  async createForSite(
    siteUid: string,
    dto: CreateSupplierDto,
  ): Promise<SupplierPublic> {
    const key = dto.key.trim();
    const name = dto.name.trim();
    const street = emptyToNull(dto.street);
    const postalCode = emptyToNull(dto.postalCode);
    const city = emptyToNull(dto.city);
    const country = emptyToNull(dto.country);

    return this.db.transaction(async (client) => {
      await this.assertKeyAvailable(client, siteUid, key);

      const inserted = await client.query<SupplierRow>(
        `INSERT INTO suppliers (key, fk_site, name, street, postal_code, city, country)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${SUPPLIER_COLUMNS}`,
        [key, siteUid, name, street, postalCode, city, country],
      );
      const supplier = inserted.rows[0];
      if (!supplier) {
        throw new Error("Lieferant konnte nicht angelegt werden");
      }
      return this.toPublic(supplier);
    });
  }

  async updateForSite(
    siteUid: string,
    currentKey: string,
    dto: UpdateSupplierDto,
  ): Promise<SupplierPublic> {
    const key = dto.key.trim();
    const name = dto.name.trim();
    const street = emptyToNull(dto.street);
    const postalCode = emptyToNull(dto.postalCode);
    const city = emptyToNull(dto.city);
    const country = emptyToNull(dto.country);

    return this.db.transaction(async (client) => {
      const existing = await this.findByKeyInSiteWithClient(
        client,
        siteUid,
        currentKey,
      );
      if (!existing) {
        throw new NotFoundException("Lieferant nicht gefunden");
      }

      if (key !== existing.key) {
        await this.assertKeyAvailable(client, siteUid, key);
      }

      const updated = await client.query<SupplierRow>(
        `UPDATE suppliers
         SET key = $1,
             name = $2,
             street = $3,
             postal_code = $4,
             city = $5,
             country = $6,
             updated_at = NOW()
         WHERE uid = $7
         RETURNING ${SUPPLIER_COLUMNS}`,
        [key, name, street, postalCode, city, country, existing.uid],
      );
      const supplier = updated.rows[0];
      if (!supplier) {
        throw new NotFoundException("Lieferant nicht gefunden");
      }
      return this.toPublic(supplier);
    });
  }

  async deleteForSite(siteUid: string, key: string): Promise<void> {
    const supplier = await this.findByKeyInSite(siteUid, key);
    if (!supplier) {
      throw new NotFoundException("Lieferant nicht gefunden");
    }

    const referenced = await this.db.query<{ uid: string }>(
      `SELECT uid FROM orders WHERE fk_supplier = $1 LIMIT 1`,
      [supplier.uid],
    );
    if ((referenced.rowCount ?? 0) > 0) {
      throw new ConflictException(
        "Lieferant wird noch referenziert und kann nicht gelöscht werden.",
      );
    }

    await this.db.query(`DELETE FROM suppliers WHERE uid = $1`, [
      supplier.uid,
    ]);
  }

  private toPublic(supplier: SupplierRow): SupplierPublic {
    return {
      uid: supplier.uid,
      key: supplier.key,
      name: supplier.name,
      street: supplier.street,
      postalCode: supplier.postal_code,
      city: supplier.city,
      country: supplier.country,
    };
  }

  private async findByKeyInSite(
    siteUid: string,
    key: string,
  ): Promise<SupplierRow | null> {
    return this.findByKeyInSiteWithClient(this.db, siteUid, key);
  }

  private async findByKeyInSiteWithClient(
    client: DbClient,
    siteUid: string,
    key: string,
  ): Promise<SupplierRow | null> {
    const result = await client.query<SupplierRow>(
      `SELECT ${SUPPLIER_COLUMNS}
       FROM suppliers
       WHERE fk_site = $1 AND key = $2`,
      [siteUid, key],
    );
    return result.rows[0] ?? null;
  }

  private async assertKeyAvailable(
    client: DbClient,
    siteUid: string,
    key: string,
  ): Promise<void> {
    const result = await client.query<{ uid: string }>(
      `SELECT uid FROM suppliers WHERE fk_site = $1 AND key = $2`,
      [siteUid, key],
    );
    if ((result.rowCount ?? 0) > 0) {
      throw new ConflictException("Schlüssel ist bereits vergeben");
    }
  }
}
