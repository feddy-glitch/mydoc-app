import type { MyDocApi } from './mydoc-api.ts';
import type { ConnectorHealth, MyDocConnector } from './mydoc-connector.ts';

/**
 * Integration Mode. Связь с MyDoc проверяется настоящим запросом к API v1.1.
 * Запись в клиники MyDoc идёт отдельно (mydoc-catalog.controller.ts). Записи демо-клиник сюда
 * не отправляются: их врачей, услуг и пациентов в MyDoc нет. Метода для сохранения
 * протокола приёма в API v1.1 нет. До этого события остаются в очереди (см. docs/integration.md).
 */
export class HttpMyDocConnector implements MyDocConnector {
  readonly mode = 'integration' as const;
  constructor(private api: MyDocApi) {}

  async health(): Promise<ConnectorHealth> {
    const t = Date.now();
    try {
      const branches = await this.api.branches();
      return { ok: true, mode: this.mode, latencyMs: Date.now() - t, message: `API MyDoc отвечает, доступно филиалов: ${branches.length}. Отправка записей не включена` };
    } catch (e) {
      return { ok: false, mode: this.mode, latencyMs: Date.now() - t, message: (e as Error).message };
    }
  }

  private off(what: string): never {
    throw new Error(`${what} в MyDoc не включена (см. docs/integration.md)`);
  }
  pushAppointment = async () => this.off('Отправка записей');
  pushVisit = async () => this.off('Отправка протоколов');
  pushAppointmentChange = async () => this.off('Отмена и перенос записей');
}
