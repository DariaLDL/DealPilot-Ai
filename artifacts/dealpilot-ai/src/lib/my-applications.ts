export interface ApplicationTrackerRecord {
  title: string;
  category: string;
  organization: string;
  link: string;
  status: string;
  nextActionDate: string | null;
  comment: string;
  addedAt: string;
}

export interface ApplicationTrackerFilters {
  search?: string;
  category?: string;
  status?: string;
}

export function calendarDateInputValue(value: string | null): string | null {
  return value ? value.slice(0, 10) : null;
}

export function filterApplications<T extends ApplicationTrackerRecord>(
  applications: readonly T[],
  filters: ApplicationTrackerFilters,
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
      && (!filters.status || item.status === filters.status);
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
