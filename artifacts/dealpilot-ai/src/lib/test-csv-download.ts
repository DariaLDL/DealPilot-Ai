import { parseProcurementCsv } from '@workspace/api-zod/csv';

export const TEST_CSV_FILENAME = 'dealpilot-import-test-three.csv';

/** Fetch the existing static file without navigating the preview iframe. */
export async function fetchTestCsv(basePath: string, currentPageUrl: string): Promise<Blob> {
  const page = new URL(currentPageUrl);
  // Resolve against the app's URL, not document.baseURI or the parent editor.
  const url = new URL(`${basePath}csv/${TEST_CSV_FILENAME}`, page);
  if (url.origin !== page.origin) throw new Error('Тестовый CSV должен загружаться с адреса приложения.');
  const response = await fetch(url.href, {
    redirect: 'error', credentials: 'same-origin', cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Не удалось скачать тестовый CSV (HTTP ${response.status}).`);
  if (!/^text\/csv(?:;|$)/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('Сервер вернул не CSV-файл. Переход на другой сайт не выполнялся.');
  }
  const csv = await response.text();
  const preview = parseProcurementCsv(csv, { isTest: true });
  if (preview.issues.length || preview.totalRows !== 3 || preview.rows.length !== 3) {
    throw new Error('Тестовый CSV повреждён: ожидаются 3 корректные тестовые закупки.');
  }
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}

export function saveTestCsv(blob: Blob): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = TEST_CSV_FILENAME;
  link.hidden = true;
  link.addEventListener('click', (event) => event.stopPropagation());
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Keep the object URL alive long enough for the browser download to start.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  }
}
