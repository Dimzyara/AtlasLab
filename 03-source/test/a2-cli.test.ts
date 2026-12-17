import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { crmFacts } from './crm-fixture.ts';

const require = createRequire(import.meta.url);
const { createCrmAnalysis } = require('../electron/crm-analysis.cjs');
const executable = process.env.ATLAS_A2_TEST_EXE
  ?? fileURLToPath(new URL('../a2-runtime/atlas-a2.exe', import.meta.url));

function job(jobId = 'a2-test') {
  const crm = crmFacts();
  return {
    protocolVersion: 1, jobId, baseId: 'snapshot-1', operation: 'analyze-crm', modelVersion: 2, profile: 'crm',
    data: {
      asOf: '2026-12-15T10:00:00Z',
      bindings: crm.sourceBindings.map(({id, sourceId, entityKey}) => ({id, sourceId, entityKey})),
      snapshots: crm.factSnapshots.map(({id, sourceId, observedAt, importedAt}):
        {id: string; sourceId: string; observedAt: string | null; importedAt: string} =>
        ({id, sourceId, observedAt, importedAt})),
      rules: crm.fieldRules.map(({id, priority, ttlDays}) => ({id, priority, ttlDays})),
      observations: crm.observations.map(({id, bindingId, snapshotId, field, value, certainty}) =>
        ({id, bindingId, snapshotId, field, value, certainty})),
      decisions: crm.decisions.map(({entityKey, field, value, decidedAt}) => ({entityKey, field, value, decidedAt})),
    },
  };
}

function cli(input: string) {
  const result = spawnSync(executable, [], { input, encoding: 'utf8', windowsHide: true,
    timeout: 15_000, maxBuffer: 1024 * 1024 });
  if (result.error) throw result.error;
  return result;
}

test('переносимый A2 воспроизводим, разделяет окружения и сохраняет спорное решение', () => {
  const input = JSON.stringify(job());
  const first = cli(input);
  const second = cli(input);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(first.stdout, second.stdout);
  const response = JSON.parse(first.stdout);
  assert.equal(response.jobId, 'a2-test');
  assert.equal(response.baseId, 'snapshot-1');
  assert.deepEqual(response.stats, { records: 6, proposed: 2, conflicts: 1, errors: 0 });
  assert.deepEqual(response.proposals.map(({entityKey, field, value, basis}) => ({entityKey, field, value, basis})), [
    {entityKey: 'o:sql', field: 'monitoring', value: 'Включён', basis: ['enabled']},
    {entityKey: 'o:test-sql', field: 'monitoring', value: 'Выключен', basis: ['test']},
  ]);
  assert.deepEqual(response.conflicts, [{entityKey: 'o:sql', field: 'owner',
    values: ['Команда CRM', 'Команда БД', 'Сопровождение CRM'], basis: ['later', 'tag']}]);
});

test('A2 учитывает дату, просрочку, неизвестную дату, позднее решение и повреждённую запись', () => {
  const request = job();
  request.data.asOf = '2026-12-17T09:00:00Z';
  request.data.snapshots.push({id: 'undated', sourceId: 'mon', observedAt: null, importedAt: '2026-12-16T08:30:00Z'});
  request.data.observations.push(
    {id: 'unknown-date', bindingId: 'mz', snapshotId: 'undated', field: 'monitoring', value: 'Включён', certainty: 'confirmed'},
    {id: 'bad-link', bindingId: 'removed', snapshotId: 'm1', field: 'monitoring', value: 'Включён', certainty: 'confirmed'},
  );
  const result = cli(JSON.stringify(request));
  assert.equal(result.status, 0, result.stderr);
  const response = JSON.parse(result.stdout);
  assert.deepEqual(response.proposals, []);
  assert.deepEqual(response.errors, [{recordId: 'bad-link', code: 'unknown-binding'}]);

  const historical = job();
  historical.data.decisions.push({entityKey: 'o:sql', field: 'monitoring', value: 'Включён',
    decidedAt: '2026-12-18T09:00:00Z'});
  const withDecision = cli(JSON.stringify(historical));
  assert.equal(withDecision.status, 0, withDecision.stderr);
  assert.deepEqual(JSON.parse(withDecision.stdout).proposals.map(proposal => proposal.entityKey), ['o:test-sql']);
});

test('CLI отклоняет неизвестные поля, дублирующийся JSON-ключ и превышение размера', () => {
  const input = JSON.stringify(job());
  const invalid = [
    JSON.stringify({...job(), path: 'example.satlas'}),
    input.replace('{', '{"protocolVersion":1,'),
    input + ' '.repeat(512 * 1024 + 1 - Buffer.byteLength(input)),
  ];
  for (const body of invalid) {
    const result = cli(body);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
  }
});

test('Electron позволяет отменить только ожидающее задание и выполнить новое после отмены', async () => {
  const analysis = createCrmAnalysis(executable);
  const pending = analysis.run(job());
  await assert.rejects(analysis.run(job('other')), /уже выполняется/);
  assert.equal(analysis.cancel('other'), false);
  assert.equal(analysis.cancel('a2-test'), true);
  await assert.rejects(pending, /отменён/);
  assert.equal((await analysis.run(job('new'))).jobId, 'new');
});

test('Electron после тайм-аута и отсутствия обработчика сообщает ошибку, а запрещённые поля отклоняет до запуска', async () => {
  const missing = createCrmAnalysis(`${executable}.missing`);
  await assert.rejects(missing.run({...job(), path: 'example.satlas'}), /Некорректное задание/);
  await assert.rejects(missing.run(job()), /недоступен/);
  await assert.rejects(createCrmAnalysis(executable, 1).run(job()), /Истекло время/);
});
