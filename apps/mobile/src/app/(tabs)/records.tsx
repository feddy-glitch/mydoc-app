import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ClinicFilter } from '../../components/clinic';
import { Badge, Btn, CacheNote, Card, Empty, ErrorView, Loading, Row, Screen, Segmented, Txt } from '../../components/ui';
import { useApi, useApp } from '../../lib/app';
import { fmtDate } from '../../lib/format';

type Tab = 'labs' | 'exams' | 'docs' | 'rx' | 'visits';
const PAGE = 15;

export default function Records() {
  const { t, user, settings } = useApp();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'labs');
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => {
    if (params.tab) setTab(params.tab);
  }, [params.tab]);
  const q = useApi<any>(user?.patientId ? `/patients/${user.patientId}/ehr` : null, 'ehr');
  const [clinic, setClinic] = useState('');
  const branch = (id?: string | null) => q.data?.branches?.find((b: any) => b.id === id);
  const place = (id?: string | null) => (branch(id) ? `\n${branch(id).clinic.name}, ${branch(id).name}` : '');
  const inClinic = (id?: string | null) => !clinic || branch(id)?.clinic.id === clinic;
  const d = q.data && {
    ...q.data,
    labs: q.data.labs.filter((x: any) => inClinic(x.branchId)),
    visits: q.data.visits.filter((x: any) => inClinic(x.branchId)),
    documents: q.data.documents.filter((x: any) => inClinic(x.branchId)),
    prescriptions: q.data.prescriptions.filter((x: any) => inClinic(x.visit?.branchId)),
  };
  const L = settings.lang;
  const doctor = (id: string) => d?.doctors.find((x: any) => x.id === id);
  const statusLabel = (s: string) => (s === 'READY' ? t('ready') : s === 'IN_PROGRESS' ? t('inWork') : t('ordered'));
  const labRow = (l: any) => {
    const abn = (l.values ?? []).filter((v: any) => v.flag !== 'normal');
    return (
      <Row
        key={l.id}
        icon={l.category === 'lab' ? 'flask-outline' : 'pulse-outline'}
        tone={abn.length ? 'danger' : l.status === 'READY' ? 'success' : 'warning'}
        title={l.title}
        subtitle={`${fmtDate(l.date, L)}${abn.length ? ` · ${abn.map((v: any) => `${v.name} ${v.flag === 'high' ? '↑' : '↓'}`).join(', ')}` : ''}${place(l.branchId)}`}
        right={<Badge label={statusLabel(l.status)} tone={l.status === 'READY' ? (abn.length ? 'danger' : 'success') : 'warning'} />}
        onPress={() => router.push({ pathname: '/lab/[id]', params: { id: l.id } })}
      />
    );
  };

  let content: React.ReactNode = null;
  if (d) {
    const labs = d.labs.filter((l: any) => l.category === 'lab');
    const exams = d.labs.filter((l: any) => l.category !== 'lab');
    if (tab === 'labs') content = labs.length ? labs.slice(0, limit).map(labRow) : <Empty text="—" icon="flask-outline" />;
    if (tab === 'exams') content = exams.length ? exams.slice(0, limit).map(labRow) : <Empty text="—" icon="pulse-outline" />;
    if (tab === 'docs')
      content = (
        <>
          <Btn title={t('uploadDocument')} variant="outline" icon="cloud-upload-outline" onPress={() => router.push('/upload')} style={{ marginBottom: 10 }} />
          {d.documents.slice(0, limit).map((doc: any) => (
            <Row
              key={doc.id}
              icon={doc.type === 'external' ? 'attach-outline' : 'document-text-outline'}
              title={doc.title}
              subtitle={`${fmtDate(doc.date, L)} · ${doc.issuedBy} · ${doc.sizeKb >= 1024 ? `${(doc.sizeKb / 1024).toFixed(1)} МБ` : `${doc.sizeKb} КБ`}${place(doc.branchId)}`}
              onPress={() => router.push({ pathname: '/document/[id]', params: { id: doc.id } })}
            />
          ))}
        </>
      );
    if (tab === 'rx')
      content = d.prescriptions.length ? d.prescriptions.slice(0, limit).map((p: any) => (
        <Card key={p.id}>
          <Badge label={p.status === 'active' ? t('active') : t('finished')} tone={p.status === 'active' ? 'success' : 'neutral'} icon={p.status === 'active' ? 'checkmark-circle-outline' : 'checkmark-done-outline'} />
          <Txt size={18} weight="800" style={{ marginTop: 6 }}>{p.drug}</Txt>
          <Txt>{p.dosage} — {p.schedule}</Txt>
          <Txt muted size={14}>{fmtDate(p.startDate, L)} · {t('course')} {p.durationDays} {t('days')}{place(p.visit?.branchId)}</Txt>
          {p.note ? <Txt size={14} weight="600" style={{ marginTop: 4 }}>⚠ {p.note}</Txt> : null}
        </Card>
      )) : <Empty text="—" icon="medkit-outline" />;
    if (tab === 'visits')
      content = d.visits.length ? d.visits.slice(0, limit).map((v: any) => (
        <Row key={v.id} icon="medical-outline" title={`${v.diagnosisName}`} subtitle={`${fmtDate(v.date, L)} · ${doctor(v.doctorId)?.specialty?.name ?? ''} ${doctor(v.doctorId)?.fullName ?? ''}${place(v.branchId)}`} onPress={() => router.push({ pathname: '/visit/[id]', params: { id: v.id } })} />
      )) : <Empty text="—" icon="medical-outline" />;
  }
  const total = d ? ({ labs: d.labs.filter((l: any) => l.category === 'lab').length, exams: d.labs.filter((l: any) => l.category !== 'lab').length, docs: d.documents.length, rx: d.prescriptions.length, visits: d.visits.length } as const)[tab] : 0;

  return (
    <Screen title={t('tabRecords')}>
      <Segmented
        value={tab}
        onChange={(v) => { setTab(v); setLimit(PAGE); }}
        options={[
          { value: 'labs', label: t('labs') },
          { value: 'exams', label: t('exams') },
          { value: 'docs', label: t('documents') },
          { value: 'rx', label: t('prescriptions') },
          { value: 'visits', label: t('visits') },
        ]}
      />
      <ClinicFilter clinics={(q.data?.branches ?? []).map((b: any) => b.clinic)} value={clinic} onChange={(v) => { setClinic(v); setLimit(PAGE); }} />
      <CacheNote at={q.fromCache ? q.at : undefined} />
      {q.loading && !d ? <Loading /> : q.error && !d ? <ErrorView error={q.error} onRetry={q.refetch} /> : content}
      {total > limit ? <Btn title={`Показать ещё (${total - limit})`} variant="outline" onPress={() => setLimit(limit + PAGE)} /> : null}
    </Screen>
  );
}
