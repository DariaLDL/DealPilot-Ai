import { useMemo, useState, type ReactNode } from 'react';
import { Link, Route, Router as WouterRouter, Switch, useLocation } from 'wouter';
import { ArrowDownRight, ArrowUpRight, Building2, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardList, Database, FilterX, Gauge, MapPin, Menu, Search, Settings2, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { opportunities, industries, regions, type Opportunity } from './data/opportunities';
import { defaultProfile, scoreOpportunity, type CompanyProfile, type ScoreBreakdown } from './lib/scoring';
import NotFound from '@/pages/not-found';

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const rub = (value: number) => `${money.format(value)} ₽`;
const scoreText = (value: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value);
const deadlineLabel = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU').format(new Date(year, month - 1, day));
};
const initialProfile = (): CompanyProfile => {
  try {
    const stored = localStorage.getItem('dealpilot-company-profile');
    if (stored) return { ...defaultProfile, ...JSON.parse(stored) };
  } catch {
    // Keep a usable default profile when local storage is unavailable or malformed.
  }
  return defaultProfile;
};

function ScorePill({ score, large = false }: { score: number; large?: boolean }) {
  const color = score >= 70 ? 'score-strong' : score >= 40 ? 'score-mid' : 'score-low';
  return <span className={`score-pill ${color} ${large ? 'score-pill-large' : ''}`} data-testid="score-total">{scoreText(score)}<span className="score-percent">%</span></span>;
}

function BrandMark() {
  return <div className="flex items-center gap-3">
    <div className="brand-mark"><span /><span /><span /><span /></div>
    <div><div className="font-display text-[17px] font-extrabold leading-none tracking-[-.05em] text-sidebar-foreground">dealpilot<span className="text-accent">.</span></div><div className="mt-1 text-[9px] font-semibold uppercase tracking-[.18em] text-sidebar-foreground/50">AI · procurement fit</div></div>
  </div>;
}

function Shell({ children, profile }: { children: ReactNode; profile: CompanyProfile }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = [
    { href: '/', label: 'Возможности', icon: ClipboardList },
    { href: '/profile', label: 'Профиль компании', icon: Building2 },
    { href: '/scoring', label: 'Как считаем', icon: Gauge },
  ];
  return <div className="min-h-[100dvh] bg-background">
    <aside className={`app-sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><BrandMark /><button className="mobile-close" aria-label="Закрыть меню" onClick={() => setMobileOpen(false)} data-testid="button-close-menu"><X size={18} /></button></div>
      <div className="workspace-tag"><span className="workspace-dot" /> РАБОЧЕЕ ПРОСТРАНСТВО</div>
      <nav className="sidebar-nav" aria-label="Основная навигация">
        <div className="nav-caption">РАБОЧИЙ СТОЛ</div>
        {nav.map(({ href, label, icon: Icon }) => <Link href={href} key={href} onClick={() => setMobileOpen(false)} className={`nav-link ${location === href ? 'nav-link-active' : ''}`} data-testid={`link-${href === '/' ? 'opportunities' : href.slice(1)}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{location === href && <ChevronRight size={14} className="nav-chevron" />}</Link>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-trust"><ShieldCheck size={15} /><span>Локальный демо-режим</span></div>
        <div className="company-mini"><div className="company-avatar">{profile.companyName.replace(/[^А-ЯA-Z]/g, '').slice(0, 2) || 'СГ'}</div><div className="min-w-0"><div className="truncate text-xs font-semibold text-sidebar-foreground">{profile.companyName}</div><div className="mt-0.5 text-[10px] text-sidebar-foreground/50">Профиль для оценки</div></div><Settings2 size={14} className="ml-auto shrink-0 text-sidebar-foreground/45" /></div>
        <div className="sidebar-version">DEALPILOT AI <span>v0.1 · ДЕМО</span></div>
      </div>
    </aside>
    {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label="Закрыть меню" />}
    <main className="main-shell">
      <header className="topbar">
        <button onClick={() => setMobileOpen(true)} className="mobile-menu-button" aria-label="Открыть меню" data-testid="button-open-menu"><Menu size={19} /></button>
        <div className="breadcrumb"><span>DealPilot</span><ChevronRight size={13} /><strong>{location === '/profile' ? 'Профиль компании' : location === '/scoring' ? 'Логика оценки' : 'Возможности'}</strong></div>
        <div className="topbar-right"><span className="local-indicator"><i /> Все данные локальные</span><div className="topbar-avatar">{profile.companyName.replace(/[^А-ЯA-Z]/g, '').slice(0, 2) || 'СГ'}</div></div>
      </header>
      <div className="content-area">{children}</div>
    </main>
  </div>;
}

function ScoreBreakdownView({ breakdown }: { breakdown: ScoreBreakdown }) {
  const rows = [
    { label: 'Отрасль', points: breakdown.industry, max: 30, help: 'Точное совпадение отрасли компании и закупки' },
    { label: 'Регион', points: breakdown.region, max: 25, help: 'Домашний регион или регион из списка целевых' },
    { label: 'Ключевые слова', points: breakdown.keywords, max: 25, help: `${breakdown.matchedKeywords.length} из ${breakdown.profileKeywords.length} совпадений` },
    { label: 'Бюджет', points: breakdown.budget, max: 20, help: 'Весь диапазон закупки внутри вашего бюджета' },
  ];
  return <div className="score-breakdown" data-testid="score-breakdown">
    {rows.map((row) => <div className="score-factor" key={row.label}>
      <div className="flex items-center justify-between gap-3"><div className="min-w-0"><div className="text-sm font-semibold">{row.label}</div><div className="mt-0.5 text-xs text-muted-foreground">{row.help}</div></div><div className="score-points">{scoreText(row.points)}<span> / {row.max}</span></div></div>
      <div className="factor-track"><span style={{ width: `${(row.points / row.max) * 100}%` }} /></div>
    </div>)}
    {breakdown.profileKeywords.length > 0 && <div className="matched-keywords"><span>Совпали:</span>{breakdown.matchedKeywords.length ? breakdown.matchedKeywords.map((word) => <span className="keyword-chip" key={word}>{word}</span>) : <em>пока нет совпадений</em>}</div>}
  </div>;
}

function OpportunityDetails({ opportunity, profile, onClose }: { opportunity: Opportunity; profile: CompanyProfile; onClose: () => void }) {
  const score = scoreOpportunity(opportunity, profile);
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} data-testid="opportunity-detail-overlay">
    <section className="detail-drawer page-enter" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="drawer-top"><div className="drawer-eyebrow"><span className="eyebrow-dot" /> КАРТОЧКА ВОЗМОЖНОСТИ</div><button className="icon-button" onClick={onClose} aria-label="Закрыть карточку" data-testid="button-close-details"><X size={19} /></button></div>
      <div className="detail-content">
        <div className="detail-meta"><span>{opportunity.industry}</span><span className="meta-divider" /><span><MapPin size={12} />{opportunity.region}</span></div>
        <h2 id="detail-title" className="detail-title font-display">{opportunity.title}</h2>
        <div className="buyer-line"><Building2 size={15} /><span>{opportunity.buyer}</span></div>
        <div className="detail-demo-note"><Database size={14} /><span>Демо-данные — не реальные закупки</span></div>
        <div className="detail-score-card">
          <div className="detail-score-heading"><div><div className="mini-label">СОВПАДЕНИЕ С ПРОФИЛЕМ</div><div className="text-xs text-muted-foreground">Оценка обновляется с профилем</div></div><ScorePill score={score.total} large /></div>
          <ScoreBreakdownView breakdown={score} />
        </div>
        <div className="detail-info-grid">
          <div className="detail-info-block"><span className="mini-label">БЮДЖЕТ ЗАКУПКИ</span><strong>{rub(opportunity.budgetMin)} – {rub(opportunity.budgetMax)}</strong></div>
          <div className="detail-info-block"><span className="mini-label">СРОК ПОДАЧИ</span><strong><CalendarDays size={14} />{deadlineLabel(opportunity.deadline)}</strong></div>
        </div>
        <section className="detail-section"><h3>О возможности</h3><p>{opportunity.description}</p></section>
        <section className="detail-section"><h3>Ключевые слова</h3><div className="flex flex-wrap gap-2">{opportunity.keywords.map((item) => <span className="keyword-chip" key={item}>{item}</span>)}</div></section>
        <div className="detail-footnote">Запись создана для демонстрации работы DealPilot AI. Она не является официальным объявлением о закупке.</div>
      </div>
    </section>
  </div>;
}

function Dashboard({ profile }: { profile: CompanyProfile }) {
  const [query, setQuery] = useState('');
  const [industry, setIndustry] = useState('');
  const [region, setRegion] = useState('');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const profileSignature = JSON.stringify(profile);
  const filtered = useMemo(() => opportunities.map((opportunity) => ({ opportunity, score: scoreOpportunity(opportunity, profile).total }))
    .filter(({ opportunity }) => {
      const haystack = [opportunity.title, opportunity.buyer, opportunity.description, opportunity.industry, opportunity.region, ...opportunity.keywords].join(' ').toLocaleLowerCase('ru');
      return (!query || haystack.includes(query.trim().toLocaleLowerCase('ru')))
        && (!industry || opportunity.industry === industry)
        && (!region || opportunity.region === region)
        && (!minBudget || opportunity.budgetMax >= Number(minBudget))
        && (!maxBudget || opportunity.budgetMin <= Number(maxBudget));
    }).sort((a, b) => b.score - a.score || a.opportunity.deadline.localeCompare(b.opportunity.deadline)), [query, industry, region, minBudget, maxBudget, profileSignature]);
  const reset = () => { setQuery(''); setIndustry(''); setRegion(''); setMinBudget(''); setMaxBudget(''); };
  const hasFilters = !!(query || industry || region || minBudget || maxBudget);
  const strongMatches = filtered.filter((item) => item.score >= 70).length;
  return <div className="page-enter">
    <div className="page-heading-row">
      <div><div className="overline"><span className="overline-mark" /> ПРОЦЕНТ ОТБОРА, А НЕ ШУМ</div><h1 className="page-title font-display">Возможности<span className="title-period">.</span></h1><p className="page-subtitle">Оцените соответствие закупок профилю компании — до того, как тратить время на детали.</p></div>
      <div className="heading-stat"><div className="heading-stat-icon"><Sparkles size={17} /></div><div><strong>{strongMatches}</strong><span>высоких совпадений</span></div></div>
    </div>
    <div className="demo-banner" data-testid="demo-data-notice"><div className="demo-banner-icon"><Database size={16} /></div><div><strong>Демо-данные — не реальные закупки</strong><span>20 вымышленных возможностей для оценки работы DealPilot AI. Данные остаются в вашем браузере.</span></div><span className="demo-banner-tag">ТЕСТОВАЯ СРЕДА</span></div>
    <div className="overview-strip">
      <div className="overview-cell"><span className="overview-icon"><ClipboardList size={16} /></span><div><strong>{filtered.length}<small> / 20</small></strong><span>возможностей в списке</span></div></div>
      <div className="overview-cell"><span className="overview-icon gold"><ArrowUpRight size={17} /></span><div><strong>{strongMatches}</strong><span>совпадений от 70%</span></div></div>
      <div className="overview-cell"><span className="overview-icon muted"><Building2 size={16} /></span><div><strong className="truncate overview-profile">{profile.companyName}</strong><span>активный профиль</span></div></div>
      <Link href="/profile" className="overview-action" data-testid="link-edit-profile">Настроить профиль <ChevronRight size={15} /></Link>
    </div>
    <section className="opportunity-panel">
      <div className="panel-heading">
        <div><div className="panel-title-line"><h2>Подходящие возможности</h2><span className="count-chip">{filtered.length}</span></div><p>Сначала — те, что ближе к вашему профилю</p></div>
        <div className="table-context"><SlidersHorizontal size={14} /> РАНЖИРОВАНО ПО СООТВЕТСТВИЮ</div>
      </div>
      <div className="filter-bar">
        <label className="search-field"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по названию, заказчику, словам…" data-testid="input-search" /><kbd>⌘ K</kbd></label>
        <label className="filter-select-wrap"><span className="sr-only">Отрасль</span><select value={industry} onChange={(e) => setIndustry(e.target.value)} data-testid="filter-industry"><option value="">Все отрасли</option>{industries.map((item) => <option key={item} value={item}>{item}</option>)}</select><ChevronDown size={13} /></label>
        <label className="filter-select-wrap region-filter"><span className="sr-only">Регион</span><select value={region} onChange={(e) => setRegion(e.target.value)} data-testid="filter-region"><option value="">Все регионы</option>{regions.map((item) => <option key={item} value={item}>{item}</option>)}</select><ChevronDown size={13} /></label>
        <div className="budget-filter"><span className="budget-prefix">₽</span><input type="number" min="0" value={minBudget} onChange={(e) => setMinBudget(e.target.value)} placeholder="От" aria-label="Минимальный бюджет закупки" data-testid="filter-budget-min" /><span className="budget-separator">—</span><input type="number" min="0" value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} placeholder="До" aria-label="Максимальный бюджет закупки" data-testid="filter-budget-max" /></div>
        {hasFilters && <button className="reset-filter" onClick={reset} data-testid="button-reset-filters"><FilterX size={14} /><span>Сбросить</span></button>}
      </div>
      <div className="table-scroll">
        <table className="opportunity-table">
          <thead><tr><th className="score-col">FIT</th><th>ВОЗМОЖНОСТЬ</th><th>ЗАКАЗЧИК</th><th>ОТРАСЛЬ / РЕГИОН</th><th>БЮДЖЕТ</th><th>СРОК</th><th></th></tr></thead>
          <tbody>
            {filtered.map(({ opportunity, score }) => <tr key={opportunity.id} onClick={() => setSelected(opportunity)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSelected(opportunity); }} className="opportunity-row" data-testid={`row-opportunity-${opportunity.id}`}>
              <td className="score-col"><ScorePill score={score} /></td>
              <td><div className="opp-title-cell"><strong>{opportunity.title}</strong><span>{opportunity.keywords.slice(0, 2).join(' · ')}</span></div></td>
              <td className="buyer-cell">{opportunity.buyer}</td>
              <td><div className="industry-region"><span>{opportunity.industry}</span><small><MapPin size={11} />{opportunity.region}</small></div></td>
              <td className="budget-cell">{rub(opportunity.budgetMin)}<span>{rub(opportunity.budgetMax)}</span></td>
              <td className="deadline-cell"><CalendarDays size={13} />{deadlineLabel(opportunity.deadline)}</td>
              <td><button className="row-open" tabIndex={-1} aria-label={`Открыть: ${opportunity.title}`}><ChevronRight size={16} /></button></td>
            </tr>)}
            {filtered.length === 0 && <tr><td colSpan={7}><div className="empty-state"><div className="empty-icon"><Search size={19} /></div><strong>Ничего не подошло под фильтры</strong><p>Измените запрос или сбросьте условия — покажем все 20 демо-возможностей.</p><button onClick={reset} className="button-secondary" data-testid="button-empty-reset">Сбросить фильтры</button></div></td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-footer"><span>Показано {filtered.length} из 20 демо-возможностей</span><span><span className="footer-dot" /> Оценка рассчитывается на устройстве</span></div>
    </section>
    <div className="dashboard-foot"><span><CircleHelp size={14} /> Оценка помогает сравнивать соответствие, но не гарантирует результат участия.</span><Link href="/scoring" data-testid="link-scoring-help">Как формируется оценка <ArrowUpRight size={14} /></Link></div>
    {selected && <OpportunityDetails opportunity={selected} profile={profile} onClose={() => setSelected(null)} />}
  </div>;
}

function ProfilePage({ profile, updateProfile }: { profile: CompanyProfile; updateProfile: (profile: CompanyProfile) => void }) {
  const [saved, setSaved] = useState(false);
  const setField = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
    updateProfile({ ...profile, [key]: value });
    setSaved(false);
  };
  const toggleRegion = (value: string) => setField('targetRegions', profile.targetRegions.includes(value) ? profile.targetRegions.filter((item) => item !== value) : [...profile.targetRegions, value]);
  const save = () => { localStorage.setItem('dealpilot-company-profile', JSON.stringify(profile)); setSaved(true); window.setTimeout(() => setSaved(false), 2600); };
  return <div className="page-enter">
    <div className="page-heading-row profile-heading">
      <div><div className="overline"><span className="overline-mark" /> ОСНОВА ТОЧНОГО ОТБОРА</div><h1 className="page-title font-display">Профиль компании<span className="title-period">.</span></h1><p className="page-subtitle">Расскажите DealPilot, где и на каких условиях вы работаете.</p></div>
      <button className="button-primary save-top" onClick={save} data-testid="button-save-profile">{saved ? <Check size={16} /> : null}{saved ? 'Сохранено' : 'Сохранить профиль'}</button>
    </div>
    <div className="profile-layout">
      <div className="profile-form-card">
        <div className="form-card-heading"><div className="form-section-icon"><Building2 size={17} /></div><div><h2>О компании</h2><p>Основная информация для оценки соответствия</p></div></div>
        <label className="form-field"><span>Название компании</span><input value={profile.companyName} onChange={(e) => setField('companyName', e.target.value)} placeholder="Например, ООО «Вектор»" data-testid="input-company-name" /></label>
        <div className="form-two-col">
          <label className="form-field"><span>Основная отрасль</span><div className="select-control"><select value={profile.industry} onChange={(e) => setField('industry', e.target.value)} data-testid="input-company-industry">{industries.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></div></label>
          <label className="form-field"><span>Домашний регион</span><div className="select-control"><select value={profile.homeRegion} onChange={(e) => setField('homeRegion', e.target.value)} data-testid="input-home-region">{regions.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={15} /></div></label>
        </div>
        <div className="form-divider" />
        <div className="form-section-heading"><div><h3>География работы</h3><p>Отметьте регионы, в которых готовы участвовать</p></div><span className="selected-count">{profile.targetRegions.length} выбрано</span></div>
        <div className="region-grid">{regions.map((item) => <label className={`region-option ${profile.targetRegions.includes(item) ? 'region-option-selected' : ''}`} key={item} data-testid={`region-option-${regions.indexOf(item)}`}><input type="checkbox" checked={profile.targetRegions.includes(item)} onChange={() => toggleRegion(item)} /><span className="custom-check">{profile.targetRegions.includes(item) && <Check size={11} />}</span><span>{item}</span></label>)}</div>
        <div className="form-divider" />
        <div className="form-section-heading"><div><h3>Рабочий бюджет</h3><p>В зачёт идут только закупки, целиком попадающие в диапазон</p></div><span className="rub-mark">₽</span></div>
        <div className="form-two-col budget-inputs">
          <label className="form-field"><span>Минимум, ₽</span><input type="number" min="0" value={profile.minBudgetRub} onChange={(e) => setField('minBudgetRub', Number(e.target.value))} data-testid="input-min-budget" /></label>
          <label className="form-field"><span>Максимум, ₽</span><input type="number" min="0" value={profile.maxBudgetRub} onChange={(e) => setField('maxBudgetRub', Number(e.target.value))} data-testid="input-max-budget" /></label>
        </div>
        <div className="form-divider" />
        <label className="form-field"><span>Ключевые слова</span><textarea rows={3} value={profile.keywords} onChange={(e) => setField('keywords', e.target.value)} placeholder="монтаж, проектирование, оборудование" data-testid="input-profile-keywords" /><small>Разделяйте слова запятыми. Чем точнее список, тем полезнее оценка.</small></label>
        <div className="form-actions"><span>{saved ? <><Check size={14} /> Профиль сохранён в этом браузере</> : 'Изменения сразу влияют на оценку возможностей'}</span><button className="button-primary" onClick={save} data-testid="button-save-profile-bottom">{saved ? 'Сохранено' : 'Сохранить изменения'}</button></div>
      </div>
      <aside className="profile-aside">
        <div className="profile-live-card"><div className="live-card-top"><span><i /> АКТИВНЫЙ ПРОФИЛЬ</span><Sparkles size={16} /></div><div className="profile-monogram">{profile.companyName.replace(/[^А-ЯA-Z]/g, '').slice(0, 2) || 'СГ'}</div><h3>{profile.companyName || 'Название компании'}</h3><p>{profile.industry || 'Отрасль'} <span>·</span> {profile.homeRegion}</p><div className="live-card-divider" /><div className="live-metric-row"><span>Диапазон бюджета</span><strong>{rub(profile.minBudgetRub)} – {rub(profile.maxBudgetRub)}</strong></div><div className="live-metric-row"><span>Целевые регионы</span><strong>{profile.targetRegions.length}</strong></div><div className="live-metric-row"><span>Ключевые слова</span><strong>{profile.keywords.split(',').filter((word) => word.trim()).length}</strong></div><div className="live-card-note"><ArrowDownRight size={15} /> Оценки пересчитаны мгновенно</div></div>
        <div className="tip-card"><div className="tip-icon"><CircleHelp size={17} /></div><strong>Профиль точнее — меньше шума</strong><p>Укажите узкие ключевые слова, реальную географию и бюджет, в котором комфортно работать.</p><Link href="/scoring" data-testid="link-profile-scoring">Как работает оценка <ChevronRight size={14} /></Link></div>
      </aside>
    </div>
  </div>;
}

function ScoringPage() {
  const factors = [
    { number: '01', title: 'Отрасль', points: 30, tone: 'teal', description: 'Точное совпадение отрасли компании с отраслью возможности даёт 30 баллов. Если отрасли различаются — 0.', example: 'Строительство → Строительство' },
    { number: '02', title: 'Регион', points: 25, tone: 'gold', description: '25 баллов начисляются, если регион возможности совпадает с домашним регионом или добавлен в список целевых.', example: 'Домашний или выбранный целевой регион' },
    { number: '03', title: 'Ключевые слова', points: 25, tone: 'blue', description: 'Доля совпавших ключевых слов из профиля, найденных в названии, заказчике, описании и тегах. Совпавшие слова учитываются один раз.', example: '25 × совпадения / все слова профиля' },
    { number: '04', title: 'Бюджет', points: 20, tone: 'coral', description: '20 баллов — только когда весь диапазон бюджета возможности помещается в диапазон компании. Частичное пересечение не засчитывается.', example: 'Весь диапазон закупки внутри вашего' },
  ];
  return <div className="page-enter">
    <div className="page-heading-row scoring-heading">
      <div><div className="overline"><span className="overline-mark" /> ПОНЯТНЫЙ АЛГОРИТМ</div><h1 className="page-title font-display">Как считаем<span className="title-period">.</span></h1><p className="page-subtitle">Никакой магии: четыре явных сигнала, прозрачные веса и воспроизводимый результат.</p></div>
      <div className="score-total-emblem"><div className="emblem-number">100</div><span>БАЛЛОВ МАКСИМУМ</span></div>
    </div>
    <div className="scoring-intro"><div className="scoring-intro-mark"><Gauge size={20} /></div><div><strong>Оценка — ориентир для принятия решения</strong><p>Каждая возможность оценивается заново при изменении профиля. Балл рассчитывается в браузере и не сохраняется в записи.</p></div></div>
    <div className="scoring-layout">
      <section className="factor-list" aria-label="Факторы оценки">
        {factors.map((factor) => <article className="factor-card" key={factor.number} data-testid={`factor-${factor.number}`}>
          <div className={`factor-number ${factor.tone}`}>{factor.number}</div><div className="factor-copy"><div className="factor-title-row"><h2>{factor.title}</h2><div className="factor-weight">{factor.points}<span> баллов</span></div></div><p>{factor.description}</p><div className="factor-example"><span>ПРАВИЛО</span>{factor.example}</div><div className={`factor-scale ${factor.tone}`}><span style={{ width: `${factor.points}%` }} /></div></div>
        </article>)}
      </section>
      <aside className="formula-aside">
        <div className="formula-card"><div className="mini-label">ФОРМУЛА</div><h3>Ваш fit-score</h3><div className="formula-equation"><span>30</span><i>+</i><span>25</span><i>+</i><span>25</span><i>+</i><span>20</span></div><div className="formula-labels"><span>отрасль</span><span>регион</span><span>слова</span><span>бюджет</span></div><div className="formula-result"><span>ИТОГОВАЯ ОЦЕНКА</span><strong>0—100</strong></div></div>
        <div className="deterministic-card"><div><ShieldCheck size={17} /><strong>Детерминированная логика</strong></div><p>При одинаковом профиле и данных результат всегда одинаков. Без случайных коэффициентов и скрытых факторов.</p><div className="deterministic-badge"><Check size={13} /> Пересчитывается на каждом изменении</div></div>
      </aside>
    </div>
    <div className="scoring-bottom-note"><Database size={15} /><span><strong>Только демонстрационные записи.</strong> Все 20 возможностей вымышлены и не связаны с реальными закупками или источниками данных.</span><Link href="/" data-testid="link-back-opportunities">К возможностям <ChevronRight size={14} /></Link></div>
  </div>;
}

function AppBody() {
  const [profile, setProfile] = useState<CompanyProfile>(initialProfile);
  const updateProfile = (next: CompanyProfile) => {
    setProfile(next);
    try { localStorage.setItem('dealpilot-company-profile', JSON.stringify(next)); } catch { /* In-memory editing still works. */ }
  };
  return <Shell profile={profile}><Switch>
    <Route path="/" component={() => <Dashboard profile={profile} />} />
    <Route path="/profile" component={() => <ProfilePage profile={profile} updateProfile={updateProfile} />} />
    <Route path="/scoring" component={ScoringPage} />
    <Route component={NotFound} />
  </Switch></Shell>;
}

function App() {
  return <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><AppBody /></WouterRouter>;
}

export default App;
