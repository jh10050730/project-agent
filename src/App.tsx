import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, CheckCheck, ChevronRight, Clock3, Copy, FileText, Folder, FolderPlus, LayoutGrid, ListFilter, NotebookPen, Pencil, Plus, Presentation, Search, Sparkles, Trash2, X } from 'lucide-react';
import { Button, Count, Modal, NoticeContext, PillTabs } from '@/components/ui/corbel-project-dashboard';
import { STATUS, STORAGE_KEY, dateValue, dayLabel, daysLeft, demoProjects, filterProjects, isDue, makeDraft, parseProjects, saveProjects, today, uid, validDate } from '@/lib/model';
import type { Entry, Project, Status } from '@/lib/model';

type View = 'dashboard' | 'projects' | 'records' | 'drafts';
type Panel = { type: 'new' } | { type: 'edit' | 'detail' | 'delete'; id: string } | { type: 'notifications' } | { type: 'draft'; id: string; kind: 'report' | 'slides' } | null;
const NAV = [{ id: 'dashboard', label: '대시보드', icon: LayoutGrid }, { id: 'projects', label: '프로젝트', icon: Folder }, { id: 'records', label: '작업 기록', icon: NotebookPen }, { id: 'drafts', label: '문서 만들기', icon: FileText }] as const;
const shortDate = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;
const discard = () => window.confirm('입력 중인 내용이 있습니다. 저장하지 않고 닫을까요?');

function ProjectForm({ project, onSave, onClose }: { project?: Project; onSave: (value: Pick<Project, 'name' | 'description' | 'deadline'>) => boolean; onClose: () => void }) {
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim(); const description = String(data.get('description')).trim(); const deadline = String(data.get('deadline'));
    if (!name || !validDate(deadline)) { setError('프로젝트 이름과 올바른 마감일을 입력해 주세요.'); return; }
    onSave({ name, description, deadline });
  }
  return <Modal title={project ? '프로젝트 수정' : '새로운 시작을 만들어 볼까요?'} eyebrow={project ? 'EDIT PROJECT' : 'NEW PROJECT'} onClose={() => { if (!dirty || discard()) onClose(); }}>
    <form onSubmit={submit} onChange={() => setDirty(true)} className="stack">
      <label>프로젝트 이름 <span className="required">필수</span><input name="name" defaultValue={project?.name} maxLength={80} required autoFocus placeholder="어떤 프로젝트를 시작하나요?" /></label>
      <label>간단한 설명<textarea name="description" defaultValue={project?.description} maxLength={1200} rows={3} placeholder="목표와 만들고 싶은 내용을 적어 주세요." /></label>
      <label>마감일 <span className="required">필수</span><input type="date" name="deadline" required defaultValue={project?.deadline} min="2000-01-01" max="9999-12-31" /></label>
      {!project && <p className="helper">새 프로젝트는 ‘시작 전’ 상태로 등록됩니다.</p>}
      {error && <p role="alert" className="error-box">{error}</p>}
      <div className="modal-actions"><Button onClick={() => { if (!dirty || discard()) onClose(); }}>취소</Button><Button type="submit" variant="primary"><Check size={16} />{project ? '변경 사항 저장' : '프로젝트 만들기'}</Button></div>
    </form>
  </Modal>;
}
function EntryForm({ onSave, onDirty }: { onSave: (entry: Entry) => boolean; onDirty: (value: boolean) => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const work = String(data.get('work')).trim(); const date = String(data.get('date'));
    if (!work || !validDate(date) || date > today()) { setError('완료한 작업과 오늘 이전의 올바른 날짜를 입력해 주세요.'); return; }
    if (onSave({ id: uid(), date, work, problem: String(data.get('problem')).trim(), next: String(data.get('next')).trim() })) {
      ref.current?.reset(); onDirty(false); setError('');
    }
  }
  return <form ref={ref} className="entry-form stack" onSubmit={submit} onChange={() => onDirty(true)}>
    <div className="section-heading"><h3>오늘의 작업 남기기</h3><NotebookPen size={19} /></div>
    <label>작업 날짜<input type="date" name="date" defaultValue={today()} max={today()} min="2000-01-01" required /></label>
    <label>완료한 작업 <span className="required">필수</span><textarea name="work" rows={2} required maxLength={3000} placeholder="오늘 어떤 작업을 했나요?" /></label>
    <label>문제와 해결 방법<textarea name="problem" rows={2} maxLength={3000} placeholder="어려웠던 점과 해결 방법을 함께 남겨 주세요." /></label>
    <label>다음 작업<textarea name="next" rows={2} maxLength={3000} placeholder="다음에 이어서 할 일을 적어 주세요." /></label>
    {error && <p role="alert" className="error-box">{error}</p>}
    <Button type="submit" variant="primary"><Plus size={16} />작업 기록 저장</Button>
  </form>;
}

export default function App() {
  const [initial] = useState(() => { try { return { projects: parseProjects(localStorage.getItem(STORAGE_KEY)), error: '' }; } catch { return { projects: [] as Project[], error: '저장된 데이터를 읽을 수 없습니다. 원본 보호를 위해 편집을 중지했습니다. 브라우저 저장소 설정을 확인한 뒤 새로고침해 주세요.' }; } });
  const [projects, setProjects] = useState<Project[]>(initial.projects);
  const [storageError, setStorageError] = useState(initial.error);
  const [view, setView] = useState<View>('dashboard');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('deadline');
  const [panel, setPanel] = useState<Panel>(null);
  const [dirtyEntry, setDirtyEntry] = useState(false);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(today());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(today()), 30000);
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      try { setProjects(parseProjects(localStorage.getItem(STORAGE_KEY))); setStorageError(''); setNotice('다른 창에서 변경한 내용을 반영했습니다.'); }
      catch { setStorageError('다른 창에서 변경된 데이터를 읽을 수 없습니다. 새로고침해 주세요.'); }
    };
    window.addEventListener('storage', sync);
    return () => { clearInterval(timer); window.removeEventListener('storage', sync); };
  }, []);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 4500); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => { setDirtyEntry(false); }, [panel?.type, panel && 'id' in panel ? panel.id : '']);

  function commit(next: Project[], message: string) {
    if (storageError) { setNotice('저장소를 확인한 후 다시 시도해 주세요.'); return false; }
    try { saveProjects(localStorage, next); setProjects(next); setNotice(message); return true; }
    catch { setNotice('저장하지 못했습니다. 브라우저의 저장 공간과 권한을 확인해 주세요.'); return false; }
  }
  function closePanel() { if (!dirtyEntry || discard()) { setPanel(null); setDirtyEntry(false); } }
  function openPanel(next: Panel) { if (!dirtyEntry || discard()) { setDirtyEntry(false); setPanel(next); } }
  function setStatus(id: string, status: Status) {
    commit(projects.map(p => p.id === id ? { ...p, status } : p), `상태를 ‘${STATUS[status]}’로 변경했습니다.`);
  }
  const due = projects.filter(p => isDue(p, now)).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const completed = projects.filter(p => p.status === 'done').length;
  const active = projects.filter(p => p.status === 'active').length;
  const percent = projects.length ? Math.round(completed / projects.length * 100) : 0;
  const allEntries = useMemo(() => projects.flatMap(p => p.entries.map(e => ({ ...e, project: p }))).sort((a, b) => b.date.localeCompare(a.date)), [projects]);
  const visible = filterProjects(projects, query, filter, now).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name, 'ko') : sort === 'recent' ? b.createdAt.localeCompare(a.createdAt) : a.deadline.localeCompare(b.deadline));
  const selected = panel && 'id' in panel ? projects.find(p => p.id === panel.id) : undefined;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(dateValue(now) - (6 - i) * 86400000).toISOString().slice(0, 10);
    return { date, count: allEntries.filter(e => e.date === date).length };
  });
  const maxCount = Math.max(1, ...week.map(d => d.count));
  function navigate(next: View) { setView(next); setQuery(''); setFilter('all'); }
  function showFilter(next: string) { setFilter(next); setView('projects'); setQuery(''); }

  return <NoticeContext.Provider value={{ message: notice, dismiss: () => setNotice('') }}><MotionConfig reducedMotion="user"><div className="app-shell">
    <a className="skip-link" href="#main">본문으로 이동</a>
    <header className="topbar">
      <a href="#" className="brand" onClick={e => { e.preventDefault(); navigate('dashboard'); }} aria-label="Project Agent 대시보드"><span className="brand-symbol"><span /><span /><span /></span><span>project<span className="brand-light">agent</span><i /></span></a>
      <div className="workspace-label"><span className="workspace-dot" />나의 작업 공간<ChevronRight size={14} /></div>
      <div className="top-actions"><span className="today-label"><CalendarDays size={15} />{now.replaceAll('-', '. ')}</span><Button className="notification-button icon-button" aria-label={`알림 ${due.length}개`} onClick={() => openPanel({ type: 'notifications' })}><Bell size={19} />{due.length > 0 && <span className="notification-dot" />}</Button><span className="avatar" aria-label="개인 작업 공간">PA</span></div>
    </header>
    <nav className="main-nav" aria-label="주 메뉴"><div>{NAV.map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'nav-active' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={17} />{label}</button>)}</div><span className="nav-caption">작은 기록이, 큰 완성을 만듭니다.</span></nav>
    <main id="main">
      {storageError && <div className="error-box" role="alert">{storageError}</div>}
      <div className="page-heading"><div><p className="eyebrow">YOUR PERSONAL WORKSPACE</p><h1>{view === 'dashboard' ? '오늘도, 한 걸음 앞으로.' : view === 'projects' ? '아이디어를 완성으로.' : view === 'records' ? '차곡차곡 쌓이는 기록.' : '기록을 하나의 이야기로.'}</h1><p className="page-subtitle">{view === 'dashboard' ? '흩어진 프로젝트와 할 일, 이곳에서 한눈에 확인하세요.' : view === 'projects' ? '프로젝트의 시작부터 마무리까지, 나만의 속도로 관리하세요.' : view === 'records' ? '완료한 작업과 배운 점을 돌아보고, 다음 단계를 이어가세요.' : '프로젝트의 작업 기록으로 보고서와 발표 개요를 만들어 보세요.'}</p></div><Button variant="primary" onClick={() => setPanel({ type: 'new' })} disabled={!!storageError}><Plus size={18} />새 프로젝트</Button></div>

      {view === 'dashboard' && <>
        <section className="stats-grid" aria-label="프로젝트 현황">
          {[{ label: '전체 프로젝트', value: projects.length, hint: '내가 만들어 가는 일들', icon: Folder, filter: 'all', dark: true }, { label: '진행 중', value: active, hint: '조금씩 완성에 가까워지는 중', icon: Clock3, filter: 'active' }, { label: '완료한 프로젝트', value: completed, hint: '차곡차곡 쌓인 나의 결과물', icon: CheckCheck, filter: 'done' }, { label: '마감 임박', value: due.length, hint: '오늘부터 3일 이내 마감', icon: CalendarDays, filter: 'due' }].map(stat => <button key={stat.label} className={`stat-card ${stat.dark ? 'stat-dark' : ''}`} onClick={() => showFilter(stat.filter)}><div className="stat-top"><span>{stat.label}</span><stat.icon size={19} /></div><div className="stat-value"><Count value={stat.value} /><span>개</span><ArrowUpRight size={20} /></div><p>{stat.hint}</p>{stat.dark && <div className="stat-decoration" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>}</button>)}
        </section>
        <section className="overview-grid" aria-label="작업과 마감 요약">
          <article className="surface activity-card"><div className="section-heading"><div><p className="eyebrow">KEEP THE MOMENTUM</p><h2>꾸준함이 쌓이는 시간</h2></div><span className="badge subtle">최근 7일</span></div><div className="activity-total"><strong><Count value={week.reduce((s, d) => s + d.count, 0)} /></strong><span>개의 작업 기록</span><span className="activity-note">오늘의 작은 성취를 남겨 보세요.</span></div><div className="bar-chart" role="img" aria-label={week.map(d => `${d.date}: ${d.count}건`).join(', ')}>{week.map(d => <div className={`bar-column ${d.date === now ? 'bar-today' : ''}`} key={d.date}><span className="bar-number">{d.count}</span><div className="bar-track"><motion.div className="bar-fill" initial={false} animate={{ height: `${d.count ? Math.max(8, d.count / maxCount * 100) : 0}%` }} transition={{ duration: .6 }} /></div><span>{d.date === now ? '오늘' : shortDate(d.date)}</span></div>)}</div></article>
          <article className="surface completion-card"><div className="section-heading"><h2>완성의 순간</h2><CheckCheck size={18} /></div><div className="completion-donut" style={{ background: `conic-gradient(var(--ink) ${percent}%, var(--well) 0)` }} role="img" aria-label={`전체 프로젝트 완료율 ${percent}%`}><div><strong><Count value={percent} /><small>%</small></strong><span>전체 완료율</span></div></div><p>{projects.length ? `${projects.length}개 중 ${completed}개를 완성했어요.` : '첫 프로젝트를 시작해 보세요.'}</p><div className="legend"><span><i />완료 {completed}</span><span><i />남은 프로젝트 {projects.length - completed}</span></div></article>
          <article className="surface deadline-card"><div className="section-heading"><h2>다가오는 마감</h2><span className="badge dark">{due.length}</span></div><p className="helper">지금 집중하면 좋은 프로젝트</p><div className="deadline-list">{due.length ? due.slice(0, 3).map(p => <button key={p.id} onClick={() => setPanel({ type: 'detail', id: p.id })}><span className="deadline-icon"><Folder size={17} /></span><span><strong>{p.name}</strong><small>{shortDate(p.deadline)} 마감</small></span><b>{dayLabel(p, now)}</b></button>) : <div className="calm-state"><CalendarDays size={30} strokeWidth={1.3} /><p>급한 마감은 없어요.</p><span>계획한 일에 차분히 집중해 보세요.</span></div>}</div><Button className="full-width" variant="ghost" onClick={() => setPanel({ type: 'notifications' })}>알림 모두 보기<ArrowRight size={15} /></Button></article>
        </section>
      </>}

      {(view === 'dashboard' || view === 'projects') && <section className="projects-section" aria-labelledby="projects-heading">
        <div className="section-heading project-section-heading"><div className="inline-heading"><h2 id="projects-heading">나의 프로젝트</h2><span className="count-label">{projects.length}</span></div><span className="helper hidden-mobile">시작부터 마무리까지, 한곳에서</span></div>
        <div className="project-toolbar"><PillTabs label="프로젝트 상태 필터" value={filter} onChange={setFilter} items={[{ id: 'all', label: '전체', count: projects.length }, { id: 'planned', label: '시작 전' }, { id: 'active', label: '진행 중' }, { id: 'done', label: '완료' }, ...(filter === 'due' ? [{ id: 'due', label: '마감 임박' }] : [])]} /><div className="search-sort"><label className="search-field"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="프로젝트 검색" aria-label="프로젝트 이름 검색" />{query && <button type="button" aria-label="검색어 지우기" onClick={() => setQuery('')}><X size={14} /></button>}</label><label className="sort-control"><ListFilter size={16} /><select value={sort} onChange={e => setSort(e.target.value)} aria-label="프로젝트 정렬"><option value="deadline">마감일순</option><option value="recent">최근 등록순</option><option value="name">이름순</option></select></label></div></div>
        {visible.length ? <div className="project-grid">{visible.map((p, index) => <motion.article key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25, delay: Math.min(index * .035, .2) }} className="project-card"><div className="project-card-top"><span className={`project-icon project-icon-${p.status}`}>{p.status === 'done' ? <CheckCheck size={22} /> : <Folder size={22} />}</span><span className={`badge status-${p.status}`}><i />{STATUS[p.status]}</span></div><button className="project-open" onClick={() => setPanel({ type: 'detail', id: p.id })}><h3>{p.name}<ArrowUpRight size={18} /></h3><p>{p.description || '프로젝트의 목표와 계획을 추가해 보세요.'}</p></button><div className="project-meta"><span><CalendarDays size={14} />{p.deadline.replaceAll('-', '. ')}</span><b className={isDue(p, now) ? 'due-label' : ''}>{dayLabel(p, now)}</b></div><div className="project-card-footer"><button onClick={() => setPanel({ type: 'detail', id: p.id })}><NotebookPen size={15} />기록 {p.entries.length}<ChevronRight size={14} /></button><select aria-label={`${p.name} 상태`} value={p.status} onChange={e => setStatus(p.id, e.target.value as Status)} disabled={!!storageError}>{Object.entries(STATUS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div></motion.article>)}<button className="add-project-card" onClick={() => setPanel({ type: 'new' })} disabled={!!storageError}><span><Plus size={24} /></span><strong>다음 아이디어를 시작하세요</strong><p>새로운 프로젝트 추가하기<ArrowRight size={15} /></p></button></div> :
        <div className="empty-state"><span className="empty-icon">{projects.length ? <Search size={30} /> : <FolderPlus size={30} />}</span><h3>{projects.length ? '조건에 맞는 프로젝트가 없어요.' : '당신의 다음 프로젝트는 무엇인가요?'}</h3><p>{projects.length ? '다른 검색어나 상태로 다시 찾아보세요.' : '첫 프로젝트를 등록하고, 아이디어를 한 걸음씩 완성해 보세요.'}</p><div className="empty-actions">{projects.length ? <Button onClick={() => { setQuery(''); setFilter('all'); }}>검색·필터 초기화</Button> : <><Button variant="primary" disabled={!!storageError} onClick={() => setPanel({ type: 'new' })}><Plus size={16} />첫 프로젝트 만들기</Button><Button disabled={!!storageError} onClick={() => commit(demoProjects(now), '가상의 예시 프로젝트 4개를 추가했습니다.')}><Sparkles size={16} />예시로 둘러보기</Button></>}</div></div>}
      </section>}

      {view === 'records' && <section className="surface records-page"><div className="section-heading"><h2>모든 작업 기록 <span className="count-label">{allEntries.length}</span></h2></div>{allEntries.length ? allEntries.map(e => <button className="record-row" key={e.id} onClick={() => setPanel({ type: 'detail', id: e.project.id })}><span className="record-date">{shortDate(e.date)}<small>{e.date.slice(0, 4)}</small></span><div><span className="record-project">{e.project.name}</span><h3>{e.work}</h3>{e.next && <p>다음 작업 · {e.next}</p>}</div><ArrowUpRight size={18} /></button>) : <div className="empty-state"><NotebookPen size={32} /><h3>작은 성취부터 기록해 보세요.</h3><p>프로젝트 상세 화면에서 완료한 작업을 남길 수 있어요.</p><Button onClick={() => navigate('projects')}>프로젝트 보러 가기<ArrowRight size={16} /></Button></div>}</section>}
      {view === 'drafts' && <section className="drafts-page"><div className="draft-intro"><span className="draft-illustration"><FileText size={58} strokeWidth={1} /><Presentation size={36} strokeWidth={1.2} /></span><div><p className="eyebrow">FROM NOTES TO STORIES</p><h2>정리의 시작은, 이미 남겨 둔 기록에서.</h2><p>선택한 프로젝트의 기록을 보고서와 슬라이드별 발표 개요로 정리합니다.<br />초안을 확인하고 필요한 내용을 더해 나만의 문서로 완성하세요.</p></div></div><div className="draft-project-list">{projects.length ? projects.map(p => <article className="surface draft-project" key={p.id}><span className="project-icon"><Folder size={22} /></span><div><h3>{p.name}</h3><p>작업 기록 {p.entries.length}개 · {STATUS[p.status]}</p></div><div><Button onClick={() => setPanel({ type: 'draft', id: p.id, kind: 'report' })}><FileText size={16} />보고서</Button><Button variant="primary" onClick={() => setPanel({ type: 'draft', id: p.id, kind: 'slides' })}><Presentation size={16} />발표 개요</Button></div></article>) : <div className="empty-state"><h3>프로젝트를 먼저 만들어 주세요.</h3><Button variant="primary" onClick={() => setPanel({ type: 'new' })}>프로젝트 만들기</Button></div>}</div></section>}
    </main>
    <footer><span className="footer-brand">projectagent.</span><span>한 걸음의 기록, 하나의 완성.</span><small>© {now.slice(0, 4)} Project Agent</small></footer>

    {(panel?.type === 'new' || (panel?.type === 'edit' && selected)) && <ProjectForm key={panel.type === 'new' ? 'new' : selected!.id} project={panel.type === 'edit' ? selected : undefined} onClose={closePanel} onSave={value => {
      const next = selected && panel.type === 'edit' ? projects.map(p => p.id === selected.id ? { ...p, ...value } : p) : [...projects, { ...value, id: uid(), status: 'planned' as Status, createdAt: now, entries: [] }];
      if (commit(next, panel.type === 'edit' ? '프로젝트를 수정했습니다.' : '새 프로젝트를 시작했습니다.')) { setPanel(null); return true; } return false;
    }} />}
    {panel?.type === 'detail' && selected && <Modal title={selected.name} eyebrow="PROJECT DETAILS" onClose={closePanel} wide>
      <div className="detail-summary"><p>{selected.description || '등록된 설명이 없습니다.'}</p><div className="detail-meta"><span><CalendarDays size={16} />{selected.deadline} 마감</span><span className="badge">{dayLabel(selected, now)}</span><select aria-label="프로젝트 상태 변경" value={selected.status} onChange={e => setStatus(selected.id, e.target.value as Status)} disabled={!!storageError}>{Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div><div className="detail-actions"><Button onClick={() => openPanel({ type: 'edit', id: selected.id })}><Pencil size={15} />수정</Button><Button onClick={() => openPanel({ type: 'draft', id: selected.id, kind: 'report' })}><FileText size={15} />보고서 초안</Button><Button onClick={() => openPanel({ type: 'draft', id: selected.id, kind: 'slides' })}><Presentation size={15} />발표 개요</Button><Button variant="ghost" aria-label="프로젝트 삭제" onClick={() => openPanel({ type: 'delete', id: selected.id })}><Trash2 size={16} /></Button></div></div>
      <div className="detail-grid"><section className="history"><h3>진행 기록 <span className="count-label">{selected.entries.length}</span></h3>{selected.entries.length ? [...selected.entries].sort((a, b) => b.date.localeCompare(a.date)).map(e => <article className="timeline-entry" key={e.id}><span className="timeline-dot" /><time>{e.date}</time><h4>{e.work}</h4>{e.problem && <div><span>문제와 해결</span><p>{e.problem}</p></div>}{e.next && <div><span>다음 작업</span><p>{e.next}</p></div>}</article>) : <div className="calm-state"><NotebookPen size={28} /><p>첫 번째 기록을 기다리고 있어요.</p><span>작은 작업도 소중한 진행 과정입니다.</span></div>}</section><EntryForm key={selected.id} onDirty={setDirtyEntry} onSave={entry => commit(projects.map(p => p.id === selected.id ? { ...p, entries: [...p.entries, entry] } : p), '오늘의 작업을 기록했습니다.')} /></div>
    </Modal>}
    {panel?.type === 'delete' && selected && <Modal title="프로젝트를 삭제할까요?" eyebrow="DELETE PROJECT" onClose={() => setPanel({ type: 'detail', id: selected.id })}><p className="delete-copy"><strong>{selected.name}</strong> 프로젝트와 작업 기록 {selected.entries.length}개가 함께 삭제됩니다. 삭제한 내용은 되돌릴 수 없습니다.</p><div className="modal-actions"><Button onClick={() => setPanel({ type: 'detail', id: selected.id })}>취소</Button><Button variant="danger" onClick={() => { if (commit(projects.filter(p => p.id !== selected.id), '프로젝트를 삭제했습니다.')) setPanel(null); }}><Trash2 size={16} />삭제하기</Button></div></Modal>}
    {panel?.type === 'notifications' && <Modal title="지금 확인할 알림" eyebrow="NOTIFICATIONS" onClose={closePanel}><p className="helper">마감 3일 전부터 당일까지의 미완료 프로젝트입니다.</p><div className="notice-list">{due.length ? due.map(p => <button key={p.id} onClick={() => setPanel({ type: 'detail', id: p.id })}><span className="deadline-icon"><Bell size={18} /></span><div><strong>{p.name}</strong><p>{daysLeft(p.deadline, now) === 0 ? '오늘이 마감일이에요.' : `마감까지 ${daysLeft(p.deadline, now)}일 남았어요.`}</p></div><ArrowUpRight size={18} /></button>) : <div className="empty-state"><CheckCheck size={36} /><h3>모두 여유롭게 진행 중이에요.</h3><p>새로운 마감 알림이 생기면 이곳에 알려 드릴게요.</p></div>}</div></Modal>}
    {panel?.type === 'draft' && selected && <DraftPanel project={selected} kind={panel.kind} onClose={closePanel} onKind={kind => setPanel({ type: 'draft', id: selected.id, kind })} notify={setNotice} />}
    {panel && 'id' in panel && !selected && <Modal title="프로젝트를 찾을 수 없습니다" onClose={closePanel}><p>다른 창에서 삭제되었을 수 있습니다.</p></Modal>}
    <AnimatePresence>{notice && !panel && <motion.div className="toast" role="status" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }}><span>{notice}</span><button onClick={() => setNotice('')} aria-label="안내 닫기"><X size={16} /></button></motion.div>}</AnimatePresence>
  </div></MotionConfig></NoticeContext.Provider>;
}

function DraftPanel({ project, kind, onClose, onKind, notify }: { project: Project; kind: 'report' | 'slides'; onClose: () => void; onKind: (kind: 'report' | 'slides') => void; notify: (value: string) => void }) {
  const text = makeDraft(project, kind);
  const ref = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try { await navigator.clipboard.writeText(text); notify('초안을 복사했습니다. 원하는 문서에 붙여 넣으세요.'); }
    catch { ref.current?.focus(); ref.current?.select(); notify('자동 복사가 제한되어 내용을 선택했습니다. Ctrl+C로 복사해 주세요.'); }
  }
  return <Modal title={project.name} eyebrow="YOUR FIRST DRAFT" onClose={onClose} wide><div className="draft-toolbar"><PillTabs label="문서 종류" value={kind} onChange={v => onKind(v as 'report' | 'slides')} items={[{ id: 'report', label: '보고서 초안' }, { id: 'slides', label: '발표 개요' }]} /><Button variant="primary" onClick={copy}><Copy size={16} />초안 복사</Button></div><p className="helper draft-help">이 프로젝트의 작업 기록만 정리한 초안입니다. 제출 전에 내용을 검토하고 보완해 주세요.</p><textarea ref={ref} className="draft-output" aria-label="생성된 초안" readOnly value={text} /><div className="draft-bottom"><span><Check size={15} />작업 기록 {project.entries.length}개 반영</span><Button onClick={onClose}>닫기</Button></div></Modal>;
}
