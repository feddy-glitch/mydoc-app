"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Button, Card, ErrorBox, Input, Select, Spinner } from "@/components/ui";
import { api, patch, post } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";

export default function UsersPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-users"], queryFn: () => api<any[]>("/admin/users") });
  const inv = () => qc.invalidateQueries({ queryKey: ["admin-users"] });
  const m = useMutation({ mutationFn: ({ id, body }: any) => patch(`/admin/users/${id}`, body), onSuccess: inv });
  const [f, setF] = useState({ fullName: "", phone: "", role: "REGISTRAR" });
  const add = useMutation({ mutationFn: () => post("/admin/users", f), onSuccess: () => { inv(); setF({ ...f, fullName: "", phone: "" }); } });
  return (
    <>
      <PageTitle>Доступы сотрудников</PageTitle>
      <Card className="mb-4" title="Новый сотрудник">
        <div className="grid gap-2 md:grid-cols-4">
          <Input label="ФИО" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
          <Input label="Телефон" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <Select label="Роль" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="REGISTRAR">Регистратура</option><option value="ADMIN">Администратор</option>
          </Select>
          <div className="flex items-end"><Button onClick={() => add.mutate()} disabled={!f.fullName || !f.phone}>Создать (MFA включена)</Button></div>
        </div>
        <ErrorBox error={add.error} />
      </Card>
      <ErrorBox error={m.error} />
      {q.isLoading ? <Spinner /> : (
        <Card>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">Сотрудник</th><th>Роль</th><th>Телефон</th><th>MFA</th><th>Доступ</th></tr></thead>
            <tbody>
              {q.data?.map((u) => (
                <tr key={u.id} className="border-t border-border">
                  <td className="py-2 font-semibold">{u.fullName}</td>
                  <td>{ROLE_LABEL[u.role]}{u.clinicId ? ` · клиника ${u.clinicId}` : u.role === "ADMIN" ? " · вся сеть" : ""}</td>
                  <td>{u.phone}</td>
                  <td><Button size="sm" variant="outline" onClick={() => m.mutate({ id: u.id, body: { mfaEnabled: !u.mfaEnabled } })}>{u.mfaEnabled ? "Включена" : "Выключена"}</Button></td>
                  <td><Button size="sm" variant={u.isActive ? "outline" : "danger"} onClick={() => m.mutate({ id: u.id, body: { isActive: !u.isActive } })}>{u.isActive ? "Активен — заблокировать" : "Заблокирован — разблокировать"}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
