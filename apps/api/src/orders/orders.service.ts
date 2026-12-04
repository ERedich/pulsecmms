import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DbService, type DbClient } from "../db/db.service";
import { DocumentsService } from "../documents/documents.service";
import type { CreateOrderDto } from "./dto/create-order.dto";
import type { UpdateOrderDto } from "./dto/update-order.dto";
import {
  allowedStepsForStatus,
  isOrderStatus,
  isOrderStep,
  isOrderType,
  nextStatusForStep,
  type OrderStatus,
  type OrderStep,
  type OrderType,
} from "./order.types";

type OrderRow = {
  uid: string;
  key: string;
  fk_site: string;
  title: string;
  type: string;
  external: boolean;
  status: string;
  fk_asset: string;
  asset_key: string;
  fk_cost_center: string;
  cost_center_key: string;
  cost_center_name: string;
  fk_employee: string | null;
  employee_key: string | null;
  employee_first_name: string | null;
  employee_last_name: string | null;
  fk_department: string | null;
  department_key: string | null;
  department_name: string | null;
  fk_supplier: string | null;
  supplier_key: string | null;
  supplier_name: string | null;
  planned_start: Date;
  planned_duration_hours: string | number;
  planned_end: Date;
};

export type OrderPublic = {
  uid: string;
  key: string;
  title: string;
  type: OrderType;
  external: boolean;
  status: OrderStatus;
  assetKey: string;
  costCenterKey: string;
  costCenterName: string;
  employeeKey: string | null;
  employeeName: string | null;
  departmentKey: string | null;
  departmentName: string | null;
  supplierKey: string | null;
  supplierName: string | null;
  plannedStart: string;
  plannedDurationHours: number;
  plannedEnd: string;
  allowedSteps: OrderStep[];
};

const ORDER_SELECT = `
  o.uid,
  o.key,
  o.fk_site,
  o.title,
  o.type,
  o.external,
  o.status,
  o.fk_asset,
  a.key AS asset_key,
  o.fk_cost_center,
  cc.key AS cost_center_key,
  cc.name AS cost_center_name,
  o.fk_employee,
  e.key AS employee_key,
  e.first_name AS employee_first_name,
  e.last_name AS employee_last_name,
  o.fk_department,
  d.key AS department_key,
  d.name AS department_name,
  o.fk_supplier,
  s.key AS supplier_key,
  s.name AS supplier_name,
  o.planned_start,
  (EXTRACT(EPOCH FROM o.planned_duration) / 3600.0) AS planned_duration_hours,
  (o.planned_start + o.planned_duration) AS planned_end
`;

const ORDER_FROM = `
  FROM orders o
  INNER JOIN assets a ON a.uid = o.fk_asset
  INNER JOIN cost_centers cc ON cc.uid = o.fk_cost_center
  LEFT JOIN employees e ON e.uid = o.fk_employee
  LEFT JOIN departments d ON d.uid = o.fk_department
  LEFT JOIN suppliers s ON s.uid = o.fk_supplier
`;

const ORDER_JOINS_AFTER = `
  INNER JOIN assets a ON a.uid = __alias__.fk_asset
  INNER JOIN cost_centers cc ON cc.uid = __alias__.fk_cost_center
  LEFT JOIN employees e ON e.uid = __alias__.fk_employee
  LEFT JOIN departments d ON d.uid = __alias__.fk_department
  LEFT JOIN suppliers s ON s.uid = __alias__.fk_supplier
`;

function orderJoins(alias: string): string {
  return ORDER_JOINS_AFTER.replaceAll("__alias__", alias);
}

function emptyToNull(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function hoursToInterval(hours: number): string {
  return `${hours} hours`;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DbService,
    private readonly documents: DocumentsService,
  ) {}

  async listForSite(siteUid: string): Promise<OrderPublic[]> {
    const result = await this.db.query<OrderRow>(
      `SELECT ${ORDER_SELECT}
       ${ORDER_FROM}
       WHERE o.fk_site = $1
       ORDER BY o.planned_start DESC, o.key`,
      [siteUid],
    );
    return result.rows.map((row) => this.toPublic(row));
  }

  async getForSite(siteUid: string, key: string): Promise<OrderPublic> {
    const order = await this.findByKeyInSite(siteUid, key);
    if (!order) {
      throw new NotFoundException("Auftrag nicht gefunden");
    }
    return this.toPublic(order);
  }

  async createForSite(
    siteUid: string,
    dto: CreateOrderDto,
  ): Promise<OrderPublic> {
    const input = this.normalizeWriteInput(dto);

    return this.db.transaction(async (client) => {
      const refs = await this.resolveReferences(client, siteUid, input);
      const key = await this.allocateNextKey(client, refs.siteUid);

      const inserted = await client.query<OrderRow>(
        `WITH inserted AS (
           INSERT INTO orders (
             key, fk_site, title, type, external, status,
             fk_asset, fk_cost_center, fk_employee, fk_department, fk_supplier,
             planned_start, planned_duration
           )
           VALUES ($1, $2, $3, $4, $5, 'open', $6, $7, $8, $9, $10, $11, $12::interval)
           RETURNING *
         )
         SELECT ${ORDER_SELECT.replace(/\bo\./g, "inserted.")}
         FROM inserted
         ${orderJoins("inserted")}`,
        [
          key,
          refs.siteUid,
          input.title,
          input.type,
          input.external,
          refs.assetUid,
          refs.costCenterUid,
          refs.employeeUid,
          refs.departmentUid,
          refs.supplierUid,
          input.plannedStart.toISOString(),
          hoursToInterval(input.plannedDurationHours),
        ],
      );
      const order = inserted.rows[0];
      if (!order) {
        throw new Error("Auftrag konnte nicht angelegt werden");
      }
      return this.toPublic(order);
    });
  }

  async updateForSite(
    siteUid: string,
    currentKey: string,
    dto: UpdateOrderDto,
  ): Promise<OrderPublic> {
    const input = this.normalizeWriteInput(dto);

    return this.db.transaction(async (client) => {
      const existing = await this.findByKeyInSiteWithClient(
        client,
        siteUid,
        currentKey,
      );
      if (!existing) {
        throw new NotFoundException("Auftrag nicht gefunden");
      }

      const refs = await this.resolveReferences(client, siteUid, input);

      const updated = await client.query<OrderRow>(
        `WITH updated AS (
           UPDATE orders
           SET fk_site = $1,
               title = $2,
               type = $3,
               external = $4,
               fk_asset = $5,
               fk_cost_center = $6,
               fk_employee = $7,
               fk_department = $8,
               fk_supplier = $9,
               planned_start = $10,
               planned_duration = $11::interval,
               updated_at = NOW()
           WHERE uid = $12
           RETURNING *
         )
         SELECT ${ORDER_SELECT.replace(/\bo\./g, "updated.")}
         FROM updated
         ${orderJoins("updated")}`,
        [
          refs.siteUid,
          input.title,
          input.type,
          input.external,
          refs.assetUid,
          refs.costCenterUid,
          refs.employeeUid,
          refs.departmentUid,
          refs.supplierUid,
          input.plannedStart.toISOString(),
          hoursToInterval(input.plannedDurationHours),
          existing.uid,
        ],
      );
      const order = updated.rows[0];
      if (!order) {
        throw new NotFoundException("Auftrag nicht gefunden");
      }
      return this.toPublic(order);
    });
  }

  async applyStepForSite(
    siteUid: string,
    key: string,
    stepRaw: string,
  ): Promise<OrderPublic> {
    if (!isOrderStep(stepRaw)) {
      throw new BadRequestException("Ungültiger Prozessschritt");
    }
    const step = stepRaw;

    return this.db.transaction(async (client) => {
      const existing = await this.findByKeyInSiteWithClient(
        client,
        siteUid,
        key,
      );
      if (!existing) {
        throw new NotFoundException("Auftrag nicht gefunden");
      }
      if (!isOrderStatus(existing.status)) {
        throw new Error(`Ungültiger Status in der Datenbank: ${existing.status}`);
      }

      const next = nextStatusForStep(existing.status, step);
      if (!next) {
        throw new ConflictException(
          "Dieser Prozessschritt ist im aktuellen Status nicht erlaubt.",
        );
      }

      const updated = await client.query<OrderRow>(
        `WITH updated AS (
           UPDATE orders
           SET status = $1,
               updated_at = NOW()
           WHERE uid = $2
           RETURNING *
         )
         SELECT ${ORDER_SELECT.replace(/\bo\./g, "updated.")}
         FROM updated
         ${orderJoins("updated")}`,
        [next, existing.uid],
      );
      const order = updated.rows[0];
      if (!order) {
        throw new NotFoundException("Auftrag nicht gefunden");
      }
      return this.toPublic(order);
    });
  }

  async deleteForSite(siteUid: string, key: string): Promise<void> {
    const order = await this.findByKeyInSite(siteUid, key);
    if (!order) {
      throw new NotFoundException("Auftrag nicht gefunden");
    }

    await this.db.query(`DELETE FROM orders WHERE uid = $1`, [order.uid]);
    await this.documents.removeAllForOrder(siteUid, order.uid);
  }

  private normalizeWriteInput(dto: CreateOrderDto | UpdateOrderDto): {
    title: string;
    type: OrderType;
    external: boolean;
    assetKey: string;
    costCenterKey: string | null;
    employeeKey: string | null;
    departmentKey: string | null;
    supplierKey: string | null;
    plannedStart: Date;
    plannedDurationHours: number;
  } {
    if (!isOrderType(dto.type)) {
      throw new BadRequestException("Ungültige Auftragsart");
    }

    const assetKey = dto.assetKey.trim();
    if (assetKey.length === 0) {
      throw new BadRequestException("Asset ist Pflicht");
    }

    let plannedStart = new Date();
    if (dto.plannedStart !== null && dto.plannedStart !== undefined) {
      const trimmed = dto.plannedStart.trim();
      if (trimmed.length > 0) {
        const parsed = new Date(trimmed);
        if (Number.isNaN(parsed.getTime())) {
          throw new BadRequestException("Ungültiges Startdatum");
        }
        plannedStart = parsed;
      }
    }

    let plannedDurationHours = 24;
    if (
      dto.plannedDurationHours !== null &&
      dto.plannedDurationHours !== undefined
    ) {
      if (
        !Number.isFinite(dto.plannedDurationHours) ||
        dto.plannedDurationHours <= 0
      ) {
        throw new BadRequestException("Plandauer muss größer als 0 sein");
      }
      plannedDurationHours = dto.plannedDurationHours;
    }

    const external = Boolean(dto.external);
    const supplierKey = external ? emptyToNull(dto.supplierKey) : null;

    return {
      title: dto.title.trim(),
      type: dto.type,
      external,
      assetKey,
      costCenterKey: emptyToNull(dto.costCenterKey),
      employeeKey: emptyToNull(dto.employeeKey),
      departmentKey: emptyToNull(dto.departmentKey),
      supplierKey,
      plannedStart,
      plannedDurationHours,
    };
  }

  /** Preview next key without allocating (`100000` …). */
  async peekNextKeyForSite(siteUid: string): Promise<{ key: string }> {
    const existing = await this.db.query<{ next_value: string }>(
      `SELECT next_value::text AS next_value
       FROM order_number_counters
       WHERE fk_site = $1`,
      [siteUid],
    );
    const raw = existing.rows[0]?.next_value;
    const next = raw ? Number(raw) : ORDER_KEY_START;
    return { key: formatOrderKey(next) };
  }

  /** Allocates the next per-site order key (`100000` …). */
  private async allocateNextKey(
    client: DbClient,
    siteUid: string,
  ): Promise<string> {
    await client.query(
      `INSERT INTO order_number_counters (fk_site, next_value)
       VALUES ($1, $2)
       ON CONFLICT (fk_site) DO NOTHING`,
      [siteUid, ORDER_KEY_START],
    );

    const result = await client.query<{ next_value: string }>(
      `UPDATE order_number_counters
       SET next_value = next_value + 1
       WHERE fk_site = $1
       RETURNING next_value - 1 AS next_value`,
      [siteUid],
    );
    const value = result.rows[0]?.next_value;
    if (!value) {
      throw new Error("Auftragsnummer konnte nicht vergeben werden");
    }

    return formatOrderKey(Number(value));
  }

  private async resolveReferences(
    client: DbClient,
    callerSiteUid: string,
    input: {
      assetKey: string;
      costCenterKey: string | null;
      employeeKey: string | null;
      departmentKey: string | null;
      supplierKey: string | null;
      external: boolean;
    },
  ): Promise<{
    siteUid: string;
    assetUid: string;
    costCenterUid: string;
    employeeUid: string | null;
    departmentUid: string | null;
    supplierUid: string | null;
  }> {
    const asset = await client.query<{
      uid: string;
      fk_site: string;
      fk_cost_center: string;
    }>(
      `SELECT uid, fk_site, fk_cost_center
       FROM assets
       WHERE fk_site = $1 AND key = $2`,
      [callerSiteUid, input.assetKey],
    );
    const assetRow = asset.rows[0];
    if (!assetRow) {
      throw new BadRequestException("Asset nicht gefunden");
    }

    let costCenterUid: string;
    if (input.costCenterKey) {
      const costCenter = await client.query<{ uid: string }>(
        `SELECT uid FROM cost_centers WHERE fk_site = $1 AND key = $2`,
        [callerSiteUid, input.costCenterKey],
      );
      if (!costCenter.rows[0]) {
        throw new BadRequestException("Kostenstelle nicht gefunden");
      }
      costCenterUid = costCenter.rows[0].uid;
    } else {
      costCenterUid = assetRow.fk_cost_center;
    }

    let employeeUid: string | null = null;
    if (input.employeeKey) {
      const employee = await client.query<{ uid: string }>(
        `SELECT uid FROM employees WHERE fk_site = $1 AND key = $2`,
        [callerSiteUid, input.employeeKey],
      );
      if (!employee.rows[0]) {
        throw new BadRequestException("Mitarbeiter nicht gefunden");
      }
      employeeUid = employee.rows[0].uid;
    }

    let departmentUid: string | null = null;
    if (input.departmentKey) {
      const department = await client.query<{ uid: string }>(
        `SELECT uid FROM departments WHERE fk_site = $1 AND key = $2`,
        [callerSiteUid, input.departmentKey],
      );
      if (!department.rows[0]) {
        throw new BadRequestException("Abteilung nicht gefunden");
      }
      departmentUid = department.rows[0].uid;
    }

    let supplierUid: string | null = null;
    if (input.external && input.supplierKey) {
      const supplier = await client.query<{ uid: string }>(
        `SELECT uid FROM suppliers WHERE fk_site = $1 AND key = $2`,
        [callerSiteUid, input.supplierKey],
      );
      if (!supplier.rows[0]) {
        throw new BadRequestException("Lieferant nicht gefunden");
      }
      supplierUid = supplier.rows[0].uid;
    }

    return {
      siteUid: assetRow.fk_site,
      assetUid: assetRow.uid,
      costCenterUid,
      employeeUid,
      departmentUid,
      supplierUid,
    };
  }

  private toPublic(order: OrderRow): OrderPublic {
    if (!isOrderType(order.type)) {
      throw new Error(`Ungültige Auftragsart in der Datenbank: ${order.type}`);
    }
    if (!isOrderStatus(order.status)) {
      throw new Error(`Ungültiger Status in der Datenbank: ${order.status}`);
    }

    const employeeName =
      order.employee_first_name && order.employee_last_name
        ? `${order.employee_first_name} ${order.employee_last_name}`
        : null;

    return {
      uid: order.uid,
      key: order.key,
      title: order.title,
      type: order.type,
      external: order.external,
      status: order.status,
      assetKey: order.asset_key,
      costCenterKey: order.cost_center_key,
      costCenterName: order.cost_center_name,
      employeeKey: order.employee_key,
      employeeName,
      departmentKey: order.department_key,
      departmentName: order.department_name,
      supplierKey: order.supplier_key,
      supplierName: order.supplier_name,
      plannedStart: new Date(order.planned_start).toISOString(),
      plannedDurationHours: Number(order.planned_duration_hours),
      plannedEnd: new Date(order.planned_end).toISOString(),
      allowedSteps: allowedStepsForStatus(order.status),
    };
  }

  private async findByKeyInSite(
    siteUid: string,
    key: string,
  ): Promise<OrderRow | null> {
    return this.findByKeyInSiteWithClient(this.db, siteUid, key);
  }

  private async findByKeyInSiteWithClient(
    client: DbClient,
    siteUid: string,
    key: string,
  ): Promise<OrderRow | null> {
    const result = await client.query<OrderRow>(
      `SELECT ${ORDER_SELECT}
       ${ORDER_FROM}
       WHERE o.fk_site = $1 AND o.key = $2`,
      [siteUid, key],
    );
    return result.rows[0] ?? null;
  }

}

const ORDER_KEY_START = 100000;

function formatOrderKey(sequence: number): string {
  return String(sequence).padStart(6, "0");
}
