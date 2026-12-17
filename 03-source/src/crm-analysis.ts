import {uid, validate, type Project} from './domain';
import {traceEntity} from './provenance';

export function crmRequest(project: Project, jobId: string, baseId: string, asOf: string) {
  if (project.version !== 2) throw Error('Для анализа нужны сведения о происхождении данных.');
  const data = {
    asOf,
    bindings: project.sourceBindings!.map(({id, sourceId, entityKey}) => ({id, sourceId, entityKey})),
    snapshots: project.factSnapshots!.map(({id, sourceId, observedAt, importedAt}) => ({
      id, sourceId, observedAt: observedAt === null ? null : new Date(observedAt).toISOString(),
      importedAt: new Date(importedAt).toISOString(),
    })),
    rules: project.fieldRules!.map(({id, priority, ttlDays}) => ({id, priority, ttlDays})),
    observations: project.observations!.map(({id, bindingId, snapshotId, field, value, certainty}) => ({
      id, bindingId, snapshotId, field, value, certainty,
    })),
    decisions: project.decisions!.map(({entityKey, field, value, decidedAt}) => ({
      entityKey, field, value, decidedAt: new Date(decidedAt).toISOString(),
    })),
  };
  return {protocolVersion: 1, jobId, baseId, operation: 'analyze-crm', modelVersion: 2, profile: 'crm', data} as const;
}

export type CrmRequest = ReturnType<typeof crmRequest>;
export type CrmProposal = {entityKey: string; field: string; value: string; basis: string[]; reason: string};
type CrmConflict = {entityKey: string; field: string; values: string[]; basis: string[]};
type CrmRecordError = {recordId: string; code: string};
export type CrmResult = {
  proposals: CrmProposal[];
  conflicts: CrmConflict[];
  stats: {records: number; proposed: number; conflicts: number; errors: number};
  errors: CrmRecordError[];
};

function requireResponse(condition: unknown): asserts condition {
  if (!condition) throw Error('Обработчик вернул неверный или устаревший результат.');
}

function record(value: unknown): Record<string, unknown> {
  requireResponse(value && typeof value === 'object' && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function string(value: unknown): string {
  requireResponse(typeof value === 'string' && value.trim() && value.length <= 8192);
  return value;
}

function list(value: unknown, limit: number): unknown[] {
  requireResponse(Array.isArray(value) && value.length <= limit);
  return value;
}

export function crmResult(project: Project, request: CrmRequest, output: unknown): CrmResult {
  const response = record(output);
  requireResponse(response.protocolVersion === 1 && response.jobId === request.jobId && response.baseId === request.baseId);
  const limit = request.data.observations.length;
  const fields = new Map<string, Map<string, ReturnType<typeof traceEntity>[number]>>();
  const groups = new Set<string>();
  function rowsOf(item: Record<string, unknown>) {
    const entityKey = string(item.entityKey), field = string(item.field);
    const group = JSON.stringify([entityKey, field]);
    requireResponse(!groups.has(group));
    groups.add(group);
    if (!fields.has(entityKey)) {
      fields.set(entityKey, new Map(traceEntity(project, entityKey, Date.parse(request.data.asOf)).map(row => [row.rule.id, row])));
    }
    const trace = fields.get(entityKey)!.get(field);
    requireResponse(trace);
    const rows = new Map(trace.rows.filter(row => !row.superseded).map(row => [row.observation.id, row]));
    const basis = list(item.basis, rows.size).map(string);
    requireResponse(basis.length > 0 && new Set(basis).size === basis.length && basis.every(id => rows.has(id)));
    return {entityKey, field, trace, rows, basis};
  }

  const proposals = list(response.proposals, limit).map(value => {
    const item = record(value);
    const {entityKey, field, trace, basis, rows} = rowsOf(item);
    const proposed = string(item.value);
    requireResponse(!trace.conflict && !project.decisions!.some(decision => decision.entityKey === entityKey && decision.field === field) && trace.preferred?.observation.value === proposed);
    requireResponse(basis.some(id => {
      const row = rows.get(id)!;
      return row.freshness === 'current' && row.observation.certainty === 'confirmed' && row.observation.value === proposed;
    }));
    return {entityKey, field, value: proposed, basis, reason: string(item.reason)};
  });
  const conflicts = list(response.conflicts, limit).map(value => {
    const item = record(value);
    const {entityKey, field, trace, basis, rows} = rowsOf(item);
    const expected = new Set([...rows.values()].map(row => row.observation.value));
    if (trace.decision) expected.add(trace.decision.value);
    const values = list(item.values, expected.size).map(string);
    requireResponse(trace.conflict && new Set(values).size === expected.size && values.every(value => expected.has(value)));
    return {entityKey, field, values, basis};
  });
  const ids = new Set(request.data.observations.map(row => row.id));
  const codes = ['unknown-binding', 'unknown-snapshot', 'unknown-field', 'source-mismatch'];
  const errors = list(response.errors, limit).map(value => {
    const item = record(value);
    const recordId = string(item.recordId), code = string(item.code);
    requireResponse(ids.delete(recordId) && codes.includes(code));
    return {recordId, code};
  });
  const stats = {records: limit, proposed: proposals.length, conflicts: conflicts.length, errors: errors.length};
  const providedStats = record(response.stats);
  requireResponse(Object.entries(stats).every(([key, count]) => providedStats[key] === count));
  return {proposals, conflicts, stats, errors};
}

export function applyCrmProposals(project: Project, proposals: CrmProposal[]) {
  const decidedAt = new Date().toISOString();
  const next = {...project, decisions: [...project.decisions!, ...proposals.map(proposal => ({
    ...proposal, id: uid(), decidedAt,
  }))]};
  validate(next);
  return next;
}
