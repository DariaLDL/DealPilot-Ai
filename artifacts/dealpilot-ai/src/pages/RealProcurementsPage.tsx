import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Building2, CalendarDays, Database, Download, FileUp, FilterX, Heart, MapPin, Search, ShieldCheck } from 'lucide-react';
import { getGetImportedProcurementsQueryKey, useGetImportedProcurements, useImportProcurementsCsv, useUpdateImportedProcurementState, type ImportedProcurement, type OpportunityStatus, type ProcurementImportReport } from '@workspace/api-client-react';
import { CSV_IMPORT_HEADERS, CSV_INDUSTRIES, parseProcurementCsv } from '@workspace/api-zod/csv';
import { toImportedOpportunity as toOpportunity } from '../lib/imported-opportunities';
import { scoreOpportunity, type CompanyProfile } from '../lib/scoring';
import { fetchTestCsv, saveTestCsv } from '../lib/test-csv-download';
import { BudgetAmount, OpportunityDetails, ScorePill } from '../App';
import './real.css';

const statuses: OpportunityStatus[] = ['Новая', 'Изучаю', 'Готовлю предложение', 'Отправлено', 'Закрыта'];
const date = (value: string | null) => value ? value.split('-').reverse().join('.') : 'Не указана';
const rubText = (v: number | null) => v === null ? 'Не указана' : `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(v)} ₽`;
const safeUrl = (url: string) => /^https:\/\//i.test(url) ? url : '';
type Sort = 'score' | 'budget-asc' | 'budget-desc' | 'deadline-asc' | 'deadline-desc';

function SourceAction({ item }: { item: ImportedProcurement }) {
  if (item.isTest) return <span className="real-link-off" aria-disabled="true" data-testid={`source-disabled-${item.id}`}>Тестовая запись: источника нет</span>;
  const href = safeUrl(item.sourceUrl);
  if (!href) return <span className="real-link-off">Ссылка недоступна</span>;
  return <a className="real-link" href={href} target="_blank" rel="noopener noreferrer" data-testid={`link-source-${item.id}`}>Открыть первоисточник <ArrowUpRight size={13} /></a>;
}

export default function RealProcurementsPage({ profile, importSection = false, favoritesOnly = false }: { profile: CompanyProfile; importSection?: boolean; favoritesOnly?: boolean }) {
  const queryClient = useQueryClient();
  const list = useGetImportedProcurements();
  const importer = useImportProcurementsCsv();
  const updater = useUpdateImportedProcurementState();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [fileError, setFileError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [reading, setReading] = useState(false);
  const readVersion = useRef(0);
  const [isTest, setIsTest] = useState(false);
  const [defaultIndustry, setDefaultIndustry] = useState('');
  const [result, setResult] = useState<ProcurementImportReport | null>(null);
  const [mode, setMode] = useState<'real' | 'test'>('real');
  const [query, setQuery] = useState('');
  const [minScore, setMinScore] = useState('');
  const [onlySuitable, setOnlySuitable] = useState(false);
  const [region, setRegion] = useState('');
  const [category, setCategory] = useState('');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sort, setSort] = useState<Sort>('score');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const preview = useMemo(() => file ? parseProcurementCsv(file.text, { isTest, defaultIndustry: defaultIndustry || undefined }) : null, [file, isTest, defaultIndustry]);
  const errors = preview?.issues.filter((i) => i.kind === 'error') ?? [];
  const canImport = !!file && !!preview && errors.length === 0 && preview.rows.length > 0 && !importer.isPending && !reading;
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: getGetImportedProcurementsQueryKey() });
  const resetReport = () => { setResult(null); importer.reset(); };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    resetReport();
    if (!picked) return;
    const version = ++readVersion.current;
    setFile(null);
    if (picked.size > 1048576) { setFile(null); setFileError('Файл больше 1 МБ. Разделите его на несколько файлов.'); return; }
    setFileError('');
    setReading(true);
    try {
      const text = await picked.text();
      if (version === readVersion.current) setFile({ name: picked.name, text });
    } catch {
      if (version === readVersion.current) { setFile(null); setFileError('Не удалось прочитать файл.'); }
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  };
  const runImport = () => {
    if (!file || !canImport) return;
    importer.mutate({ data: { csv: file.text, isTest, ...(defaultIndustry ? { defaultIndustry } : {}) } }, { onSuccess: (report) => {
      setResult(report);
      if (!report.issues.some((issue) => issue.kind === 'error')) setMode(isTest ? 'test' : 'real');
      invalidate();
    } });
  };

  const all = list.data?.opportunities ?? [];
  const realCount = all.filter((i) => !i.isTest).length;
  const testCount = all.length - realCount;
  const scored = useMemo(() => all.filter((i) => i.isTest === (mode === 'test') && (!favoritesOnly || i.favorite)).map((item) => ({ item, opp: toOpportunity(item), breakdown: scoreOpportunity(toOpportunity(item), profile) })), [all, mode, profile, favoritesOnly]);
  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('ru');
    const budget = (p: number | null, dir: 1 | -1) => p === null ? Infinity : p * dir;
    return scored.filter(({ item, breakdown }) => (!q || [item.title, item.buyer, item.description, item.industry, item.region, item.procurementNumber, item.platform, item.sourceUrl].join(' ').toLocaleLowerCase('ru').includes(q))
      && (!region || item.region === region) && (!category || item.industry === category)
      && (!minBudget || (item.price !== null && item.price >= Number(minBudget)))
      && (!maxBudget || (item.price !== null && item.price <= Number(maxBudget)))
      && (!onlyFavorites || item.favorite)
      && (!minScore || (breakdown.total !== null && breakdown.total >= Number(minScore))) && (!onlySuitable || breakdown.suitable))
      .sort((a, b) => {
        if (sort === 'budget-asc') return budget(a.item.price, 1) - budget(b.item.price, 1) || 0;
        if (sort === 'budget-desc') { if (a.item.price === null || b.item.price === null) return (a.item.price === null ? 1 : 0) - (b.item.price === null ? 1 : 0); return b.item.price - a.item.price; }
        if (sort === 'deadline-asc') return a.item.deadline.localeCompare(b.item.deadline);
        if (sort === 'deadline-desc') return b.item.deadline.localeCompare(a.item.deadline);
        return (b.breakdown.total ?? -1) - (a.breakdown.total ?? -1) || a.item.deadline.localeCompare(b.item.deadline);
      });
  }, [scored, query, minScore, onlySuitable, sort, region, category, minBudget, maxBudget, onlyFavorites]);
  const strong = rows.filter((r) => r.breakdown.suitable && (r.breakdown.total ?? 0) >= 70).length;
  const hasFilters = !!(query || minScore || onlySuitable || region || category || minBudget || maxBudget || onlyFavorites);
  const change = (id: string, favorite: boolean, status: OpportunityStatus) => updater.mutate({ id, data: { favorite, status } }, { onSuccess: (updated) => {
    queryClient.setQueryData(getGetImportedProcurementsQueryKey(), (old: typeof list.data) => old ? {
      ...old, opportunities: old.opportunities.map((record) => record.id === updated.id ? updated : record),
    } : old);
    invalidate();
  } });
  const selected = selectedId ? scored.find((r) => r.item.id === selectedId) ?? null : null;
  const base = import.meta.env.BASE_URL;
  const downloadTestCsv = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError('');
    try {
      saveTestCsv(await fetchTestCsv(base, window.location.href));
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Не удалось скачать CSV. Повторите попытку.');
    } finally {
      setDownloading(false);
    }
  };

  return <div className="page-enter real-page">
    {!favoritesOnly && <><div className="page-heading-row">
      <div><div className="overline"><span className="overline-mark" /> СОБСТВЕННЫЕ ДАННЫЕ, ПРОЗРАЧНЫЙ БАЛЛ</div><h1 className="page-title font-display">{importSection ? 'Импорт закупок' : 'Реальные закупки'}<span className="title-period">.</span></h1><p className="page-subtitle">Импортируйте CSV со ссылками на официальные источники — оценка считается по профилю компании.</p></div>
      <div className="heading-stat"><div className="heading-stat-icon"><Database size={17} /></div><div><strong data-testid="count-real">{realCount}</strong><span>реальных записей</span></div></div>
    </div>
    <div className="real-warn"><ShieldCheck size={16} className="shrink-0" /><span>Подлинность записей и ссылок автоматически не проверяется, сайты закупок не опрашиваются. Перед участием сверяйте данные с первоисточником.</span></div>

    <div className="real-grid">
      <section className="real-card">
        <h2>Формат CSV</h2>
        <p>UTF-8, до 1 МБ и 1000 строк, разделитель — запятая или точка с запятой. Обязательные столбцы:</p>
        <p style={{ fontFamily: 'var(--app-font-mono)' }}>{CSV_IMPORT_HEADERS.join(' · ')}</p>
        <ul>
          <li>Столбец «категория» необязателен, только если ниже вы явно выбираете категорию для всего файла. Категория не угадывается.</li>
          <li>Старый CSV-формат также поддерживается. «Дата публикации» необязательна и не подставляется, если её нет. В новом формате укажите площадку.</li>
          <li>Цена и описание могут быть пустыми; пустая цена показывается как «Бюджет неизвестен» и не подставляется.</li>
          <li>Цена — одна сумма в рублях без знака ₽: 900000 или 900000,25. Даты: ГГГГ-ММ-ДД или ДД.ММ.ГГГГ; дедлайн не раньше публикации. Ссылка — полный HTTPS-адрес.</li>
          <li>Пока вы не нажмёте «Импортировать», данные не сохраняются.</li>
          <li>По источнику и номеру обновляются уже сохранённые закупки. Избранное, статус и дата первого импорта сохраняются. Повторы внутри файла пропускаются.</li>
          <li>Любая ошибка в файле — ничего не сохраняется (всё или ничего).</li>
        </ul>
      </section>
      <section className="real-card">
        <h2>Импорт файла</h2>
        <div className="real-actions"><a className="button-secondary real-link" href={`${base}csv/dealpilot-test-five.csv`} download data-testid="csv-test-download"><Download size={13} /> Скачать тестовый CSV</a><span className="text-xs text-muted-foreground">5 вымышленных закупок — импортируйте только в тестовом режиме.</span></div>
        <div className="real-actions"><button type="button" className="button-secondary real-link" onClick={(event) => { event.preventDefault(); event.stopPropagation(); void downloadTestCsv(); }} disabled={downloading} aria-busy={downloading} data-testid="csv-modern-test-download"><Download size={13} />{downloading ? 'Скачиваем CSV…' : 'Скачать CSV нового формата — 3 тестовые закупки'}</button></div>
        {downloadError && <div className="form-error" role="alert" data-testid="csv-download-error">{downloadError}</div>}
        <div className="real-controls">
          <label><FileUp size={14} /><input type="file" accept=".csv,text/csv" onChange={onFile} disabled={importer.isPending || reading} data-testid="csv-file" /></label>
          <label>Категория файла<select value={defaultIndustry} disabled={importer.isPending || reading} onChange={(e) => { setDefaultIndustry(e.target.value); resetReport(); }} data-testid="csv-default-industry"><option value="">Не выбрана (из столбца)</option>{CSV_INDUSTRIES.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <label><input type="checkbox" checked={isTest} disabled={importer.isPending || reading} onChange={(e) => { setIsTest(e.target.checked); resetReport(); }} data-testid="csv-test-mode" />Тестовый режим (записи без реальных источников)</label>
        </div>
        {reading && <p role="status">Читаем файл…</p>}
        {fileError && <div className="form-error" role="alert" data-testid="csv-file-error">{fileError}</div>}
        {file && <p data-testid="csv-file-name">Файл: {file.name}</p>}
        {preview && <>
          <div className="real-summary" data-testid="csv-preview-summary"><span>строк: {preview.totalRows}</span><span>валидных строк: {preview.rows.length}</span><span>дубликатов в файле: {preview.duplicates}</span><span className={errors.length ? 'bad' : ''}>ошибок: {errors.length}</span></div>
          <p>Дубликаты уже сохранённых записей дополнительно проверяются сервером при импорте.</p>
          {preview.issues.length > 0 && <div className="real-issues" data-testid="csv-issues"><table><thead><tr><th>СТРОКА</th><th>ПОЛЕ</th><th>ТИП</th><th>СООБЩЕНИЕ</th></tr></thead><tbody>{preview.issues.map((i, n) => <tr key={n} data-testid={`csv-issue-${n}`}><td>{i.row > 0 ? i.row : 'Файл'}</td><td>{i.field}</td><td>{i.kind === 'error' ? 'Ошибка' : 'Дубликат'}</td><td>{i.message}</td></tr>)}</tbody></table></div>}
          {errors.length > 0 && <div className="form-error" role="alert">Исправьте ошибки в файле: пока они есть, импорт недоступен и ничего не сохранится.</div>}
          {preview.rows.length > 50 && <p>В предпросмотре первые 50 записей из {preview.rows.length}. Проверены все строки файла.</p>}
          {preview.rows.length > 0 && <div className="real-preview" data-testid="csv-preview"><table><thead><tr><th>СТРОКА</th><th>НАЗВАНИЕ</th><th>ЗАКАЗЧИК</th><th>РЕГИОН</th><th>КАТЕГОРИЯ</th><th>ЦЕНА</th><th>ПУБЛИКАЦИЯ</th><th>ДЕДЛАЙН</th><th>НОМЕР</th><th>ПЛОЩАДКА / ССЫЛКА</th></tr></thead><tbody>{preview.rows.slice(0, 50).map((r) => <tr key={r.row}><td>{r.row}</td><td>{r.title}</td><td>{r.buyer}</td><td>{r.region}</td><td>{r.industry}</td><td>{rubText(r.price)}</td><td>{date(r.publicationDate)}</td><td>{date(r.deadline)}</td><td>{r.procurementNumber}</td><td>{r.platform || 'Не указана'} · {r.sourceUrl}</td></tr>)}</tbody></table></div>}
        </>}
        <div className="real-actions"><button className="button-primary" disabled={!canImport} onClick={runImport} data-testid="csv-import">{importer.isPending ? 'Импортируем…' : isTest ? 'Импортировать как тестовые' : 'Импортировать'}</button>{!file && <span className="text-xs text-muted-foreground">Сначала выберите файл</span>}</div>
        {importer.isError && <div className="form-error" role="alert" data-testid="csv-import-error">{importer.error instanceof Error ? importer.error.message : 'Импорт не выполнен.'} <button className="reset-filter" onClick={runImport}>Повторить</button></div>}
        {result && <div className={result.issues.some((i) => i.kind === 'error') ? 'form-error' : 'real-ok'} role="status" data-testid="csv-import-result">Импортировано: {result.imported}; обновлено: {result.updated}; повторов внутри файла пропущено: {result.duplicates}; всего строк: {result.totalRows}.{result.issues.some((i) => i.kind === 'error') && ' Файл содержит ошибки, данные не сохранены.'}</div>}
        {result && result.issues.length > 0 && <div className="real-issues" data-testid="csv-server-issues"><table><thead><tr><th>СТРОКА</th><th>ПОЛЕ</th><th>СООБЩЕНИЕ СЕРВЕРА</th></tr></thead><tbody>{result.issues.map((issue, index) => <tr key={index}><td>{issue.row || 'Файл'}</td><td>{issue.field}</td><td>{issue.message}</td></tr>)}</tbody></table></div>}
      </section>
    </div></>}

    <section className="opportunity-panel">
      <div className="panel-heading">
        <div><div className="panel-title-line"><h2>{favoritesOnly ? 'Избранное из CSV' : mode === 'real' ? 'Импортированные закупки' : 'Тестовые записи'}</h2><span className="count-chip" data-testid="count-visible">{rows.length}</span></div><p>{mode === 'real' ? `Реальных: ${realCount}. Тестовые (${testCount}) не входят в эту статистику.` : `Тестовые записи: ${testCount}. Они отделены от реальных и не имеют источников.`} Высоких совпадений: {strong}.</p></div>
        <label className="real-sort"><span className="sr-only">Режим данных</span><select value={mode} onChange={(e) => { setMode(e.target.value as 'real' | 'test'); setSelectedId(null); }} data-testid="csv-data-mode"><option value="real">Реальные ({realCount})</option><option value="test">Тестовые ({testCount})</option></select></label>
      </div>
      <div className="filter-bar">
        <label className="search-field"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по названию, заказчику, номеру…" data-testid="imported-search" /></label>
        <label className="minimum-score"><span>Балл от</span><input type="number" min="0" max="100" value={minScore} onChange={(e) => setMinScore(e.target.value)} aria-label="Минимальный балл" placeholder="0" data-testid="imported-min-score" /><b>%</b></label>
        <label className="suitable-filter"><input type="checkbox" checked={onlySuitable} onChange={(e) => setOnlySuitable(e.target.checked)} data-testid="imported-only-suitable" /><span>Только подходящие</span></label>
        <label className="real-sort"><span className="sr-only">Регион</span><select value={region} onChange={(e) => setRegion(e.target.value)} data-testid="imported-region"><option value="">Все регионы</option>{[...new Set(scored.map((r) => r.item.region))].sort().map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="real-sort"><span className="sr-only">Категория</span><select value={category} onChange={(e) => setCategory(e.target.value)} data-testid="imported-category"><option value="">Все категории</option>{CSV_INDUSTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="budget-filter"><span className="budget-prefix">Бюджет от</span><input type="number" min="0" value={minBudget} onChange={(e) => setMinBudget(e.target.value)} aria-label="Минимальный бюджет" data-testid="imported-min-budget" /><span className="budget-prefix">₽</span></label>
        <label className="budget-filter"><span className="budget-prefix">до</span><input type="number" min="0" value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} aria-label="Максимальный бюджет" data-testid="imported-max-budget" /><span className="budget-prefix">₽</span></label>
        {!favoritesOnly && <label className="suitable-filter"><input type="checkbox" checked={onlyFavorites} onChange={(e) => setOnlyFavorites(e.target.checked)} data-testid="imported-only-favorites" /><span>Избранное</span></label>}
        <label className="real-sort"><span className="text-xs text-muted-foreground">Сортировка</span><select value={sort} onChange={(e) => setSort(e.target.value as Sort)} data-testid="csv-sort"><option value="score">Балл: по убыванию</option><option value="budget-asc">Бюджет: по возрастанию</option><option value="budget-desc">Бюджет: по убыванию</option><option value="deadline-asc">Срок: по возрастанию</option><option value="deadline-desc">Срок: по убыванию</option></select></label>
        {hasFilters && <button className="reset-filter" onClick={() => { setQuery(''); setMinScore(''); setOnlySuitable(false); setRegion(''); setCategory(''); setMinBudget(''); setMaxBudget(''); setOnlyFavorites(false); }}><FilterX size={14} /><span>Сбросить</span></button>}
      </div>
      {updater.isError && <div className="form-error state-error" role="alert">{updater.error instanceof Error ? updater.error.message : 'Не удалось сохранить изменения.'}</div>}
      {list.isLoading ? <div style={{ padding: 20 }} role="status" aria-label="Загрузка"><div className="skeleton-line" /><div className="skeleton-card" style={{ marginTop: 12 }} /></div>
        : list.isError ? <div className="empty-state"><strong>Не удалось загрузить записи</strong><p>Проверьте соединение и повторите.</p><button className="button-secondary" onClick={() => void list.refetch()} data-testid="button-retry-imported">Повторить</button></div>
        : <div className="table-scroll" tabIndex={0} role="region" aria-label="Таблица закупок с горизонтальной прокруткой"><table className="opportunity-table">
          <thead><tr><th className="score-col">БАЛЛ</th><th>ЗАКУПКА</th><th>ЗАКАЗЧИК</th><th>ОТРАСЛЬ / РЕГИОН</th><th>БЮДЖЕТ</th><th>СРОК</th><th>СТАТУС</th><th>ИСТОЧНИК</th><th aria-label="Действия" /></tr></thead>
          <tbody>
            {rows.map(({ item, opp, breakdown }) => <tr key={item.id} className="opportunity-row" tabIndex={0} onClick={() => setSelectedId(item.id)} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) setSelectedId(item.id); }} data-testid={`imported-row-${item.id}`}>
              <td className="score-col"><ScorePill score={breakdown.total} reason={breakdown.criteria.map((c) => `${c.label}: ${c.explanation}`).join('\n')} /></td>
              <td><div className="opp-title-cell"><strong>{item.title}{item.isTest && <span className="test-badge">ТЕСТ</span>}</strong><span>№ {item.procurementNumber} · опубликовано {date(item.publicationDate)}</span></div></td>
              <td className="buyer-cell">{item.buyer}</td>
              <td><div className="industry-region"><span>{item.industry}</span><small><MapPin size={11} />{item.region}</small></div></td>
              <td className="budget-cell" title={breakdown.budget.explanation}><BudgetAmount opportunity={opp} />{breakdown.budget.status !== 'unknown' && <span className={`budget-assessment budget-${breakdown.budget.status}`}>{breakdown.budget.label}</span>}</td>
              <td className="deadline-cell"><CalendarDays size={13} />{date(item.deadline)}</td>
              <td onClick={(e) => e.stopPropagation()}><select className="row-status-select" value={item.status} aria-label={`Статус: ${item.title}`} onChange={(e) => change(item.id, item.favorite, e.target.value as OpportunityStatus)} disabled={updater.isPending} data-testid={`imported-status-${item.id}`}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></td>
              <td onClick={(e) => e.stopPropagation()}><SourceAction item={item} /></td>
              <td onClick={(e) => e.stopPropagation()}><div className="row-actions"><button className={`row-favorite ${item.favorite ? 'is-favorite' : ''}`} aria-pressed={item.favorite} aria-label={item.favorite ? 'Убрать из избранного' : 'Добавить в избранное'} onClick={() => change(item.id, !item.favorite, item.status)} disabled={updater.isPending} data-testid={`imported-favorite-${item.id}`}><Heart size={15} fill={item.favorite ? 'currentColor' : 'none'} /></button></div></td>
            </tr>)}
            {rows.length === 0 && <tr><td colSpan={9}><div className="empty-state"><div className="empty-icon"><Building2 size={19} /></div><strong>{hasFilters ? 'Ничего не подошло под фильтры' : mode === 'real' ? 'Реальные закупки ещё не импортированы' : 'Тестовых записей нет'}</strong><p>{hasFilters ? 'Измените условия поиска.' : 'Загрузите CSV выше. До импорта данные нигде не сохраняются.'}</p></div></td></tr>}
          </tbody>
        </table></div>}
      <div className="table-footer"><span>Показано {rows.length} из {scored.length}. Таблицу можно прокручивать по горизонтали. Неизвестный бюджет — цена не указана.</span><span><span className="footer-dot" /> Оценка рассчитывается на устройстве</span></div>
    </section>

    {selected && <OpportunityDetails opportunity={selected.opp} profile={profile}
      state={{ opportunityId: selected.opp.id, favorite: selected.item.favorite, status: selected.item.status, updatedAt: '' }}
      onClose={() => setSelectedId(null)} onChangeState={(_id, s) => change(selected.item.id, s.favorite, s.status)} statePending={updater.isPending}
      dataNotice={selected.item.isTest ? { title: 'Тестовая запись — вымышленные данные', footnote: 'Тестовая запись не является реальной закупкой и не входит в реальную статистику.' } : { title: 'Импортировано из вашего CSV', footnote: 'Подлинность записи и ссылки автоматически не проверялась. Сверьте данные с первоисточником.' }}
      metadata={<div className="real-meta" data-testid="imported-metadata"><span>Дата публикации: {date(selected.item.publicationDate)}</span><span>Номер закупки: {selected.item.procurementNumber}</span><span>Цена: {rubText(selected.item.price)}</span><span>Площадка: {selected.item.platform || 'Не указана'}</span><span>Источник: {selected.item.sourceUrl}</span><span>Дата первого импорта: {new Date(selected.item.importedAt).toLocaleString('ru-RU')}</span><SourceAction item={selected.item} /></div>} />}
  </div>;
}
