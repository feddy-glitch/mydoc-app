"use client";
import { useParams } from "next/navigation";
import { EhrTabs, PatientHeader, useEhr } from "@/components/ehr/ehr";
import { PageTitle } from "@/components/shell";
import { ErrorBox, Spinner } from "@/components/ui";

export default function PatientCard() {
  const { id } = useParams<{ id: string }>();
  const ehr = useEhr(id);
  return (
    <>
      <PageTitle>Электронная медицинская карта</PageTitle>
      <ErrorBox error={ehr.error} />
      {ehr.isLoading ? <Spinner /> : ehr.data ? (
        <div className="space-y-4">
          <PatientHeader p={ehr.data.patient} />
          <EhrTabs ehr={ehr.data} />
        </div>
      ) : null}
    </>
  );
}
