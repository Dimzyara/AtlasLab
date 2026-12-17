import {useEffect, useRef, useState} from 'react';
import {entityName} from './advanced-model';
import {PROJECT_LIMIT_MIB, PROJECT_MAX_BYTES, uid, type Project} from './domain';
import {applyCrmProposals, crmRequest, crmResult, type CrmRequest, type CrmResult} from './crm-analysis';
import {api, type ProjectDocument, type ProjectInfo} from './shared-api';

type Context = {
  project: Project;
  generation: number;
  sharing?: ProjectInfo;
  blocked: boolean;
  readOnly: boolean;
};
type Active = {id: string; abort: AbortController; desktop: boolean};
type Preview = {base: Context; result: CrmResult};
type Props = {
  current: () => Context;
  update: (fn: (project: Project) => Project) => boolean;
};

const staleMessage = 'Проект изменился. Запустите анализ заново.';
const date = () => new Date().toISOString().slice(0, 10);
const currentBase = (before: Context, after: Context) =>
  !after.blocked && before.project === after.project && before.generation === after.generation
  && before.sharing?.id === after.sharing?.id && before.sharing?.revision === after.sharing?.revision;

function cancel(active: Active | null) {
  if (!active) return;
  active.abort.abort();
  if (active.desktop) void window.atlas?.cancelCrm?.(active.id).catch(() => undefined);
}

function run(request: CrmRequest, active: Active, sharing?: ProjectInfo): Promise<unknown> {
  if (sharing) return api(`projects/${sharing.id}/analysis`, {
    method: 'POST',
    headers: {'If-Match': `"${sharing.revision}"`},
    body: JSON.stringify(request),
    signal: active.abort.signal,
  });
  const result = window.atlas?.analyzeCrm?.(request);
  if (!result) throw Error('Автономный обработчик доступен в настольной сборке или на сервере Atlas.');
  return result;
}

export function CrmAnalysis({current, update}: Props) {
  const active = useRef<Active | null>(null);
  const applying = useRef<AbortController | null>(null);
  const live = useRef(current);
  live.current = current;
  const [day, setDay] = useState(date);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState('');
  const context = current();
  const stale = preview && !currentBase(preview.base, context);
  useEffect(() => () => {
    const job = active.current;
    active.current = null;
    cancel(job);
    applying.current?.abort();
    applying.current = null;
  }, []);

  function stop() {
    const job = active.current;
    active.current = null;
    cancel(job);
    setRunning(false);
    setMessage('Анализ отменён.');
  }

  async function start() {
    if (active.current || applying.current) return;
    const base = live.current();
    if (base.blocked) return;
    const job = {id: uid(), abort: new AbortController(), desktop: !base.sharing};
    active.current = job;
    setPreview(null);
    setMessage('');
    setRunning(true);
    try {
      const request = crmRequest(base.project, job.id, uid(), new Date(day + 'T23:59:59.999Z').toISOString());
      const output = await run(request, job, base.sharing);
      if (active.current !== job) return;
      if (!currentBase(base, live.current())) throw Error(staleMessage);
      setPreview({base, result: crmResult(base.project, request, output)});
    } catch (error) {
      if (active.current === job) setMessage((error as Error).message);
    } finally {
      if (active.current === job) {
        active.current = null;
        setRunning(false);
      }
    }
  }

  async function apply() {
    if (!preview || active.current || applying.current) return;
    const {base, result} = preview;
    const controller = new AbortController();
    applying.current = controller;
    setSaving(true);
    try {
      const checkCurrent = () => {
        const current = live.current();
        if (!currentBase(base, current)) throw Error(staleMessage);
        if (current.readOnly) throw Error('Для применения предложений нужны права редактирования.');
      };
      checkCurrent();
      if (base.sharing) {
        const {info} = await api<ProjectDocument>(`projects/${base.sharing.id}`, {signal: controller.signal});
        if (controller.signal.aborted) return;
        if (info.id !== base.sharing.id || info.revision !== base.sharing.revision) throw Error(staleMessage);
        if (info.role === 'reader') throw Error('Для применения предложений нужны права редактирования.');
      }
      checkCurrent();
      if (!update(project => {
        if (project !== base.project) throw Error(staleMessage);
        const next = applyCrmProposals(project, result.proposals);
        if (new TextEncoder().encode(JSON.stringify(next)).byteLength > PROJECT_MAX_BYTES) {
          throw Error('Изменение превышает лимит проекта ' + PROJECT_LIMIT_MIB + ' МиБ.');
        }
        return next;
      })) throw Error('Предложения не применены.');
      setPreview(null);
      setMessage('Предложения применены. Сохраните проект, чтобы записать изменения.');
    } catch (error) {
      if (!controller.signal.aborted) setMessage((error as Error).message);
    } finally {
      if (applying.current === controller) {
        applying.current = null;
        setSaving(false);
      }
    }
  }

  return <section className="fact-history">
    <h3>Автономный анализ</h3>
    <p>Профиль CRM сверяет привязки, наблюдения и решения на выбранную дату. Обработчику передаются только эти сведения и правила полей.</p>
    <label>Дата среза (UTC)
      <input type="date" value={day} disabled={running || saving} onChange={event => {
        setDay(event.target.value);
        setPreview(null);
        setMessage('');
      }}/>
    </label>
    <div className="action-row">
      <button type="button" disabled={running || saving || context.blocked || !day} onClick={() => void start()}>Запустить анализ</button>
      {running && <button type="button" onClick={stop}>Отменить анализ</button>}
    </div>
    <p role="status">{running ? 'Обрабатываем наблюдения…' : stale ? staleMessage : message}</p>
    {preview && !stale && <div>
      <h4>Предварительный просмотр</h4>
      <p>Наблюдений {preview.result.stats.records} · предложений {preview.result.stats.proposed} · расхождений {preview.result.stats.conflicts} · ошибок {preview.result.stats.errors}</p>
      {preview.result.proposals.map(proposal => <article className="record" key={JSON.stringify([proposal.entityKey, proposal.field])}>
        <strong>{entityName(context.project, proposal.entityKey)} · {context.project.fieldRules?.find(rule => rule.id === proposal.field)?.name}</strong>
        <div>{proposal.value}</div><small>{proposal.reason}</small>
        <ul>{basisLabels(context.project, proposal.basis).map(row => <li key={row.id}>{row.label}</li>)}</ul>
      </article>)}
      {preview.result.conflicts.map(conflict => <article className="record" key={JSON.stringify([conflict.entityKey, conflict.field])}>
        <strong>Расхождение · {entityName(context.project, conflict.entityKey)} · {context.project.fieldRules?.find(rule => rule.id === conflict.field)?.name}</strong>
        <div>{conflict.values.join(' · ')}</div>
        <ul>{basisLabels(context.project, conflict.basis).map(row => <li key={row.id}>{row.label}</li>)}</ul>
      </article>)}
      {preview.result.errors.map(error => <p key={error.recordId}>{error.recordId} · {errorLabels[error.code]}</p>)}
      {preview.result.proposals.length > 0 && !context.readOnly &&
        <button type="button" disabled={saving} onClick={() => void apply()}>{saving ? 'Проверяем актуальность…' : 'Применить предложения'}</button>}
    </div>}
  </section>;
}

const errorLabels: Record<string, string> = {
  'unknown-binding': 'Не найдена привязка',
  'unknown-snapshot': 'Не найден снимок источника',
  'unknown-field': 'Не найдено правило поля',
  'source-mismatch': 'Источник снимка не совпадает с источником привязки',
};

function basisLabels(project: Project, basis: string[]) {
  const selected = new Set(basis);
  return project.observations!.filter(row => selected.has(row.id)).map(row => ({
    id: row.id,
    label: row.locator + ' · ' + row.value,
  }));
}
