"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAuth } from "@/components/providers";
import { PageTitle } from "@/components/shell";
import { Badge, Button, Card, cn, Empty, ErrorBox, Select, Spinner, Tabs } from "@/components/ui";
import { api, post } from "@/lib/api";
import { addDays, age, APPT_STATUS, fmtDate, fmtTime, fmtWeekday, kzDayStart, kzToday } from "@/lib/format";

type View = "day" | "week" | "month";

function range(view: View, date: string) {
  if (view === "day") return { from: date, to: addDays(date, 1) };
  if (view === "week") {
    const wd = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7; // Пн = 0
    const start = addDays(date, -wd);
    return { from: start, to: addDays(start, 7) };
  }
  const start = `${date.slice(0, 7)}-01`;
  const next = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 1)).toISOString().slice(0, 10);
  return { from: start, to: next };
}

function Reschedule({ a, onDone }: { a: any; onDone: () => void }) {
  const [date, setDate] = useState(addDays(kzToday(), 1));
  const slots = useQuery({ queryKey: ["slots", a.doctorId, a.branchId, date], queryFn: () => api<any[]>(`/catalog/doctors/${a.doctorId}/slots?branchId=${a.branchId}&date=${date}`) });
  const m = useMutation({ mutationFn: (start: string) => post(`/appointments/${a.id}/reschedule`, { start, version: a.version }), onSuccess: onDone });
  return (
    <div className="mt-2 rounded-lg bg-background p-3">
      <div className="mb-2 flex items-center gap-2 text-sm">
        Новая дата: <input type="date" value={date} min={kzToday()} onChange={(e) => setDate(e.target.value)} className="rounded border border-border bg-card px-2 py-1" />
      </div>
      <div className="flex flex-wrap gap-1">
        {slots.data?.map((s) => (
          <Button key={s.start} size="sm" variant="outline" disabled={m.isPending} onClick={() => m.mutate(s.start)}>{fmtTime(s.start)}</Button>
        ))}
        {slots.data && !slots.data.length ? <span className="text-sm text-muted">Нет свободного времени</span> : null}
      </div>
      <ErrorBox error={m.error} />
    </div>
  );
}

function ApptRow({ a }: { a: any }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [resched, setResched] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["schedule"] });
  const act = useMutation({ mutationFn: (p: string) => post(`/appointments/${a.id}/${p}`, { version: a.version }), onSuccess: refresh });
  const st = APPT_STATUS[a.status];
  const open = ["CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "PENDING_CONFIRMATION"].includes(a.status);
  return (
    <li className={cn("rounded-xl border border-border bg-card p-3", a.status === "IN_PROGRESS" && "ring-2 ring-orange-400")}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-16 text-lg font-extrabold tabular-nums">{fmtTime(a.start)}</div>
        <div className="min-w-0 flex-1">
          <Link href={`/doctor/patients/${a.patient.id}`} className="font-bold hover:underline">{a.patient.fullName}</Link>
          <span className="text-sm text-muted"> · {a.patient.gender === "F" ? "Ж" : "М"}, {age(a.patient.birthDate)} лет · {a.branch.name}</span>
          <div className="text-sm">{a.reason ?? <span className="text-muted">Причина не указана</span>}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {a.patient.allergies?.length ? <Badge className="bg-red-100 text-red-900"><AlertTriangle size={12} className="mr-1" />Аллергия: {a.patient.allergies.join(", ")}</Badge> : null}
            {a.patient.chronic?.map((c: string) => <Badge key={c}>{c}</Badge>)}
          </div>
        </div>
        <Badge className={st.cls}>{st.label}{a.queueNumber ? ` · №${a.queueNumber}` : ""}</Badge>
        <div className="flex flex-wrap gap-2">
          {a.status === "PENDING_CONFIRMATION" ? <Button size="sm" variant="outline" onClick={() => act.mutate("confirm")}>Подтвердить</Button> : null}
          {open ? (
            <Button size="sm" variant="success" onClick={async () => { await act.mutateAsync("start"); router.push(`/doctor/visit/${a.id}`); }}>
              <Play size={14} /> {a.status === "IN_PROGRESS" ? "Продолжить приём" : "Начать приём"}
            </Button>
          ) : null}
          {a.status === "COMPLETED" ? <Link href={`/doctor/patients/${a.patient.id}`}><Button size="sm" variant="outline">Карта</Button></Link> : null}
          {["CONFIRMED", "PENDING_CONFIRMATION"].includes(a.status) ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => setResched((v) => !v)}>Перенести</Button>
              <Button size="sm" variant="ghost" onClick={() => act.mutate("no-show")}>Не явился</Button>
            </>
          ) : null}
        </div>
      </div>
      {resched ? <Reschedule a={a} onDone={() => { setResched(false); refresh(); }} /> : null}
      <ErrorBox error={act.error} />
    </li>
  );
}

export default function SchedulePage() {
  const { user } = useAuth();
  const [view, setView] = useState<View>("day");
  const [date, setDate] = useState(kzToday());
  const [branchId, setBranchId] = useState("");
  const { from, to } = range(view, date);
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api("/me/profile") });
  const q = useQuery({
    queryKey: ["schedule", from, to, branchId],
    queryFn: () => api<any[]>(`/appointments/schedule?from=${kzDayStart(from).toISOString()}&to=${kzDayStart(to).toISOString()}${branchId ? `&branchId=${branchId}` : ""}`),
  });
  const items = (q.data ?? []).filter((a) => a.status !== "CANCELLED");
  const byDay = useMemo(() => {
    const m: Record<string, any[]> = {};
    for (const a of items) {
      const d = new Date(new Date(a.start).getTime() + 5 * 3600e3).toISOString().slice(0, 10);
      (m[d] ??= []).push(a);
    }
    return m;
  }, [items]);
  const step = view === "day" ? 1 : view === "week" ? 7 : 30;
  const stats = {
    total: items.length,
    done: items.filter((a) => a.status === "COMPLETED").length,
    waiting: items.filter((a) => a.status === "CHECKED_IN").length,
  };

  return (
    <>
      <PageTitle
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={view} onChange={setView} options={[{ value: "day", label: "День" }, { value: "week", label: "Неделя" }, { value: "month", label: "Месяц" }]} />
            <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, -step))} aria-label="Назад"><ChevronLeft size={16} /></Button>
            <Button variant="outline" size="sm" onClick={() => setDate(kzToday())}>Сегодня</Button>
            <Button variant="outline" size="sm" onClick={() => setDate(addDays(date, step))} aria-label="Вперёд"><ChevronRight size={16} /></Button>
            <div className="w-48">
              <Select value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Филиал">
                <option value="">Все филиалы</option>
                {profile.data?.doctor?.branches.map((b: any) => <option key={b.branchId} value={b.branchId}>{b.branch.name}</option>)}
              </Select>
            </div>
          </div>
        }
      >
        {view === "day" ? `Расписание · ${fmtDate(kzDayStart(date).toISOString())}` : view === "week" ? `Неделя с ${fmtDate(kzDayStart(from).toISOString())}` : `Месяц · ${new Date(`${date}T12:00:00Z`).toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}`}
      </PageTitle>
      <p className="-mt-3 mb-4 text-sm text-muted">{user?.fullName} · {profile.data?.doctor?.specialty?.name} · приёмов: {stats.total}, завершено: {stats.done}, в очереди: {stats.waiting}</p>
      <ErrorBox error={q.error} />
      {q.isLoading ? <Spinner /> : view === "day" ? (
        items.length ? <ul className="space-y-2">{items.map((a) => <ApptRow key={a.id} a={a} />)}</ul> : <Card><Empty>На этот день записей нет</Empty></Card>
      ) : view === "week" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => (
            <Card key={d} title={<button onClick={() => { setDate(d); setView("day"); }} className="hover:underline">{fmtWeekday(kzDayStart(d).toISOString())}</button>}>
              {byDay[d]?.length ? (
                <ul className="space-y-1 text-sm">
                  {byDay[d].map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2">
                      <span><b className="tabular-nums">{fmtTime(a.start)}</b> {a.patient.fullName.split(" ").slice(0, 2).join(" ")}</span>
                      <Badge className={APPT_STATUS[a.status].cls}>{APPT_STATUS[a.status].label}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Нет записей</p>}
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((w) => <div key={w} className="font-bold text-muted">{w}</div>)}
          {Array.from({ length: (new Date(`${from}T12:00:00Z`).getUTCDay() + 6) % 7 }).map((_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: Math.round((kzDayStart(to).getTime() - kzDayStart(from).getTime()) / 864e5) }, (_, i) => addDays(from, i)).map((d) => (
            <button key={d} onClick={() => { setDate(d); setView("day"); }} className={cn("min-h-16 rounded-lg border border-border bg-card p-1 hover:ring-2 hover:ring-doctor", d === kzToday() && "ring-2 ring-primary")}>
              <div className="font-semibold">{+d.slice(8)}</div>
              {byDay[d]?.length ? <div className="text-xs text-doctor font-bold">{byDay[d].length} приём.</div> : null}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
