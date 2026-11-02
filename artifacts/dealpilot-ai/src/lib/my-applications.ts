export interface ApplicationTrackerRecord {
  title: string;
  category: string;
  organization: string;
  link: string;
  status: string;
  sentDate?: string | null;
  lastContactDate?: string | null;
  nextActionDate: string | null;
  orderAmount?: number | null;
  paidAmount?: number | null;
  responseDate?: string | null;
  responseResult?: string | null;
  completionDate?: string | null;
  comment: string;
  addedAt: string;
}

export interface ApplicationTrackerFilters {
  search?: string;
  category?: string;
  status?: string;
  reminder?: 'today' | 'overdue' | 'no-response' | 'all';
}

export type ApplicationReminderLevel = 'none' | 'remind' | 'overdue';
export interface ApplicationReminder {
  level: ApplicationReminderLevel;
  label: 'Нет напоминания' | 'Пора напомнить' | 'Просрочено';
  daysWithoutResponse: number | null;
  dueDate: string | null;
}

const responseStatuses = new Set(['Отправлено', 'Ожидаю ответа']);
const terminalStatuses = new Set(['Успешно', 'Отказ']);
const millisecondsPerDay = 24 * 60 * 60 * 1000;

function dayOrdinal(value: string | null | undefined): number | null {
  if (!value) return null;
  const normalized = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const [year, month, day] = normalized.split('-').map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null;
  return Math.floor(timestamp / millisecondsPerDay);
}

function ordinalDate(ordinal: number): string {
  return new Date(ordinal * millisecondsPerDay).toISOString().slice(0, 10);
}

export function localToday(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function applicationInput(item: ApplicationTrackerRecord) {
  return {
    title: item.title,
    category: item.category,
    organization: item.organization,
    link: item.link,
    status: item.status,
    sentDate: calendarDateInputValue(item.sentDate ?? null),
    lastContactDate: calendarDateInputValue(item.lastContactDate ?? null),
    nextActionDate: calendarDateInputValue(item.nextActionDate),
    orderAmount: item.orderAmount ?? null,
    paidAmount: item.paidAmount ?? null,
    responseDate: calendarDateInputValue(item.responseDate ?? null),
    responseResult: item.responseResult ?? null,
    completionDate: calendarDateInputValue(item.completionDate ?? null),
    comment: item.comment,
  };
}

export function calendarDateInputValue(value: string | null): string | null {
  return value ? value.slice(0, 10) : null;
}

export function getApplicationReminder(
  item: Pick<ApplicationTrackerRecord, 'status' | 'lastContactDate' | 'nextActionDate'>,
  today: string,
): ApplicationReminder {
  const todayOrdinal = dayOrdinal(today);
  const lastContactOrdinal = dayOrdinal(item.lastContactDate);
  const actionOrdinal = dayOrdinal(item.nextActionDate);
  const isOpen = !terminalStatuses.has(item.status);
  const tracksResponse = responseStatuses.has(item.status);
  const daysWithoutResponse = tracksResponse && todayOrdinal !== null && lastContactOrdinal !== null
    ? Math.max(0, todayOrdinal - lastContactOrdinal)
    : null;
  const responseReminderOrdinal = tracksResponse && lastContactOrdinal !== null
    ? lastContactOrdinal + 3
    : null;
  const dueCandidates = [
    ...(isOpen && actionOrdinal !== null ? [actionOrdinal] : []),
    ...(isOpen && responseReminderOrdinal !== null ? [responseReminderOrdinal] : []),
  ];
  const dueOrdinal = dueCandidates.length ? Math.min(...dueCandidates) : null;
  const dueDate = dueOrdinal === null ? null : ordinalDate(dueOrdinal);
  const overdue = isOpen && (
    (actionOrdinal !== null && todayOrdinal !== null && actionOrdinal < todayOrdinal)
    || (daysWithoutResponse !== null && daysWithoutResponse >= 7)
  );
  const reminderIsDue = isOpen && dueOrdinal !== null && todayOrdinal !== null && dueOrdinal <= todayOrdinal;
  const level: ApplicationReminderLevel = overdue ? 'overdue' : reminderIsDue ? 'remind' : 'none';
  return {
    level,
    label: level === 'overdue' ? 'Просрочено' : level === 'remind' ? 'Пора напомнить' : 'Нет напоминания',
    daysWithoutResponse,
    dueDate,
  };
}

export function matchesReminderFilter(
  item: ApplicationTrackerRecord,
  filter: ApplicationTrackerFilters['reminder'],
  today: string,
): boolean {
  if (!filter || filter === 'all') return true;
  if (filter === 'no-response') return responseStatuses.has(item.status);
  const reminder = getApplicationReminder(item, today);
  if (filter === 'overdue') return reminder.level === 'overdue';
  return reminder.level === 'remind' && reminder.dueDate === today;
}

export function getApplicationsRequiringAttention<T extends ApplicationTrackerRecord>(
  applications: readonly T[],
  today: string,
): T[] {
  return applications.filter((item) => getApplicationReminder(item, today).level !== 'none')
    .sort((a, b) => {
      const aReminder = getApplicationReminder(a, today);
      const bReminder = getApplicationReminder(b, today);
      if (aReminder.level !== bReminder.level) return aReminder.level === 'overdue' ? -1 : 1;
      return (aReminder.dueDate ?? '').localeCompare(bReminder.dueDate ?? '');
    });
}

export function filterApplications<T extends ApplicationTrackerRecord>(
  applications: readonly T[],
  filters: ApplicationTrackerFilters,
  today = localToday(),
): T[] {
  const needle = filters.search?.trim().toLocaleLowerCase('ru') ?? '';
  return applications.filter((item) => {
    const searchable = [
      item.title,
      item.organization,
      item.category,
      item.status,
      item.link,
      item.comment,
      item.nextActionDate ?? '',
    ].join(' ').toLocaleLowerCase('ru');
    return (!needle || searchable.includes(needle))
      && (!filters.category || item.category === filters.category)
      && (!filters.status || item.status === filters.status)
      && matchesReminderFilter(item, filters.reminder, today);
  }).sort((a, b) => {
    if (a.nextActionDate && b.nextActionDate) {
      return a.nextActionDate.localeCompare(b.nextActionDate) || b.addedAt.localeCompare(a.addedAt);
    }
    if (a.nextActionDate) return -1;
    if (b.nextActionDate) return 1;
    return b.addedAt.localeCompare(a.addedAt);
  });
}

export function countApplications(applications: readonly Pick<ApplicationTrackerRecord, 'status'>[]) {
  return {
    total: applications.length,
    inProgress: applications.filter((item) => item.status === 'В работе').length,
    successful: applications.filter((item) => item.status === 'Успешно').length,
  };
}
