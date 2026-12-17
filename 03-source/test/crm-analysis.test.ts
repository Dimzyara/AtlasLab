import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {crmFacts, crmV1} from './crm-fixture.ts';

const hooks = registerHooks({resolve(id, context, next) {
  return next(id.startsWith('./') && !id.endsWith('.ts') ? id + '.ts' : id, context);
}});
const {applyCrmProposals, crmRequest, crmResult} = await import('../src/crm-analysis.ts');
const {withProvenance} = await import('../src/provenance.ts');
hooks.deregister();

const sample = () => withProvenance(crmV1(), crmFacts());
const when = '2026-12-15T23:59:59.999Z';

test('CRM request contains the allowed projection only', () => {
  const request = crmRequest(sample(), 'job', 'base', when);
  assert.deepEqual(Object.keys(request.data), ['asOf', 'bindings', 'snapshots', 'rules', 'observations', 'decisions']);
  assert.deepEqual(Object.keys(request.data.observations[0]), ['id', 'bindingId', 'snapshotId', 'field', 'value', 'certainty']);
  assert.equal(request.baseId, 'base');
  assert.doesNotMatch(JSON.stringify(request), /192\.0\.2\.|Сервисы, строка|Владелец сервиса подтверждён инженером/);
  assert.throws(() => crmRequest(crmV1(), 'job', 'base', when));
});

test('CRM proposals validate against the submitted snapshot before one batch is applied', () => {
  const base = sample();
  const request = crmRequest(base, 'job', 'base', when);
  const review = {
    protocolVersion: 1, jobId: 'job', baseId: 'base',
    proposals: [{entityKey: 'o:sql', field: 'monitoring', value: 'Включён', basis: ['enabled'], reason: 'По наблюдению источника.'}],
    conflicts: [],
    errors: [],
    stats: {records: 6, proposed: 1, conflicts: 0, errors: 0},
  };
  const clean = crmResult(base, request, review);
  const next = applyCrmProposals(base, clean.proposals);
  assert.equal(base.decisions!.length, 1);
  assert.equal(next.decisions!.length, 2);
  assert.deepEqual(next.decisions![0], base.decisions![0]);
  assert.equal(next.relations.find(relation => relation.id === 'writes')?.certainty, 'hypothesis');
  assert.throws(() => crmResult(base, request, {...review, baseId: 'old'}));
  assert.throws(() => crmResult(base, request, {...review, proposals: [{...review.proposals[0], basis: ['tag']}]}));
  assert.throws(() => crmResult(base, request, {...review, proposals: [{...review.proposals[0], value: 'Выключен'}]}));
  assert.throws(() => crmResult(next, crmRequest(next, 'job', 'base', when), review));
});
