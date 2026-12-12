"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Button, Card, ErrorBox, Input, Spinner } from "@/components/ui";
import { api, del, patch, post } from "@/lib/api";

function BranchEditor({ b, onClose }: { b: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: b.name, address: b.address, phone: b.phone, workHours: b.workHours });
  const m = useMutation({
    mutationFn: () => patch(`/admin/branches/${b.id}`, { ...f, version: b.version }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-clinics"] }); onClose(); },
  });
  return (
    <div className="mt-2 grid gap-2 rounded-lg bg-background p-3 md:grid-cols-2">
      {(Object.keys(f) as (keyof typeof f)[]).map((k) => (
        <Input key={k} label={{ name: "Название", address: "Адрес", phone: "Телефон", workHours: "Часы работы" }[k]} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      ))}
      <div className="flex gap-2 md:col-span-2">
        <Button onClick={() => m.mutate()} disabled={m.isPending}>Сохранить (версия {b.version})</Button>
        <Button variant="ghost" onClick={onClose}>Отмена</Button>
      </div>
      <div className="md:col-span-2"><ErrorBox error={m.error} /></div>
    </div>
  );
}

function Rooms({ b }: { b: any }) {
  const qc = useQueryClient();
  const [num, setNum] = useState("");
  const inv = () => qc.invalidateQueries({ queryKey: ["admin-clinics"] });
  const add = useMutation({ mutationFn: () => post("/admin/rooms", { branchId: b.id, number: num, floor: 1, purpose: "Консультативный" }), onSuccess: () => { setNum(""); inv(); } });
  const rm = useMutation({ mutationFn: (id: string) => del(`/admin/rooms/${id}`), onSuccess: inv });
  return (
    <div className="mt-2 text-sm">
      <span className="font-semibold">Кабинеты: </span>
      {b.rooms.map((r: any) => (
        <span key={r.id} className="mr-2 inline-flex items-center gap-1 rounded bg-background px-2 py-0.5">
          {r.number} <button aria-label={`Удалить кабинет ${r.number}`} onClick={() => rm.mutate(r.id)} className="text-muted">×</button>
        </span>
      ))}
      <input value={num} onChange={(e) => setNum(e.target.value)} placeholder="№" className="w-16 rounded border border-border bg-card px-2 py-0.5" aria-label="Номер кабинета" />
      <Button size="sm" variant="ghost" onClick={() => num && add.mutate()}>+ кабинет</Button>
      <ErrorBox error={rm.error ?? add.error} />
    </div>
  );
}

export default function ClinicsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-clinics"], queryFn: () => api<any[]>("/admin/clinics") });
  const [edit, setEdit] = useState<string | null>(null);
  const [nb, setNb] = useState<{ clinicId: string; name: string; address: string } | null>(null);
  const create = useMutation({
    mutationFn: () => post("/admin/branches", { ...nb, phone: "+7 700 000 00 00", workHours: "Пн–Пт 08:00–18:00" }),
    onSuccess: () => { setNb(null); qc.invalidateQueries({ queryKey: ["admin-clinics"] }); },
  });
  return (
    <>
      <PageTitle>Клиники и филиалы</PageTitle>
      <p className="-mt-3 mb-4 text-sm text-muted">Изменения филиалов сразу видны во всех интерфейсах (событие <code>branch.updated</code>). Одновременное редактирование защищено контролем версий.</p>
      {q.isLoading ? <Spinner /> : q.data?.map((c) => (
        <Card key={c.id} className="mb-4" title={`${c.name} · ${c.city}`} action={<Button size="sm" variant="outline" onClick={() => setNb({ clinicId: c.id, name: "", address: "" })}>+ Филиал</Button>}>
          <p className="mb-2 text-sm text-muted">{c.description}</p>
          {nb && nb.clinicId === c.id ? (
            <div className="mb-3 grid gap-2 rounded-lg bg-background p-3 md:grid-cols-3">
              <Input label="Название" value={nb.name} onChange={(e) => setNb({ ...nb, name: e.target.value })} />
              <Input label="Адрес" value={nb.address} onChange={(e) => setNb({ ...nb, address: e.target.value })} />
              <div className="flex items-end gap-2"><Button onClick={() => create.mutate()}>Создать</Button><Button variant="ghost" onClick={() => setNb(null)}>Отмена</Button></div>
              <div className="md:col-span-3"><ErrorBox error={create.error} /></div>
            </div>
          ) : null}
          <ul className="space-y-2">
            {c.branches.map((b: any) => (
              <li key={b.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b>{b.name}</b> · {b.address} · {b.phone}
                    <div className="text-xs text-muted">{b.workHours} · версия {b.version}</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setEdit(edit === b.id ? null : b.id)}>Изменить</Button>
                </div>
                {edit === b.id ? <BranchEditor b={b} onClose={() => setEdit(null)} /> : null}
                <Rooms b={b} />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}
