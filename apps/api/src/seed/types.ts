/**
 * Доменная модель MyDoc.
 * Эти типы — контракт между мобильным приложением и бэкендом MyDoc.
 * Mock-реализация и реальный HTTP-клиент обязаны возвращать именно их.
 */

export type ID = string;
export type ISODate = string; // 2026-12-12
export type ISODateTime = string; // 2026-12-12T09:30:00

export type Role = 'patient' | 'doctor';

export interface User {
  id: ID;
  fullName: string;
  phone: string;
  iin: string; // ИИН
  roles: Role[];
  patientId?: ID; // если пользователь — пациент
  doctorId?: ID; // если пользователь — врач
}

export interface Clinic {
  id: ID;
  name: string;
  city: string;
  rating: number;
  logoColor: string;
  description: string;
}

export interface Branch {
  id: ID;
  clinicId: ID;
  name: string;
  address: string;
  phone: string;
  workHours: string;
}

export interface Specialty {
  id: ID;
  name: string;
  icon: string; // имя иконки Ionicons
}

export interface Doctor {
  id: ID;
  fullName: string;
  specialtyId: ID;
  branchIds: ID[]; // врач может работать в нескольких филиалах
  experienceYears: number;
  category: string;
  rating: number;
  price: number; // тенге
}

export interface Slot {
  start: ISODateTime;
  end: ISODateTime;
  doctorId: ID;
  branchId: ID;
}

export type AppointmentStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface Appointment {
  id: ID;
  patientId: ID;
  doctorId: ID;
  branchId: ID;
  clinicId: ID;
  start: ISODateTime;
  end: ISODateTime;
  status: AppointmentStatus;
  reason?: string;
  visitId?: ID; // заполняется после проведения приёма
}

export interface Patient {
  id: ID;
  fullName: string;
  birthDate: ISODate;
  gender: 'M' | 'F';
  iin: string;
  phone: string;
  bloodType?: string;
  allergies: string[];
  chronic: string[]; // хронические заболевания
  surgeries: string[];
  attachedClinicId?: ID; // прикрепление (ПМСП)
}

export interface Diagnosis {
  code: string; // МКБ-10
  name: string;
}

/** Протокол осмотра (запись врача о приёме) */
export interface Visit {
  id: ID;
  appointmentId?: ID;
  patientId: ID;
  doctorId: ID;
  branchId: ID;
  date: ISODateTime;
  complaints: string;
  anamnesis: string;
  objective: string; // объективный статус
  diagnosis: Diagnosis;
  recommendations: string;
  protocolId?: ID; // клинический протокол, по которому вёлся приём
}

export type LabFlag = 'normal' | 'low' | 'high';

export interface LabValue {
  name: string;
  value: number | string;
  unit: string;
  refRange: string;
  flag: LabFlag;
}

export type LabStatus = 'ordered' | 'in_progress' | 'ready';

export interface LabResult {
  id: ID;
  patientId: ID;
  title: string;
  category: 'lab' | 'imaging' | 'functional';
  orderedBy?: ID; // doctorId
  branchId: ID;
  date: ISODate;
  status: LabStatus;
  values: LabValue[];
  conclusion?: string;
}

export type PrescriptionStatus = 'active' | 'completed';

export interface Prescription {
  id: ID;
  patientId: ID;
  doctorId: ID;
  visitId?: ID;
  drug: string;
  dosage: string;
  schedule: string;
  durationDays: number;
  startDate: ISODate;
  status: PrescriptionStatus;
  note?: string;
}

export type DocumentType = 'certificate' | 'discharge' | 'referral' | 'conclusion' | 'sick_leave';

export interface MedDocument {
  id: ID;
  patientId: ID;
  type: DocumentType;
  title: string;
  date: ISODate;
  issuedBy: string;
  branchId: ID;
  body: string;
}

/** Клинический протокол диагностики и лечения */
export interface ClinicalProtocol {
  id: ID;
  title: string;
  icd: string[]; // коды МКБ-10
  specialtyIds: ID[];
  diagnosis: Diagnosis;
  summary: string;
  criteria: string[]; // диагностические критерии
  exams: string[]; // обязательные обследования
  labOrders: string[]; // анализы, которые можно назначить в один клик
  treatment: { drug: string; dosage: string; schedule: string; durationDays: number }[];
  template: {
    complaints: string;
    anamnesis: string;
    objective: string;
    recommendations: string;
  };
}

/** Данные для завершения приёма врачом */
export interface CompleteVisitInput {
  appointmentId: ID;
  complaints: string;
  anamnesis: string;
  objective: string;
  diagnosis: Diagnosis;
  recommendations: string;
  protocolId?: ID;
  prescriptions: Omit<Prescription, 'id' | 'patientId' | 'doctorId' | 'visitId' | 'startDate' | 'status'>[];
  labOrders: string[];
}

export interface BookAppointmentInput {
  patientId: ID;
  doctorId: ID;
  branchId: ID;
  start: ISODateTime;
  reason?: string;
}
