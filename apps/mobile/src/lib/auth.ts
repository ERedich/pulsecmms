import * as SecureStore from "expo-secure-store";
import { API_URL } from "./api";

export type SiteRef = {
  key: string;
  name: string;
  colorCode: string;
};

export type EmployeeRef = {
  key: string;
  firstName: string;
  lastName: string;
};

export type AuthUser = {
  key: string;
  loginName: string;
  firstName: string;
  lastName: string;
  email: string;
  primarySite: SiteRef;
  secondarySites: SiteRef[];
  employee: EmployeeRef | null;
};

export type LoginResponse = {
  accessToken: string;
  user: AuthUser;
};

const TOKEN_KEY = "pulse_access_token";
const USER_KEY = "pulse_auth_user";

type MemorySession = {
  accessToken: string;
  user: AuthUser;
};

let memorySession: MemorySession | null = null;

export function getAccessToken(): string | null {
  return memorySession?.accessToken ?? null;
}

export function getStoredUser(): AuthUser | null {
  return memorySession?.user ?? null;
}

export async function hydrateSession(): Promise<AuthUser | null> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    const rawUser = await SecureStore.getItemAsync(USER_KEY);
    if (!token || !rawUser) {
      memorySession = null;
      return null;
    }
    const user = JSON.parse(rawUser) as AuthUser;
    memorySession = { accessToken: token, user };
    return user;
  } catch {
    memorySession = null;
    return null;
  }
}

export async function saveSession(
  response: LoginResponse,
  rememberMe: boolean,
): Promise<void> {
  await clearSession();
  memorySession = {
    accessToken: response.accessToken,
    user: response.user,
  };
  if (rememberMe) {
    await SecureStore.setItemAsync(TOKEN_KEY, response.accessToken);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(response.user));
  }
}

export async function clearSession(): Promise<void> {
  memorySession = null;
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch {
    // ignore missing keys
  }
}

export async function loginRequest(input: {
  loginName: string;
  password: string;
  rememberMe: boolean;
}): Promise<LoginResponse> {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      loginName: input.loginName,
      password: input.password,
      rememberMe: input.rememberMe,
    }),
  });

  if (!response.ok) {
    throw new Error("Ungültige Anmeldedaten");
  }

  return (await response.json()) as LoginResponse;
}
