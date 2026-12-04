import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DbService, type DbClient } from "../db/db.service";
import type { CreateLayoutDto } from "./dto/create-layout.dto";
import type { UpdateLayoutDto } from "./dto/update-layout.dto";
import {
  cloneDefinition,
  coerceDefinition,
  findLayoutApp,
  findSystemLayout,
  LAYOUT_APP_CATALOG,
  normalizeDefinition,
  SYSTEM_LAYOUT_CATALOG,
  type LayoutColSpan,
  type LayoutDefinition,
} from "./layout-catalog";

type LayoutRow = {
  uid: string;
  key: string;
  name: string;
  app_key: string;
  fk_site: string;
  source_system_key: string;
  definition: LayoutDefinition | string;
};

type SiteRefRow = {
  key: string;
  name: string;
  color_code: string;
};

export type LayoutKind = "system" | "customer";

export type LayoutFieldMeta = {
  id: string;
  label: string;
  sectionId: string;
  requiredListVisible: boolean;
  requiredFormVisible: boolean;
  required: boolean;
  active: boolean;
  systemAttributes: boolean;
};

export type LayoutFormSectionMeta = {
  id: string;
  title: string;
  icon: string;
};

export type LayoutPublic = {
  uid: string | null;
  key: string;
  name: string;
  appKey: string;
  appLabel: string;
  kind: LayoutKind;
  sourceSystemKey: string | null;
  definition: LayoutDefinition;
  fields: LayoutFieldMeta[];
  formSections: LayoutFormSectionMeta[];
  assignedUserKeys: string[];
  site: { key: string; name: string; colorCode: string } | null;
};

const LAYOUT_COLUMNS =
  "uid, key, name, app_key, fk_site, source_system_key, definition";

@Injectable()
export class LayoutsService {
  constructor(private readonly db: DbService) {}

  async listForSite(siteUid: string): Promise<LayoutPublic[]> {
    const site = await this.loadSiteRef(siteUid);
    const customerRows = await this.db.query<LayoutRow>(
      `SELECT ${LAYOUT_COLUMNS}
       FROM layouts
       WHERE fk_site = $1
       ORDER BY key`,
      [siteUid],
    );
    const assignmentMap = await this.loadAssignmentsByLayoutUid(siteUid);

    const systemLayouts = SYSTEM_LAYOUT_CATALOG.map((entry) =>
      this.systemToPublic(entry, site),
    );
    const customerLayouts = customerRows.rows.map((row) =>
      this.customerToPublic(
        row,
        site,
        assignmentMap.get(row.uid) ?? [],
      ),
    );

    return [...systemLayouts, ...customerLayouts].sort((a, b) =>
      a.key.localeCompare(b.key, "de"),
    );
  }

  async getSystem(siteUid: string, key: string): Promise<LayoutPublic> {
    const entry = findSystemLayout(key);
    if (!entry) {
      throw new NotFoundException("Systemlayout nicht gefunden");
    }
    const site = await this.loadSiteRef(siteUid);
    return this.systemToPublic(entry, site);
  }

  async getCustomer(siteUid: string, key: string): Promise<LayoutPublic> {
    const row = await this.findByKeyInSite(siteUid, key);
    if (!row) {
      throw new NotFoundException("Layout nicht gefunden");
    }
    const site = await this.loadSiteRef(siteUid);
    const assigned = await this.loadAssignedUserKeys(row.uid);
    return this.customerToPublic(row, site, assigned);
  }

  async resolveForUser(
    siteUid: string,
    userUid: string,
    appKey: string,
  ): Promise<LayoutPublic> {
    const app = findLayoutApp(appKey);
    if (!app) {
      throw new BadRequestException("Unbekannte App");
    }

    const site = await this.loadSiteRef(siteUid);
    const assigned = await this.db.query<LayoutRow>(
      `SELECT l.uid, l.key, l.name, l.app_key, l.fk_site, l.source_system_key, l.definition
       FROM user_layout_assignments ula
       INNER JOIN layouts l ON l.uid = ula.fk_layout
       WHERE ula.fk_user = $1
         AND ula.app_key = $2
         AND l.fk_site = $3`,
      [userUid, appKey, siteUid],
    );
    const row = assigned.rows[0];
    if (row) {
      const keys = await this.loadAssignedUserKeys(row.uid);
      return this.customerToPublic(row, site, keys);
    }

    const system = SYSTEM_LAYOUT_CATALOG.find(
      (entry) => entry.appKey === appKey,
    );
    if (!system) {
      throw new NotFoundException("Systemlayout nicht gefunden");
    }
    return this.systemToPublic(system, site);
  }

  async createForSite(
    siteUid: string,
    userUid: string,
    dto: CreateLayoutDto,
  ): Promise<LayoutPublic> {
    const source = findSystemLayout(dto.sourceSystemKey.trim());
    if (!source) {
      throw new BadRequestException("Systemlayout nicht gefunden");
    }

    const key = dto.key.trim();
    const name = dto.name.trim();
    if (!key || !name) {
      throw new BadRequestException("Schlüssel und Name sind Pflicht");
    }

    return this.db.transaction(async (client) => {
      await this.assertKeyAvailable(client, siteUid, key);

      const definition = dto.definition
        ? this.validateAndNormalize(
            source.appKey,
            dto.definition as LayoutDefinition,
          )
        : normalizeDefinition(
            source.appKey,
            cloneDefinition(source.definition),
          );

      const inserted = await client.query<LayoutRow>(
        `INSERT INTO layouts (key, name, app_key, fk_site, source_system_key, definition)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         RETURNING ${LAYOUT_COLUMNS}`,
        [
          key,
          name,
          source.appKey,
          siteUid,
          source.key,
          JSON.stringify(definition),
        ],
      );
      const row = inserted.rows[0];
      if (!row) {
        throw new Error("Layout konnte nicht angelegt werden");
      }

      const assigneeUids =
        dto.assignedUserKeys != null
          ? await this.resolveUserUids(client, siteUid, dto.assignedUserKeys)
          : [userUid];

      await this.replaceAssignments(
        client,
        siteUid,
        row.uid,
        row.app_key,
        assigneeUids,
      );

      const site = await this.loadSiteRefWithClient(client, siteUid);
      const assignedKeys = await this.loadAssignedUserKeysWithClient(
        client,
        row.uid,
      );
      return this.customerToPublic(row, site, assignedKeys);
    });
  }

  async updateForSite(
    siteUid: string,
    currentKey: string,
    dto: UpdateLayoutDto,
  ): Promise<LayoutPublic> {
    return this.db.transaction(async (client) => {
      const existing = await this.findByKeyInSiteWithClient(
        client,
        siteUid,
        currentKey,
      );
      if (!existing) {
        throw new NotFoundException("Layout nicht gefunden");
      }

      const nextKey = dto.key?.trim() ?? existing.key;
      const nextName = dto.name?.trim() ?? existing.name;
      if (!nextKey || !nextName) {
        throw new BadRequestException("Schlüssel und Name sind Pflicht");
      }

      if (nextKey !== existing.key) {
        await this.assertKeyAvailable(client, siteUid, nextKey);
      }

      let nextDefinition = this.readDefinition(existing);
      if (dto.definition) {
        nextDefinition = this.validateAndNormalize(
          existing.app_key,
          dto.definition as LayoutDefinition,
        );
      }

      const updated = await client.query<LayoutRow>(
        `UPDATE layouts
         SET key = $1,
             name = $2,
             definition = $3::jsonb,
             updated_at = NOW()
         WHERE uid = $4
         RETURNING ${LAYOUT_COLUMNS}`,
        [nextKey, nextName, JSON.stringify(nextDefinition), existing.uid],
      );
      const row = updated.rows[0];
      if (!row) {
        throw new NotFoundException("Layout nicht gefunden");
      }

      if (dto.assignedUserKeys) {
        const userUids = await this.resolveUserUids(
          client,
          siteUid,
          dto.assignedUserKeys,
        );
        await this.replaceAssignments(
          client,
          siteUid,
          row.uid,
          row.app_key,
          userUids,
        );
      }

      const site = await this.loadSiteRefWithClient(client, siteUid);
      const assignedKeys = await this.loadAssignedUserKeysWithClient(
        client,
        row.uid,
      );
      return this.customerToPublic(row, site, assignedKeys);
    });
  }

  async deleteForSite(siteUid: string, key: string): Promise<void> {
    const existing = await this.findByKeyInSite(siteUid, key);
    if (!existing) {
      throw new NotFoundException("Layout nicht gefunden");
    }
    await this.db.query(`DELETE FROM layouts WHERE uid = $1`, [existing.uid]);
  }

  listApps() {
    return LAYOUT_APP_CATALOG.map((entry) => ({
      appKey: entry.appKey,
      appLabel: entry.appLabel,
      fields: entry.fields.map((field) => ({ ...field })),
      formSections: entry.formSections.map((section) => ({ ...section })),
    }));
  }

  private validateAndNormalize(
    appKey: string,
    raw: LayoutDefinition,
  ): LayoutDefinition {
    if (!raw || typeof raw !== "object") {
      throw new BadRequestException("Ungültige Layout-Definition");
    }

    const app = findLayoutApp(appKey);
    if (!app) {
      throw new BadRequestException("Unbekannte App");
    }

    const coerced = coerceDefinition(appKey, raw);
    if (
      !Array.isArray(coerced.list.columns) ||
      !Array.isArray(coerced.list.sort) ||
      !Array.isArray(coerced.list.groupBy) ||
      !Array.isArray(coerced.form.sections)
    ) {
      throw new BadRequestException("Ungültige Layout-Definition");
    }

    const normalized = normalizeDefinition(appKey, {
      list: {
        columns: coerced.list.columns.map((column) => ({
          id: String(column.id),
          visible: Boolean(column.visible),
          width:
            column.width == null
              ? null
              : typeof column.width === "number"
                ? column.width
                : null,
        })),
        sort: coerced.list.sort.map((entry) => ({
          columnId: String(entry.columnId),
          direction: entry.direction === "desc" ? "desc" : "asc",
        })),
        groupBy: coerced.list.groupBy.map((id) => String(id)),
      },
      form: {
        sections: coerced.form.sections.map((section) => ({
          id: String(section.id),
          title:
            section.title == null || section.title === undefined
              ? null
              : String(section.title),
          custom: Boolean(section.custom),
          fields: (section.fields ?? []).map((field) => ({
            id: String(field.id),
            visible: Boolean(field.visible),
            colSpan: this.normalizeColSpan(field.colSpan),
            required: Boolean(field.required),
            active: field.active !== false,
            rowBreak: Boolean(field.rowBreak),
          })),
        })),
      },
    });

    for (const catalog of app.fields) {
      if (!catalog.requiredListVisible) continue;
      const column = normalized.list.columns.find(
        (entry) => entry.id === catalog.id,
      );
      if (!column?.visible) {
        throw new BadRequestException(
          `Spalte „${catalog.label}“ darf nicht ausgeblendet werden`,
        );
      }
    }

    for (const groupId of normalized.list.groupBy) {
      const column = normalized.list.columns.find(
        (entry) => entry.id === groupId,
      );
      if (!column?.visible) {
        throw new BadRequestException(
          "Gruppenspalten müssen sichtbar sein",
        );
      }
    }

    for (const sortEntry of normalized.list.sort) {
      const column = normalized.list.columns.find(
        (entry) => entry.id === sortEntry.columnId,
      );
      if (!column) {
        throw new BadRequestException("Ungültige Sortierspalte");
      }
    }

    if (normalized.list.sort.length === 0) {
      throw new BadRequestException("Mindestens eine Sortierung ist nötig");
    }

    for (const catalog of app.fields) {
      if (!catalog.requiredFormVisible) continue;
      const section = normalized.form.sections.find(
        (entry) => entry.id === catalog.sectionId,
      );
      const field = section?.fields.find((entry) => entry.id === catalog.id);
      if (!field?.visible) {
        throw new BadRequestException(
          `Feld „${catalog.label}“ darf nicht ausgeblendet werden`,
        );
      }
    }

    return normalized;
  }

  private normalizeColSpan(value: unknown): LayoutColSpan {
    if (value === 2 || value === 3) return value;
    return 1;
  }

  private systemToPublic(
    entry: (typeof SYSTEM_LAYOUT_CATALOG)[number],
    site: { key: string; name: string; colorCode: string } | null,
  ): LayoutPublic {
    const app = findLayoutApp(entry.appKey);
    const definition = normalizeDefinition(
      entry.appKey,
      cloneDefinition(entry.definition),
    );
    return {
      uid: null,
      key: entry.key,
      name: entry.name,
      appKey: entry.appKey,
      appLabel: app?.appLabel ?? entry.appKey,
      kind: "system",
      sourceSystemKey: null,
      definition,
      fields: (app?.fields ?? []).map((field) => ({ ...field })),
      formSections: (app?.formSections ?? []).map((section) => ({
        ...section,
      })),
      assignedUserKeys: [],
      site,
    };
  }

  private customerToPublic(
    row: LayoutRow,
    site: { key: string; name: string; colorCode: string } | null,
    assignedUserKeys: string[],
  ): LayoutPublic {
    const app = findLayoutApp(row.app_key);
    const definition = normalizeDefinition(
      row.app_key,
      this.readDefinition(row),
    );
    return {
      uid: row.uid,
      key: row.key,
      name: row.name,
      appKey: row.app_key,
      appLabel: app?.appLabel ?? row.app_key,
      kind: "customer",
      sourceSystemKey: row.source_system_key,
      definition,
      fields: (app?.fields ?? []).map((field) => ({ ...field })),
      formSections: (app?.formSections ?? []).map((section) => ({
        ...section,
      })),
      assignedUserKeys: [...assignedUserKeys].sort((a, b) =>
        a.localeCompare(b, "de"),
      ),
      site,
    };
  }

  private readDefinition(row: LayoutRow): LayoutDefinition {
    const raw =
      typeof row.definition === "string"
        ? (JSON.parse(row.definition) as unknown)
        : row.definition;
    return cloneDefinition(coerceDefinition(row.app_key, raw));
  }

  private async findByKeyInSite(
    siteUid: string,
    key: string,
  ): Promise<LayoutRow | null> {
    return this.findByKeyInSiteWithClient(this.db, siteUid, key);
  }

  private async findByKeyInSiteWithClient(
    client: DbClient,
    siteUid: string,
    key: string,
  ): Promise<LayoutRow | null> {
    const result = await client.query<LayoutRow>(
      `SELECT ${LAYOUT_COLUMNS}
       FROM layouts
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
      `SELECT uid FROM layouts WHERE fk_site = $1 AND key = $2`,
      [siteUid, key],
    );
    if ((result.rowCount ?? 0) > 0) {
      throw new ConflictException("Schlüssel ist bereits vergeben");
    }
  }

  private async loadAssignmentsByLayoutUid(
    siteUid: string,
  ): Promise<Map<string, string[]>> {
    const result = await this.db.query<{
      fk_layout: string;
      user_key: string;
    }>(
      `SELECT ula.fk_layout, u.key AS user_key
       FROM user_layout_assignments ula
       INNER JOIN layouts l ON l.uid = ula.fk_layout
       INNER JOIN users u ON u.uid = ula.fk_user
       WHERE l.fk_site = $1
       ORDER BY u.key`,
      [siteUid],
    );
    const map = new Map<string, string[]>();
    for (const row of result.rows) {
      const list = map.get(row.fk_layout) ?? [];
      list.push(row.user_key);
      map.set(row.fk_layout, list);
    }
    return map;
  }

  private async loadAssignedUserKeys(layoutUid: string): Promise<string[]> {
    return this.loadAssignedUserKeysWithClient(this.db, layoutUid);
  }

  private async loadAssignedUserKeysWithClient(
    client: DbClient,
    layoutUid: string,
  ): Promise<string[]> {
    const result = await client.query<{ key: string }>(
      `SELECT u.key
       FROM user_layout_assignments ula
       INNER JOIN users u ON u.uid = ula.fk_user
       WHERE ula.fk_layout = $1
       ORDER BY u.key`,
      [layoutUid],
    );
    return result.rows.map((row) => row.key);
  }

  private async resolveUserUids(
    client: DbClient,
    siteUid: string,
    userKeys: string[],
  ): Promise<string[]> {
    const uniqueKeys = [
      ...new Set(userKeys.map((key) => key.trim()).filter(Boolean)),
    ];
    if (uniqueKeys.length === 0) return [];

    const result = await client.query<{ uid: string; key: string }>(
      `SELECT uid, key
       FROM users
       WHERE fk_site = $1 AND key = ANY($2::text[])`,
      [siteUid, uniqueKeys],
    );
    if ((result.rowCount ?? 0) !== uniqueKeys.length) {
      throw new BadRequestException(
        "Ein oder mehrere Benutzer gehören nicht zum Mandanten",
      );
    }
    return result.rows.map((row) => row.uid);
  }

  private async replaceAssignments(
    client: DbClient,
    siteUid: string,
    layoutUid: string,
    appKey: string,
    userUids: string[],
  ): Promise<void> {
    await client.query(
      `DELETE FROM user_layout_assignments
       WHERE fk_layout = $1`,
      [layoutUid],
    );

    for (const userUid of userUids) {
      const user = await client.query<{ fk_site: string }>(
        `SELECT fk_site FROM users WHERE uid = $1`,
        [userUid],
      );
      if (user.rows[0]?.fk_site !== siteUid) {
        throw new BadRequestException(
          "Benutzer gehört nicht zum Mandanten",
        );
      }

      await client.query(
        `INSERT INTO user_layout_assignments (fk_user, app_key, fk_layout)
         VALUES ($1, $2, $3)
         ON CONFLICT (fk_user, app_key)
         DO UPDATE SET fk_layout = EXCLUDED.fk_layout, updated_at = NOW()`,
        [userUid, appKey, layoutUid],
      );
    }
  }

  private async loadSiteRef(
    siteUid: string,
  ): Promise<{ key: string; name: string; colorCode: string } | null> {
    return this.loadSiteRefWithClient(this.db, siteUid);
  }

  private async loadSiteRefWithClient(
    client: DbClient,
    siteUid: string,
  ): Promise<{ key: string; name: string; colorCode: string } | null> {
    const result = await client.query<SiteRefRow>(
      `SELECT key, name, color_code FROM sites WHERE uid = $1`,
      [siteUid],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      key: row.key,
      name: row.name,
      colorCode: row.color_code,
    };
  }
}
