export type Status = 'planned' | 'active' | 'done';
export type Entry = { id: string; date: string; work: string; problem: string; next: string };
export type Project = { id: string; name: string; description: string; deadline: string; status: Status; createdAt: string; entries: Entry[] };
export const STATUS: Record<Status, string> = { planned: '시작 전', active: '진행 중', done: '완료' };
export const STORAGE_KEY = 'project-agent.v1';
export function uid() { return crypto.randomUUID(); }
// 날짜만 비교해 시간대와 일광 절약 시간에 따른 오차를 막는다.
export function today(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function dateValue(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(dateValue(value)) && new Date(dateValue(value)).toISOString().slice(0, 10) === value;
}
export function daysLeft(deadline: string, now = today()) { return Math.round((dateValue(deadline) - dateValue(now)) / 86400000); }
export function isDue(project: Project, now = today()) { const d = daysLeft(project.deadline, now); return project.status !== 'done' && d >= 0 && d <= 3; }
export function dayLabel(project: Project, now = today()) {
  if (project.status === 'done') return '완료';
  const days = daysLeft(project.deadline, now);
  return days < 0 ? `기한 ${Math.abs(days)}일 지남` : days === 0 ? 'D-Day' : `D-${days}`;
}
export function filterProjects(projects: Project[], search: string, status: string, now = today()) {
  return projects.filter(p => p.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) && (status === 'all' || (status === 'due' ? isDue(p, now) : p.status === status)));
}
function object(v: unknown): v is Record<string, unknown> { return !!v && typeof v === 'object'; }
// 저장 형식이 잘못된 경우 원본을 덮어쓰지 않도록 읽기를 중단한다.
export function parseProjects(raw: string | null): Project[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!object(value) || value.version !== 1 || !Array.isArray(value.projects)) throw new Error('저장 형식을 확인할 수 없습니다.');
  const ids = new Set<string>();
  for (const p of value.projects) {
    if (!object(p) || typeof p.id !== 'string' || ids.has(p.id) || typeof p.name !== 'string' || !p.name.trim() || typeof p.description !== 'string' || !validDate(p.deadline) || !validDate(p.createdAt) || !['planned', 'active', 'done'].includes(String(p.status)) || !Array.isArray(p.entries)) throw new Error('저장된 프로젝트를 읽을 수 없습니다.');
    ids.add(p.id);
    const entryIds = new Set<string>();
    for (const e of p.entries) {
      if (!object(e) || typeof e.id !== 'string' || entryIds.has(e.id) || !validDate(e.date) || typeof e.work !== 'string' || typeof e.problem !== 'string' || typeof e.next !== 'string') throw new Error('저장된 작업 기록을 읽을 수 없습니다.');
      entryIds.add(e.id);
    }
  }
  return value.projects as Project[];
}
export function saveProjects(storage: Pick<Storage, 'setItem'>, projects: Project[]) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, projects }));
}
export function makeDraft(project: Project, kind: 'report' | 'slides') {
  const items = [...project.entries].sort((a, b) => a.date.localeCompare(b.date));
  const works = items.map(e => `- [${e.date}] ${e.work}`).join('\n') || '- 아직 작성된 작업 기록이 없습니다.';
  const problems = items.filter(e => e.problem.trim()).map(e => `- [${e.date}] ${e.problem}`).join('\n') || '- 기록된 문제와 해결 방법이 없습니다.';
  const next = items.filter(e => e.next.trim()).map(e => `- [${e.date}] ${e.next}`).join('\n') || '- 기록된 다음 작업이 없습니다.';
  const overview = `${project.description || '설명이 없습니다.'}\n상태: ${STATUS[project.status]} · 마감일: ${project.deadline}`;
  return kind === 'report'
    ? `# ${project.name} — 보고서 초안\n\n## 프로젝트 개요\n${overview}\n\n## 완료한 작업\n${works}\n\n## 문제와 해결 방법\n${problems}\n\n## 다음 작업\n${next}`
    : `# ${project.name} — 발표 개요\n\n슬라이드 1. 프로젝트 소개\n${overview}\n\n슬라이드 2. 진행한 작업\n${works}\n\n슬라이드 3. 문제와 해결\n${problems}\n\n슬라이드 4. 다음 단계\n${next}`;
}
export function demoProjects(now = today()): Project[] {
  const offset = (n: number) => new Date(dateValue(now) + n * 86400000).toISOString().slice(0, 10);
  return [
    { id: uid(), name: '나만의 포트폴리오', description: '작업과 경험을 한곳에 담는 포트폴리오 웹사이트. 소개부터 프로젝트 상세 화면까지 차근차근 완성합니다.', deadline: offset(2), status: 'active', createdAt: offset(-10), entries: [{ id: uid(), date: offset(-2), work: '프로젝트 카드와 메인 화면 레이아웃을 완성했습니다.', problem: '작은 화면에서 카드가 넘쳐서 반응형 그리드로 수정했습니다.', next: '프로젝트 상세 화면을 연결합니다.' }, { id: uid(), date: now, work: '소개 영역과 모바일 메뉴를 구현했습니다.', problem: '', next: '전체 화면의 접근성을 점검합니다.' }] },
    { id: uid(), name: '오늘의 독서 기록', description: '읽은 책과 기억하고 싶은 문장을 정리하는 작은 기록 앱.', deadline: offset(7), status: 'active', createdAt: offset(-7), entries: [{ id: uid(), date: offset(-1), work: '독서 기록 입력 폼을 만들었습니다.', problem: '', next: '검색 기능을 구현합니다.' }] },
    { id: uid(), name: '집중 타이머', description: '집중과 휴식의 리듬을 만드는 심플한 타이머.', deadline: offset(12), status: 'planned', createdAt: now, entries: [] },
    { id: uid(), name: '날씨 한 페이지', description: '날씨 화면 구성과 인터랙션을 연습한 프런트엔드 프로젝트.', deadline: offset(-1), status: 'done', createdAt: offset(-14), entries: [{ id: uid(), date: offset(-3), work: '가상 날씨 데이터를 활용해 화면을 완성하고 모바일에서 확인했습니다.', problem: '긴 지역명이 잘려서 줄바꿈을 적용했습니다.', next: '' }] }
  ];
}
