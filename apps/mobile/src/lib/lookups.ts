import { ApiError, authFetch, readApiError } from "./api";

export type KeyName = {
  uid: string;
  key: string;
  name: string;
};

export type ManagedEmployee = {
  uid: string;
  key: string;
  firstName: string;
  lastName: string;
};

async function listKeyName(path: string): Promise<KeyName[]> {
  const response = await authFetch(path);
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as KeyName[];
}

export async function listCostCenters(): Promise<KeyName[]> {
  return listKeyName("/api/cost-centers");
}

export async function listDepartments(): Promise<KeyName[]> {
  return listKeyName("/api/departments");
}

export async function listSuppliers(): Promise<KeyName[]> {
  return listKeyName("/api/suppliers");
}

export async function listEmployees(): Promise<ManagedEmployee[]> {
  const response = await authFetch("/api/employees");
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as ManagedEmployee[];
}

export function employeeLabel(employee: ManagedEmployee): string {
  return `${employee.key} — ${employee.firstName} ${employee.lastName}`.trim();
}

export function keyNameLabel(item: KeyName): string {
  return `${item.key} — ${item.name}`;
}

export { ApiError };
