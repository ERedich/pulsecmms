import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DbService, type DbClient } from "../db/db.service";
import type { CreateDepartmentDto } from "./dto/create-department.dto";
import type { UpdateDepartmentDto } from "./dto/update-department.dto";

export type DepartmentRow = {
  uid: string;
  key: string;
  fk_site: string;
  name: string;
};

export type DepartmentPublic = {
  uid: string;
  key: string;
  name: string;
};

const DEPARTMENT_COLUMNS = "uid, key, fk_site, name";

@Injectable()
export class DepartmentsService {
  constructor(private readonly db: DbService) {}

  async listForSite(siteUid: string): Promise<DepartmentPublic[]> {
    const result = await this.db.query<DepartmentRow>(
      `SELECT ${DEPARTMENT_COLUMNS}
       FROM departments
       WHERE fk_site = $1
       ORDER BY key`,
      [siteUid],
    );
    return result.rows.map((row) => this.toPublic(row));
  }

  async getForSite(siteUid: string, key: string): Promise<DepartmentPublic> {
    const department = await this.findByKeyInSite(siteUid, key);
    if (!department) {
      throw new NotFoundException("Abteilung nicht gefunden");
    }
    return this.toPublic(department);
  }

  async createForSite(
    siteUid: string,
    dto: CreateDepartmentDto,
  ): Promise<DepartmentPublic> {
    const key = dto.key.trim();
    const name = dto.name.trim();

    return this.db.transaction(async (client) => {
      await this.assertKeyAvailable(client, siteUid, key);

      const inserted = await client.query<DepartmentRow>(
        `INSERT INTO departments (key, fk_site, name)
         VALUES ($1, $2, $3)
         RETURNING ${DEPARTMENT_COLUMNS}`,
        [key, siteUid, name],
      );
      const department = inserted.rows[0];
      if (!department) {
        throw new Error("Abteilung konnte nicht angelegt werden");
      }
      return this.toPublic(department);
    });
  }

  async updateForSite(
    siteUid: string,
    currentKey: string,
    dto: UpdateDepartmentDto,
  ): Promise<DepartmentPublic> {
    const key = dto.key.trim();
    const name = dto.name.trim();

    return this.db.transaction(async (client) => {
      const existing = await this.findByKeyInSiteWithClient(
        client,
        siteUid,
        currentKey,
      );
      if (!existing) {
        throw new NotFoundException("Abteilung nicht gefunden");
      }

      if (key !== existing.key) {
        await this.assertKeyAvailable(client, siteUid, key);
      }

      const updated = await client.query<DepartmentRow>(
        `UPDATE departments
         SET key = $1,
             name = $2,
             updated_at = NOW()
         WHERE uid = $3
         RETURNING ${DEPARTMENT_COLUMNS}`,
        [key, name, existing.uid],
      );
      const department = updated.rows[0];
      if (!department) {
        throw new NotFoundException("Abteilung nicht gefunden");
      }
      return this.toPublic(department);
    });
  }

  async deleteForSite(siteUid: string, key: string): Promise<void> {
    const department = await this.findByKeyInSite(siteUid, key);
    if (!department) {
      throw new NotFoundException("Abteilung nicht gefunden");
    }

    const referenced = await this.db.query<{ uid: string }>(
      `SELECT uid FROM orders WHERE fk_department = $1 LIMIT 1`,
      [department.uid],
    );
    if ((referenced.rowCount ?? 0) > 0) {
      throw new ConflictException(
        "Abteilung wird noch referenziert und kann nicht gelöscht werden.",
      );
    }

    await this.db.query(`DELETE FROM departments WHERE uid = $1`, [
      department.uid,
    ]);
  }

  private toPublic(department: DepartmentRow): DepartmentPublic {
    return {
      uid: department.uid,
      key: department.key,
      name: department.name,
    };
  }

  private async findByKeyInSite(
    siteUid: string,
    key: string,
  ): Promise<DepartmentRow | null> {
    return this.findByKeyInSiteWithClient(this.db, siteUid, key);
  }

  private async findByKeyInSiteWithClient(
    client: DbClient,
    siteUid: string,
    key: string,
  ): Promise<DepartmentRow | null> {
    const result = await client.query<DepartmentRow>(
      `SELECT ${DEPARTMENT_COLUMNS}
       FROM departments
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
      `SELECT uid FROM departments WHERE fk_site = $1 AND key = $2`,
      [siteUid, key],
    );
    if ((result.rowCount ?? 0) > 0) {
      throw new ConflictException("Schlüssel ist bereits vergeben");
    }
  }
}
