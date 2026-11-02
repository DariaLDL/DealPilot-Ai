import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDateInputValue, countApplications, filterApplications, type ApplicationTrackerRecord } from './my-applications.ts';

const records: ApplicationTrackerRecord[] = [
  {
    title: 'Frontend developer',
    category: 'Вакансия',
    organization: 'Студия Вектор',
    link: 'https://example.org/jobs/frontend',
    status: 'Ожидаю ответа',
    nextActionDate: '2026-11-20',
    comment: 'Написать рекрутеру',
    addedAt: '2026-11-01T10:00:00.000Z',
  },
  {
    title: 'Редизайн сайта',
    category: 'Фриланс-заказ',
    organization: 'ООО Альфа',
    link: '',
    status: 'В работе',
    nextActionDate: null,
    comment: 'Передать макет',
    addedAt: '2026-11-02T10:00:00.000Z',
  },
  {
    title: 'Олимпиада по дизайну',
    category: 'Олимпиада',
    organization: 'Университет',
    link: '',
    status: 'Успешно',
    nextActionDate: null,
    comment: '',
    addedAt: '2026-10-20T10:00:00.000Z',
  },
];

test('application search and category/status filters compose without mutating input', () => {
  const result = filterApplications(records, {
    search: 'АЛЬФА',
    category: 'Фриланс-заказ',
    status: 'В работе',
  });
  assert.deepEqual(result.map(({ title }) => title), ['Редизайн сайта']);
  assert.deepEqual(records.map(({ title }) => title), [
    'Frontend developer',
    'Редизайн сайта',
    'Олимпиада по дизайну',
  ]);
});

test('search includes links and comments; next actions sort before records without a date', () => {
  assert.equal(filterApplications(records, { search: 'example.org' }).length, 1);
  assert.equal(filterApplications(records, { search: 'макет' }).length, 1);
  assert.deepEqual(filterApplications(records, {}).map(({ title }) => title), [
    'Frontend developer',
    'Редизайн сайта',
    'Олимпиада по дизайну',
  ]);
});

test('summary counts exactly total, in-work, and successful statuses', () => {
  assert.deepEqual(countApplications(records), {
    total: 3,
    inProgress: 1,
    successful: 1,
  });
});

test('calendar dates returned as ISO timestamps reopen safely in date inputs', () => {
  assert.equal(calendarDateInputValue('2026-11-30T00:00:00.000Z'), '2026-11-30');
  assert.equal(calendarDateInputValue('2026-11-30'), '2026-11-30');
  assert.equal(calendarDateInputValue(null), null);
});
