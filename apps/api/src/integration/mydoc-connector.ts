/**
 * MyDocConnector — единственная точка интеграции с действующей системой MyDoc
 * и МИС клиник. Остальной backend не знает, как устроена внешняя система.
 *
 * Методы описывают потребности платформы, а не эндпоинты MyDoc.
 * Чтение каталога MyDoc — в mydoc-api.ts, что подключено и чего нет — в docs/integration.md.
 */
export interface ExternalLabResult {
  externalId: string;
  patientIin: string;
  title: string;
  values: { name: string; value: number | string; unit: string; refRange: string; flag: 'normal' | 'low' | 'high' }[];
  conclusion?: string;
}

export interface ConnectorHealth {
  ok: boolean;
  mode: 'demo' | 'integration';
  latencyMs: number;
  message: string;
}

export interface MyDocConnector {
  readonly mode: 'demo' | 'integration';
  health(): Promise<ConnectorHealth>;
  /** Передать запись на приём в МИС клиники */
  pushAppointment(payload: object): Promise<{ externalId: string }>;
  /** Передать подписанную запись о приёме */
  pushVisit(payload: object): Promise<{ externalId: string }>;
  /** Отмена/перенос */
  pushAppointmentChange(payload: object): Promise<{ externalId: string }>;
}

export const MYDOC_CONNECTOR = Symbol('MYDOC_CONNECTOR');
