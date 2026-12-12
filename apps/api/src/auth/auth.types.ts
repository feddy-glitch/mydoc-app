export type AppRole = 'PATIENT' | 'RELATIVE' | 'DOCTOR' | 'REGISTRAR' | 'ADMIN';

export interface AuthUser {
  id: string;
  role: AppRole;
  fullName: string;
  patientId?: string | null;
  doctorId?: string | null;
  clinicId?: string | null;
}
