"use client";
import { useQuery } from "@tanstack/react-query";
import { Activity, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth, type AuthUser } from "@/components/providers";
import { Button, Card, ErrorBox, Input } from "@/components/ui";
import { api, post } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";

type LoginRes = { accessToken: string; user: AuthUser } | { mfaRequired: true; challengeId: string; demoCode?: string };
const home = (r: string) => (r === "DOCTOR" ? "/doctor" : r === "ADMIN" ? "/admin" : r === "REGISTRAR" ? "/registry" : "/login");

function LoginInner() {
  const { user, setSession } = useAuth();
  const router = useRouter();
  const [phone, setPhone] = useState("+77019990011");
  const [password, setPassword] = useState("demo1234");
  const [mfa, setMfa] = useState<{ challengeId: string; demoCode?: string } | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const demo = useQuery({ queryKey: ["demo-accounts"], queryFn: () => api<{ phone: string; fullName: string; role: string }[]>("/auth/demo-accounts") });

  useEffect(() => {
    setReason(new URLSearchParams(window.location.search).get("reason"));
  }, []);
  useEffect(() => {
    if (user) router.replace(home(user.role));
  }, [user, router]);

  const done = (r: { accessToken: string; user: AuthUser }) => {
    if (!["DOCTOR", "ADMIN", "REGISTRAR"].includes(r.user.role)) {
      setErr(new Error("Web-панель предназначена для персонала. Пациенты пользуются мобильным приложением."));
      return;
    }
    setSession(r.accessToken, r.user);
    router.replace(home(r.user.role));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (mfa) {
        done(await post("/auth/mfa/verify", { challengeId: mfa.challengeId, code }));
      } else {
        const r = await post<LoginRes>("/auth/login", { phone, password });
        if ("mfaRequired" in r) setMfa(r);
        else done(r);
      }
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-8 p-6 md:grid-cols-2">
      <div>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-doctor text-white"><Activity /></div>
          <div>
            <h1 className="text-3xl font-extrabold">MyDoc</h1>
            <p className="text-muted">Панель врача, регистратуры и администратора</p>
          </div>
        </div>
        <p className="mb-4 text-sm text-muted">Одна медицинская система — единые данные — разные интерфейсы. Пациенты пользуются мобильным приложением, медицинский персонал — этой панелью в браузере.</p>
        <Card title="Демо-учётные записи (пароль demo1234)">
          <ul className="space-y-1 text-sm">
            {demo.data?.filter((d) => ["DOCTOR", "ADMIN", "REGISTRAR"].includes(d.role)).map((d) => (
              <li key={d.phone}>
                <button className="w-full rounded-md px-2 py-1 text-left hover:bg-background" onClick={() => { setPhone(d.phone); setPassword("demo1234"); setMfa(null); }}>
                  <span className="font-semibold">{ROLE_LABEL[d.role]}</span> · {d.fullName} · <span className="text-muted">{d.phone}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <h2 className="text-xl font-bold">{mfa ? "Подтверждение входа" : "Вход для сотрудников"}</h2>
          {reason ? <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">{reason}</p> : null}
          {!mfa ? (
            <>
              <Input label="Телефон" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="username" required />
              <Input label="Пароль" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm"><ShieldCheck size={18} className="text-doctor" /> Для медицинского персонала включена двухфакторная аутентификация.</p>
              {mfa.demoCode ? <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Demo Mode: код из SMS — <b>{mfa.demoCode}</b></p> : null}
              <Input label="Код из SMS" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoFocus required />
            </>
          )}
          <ErrorBox error={err} />
          <Button type="submit" variant="success" className="w-full" disabled={busy}>{busy ? "Проверяем…" : mfa ? "Подтвердить" : "Войти"}</Button>
          {mfa ? <Button type="button" variant="ghost" className="w-full" onClick={() => setMfa(null)}>Назад</Button> : null}
        </form>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
