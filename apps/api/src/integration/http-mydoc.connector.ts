import type { ConnectorHealth, MyDocConnector } from './mydoc-connector.ts';

/**
 * Integration Mode. Намеренно не содержит выдуманных эндпоинтов:
 * реализация появится после получения от MyDoc документации API/SDK,
 * протокола (REST/FHIR/HL7v2/иное) и способа авторизации.
 * До этого все операции явно завершаются ошибкой «не настроено»,
 * а события остаются в очереди и будут отправлены позже.
 */
export class HttpMyDocConnector implements MyDocConnector {
  readonly mode = 'integration' as const;
  constructor(private baseUrl?: string) {}

  private notConfigured(): never {
    throw new Error('Интеграция с MyDoc не настроена: нужна документация API (см. docs/integration.md)');
  }
  async health(): Promise<ConnectorHealth> {
    return { ok: false, mode: this.mode, latencyMs: 0, message: this.baseUrl ? `Адаптер для ${this.baseUrl} ещё не реализован` : 'MYDOC_API_URL не задан' };
  }
  pushAppointment = async () => this.notConfigured();
  pushVisit = async () => this.notConfigured();
  pushAppointmentChange = async () => this.notConfigured();
}
