/* 알바체험 — 콘텐츠 목록과 난이도 정의 */
import { convenience } from './convenience.js?v=11';
import { cafe } from './cafe.js?v=11';
import { fastfood } from './fastfood.js?v=11';
import { restaurant } from './restaurant.js?v=11';
import { apparel } from './apparel.js?v=11';
import { pcroom } from './pcroom.js?v=11';
import { cinema } from './cinema.js?v=11';
import { logistics } from './logistics.js?v=11';

export const JOBS = [convenience, cafe, fastfood, restaurant, apparel, pcroom, cinema, logistics];
export const JOB_COUNT = JOBS.length;

export const DIFFICULTIES = {
  beginner: {
    key: 'beginner', label: '초보자', short: '안내 자세히',
    desc: '안내가 자세하고 시간이 넉넉합니다. 처음이라면 여기서 시작하세요.',
    timeMul: 1.55, scoreMul: 0.92, showHint: true, showTip: true,
  },
  normal: {
    key: 'normal', label: '일반', short: '실제 속도',
    desc: '실제 매장과 비슷한 속도와 업무량입니다.',
    timeMul: 1.0, scoreMul: 1.0, showHint: true, showTip: false,
  },
  expert: {
    key: 'expert', label: '숙련자', short: '빠르고 복잡',
    desc: '시간이 짧고 안내가 줄어듭니다. 업무량과 주문이 복잡해집니다.',
    timeMul: 0.72, scoreMul: 1.05, showHint: false, showTip: false,
  },
};

export function getJob(key) {
  return JOBS.find((j) => j.key === key) || null;
}

/* 관리자 콘텐츠 설정(공개/비공개, 문구, 돌발상황 추가)을 반영한 사본 */
export function jobsWithOverrides(contents) {
  const map = new Map((contents || []).map((c) => [c.job_key, c]));
  return JOBS.map((job) => {
    const ov = map.get(job.key);
    if (!ov) return { ...job, isPublic: true };
    const title = ov.title && ov.title.trim() ? ov.title.trim() : job.name;
    const stages = job.stages.map((s) => ({ ...s, tasks: [...s.tasks] }));
    const extra = Array.isArray(ov.incidents) ? ov.incidents : [];
    for (const inc of extra) {
      if (!inc || !inc.task) continue;
      const idx = Math.max(0, Math.min(stages.length - 1, (Number(inc.stage) || 6) - 1));
      stages[idx].tasks.push({ ...inc.task, fromAdmin: true });
    }
    return {
      ...job,
      name: title,
      summary: ov.summary && ov.summary.trim() ? ov.summary : job.summary,
      isPublic: ov.is_public !== false,
      adminNote: ov.difficulty_note && typeof ov.difficulty_note === 'object' ? ov.difficulty_note : {},
      stages,
      sortOrder: ov.sort_order ?? 99,
    };
  });
}

export function todayRecommendation(jobs) {
  const list = jobs.filter((j) => j.isPublic !== false);
  if (!list.length) return null;
  const d = new Date();
  const seed = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  return list[seed % list.length];
}
