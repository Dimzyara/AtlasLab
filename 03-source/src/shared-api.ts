import type {Project} from './domain';

export type Role = 'owner' | 'editor' | 'reader';
export type ProjectInfo = {id: string; name: string; role: Role; revision: number; updatedAt: string};
export type ProjectDocument = {info: ProjectInfo; project: Project};
export type Revision = {number: number; author: string; createdAt: string; operation: string; restoredFrom: number | null};
export type Member = {sid: string; name: string; role: Role};
export type Audit = {author: string; createdAt: string; action: string; target: string};
export const roleLabel: Record<Role, string> = {owner: 'Владелец', editor: 'Редактор', reader: 'Читатель'};
export const actionLabel: Record<string, string> = {
  create: 'Создание', import: 'Импорт', save: 'Сохранение', restore: 'Восстановление', grant: 'Выдача доступа', revoke: 'Отзыв доступа',
};

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.method && options.method !== 'GET') headers.set('X-Atlas-Request', '1');
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(`./api/${path}`, {...options, headers, credentials: 'same-origin', cache: 'no-store'});
  if (!response.ok) {
    const problem = await response.json().catch(() => undefined) as {error?: string} | undefined;
    throw new ApiError(response.status, problem?.error ?? (response.status === 401
      ? 'Войдите с учётной записью Windows, которой разрешён доступ к Atlas.'
      : `Сервер вернул ошибку ${response.status}.`));
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export function projectLink(id: string, revision?: number) {
  const query = new URLSearchParams({project: id});
  if (revision) query.set('version', String(revision));
  return `?${query}`;
}

export function saveShared(info: ProjectInfo, project: Project) {
  return api<ProjectInfo>(`projects/${info.id}`, {
    method: 'PUT', headers: {'If-Match': `"${info.revision}"`}, body: JSON.stringify(project),
  });
}
