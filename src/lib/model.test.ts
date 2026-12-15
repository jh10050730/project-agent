import test from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, isDue, filterProjects, parseProjects, saveProjects, makeDraft } from './model.ts';
import type { Project } from './model.ts';
const project: Project = { id: 'one', name: '포트폴리오', description: '개인 작업', deadline: '2026-12-18', status: 'active', createdAt: '2026-12-01', entries: [{ id:'e1', date:'2026-12-15', work:'화면 완성', problem:'줄바꿈 수정', next:'검증' }] };
test('마감 알림은 미완료의 3일 전부터 당일까지만 표시한다', () => {
  assert.equal(isDue(project, '2026-12-15'), true);
  assert.equal(isDue(project, '2026-12-14'), false);
  assert.equal(isDue(project, '2026-12-18'), true);
  assert.equal(isDue(project, '2026-12-19'), false);
  assert.equal(isDue({...project, status:'done'}, '2026-12-15'), false);
  assert.equal(daysLeft('2027-01-01', '2026-12-31'), 1);
});
test('검색과 상태 필터는 함께 적용된다', () => {
  assert.equal(filterProjects([project], ' 포트 ', 'active').length, 1);
  assert.equal(filterProjects([project], '포트', 'done').length, 0);
  assert.equal(filterProjects([project], '없는 이름', 'all').length, 0);
});
test('저장한 프로젝트와 기록을 다시 읽을 수 있다', () => {
  let raw = ''; saveProjects({setItem: (_key, value) => { raw = value; }}, [project]);
  assert.deepEqual(parseProjects(raw), [project]);
  assert.deepEqual(parseProjects(null), []);
});
test('손상된 저장소와 불가능한 날짜는 거절한다', () => {
  assert.throws(() => parseProjects('{'));
  assert.throws(() => parseProjects(JSON.stringify({version:1,projects:[{...project, deadline:'2026-02-30'}]})));
  assert.throws(() => parseProjects(JSON.stringify({version:1,projects:[project, project]})));
});
test('저장 용량 오류를 성공으로 처리하지 않는다', () => {
  assert.throws(() => saveProjects({setItem: () => {throw new Error('quota');}}, [project]), /quota/);
});
test('초안은 선택된 프로젝트 기록만 사용하고 빈 기록을 안내한다', () => {
  const report = makeDraft(project, 'report');
  assert.match(report, /화면 완성/); assert.match(report, /줄바꿈 수정/);
  assert.match(makeDraft(project, 'slides'), /슬라이드 4/);
  assert.match(makeDraft({...project, entries:[]}, 'report'), /아직 작성된 작업 기록이 없습니다/);
});
