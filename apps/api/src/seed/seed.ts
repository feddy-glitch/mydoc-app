/**
 * Заполнение демонстрационной базы. ВСЕ данные искусственные.
 * Запуск: npm run db:seed (пересоздаёт данные; даты — относительно сегодняшнего дня).
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { PrismaClient } from '../generated/prisma/client.ts';
import * as data from './data.ts';
import { facilities, VERIFIED_AT } from './facilities.ts';
import { kz, toISODateTime, workdaysFromNow } from './date.ts';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

// Координаты зданий — © участники OpenStreetMap
const COORDS: Record<string, [number, number]> = {
  b1: [51.132913, 71.427834], b2: [51.172911, 71.406629], b3: [43.211026, 76.914951], b4: [43.253835, 76.925071], b5: [51.161423, 71.460105],
  b6: [51.128736, 71.381561], b7: [51.170652, 71.440889], b8: [43.239763, 76.913303], b9: [43.236075, 76.958863], b10: [51.165143, 71.428324], b11: [51.148766, 71.467818],
  b12: [42.316339, 69.606809], b13: [42.333714, 69.603717], b14: [49.816676, 73.100082], b15: [49.795813, 73.093586], b16: [43.263209, 76.940822],
  b17: [54.868569, 69.131312], b18: [54.866838, 69.13786], b19: [54.86771, 69.150463], b20: [54.859231, 69.161879], b21: [54.869217, 69.136213],
};
const SPEC_I18N: Record<string, [string, string]> = {
  s1: ['Терапевт', 'General practitioner'], s2: ['Кардиолог', 'Cardiologist'], s3: ['Невролог', 'Neurologist'], s4: ['Педиатр', 'Pediatrician'],
  s5: ['Эндокринолог', 'Endocrinologist'], s6: ['Гастроэнтеролог', 'Gastroenterologist'], s7: ['Офтальмолог', 'Ophthalmologist'], s8: ['ЛОР (оториноларинголог)', 'ENT specialist'],
  s9: ['Хирург', 'Surgeon'], s10: ['Травматолог', 'Trauma and orthopaedic surgeon'], s11: ['Гинеколог', 'Gynaecologist'], s12: ['УДЗ дәрігері', 'Ultrasound specialist'],
};
const SOURCES = ['mobile', 'registry', 'web'] as const;
const apptStatus = { scheduled: 'CONFIRMED', in_progress: 'IN_PROGRESS', completed: 'COMPLETED', cancelled: 'CANCELLED' } as const;
const labStatus = { ordered: 'ORDERED', in_progress: 'IN_PROGRESS', ready: 'READY' } as const;

async function main() {
  console.log('Очистка...');
  await prisma.$transaction([
    prisma.idempotencyRecord.deleteMany(), prisma.integrationEvent.deleteMany(), prisma.auditLog.deleteMany(), prisma.notification.deleteMany(),
    prisma.delegation.deleteMany(), prisma.doctorFollow.deleteMany(), prisma.clinicalRevision.deleteMany(), prisma.prescription.deleteMany(), prisma.document.deleteMany(),
    prisma.labResult.deleteMany(), prisma.visit.deleteMany(), prisma.appointment.deleteMany(), prisma.scheduleRule.deleteMany(),
    prisma.user.deleteMany(), prisma.doctorBranch.deleteMany(), prisma.doctor.deleteMany(), prisma.room.deleteMany(), prisma.branch.deleteMany(),
    prisma.clinic.deleteMany(), prisma.specialty.deleteMany(), prisma.patient.deleteMany(), prisma.clinicalProtocol.deleteMany(), prisma.facility.deleteMany(),
  ]);

  console.log('Клиники и филиалы...');
  for (const c of data.clinics) {
    await prisma.clinic.create({ data: { id: c.id, name: c.name, city: c.city, description: c.description, color: c.logoColor, phone: '+7 700 000 00 00' } });
  }
  for (const b of data.branches) {
    const [lat, lng] = COORDS[b.id];
    await prisma.branch.create({ data: { ...b, lat, lng } });
    for (let i = 1; i <= 4; i++) {
      await prisma.room.create({ data: { id: `${b.id}-r${i}`, branchId: b.id, number: `${100 + i}`, floor: 1, purpose: i === 4 ? 'Процедурный' : 'Консультативный' } });
    }
  }
  // Настоящие учреждения — только справка, без записи и врачей
  await prisma.facility.createMany({ data: facilities.map(({ coords, ...f }) => ({ ...f, city: 'Петропавловск', lat: coords?.[0], lng: coords?.[1], verifiedAt: new Date(VERIFIED_AT) })) });
  for (const s of data.specialties) {
    await prisma.specialty.create({ data: { id: s.id, name: s.name, icon: s.icon, nameKk: SPEC_I18N[s.id][0], nameEn: SPEC_I18N[s.id][1] } });
  }

  console.log('Врачи и расписания...');
  for (const d of data.doctors) {
    const { branchIds, ...rest } = d;
    await prisma.doctor.create({ data: { ...rest, branches: { create: branchIds.map((branchId) => ({ branchId })) } } });
    // Пн–Пт: основной филиал 09:00–13:00 и 14:00–18:00; второй филиал (если есть) — Сб 10:00–14:00
    const roomNo = (Number(d.id.slice(1)) % 3) + 1;
    for (let wd = 1; wd <= 5; wd++) {
      for (const [s, e] of [[540, 780], [840, 1080]]) {
        await prisma.scheduleRule.create({ data: { doctorId: d.id, branchId: branchIds[0], roomId: `${branchIds[0]}-r${roomNo}`, weekday: wd, startMinute: s, endMinute: e } });
      }
    }
    // Третий филиал (другая клиника): Пн, Ср, Пт вечером
    if (branchIds[2]) {
      for (const wd of [1, 3, 5]) {
        await prisma.scheduleRule.create({ data: { doctorId: d.id, branchId: branchIds[2], roomId: `${branchIds[2]}-r${roomNo}`, weekday: wd, startMinute: 1080, endMinute: 1200 } });
      }
    }
    const satBranch = branchIds[1] ?? branchIds[0];
    await prisma.scheduleRule.create({ data: { doctorId: d.id, branchId: satBranch, roomId: `${satBranch}-r${roomNo}`, weekday: 6, startMinute: 600, endMinute: 840 } });
    // Врач принимает пациентов и во втором филиале по вторникам/четвергам вечером
    if (branchIds[1]) {
      for (const wd of [2, 4]) {
        await prisma.scheduleRule.create({ data: { doctorId: d.id, branchId: branchIds[1], roomId: `${branchIds[1]}-r${roomNo}`, weekday: wd, startMinute: 1080, endMinute: 1200 } });
      }
    }
  }

  console.log('Пациенты...');
  for (const p of data.patients) {
    await prisma.patient.create({ data: { ...p, birthDate: kz(p.birthDate) } });
  }
  // Пожилая пациентка для демонстрации «Простого режима» — уже есть p5 (Ибраева С. К., 1957 г.р.)

  console.log('Пользователи...');
  const hash = await bcrypt.hash('demo1234', 8);
  const users = [
    { phone: '+77011112233', fullName: 'Айгерим Нурланова', role: 'PATIENT', patientId: 'p1' },
    { phone: '+77085556677', fullName: 'Сауле Ибраева', role: 'PATIENT', patientId: 'p5' },
    { phone: '+77022223344', fullName: 'Данияр Ахметов', role: 'PATIENT', patientId: 'p2' },
    { phone: '+77053334455', fullName: 'Елена Ким', role: 'PATIENT', patientId: 'p3' },
    { phone: '+77074445566', fullName: 'Арман Жумабеков', role: 'PATIENT', patientId: 'p4' },
    { phone: '+77016667788', fullName: 'Тимур Мукашев', role: 'PATIENT', patientId: 'p7' },
    { phone: '+77013334455', fullName: 'Дана Ибраева (дочь)', role: 'RELATIVE' },
    { phone: '+77019990011', fullName: 'Ерлан Сапаров', role: 'DOCTOR', doctorId: 'd1', mfaEnabled: true },
    { phone: '+77017778899', fullName: 'Динара Ахметова', role: 'DOCTOR', doctorId: 'd2', mfaEnabled: true },
    { phone: '+77010000001', fullName: 'Регистратура «Денсаулық»', role: 'REGISTRAR', clinicId: 'c1', mfaEnabled: true },
    { phone: '+77010000002', fullName: 'Администратор «Денсаулық»', role: 'ADMIN', clinicId: 'c1', mfaEnabled: true },
    { phone: '+77010000000', fullName: 'Администратор сети MyDoc', role: 'ADMIN', mfaEnabled: true },
  ] as const;
  const created: Record<string, string> = {};
  for (const u of users) {
    const r = await prisma.user.create({ data: { ...u, passwordHash: hash } as any });
    created[u.phone] = r.id;
  }

  // Родственник Сауле Ибраевой: запись, просмотр записей, напоминания. БЕЗ доступа к медкарте.
  await prisma.delegation.create({
    data: {
      patientId: 'p5', grantedById: created['+77085556677'], relativeId: created['+77013334455'], relativePhone: '+77013334455', relativeName: 'Дана Ибраева (дочь)',
      permissions: ['book', 'view_appointments', 'reminders', 'view_shared_documents'], status: 'active', inviteCode: '000000', confirmedAt: new Date(),
    },
  });

  console.log('Записи и приёмы...');
  for (const a of data.appointments) {
    await prisma.appointment.create({
      data: {
        id: a.id, patientId: a.patientId, doctorId: a.doctorId, branchId: a.branchId, start: kz(a.start), end: kz(a.end),
        status: apptStatus[a.status], reason: a.reason, syncStatus: 'CONFIRMED', source: SOURCES[Number(a.id.slice(1)) % 3], checkInCode: `CHK-${a.id.toUpperCase()}`,
      },
    });
  }
  const doctorUser = (doctorId: string) => created[users.find((u) => 'doctorId' in u && u.doctorId === doctorId)?.phone ?? '+77019990011'];
  for (const v of data.visits) {
    const content = {
      complaints: v.complaints, anamnesis: v.anamnesis, objective: v.objective,
      diagnosisCode: v.diagnosis.code, diagnosisName: v.diagnosis.name, recommendations: v.recommendations, protocolId: v.protocolId,
    };
    // Приём без записи (из другой МИС) — создаём историческую запись, чтобы сохранить связь «врач—пациент»
    let appointmentId = v.appointmentId;
    if (!appointmentId) {
      const ap = await prisma.appointment.create({
        data: { patientId: v.patientId, doctorId: v.doctorId, branchId: v.branchId, start: kz(v.date), end: new Date(kz(v.date).getTime() + 30 * 60000), status: 'COMPLETED', syncStatus: 'CONFIRMED' },
      });
      appointmentId = ap.id;
    }
    await prisma.visit.create({
      data: {
        id: v.id, appointmentId, patientId: v.patientId, doctorId: v.doctorId, branchId: v.branchId, date: kz(v.date), ...content,
        status: 'SIGNED', signedAt: kz(v.date), signedById: doctorUser(v.doctorId), contentHash: createHash('sha256').update(JSON.stringify(content)).digest('hex'),
      },
    });
    await prisma.clinicalRevision.create({ data: { entity: 'Visit', entityId: v.id, patientId: v.patientId, version: 1, authorId: doctorUser(v.doctorId), action: 'sign', snapshot: content, createdAt: kz(v.date) } });
  }

  // История последних 4 недель по всем врачам — для статистики и отчётов администратора
  const PAST = ['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'] as const;
  for (const [i, doc] of data.doctors.entries()) {
    for (let k = 0; k < 5; k++) {
      const status = PAST[(i + k) % PAST.length];
      const start = kz(toISODateTime(workdaysFromNow(-(2 + k * 4 + (i % 3)), 9 + ((i + k) % 4), 0)));
      const where = { patientId: `p${8 + ((i + k) % 3)}`, doctorId: doc.id, branchId: doc.branchIds[0] };
      const ap = await prisma.appointment.create({ data: { ...where, start, end: new Date(start.getTime() + 30 * 60000), status, source: SOURCES[(i * 2 + k) % 3], syncStatus: 'CONFIRMED' } });
      if (status !== 'COMPLETED') continue;
      const content = { complaints: 'Жалоб нет', anamnesis: '', objective: 'Состояние удовлетворительное', diagnosisCode: 'Z00.0', diagnosisName: 'Общий медицинский осмотр', recommendations: 'Плановый осмотр через год' };
      const signed = (i + k) % 4 !== 0; // часть протоколов осталась черновиками
      await prisma.visit.create({
        data: { ...where, ...content, appointmentId: ap.id, date: start, ...(signed ? { status: 'SIGNED' as const, signedAt: start, signedById: doctorUser(doc.id), contentHash: createHash('sha256').update(JSON.stringify(content)).digest('hex') } : {}) },
      });
    }
  }

  console.log('Анализы, назначения, документы...');
  for (const l of data.labResults) {
    await prisma.labResult.create({
      data: { id: l.id, patientId: l.patientId, title: l.title, category: l.category, orderedById: l.orderedBy, branchId: l.branchId, date: kz(l.date), status: labStatus[l.status], values: l.values as any, conclusion: l.conclusion },
    });
  }
  // Назначенный, но ещё не выполненный анализ — для демонстрации «лаборатория загрузила результат»
  await prisma.labResult.create({ data: { id: 'l8', patientId: 'p1', title: 'Общий анализ крови', category: 'lab', orderedById: 'd1', branchId: 'b1', date: kz(data.labResults[0].date.slice(0, 10)), status: 'ORDERED' } });
  await prisma.labResult.update({ where: { id: 'l8' }, data: { date: new Date() } });

  for (const p of data.prescriptions) {
    const { startDate, doctorId, ...rest } = p;
    await prisma.prescription.create({ data: { ...rest, doctorId, startDate: kz(startDate) } });
  }
  for (const d of data.documents) {
    await prisma.document.create({
      data: { ...d, date: kz(d.date), signed: true, signedAt: kz(d.date), sizeKb: d.type === 'discharge' ? 2400 : 60, shareWithRelatives: d.type === 'referral', contentHash: createHash('sha256').update(d.body).digest('hex') },
    });
  }
  // Документ пожилой пациентки, открытый для родственника
  await prisma.document.create({
    data: { patientId: 'p5', type: 'referral', title: 'Направление на ФГДС', date: new Date(), issuedBy: 'Нурпеисов А. Е.', branchId: 'b3', body: 'Направляется на ФГДС натощак.\nПри себе иметь удостоверение личности.', signed: true, shareWithRelatives: true },
  });

  for (const pr of data.protocols) {
    const { id, title, icd, specialtyIds, ...rest } = pr;
    await prisma.clinicalProtocol.create({ data: { id, title, icd, specialtyIds, data: rest as any } });
  }

  console.log('Готово. Пароль для всех демо-учётных записей: demo1234');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
