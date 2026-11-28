import { getAccessToken } from "./auth";

export type ManagedSupplier = {
  uid: string;
  key: string;
  name: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
};

export type SupplierWriteInput = {
  key: string;
  name: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
};

export class SuppliersApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SuppliersApiError";
  }
}

async function authFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = getAccessToken();
  if (!token) {
    throw new SuppliersApiError("Nicht angemeldet", 401);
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

async function readError(response: Response): Promise<SuppliersApiError> {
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
  return new SuppliersApiError(message, response.status);
}

export async function listSuppliers(): Promise<ManagedSupplier[]> {
  const response = await authFetch("/api/suppliers");
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedSupplier[];
}

export async function getSupplier(key: string): Promise<ManagedSupplier> {
  const response = await authFetch(
    `/api/suppliers/${encodeURIComponent(key)}`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedSupplier;
}

export async function createSupplier(
  input: SupplierWriteInput,
): Promise<ManagedSupplier> {
  const response = await authFetch("/api/suppliers", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedSupplier;
}

export async function updateSupplier(
  currentKey: string,
  input: SupplierWriteInput,
): Promise<ManagedSupplier> {
  const response = await authFetch(
    `/api/suppliers/${encodeURIComponent(currentKey)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ManagedSupplier;
}

export async function deleteSupplier(key: string): Promise<void> {
  const response = await authFetch(
    `/api/suppliers/${encodeURIComponent(key)}`,
    {
      method: "DELETE",
    },
  );
  if (!response.ok) {
    throw await readError(response);
  }
}
