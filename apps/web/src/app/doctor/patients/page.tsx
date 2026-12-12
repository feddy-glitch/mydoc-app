"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Badge, Card, Empty, Input, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { age } from "@/lib/format";

export default function PatientsPage() {
  const [q, setQ] = useState("");
  const list = useQuery({ queryKey: ["patients", q], queryFn: () => api<any[]>(`/doctor/patients?q=${encodeURIComponent(q)}`) });
  return (
    <>
      <PageTitle>Мои пациенты</PageTitle>
      <div className="mb-4 max-w-md"><Input placeholder="Поиск по ФИО или ИИН" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск пациента" /></div>
      <p className="mb-3 text-xs text-muted">Показаны только пациенты, с которыми у вас есть лечащие отношения (записи или приёмы). Каждый просмотр карты фиксируется в журнале.</p>
      {list.isLoading ? <Spinner /> : list.data?.length ? (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {list.data.map((p) => (
            <Link key={p.id} href={`/doctor/patients/${p.id}`}>
              <Card className="hover:ring-2 hover:ring-doctor">
                <div className="font-bold">{p.fullName}</div>
                <div className="text-sm text-muted">{p.gender === "F" ? "Ж" : "М"}, {age(p.birthDate)} лет · ИИН {p.iin}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.allergies.length ? <Badge className="bg-red-100 text-red-900">Аллергия</Badge> : null}
                  {p.chronic.map((c: string) => <Badge key={c}>{c}</Badge>)}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : <Card><Empty>Пациенты не найдены</Empty></Card>}
    </>
  );
}
