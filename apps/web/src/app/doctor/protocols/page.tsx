"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Card, Input, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

export default function ProtocolsPage() {
  const [q, setQ] = useState("");
  const list = useQuery({ queryKey: ["protocols", q], queryFn: () => api<any[]>(`/catalog/protocols?q=${encodeURIComponent(q)}`) });
  return (
    <>
      <PageTitle>Клинические протоколы</PageTitle>
      <div className="mb-4 max-w-md"><Input placeholder="Название или код МКБ-10" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск протокола" /></div>
      <p className="mb-3 text-xs text-muted">Демонстрационные протоколы, упрощённые по мотивам клинических протоколов МЗ РК. Не являются медицинской рекомендацией.</p>
      {list.isLoading ? <Spinner /> : (
        <div className="grid gap-3 lg:grid-cols-2">
          {list.data?.map((p) => (
            <Card key={p.id} title={`${p.title} · ${p.icd.join(", ")}`}>
              <p className="text-sm text-muted">{p.data.summary}</p>
              <div className="mt-2 grid gap-3 text-sm md:grid-cols-2">
                <div><b>Критерии</b><ul className="list-disc pl-5">{p.data.criteria.map((c: string) => <li key={c}>{c}</li>)}</ul></div>
                <div><b>Обследования</b><ul className="list-disc pl-5">{p.data.exams.map((c: string) => <li key={c}>{c}</li>)}</ul></div>
              </div>
              <div className="mt-2 text-sm"><b>Лечение:</b> {p.data.treatment.map((t: any) => `${t.drug} ${t.dosage}`).join("; ")}</div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
