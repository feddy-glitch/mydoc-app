"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Badge, Button, Card, ErrorBox, Input, Select, Spinner } from "@/components/ui";
import { api, patch, post } from "@/lib/api";

export default function DoctorsPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["admin-doctors"], queryFn: () => api<any[]>("/admin/doctors") });
  const specs = useQuery({ queryKey: ["specs"], queryFn: () => api<any[]>("/admin/specialties") });
  const clinics = useQuery({ queryKey: ["admin-clinics"], queryFn: () => api<any[]>("/admin/clinics") });
  const branches = clinics.data?.flatMap((c) => c.branches.map((b: any) => ({ ...b, clinic: c.name }))) ?? [];
  const [f, setF] = useState({ fullName: "", specialtyId: "s1", experienceYears: 5, category: "Первая категория", price: 9000, branchId: "" });
  const inv = () => qc.invalidateQueries({ queryKey: ["admin-doctors"] });
  const create = useMutation({ mutationFn: () => post("/admin/doctors", { ...f, branchIds: [f.branchId] }), onSuccess: () => { inv(); setF({ ...f, fullName: "" }); } });
  const toggle = useMutation({ mutationFn: (d: any) => patch(`/admin/doctors/${d.id}`, { isActive: !d.isActive }), onSuccess: inv });
  return (
    <>
      <PageTitle>Специалисты</PageTitle>
      <Card className="mb-4" title="Добавить специалиста">
        <div className="grid gap-2 md:grid-cols-6">
          <div className="md:col-span-2"><Input label="ФИО" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></div>
          <Select label="Специальность" value={f.specialtyId} onChange={(e) => setF({ ...f, specialtyId: e.target.value })}>{specs.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <Select label="Филиал" value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}><option value="">—</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.clinic} · {b.name}</option>)}</Select>
          <Input label="Стоимость, ₸" type="number" value={f.price} onChange={(e) => setF({ ...f, price: +e.target.value })} />
          <div className="flex items-end"><Button onClick={() => create.mutate()} disabled={!f.fullName || !f.branchId}>Добавить</Button></div>
        </div>
        <ErrorBox error={create.error} />
        <p className="mt-2 text-xs text-muted">После добавления задайте расписание в разделе «Расписания» — тогда появятся свободные слоты для записи.</p>
      </Card>
      {list.isLoading ? <Spinner /> : (
        <Card>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">ФИО</th><th>Специальность</th><th>Филиалы</th><th>Учётная запись</th><th>Статус</th><th /></tr></thead>
            <tbody>
              {list.data?.map((d) => (
                <tr key={d.id} className="border-t border-border">
                  <td className="py-2 font-semibold">{d.fullName}<div className="text-xs font-normal text-muted">{d.category} · {d.experienceYears} лет · {d.price} ₸</div></td>
                  <td>{d.specialty.name}</td>
                  <td>{d.branches.map((b: any) => b.branch.name).join(", ")}</td>
                  <td>{d.user ? <Badge className={d.user.mfaEnabled ? "bg-emerald-100 text-emerald-900" : ""}>{d.user.phone}{d.user.mfaEnabled ? " · MFA" : ""}</Badge> : <span className="text-muted">нет</span>}</td>
                  <td>{d.isActive ? "Ведёт приём" : "Отключён"}</td>
                  <td><Button size="sm" variant="outline" onClick={() => toggle.mutate(d)}>{d.isActive ? "Отключить" : "Включить"}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
