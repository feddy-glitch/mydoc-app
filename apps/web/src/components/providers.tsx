"use client";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { API_URL, api, post, setUnauthorizedHandler, tokenStore } from "@/lib/api";

export interface AuthUser {
  id: string;
  role: "PATIENT" | "RELATIVE" | "DOCTOR" | "REGISTRAR" | "ADMIN";
  fullName: string;
  doctorId?: string | null;
  patientId?: string | null;
  clinicId?: string | null;
}

interface AuthCtx {
  user: AuthUser | null;
  ready: boolean;
  setSession: (token: string, user: AuthUser) => void;
  logout: (reason?: string) => void;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

type SyncState = "online" | "offline" | "connecting";
const SyncCtx = createContext<{ state: SyncState; lastSync: Date | null; lastEvent: string | null }>({ state: "connecting", lastSync: null, lastEvent: null });
export const useSync = () => useContext(SyncCtx);

const IDLE_MS = 15 * 60 * 1000; // автоматическое завершение неактивной сессии

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const qc = useQueryClient();

  const logout = useCallback(
    (reason?: string) => {
      tokenStore.clear();
      setUser(null);
      qc.clear(); // медицинские данные не остаются в памяти после выхода
      router.replace(reason ? `/login?reason=${encodeURIComponent(reason)}` : "/login");
    },
    [qc, router],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => logout("Сессия истекла"));
    if (!tokenStore.get()) return setReady(true);
    api<AuthUser>("/auth/me")
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true));
  }, [logout]);

  // Выход по неактивности + продление токена при активности
  useEffect(() => {
    if (!user) return;
    let last = Date.now();
    const touch = () => (last = Date.now());
    const evs = ["mousemove", "keydown", "click", "scroll"];
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const t = setInterval(async () => {
      if (Date.now() - last > IDLE_MS) return logout("Сеанс завершён из-за неактивности");
      try {
        const r = await post<{ accessToken: string }>("/auth/refresh");
        tokenStore.set(r.accessToken);
      } catch {}
    }, 10 * 60 * 1000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, touch));
      clearInterval(t);
    };
  }, [user, logout]);

  const setSession = useCallback((token: string, u: AuthUser) => {
    tokenStore.set(token);
    setUser(u);
  }, []);

  return <Ctx.Provider value={{ user, ready, setSession, logout }}>{children}</Ctx.Provider>;
}

/** SSE-подписка: событие → инвалидация кэша → перезапрос через REST с проверкой прав */
function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [state, setState] = useState<SyncState>("connecting");
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [lastEvent, setLastEvent] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!user) return;
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let poll: ReturnType<typeof setInterval>;
    let attempt = 0;

    const handle = (type: string) => {
      setLastEvent(type);
      setLastSync(new Date());
      const map: Record<string, string[][]> = {
        "appointment.created": [["schedule"], ["appointments"], ["admin-appointments"]],
        "appointment.updated": [["schedule"], ["appointments"], ["admin-appointments"], ["ehr"]],
        "slots.changed": [["rules"], ["schedule"]],
        "visit.signed": [["ehr"], ["visit"]],
        "lab.ready": [["ehr"], ["lab"], ["lab-queue"]],
        "prescription.created": [["ehr"]],
        "branch.updated": [["clinics"], ["admin-clinics"]],
        "integration.updated": [["integration"], ["overview"]],
      };
      (map[type] ?? [[type]]).forEach((k) => qc.invalidateQueries({ queryKey: k }));
    };

    const connect = () => {
      setState("connecting");
      es = new EventSource(`${API_URL}/sync/events?access_token=${tokenStore.get()}`);
      es.onopen = () => {
        attempt = 0;
        setState("online");
        setLastSync(new Date());
        qc.invalidateQueries(); // после восстановления — догружаем пропущенное
      };
      es.addEventListener("sync", (e) => {
        const ev = JSON.parse((e as MessageEvent).data);
        seq.current = Math.max(seq.current, ev.seq);
        handle(ev.type);
      });
      es.onerror = () => {
        es?.close();
        setState(navigator.onLine ? "connecting" : "offline");
        // Автоматическое переподключение с нарастающей задержкой
        retry = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 30000));
      };
    };
    connect();
    // Резервный механизм: периодический опрос изменений
    poll = setInterval(async () => {
      try {
        const r = await api<{ events: { seq: number; type: string }[]; lastSeq: number }>(`/sync/changes?since=${seq.current}`);
        r.events.forEach((e) => handle(e.type));
        seq.current = r.lastSeq;
        setLastSync(new Date());
      } catch {
        setState("offline");
      }
    }, 60000);
    const off = () => setState("offline");
    window.addEventListener("offline", off);
    return () => {
      es?.close();
      clearTimeout(retry);
      clearInterval(poll);
      window.removeEventListener("offline", off);
    };
  }, [user, qc]);

  return <SyncCtx.Provider value={{ state, lastSync, lastEvent }}>{children}</SyncCtx.Provider>;
}

export function Providers({ children }: { children: ReactNode }) {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 2, refetchOnWindowFocus: true } } }));
  useEffect(() => {
    if (localStorage.getItem("mydoc.theme") === "dark") document.documentElement.classList.add("dark");
  }, []);
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <SyncProvider>{children}</SyncProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
