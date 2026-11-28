import { getAccessToken } from "./auth";

export type ManagedDepartment = {
  uid: string;
  key: string;
  name: string;
};

export type DepartmentWriteInput = {
  key: string;
  name: string;
};

export class DepartmentsApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "DepartmentsApiError";
  }
}

async function authFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    throw new DepartmentsApiError("Nicht angemeldet", 401);
  }

  return fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
}

async function readError(response: Response): Promise<DepartmentsApiError> {
  let message = "Anfrage fehlgeschlagen";
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) {
      message = body.message.join(", ");
    } else if (typeof body.message === "string" && body.message.length > 0) {
      message = body.message;
    }
  } catch {
    // keep default message
  }
  return new DepartmentsApiError(message, response.status);
}

export async function listDepartments(): Promise<ManagedDepartment[]> {
  const response = await authFetch("/api/departments");
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedDepartment[];
}

export async function getDepartment(key: string): Promise<ManagedDepartment> {
  const response = await authFetch(
    `/api/departments/${encodeURIComponent(key)}`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedDepartment;
}

export async function createDepartment(
  input: DepartmentWriteInput,
): Promise<ManagedDepartment> {
  const response = await authFetch("/api/departments", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedDepartment;
}

export async function updateDepartment(
  currentKey: string,
  input: DepartmentWriteInput,
): Promise<ManagedDepartment> {
  const response = await authFetch(
    `/api/departments/${encodeURIComponent(currentKey)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedDepartment;
}

export async function deleteDepartment(key: string): Promise<void> {
  const response = await authFetch(
    `/api/departments/${encodeURIComponent(key)}`,
    {
      method: "DELETE",
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
}
