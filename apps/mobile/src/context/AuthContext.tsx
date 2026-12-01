import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { setUnauthorizedHandler } from "../lib/api";
import {
  clearSession,
  getStoredUser,
  hydrateSession,
  loginRequest,
  saveSession,
  type AuthUser,
} from "../lib/auth";

type AuthContextValue = {
  ready: boolean;
  user: AuthUser | null;
  login: (input: {
    loginName: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const logout = useCallback(async () => {
    await clearSession();
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const hydrated = await hydrateSession();
      if (!cancelled) {
        setUser(hydrated);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(
    async (input: {
      loginName: string;
      password: string;
      rememberMe: boolean;
    }) => {
      const result = await loginRequest(input);
      await saveSession(result, input.rememberMe);
      setUser(getStoredUser());
    },
    [],
  );

  const value = useMemo(
    () => ({ ready, user, login, logout }),
    [ready, user, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth outside AuthProvider");
  }
  return ctx;
}
