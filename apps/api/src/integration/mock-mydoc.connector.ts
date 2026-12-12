import { randomUUID } from 'node:crypto';
import type { ConnectorHealth, MyDocConnector } from './mydoc-connector.ts';

/**
 * Демонстрационный коннектор. Имитирует внешнюю систему:
 * задержку сети и случайные сбои — чтобы показать повторную отправку
 * и статусы синхронизации. НЕ подключён к реальным серверам клиник.
 */
export class MockMyDocConnector implements MyDocConnector {
  readonly mode = 'demo' as const;
  /** Режим «авария МИС» — включается из админ-панели для демонстрации */
  outage = false;
  failureRate = Number(process.env.MOCK_FAILURE_RATE ?? 0.2);

  private async simulate() {
    await new Promise((r) => setTimeout(r, 200 + Math.random() * 400));
    if (this.outage) throw new Error('МИС клиники недоступна (имитация)');
    if (Math.random() < this.failureRate) throw new Error('Таймаут соединения (имитация)');
    return { externalId: `MOCK-${randomUUID().slice(0, 8)}` };
  }

  async health(): Promise<ConnectorHealth> {
    return {
      ok: !this.outage,
      mode: this.mode,
      latencyMs: this.outage ? 0 : Math.round(150 + Math.random() * 100),
      message: this.outage ? 'Имитация аварии включена' : 'Demo Mode: имитация внешней системы MyDoc',
    };
  }
  pushAppointment = () => this.simulate();
  pushVisit = () => this.simulate();
  pushAppointmentChange = () => this.simulate();
}
