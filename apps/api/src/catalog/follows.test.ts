import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeRuleChange } from './follows.service.ts';

const rule = { doctorId: 'd1', branchId: 'b1', weekday: 2, startMinute: 540, endMinute: 780, isActive: true };

test('описание изменений графика врача', () => {
  assert.equal(describeRuleChange(rule, { ...rule }), null);
  assert.equal(describeRuleChange(rule, { ...rule, startMinute: 600 }), 'Было: Вт 09:00–13:00. Стало: Вт 10:00–13:00.');
  assert.equal(describeRuleChange(rule, { ...rule, branchId: 'b2' }), 'Вт 09:00–13:00: приём в другом филиале.');
  assert.equal(describeRuleChange(rule, { ...rule, isActive: false }), 'Приёма больше нет: Вт 09:00–13:00.');
  assert.equal(describeRuleChange(rule, null), 'Приёма больше нет: Вт 09:00–13:00.');
  assert.equal(describeRuleChange(null, rule), 'Появились новые часы: Вт 09:00–13:00.');
  // Правка часов закрытого дня пациента не касается
  assert.equal(describeRuleChange({ ...rule, isActive: false }, { ...rule, isActive: false, endMinute: 800 }), null);
});
