/* 알바체험 ALBA SIM — 앱 화면 */
import { api, ApiError, session } from './api.js?v=11';
import { APP_VERSION, CACHE_KEY } from './config.js?v=11';
import { JOBS, JOB_COUNT, DIFFICULTIES, jobsWithOverrides, todayRecommendation } from './content/jobs.js?v=11';
import { Simulation, h } from './engine.js?v=11';
import { renderInfo } from './info.js?v=11';

const app = document.getElementById('app');
const screen = document.getElementById('screen');
const topbar = document.getElementById('topbar');
const tabbar = document.getElementById('tabbar');
const modalRoot = document.getElementById('modal-root');

const state = {
  jobs: jobsWithOverrides([]),
  notices: [],
  me: null,
  filter: 'all',
  authMode: 'login',
  difficulty: 'beginner',
  lastResult: null,
  saveState: 'idle',
  loading: true,
  error: '',
};

/* ---------- 유틸 ---------- */
const won = (n) => `${Number(n || 0).toLocaleString('ko-KR')}원`;
const dateKo = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const diffLabel = (k) => (DIFFICULTIES[k] ? DIFFICULTIES[k].label : k);
const gradeOfJob = (agg) => (agg && agg.best_grade ? agg.best_grade : '-');

function avatar(size = 32) {
  return h('div', { class: 'avatar', style: `width:${size}px;height:${size}px`, 'aria-hidden': 'true' },
    h('span', {
      html: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="#d7dbe3"/><circle cx="20" cy="15.5" r="6.6" fill="#a9b1bf"/><path d="M6.5 38c1.2-7.6 6.8-11.6 13.5-11.6S32.3 30.4 33.5 38z" fill="#a9b1bf"/></svg>',
    }));
}

function toast(msg) {
  let root = document.getElementById('toast-root');
  if (!root) { root = h('div', { class: 'toast-root', id: 'toast-root' }); document.body.append(root); }
  const t = h('div', { class: 'toast' }, msg);
  root.append(t);
  setTimeout(() => t.remove(), 2400);
}

export function openModal({ title, body, actions = [], dismissible = true }) {
  const back = h('div', { class: 'modal-back', onclick: (e) => { if (dismissible && e.target === back) back.remove(); } },
    h('div', { class: 'modal' },
      h('h3', {}, title),
      body ? h('div', { class: 'modal-body' }, body) : null,
      h('div', { class: 'modal-actions' }, ...actions.map((a) => h('button', {
        class: `btn ${a.kind === 'primary' ? 'primary' : ''}`,
        onclick: () => { if (a.onClick) a.onClick(); if (a.keepOpen !== true) back.remove(); },
      }, a.label)))));
  modalRoot.append(back);
  return back;
}

/* ---------- 부팅 ---------- */
async function boot() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.contents) {
      state.jobs = jobsWithOverrides(cached.contents);
      state.notices = cached.notices || [];
    }
  } catch { /* 캐시 없음 */ }

  const tasks = [loadContents()];
  if (session.token) tasks.push(loadMe());
  await Promise.allSettled(tasks);

  document.getElementById('boot').hidden = true;
  app.hidden = false;
  renderChrome();
  route();
  window.addEventListener('hashchange', route);
}

async function loadContents() {
  try {
    const [c, n] = await Promise.all([api.contents(), api.notices()]);
    state.jobs = jobsWithOverrides(c.contents || []);
    state.notices = n.notices || [];
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ contents: c.contents, notices: state.notices, at: Date.now() })); } catch { /* 저장 불가 */ }
  } catch { /* 오프라인이면 기본 콘텐츠로 */ }
}

async function loadMe() {
  try {
    state.me = await api.me();
    state.error = '';
  } catch (e) {
    if (e instanceof ApiError && /세션|로그인/.test(e.message)) {
      session.set('');
      state.me = null;
    } else {
      state.error = e.message || '기록을 불러오지 못했습니다.';
    }
  }
}

/* ---------- 라우팅 ---------- */
function go(path) {
  const target = `#/${path}`;
  if (location.hash === target) route(); else location.hash = target;
}

function currentRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = (path || 'home').split('/');
  const params = new URLSearchParams(qs || '');
  return { name: parts[0] || 'home', arg: parts[1] || '', params };
}

function route() {
  const r = currentRoute();
  if (!state.me) { renderAuth(); return; }
  renderChrome();
  const maps = { home: renderHome, jobs: renderJobs, dex: renderDex, records: renderRecords, me: renderMe, info: renderInfoScreen, job: () => renderJobDetail(r.arg), result: renderResult };
  const fn = maps[r.name] || renderHome;
  fn(r);
  screen.scrollTop = 0;
  window.scrollTo({ top: 0 });
}

function renderChrome() {
  const authed = !!state.me;
  topbar.hidden = !authed;
  tabbar.hidden = !authed;
  if (!authed) return;
  const u = state.me.user;
  topbar.replaceChildren(h('div', { class: 'topbar-inner' },
    h('button', { class: 'brand', onclick: () => go('home'), 'aria-label': '홈으로' },
      h('span', { html: '<svg viewBox="0 0 48 48" width="30" height="30"><rect x="4" y="10" width="40" height="28" rx="7" fill="#1f6feb"/><rect x="9" y="16" width="14" height="10" rx="2" fill="#fff"/><circle cx="34" cy="20" r="3.2" fill="#ffd166"/><rect x="9" y="30" width="30" height="3" rx="1.5" fill="#fff" opacity=".75"/></svg>' }),
      h('span', {}, '알바체험', h('small', {}, 'ALBA SIM'))),
    h('div', { class: 'spacer' }),
    h('button', { class: 'profile-chip', onclick: () => go('me'), 'aria-label': '마이페이지' },
      avatar(32),
      h('div', {},
        h('div', { class: 'pc-name' }, u.username),
        h('div', { class: 'pc-lv' }, `Lv.${u.level} · ${u.exp} XP`)))));

  const r = currentRoute().name;
  const tabs = [
    ['home', '홈', '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>'],
    ['jobs', '알바 체험', '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M3 12.5h18"/>'],
    ['dex', '알바 도감', '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>'],
    ['records', '내 기록', '<path d="M12 7v5l3.5 2"/><circle cx="12" cy="12" r="9"/>'],
    ['me', '마이페이지', '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 21c.8-4.6 4-7.2 7.5-7.2s6.7 2.6 7.5 7.2"/>'],
  ];
  tabbar.replaceChildren(...tabs.map(([key, label, d]) => h('button', {
    class: `tab${r === key ? ' on' : ''}`,
    onclick: () => go(key),
    'aria-current': r === key ? 'page' : null,
  }, h('span', { html: `<svg viewBox="0 0 24 24">${d}</svg>` }), h('span', {}, label))));
}

/* ---------- 인증 ---------- */
function renderAuth() {
  topbar.hidden = true;
  tabbar.hidden = true;
  const isSignup = state.authMode === 'signup';
  let idChecked = false;

  const idInput = h('input', { class: 'input', type: 'text', autocomplete: 'username', placeholder: '영문 소문자·숫자 4~16자', 'aria-label': '아이디' });
  const pwInput = h('input', { class: 'input', type: 'password', autocomplete: isSignup ? 'new-password' : 'current-password', placeholder: '6자 이상', 'aria-label': '비밀번호' });
  const pw2Input = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', placeholder: '비밀번호를 한 번 더', 'aria-label': '비밀번호 확인' });
  const msg = h('div', { class: 'form-msg', hidden: true });
  const checkBtn = h('button', { class: 'btn', type: 'button' }, '중복 확인');
  const submit = h('button', { class: 'btn primary block', type: 'submit', style: 'padding:13px;margin-top:6px' }, isSignup ? '가입하고 시작하기' : '로그인');

  const showMsg = (text, ok) => {
    msg.hidden = false;
    msg.className = `form-msg ${ok ? 'ok' : 'bad'}`;
    msg.textContent = text;
  };

  checkBtn.addEventListener('click', async () => {
    const v = idInput.value.trim();
    if (!v) { showMsg('아이디를 입력해 주세요.', false); return; }
    checkBtn.disabled = true;
    checkBtn.textContent = '확인 중';
    try {
      const r = await api.checkUsername(v);
      idChecked = !!r.available;
      showMsg(r.message, r.available);
    } catch (e) {
      showMsg(e.message, false);
    } finally {
      checkBtn.disabled = false;
      checkBtn.textContent = '중복 확인';
    }
  });
  idInput.addEventListener('input', () => { idChecked = false; });

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const username = idInput.value.trim();
      const password = pwInput.value;
      if (!/^[a-z0-9_]{4,16}$/.test(username)) { showMsg('아이디는 영문 소문자·숫자·밑줄 4~16자로 정해 주세요.', false); return; }
      if (password.length < 6) { showMsg('비밀번호는 6자 이상이어야 합니다.', false); return; }
      if (isSignup && !idChecked) { showMsg('아이디 중복 확인을 먼저 해 주세요.', false); return; }
      if (isSignup && password !== pw2Input.value) { showMsg('비밀번호가 서로 다릅니다.', false); return; }
      submit.disabled = true;
      submit.textContent = isSignup ? '가입 중…' : '로그인 중…';
      try {
        const res = isSignup ? await api.signup(username, password) : await api.login(username, password);
        state.me = res;
        state.error = '';
        toast(isSignup ? '가입을 축하합니다! 첫 알바를 시작해 보세요.' : '다시 오신 것을 환영합니다.');
        location.hash = '#/home';
        renderChrome();
        route();
      } catch (err) {
        showMsg(err.message || '처리하지 못했습니다.', false);
        submit.disabled = false;
        submit.textContent = isSignup ? '가입하고 시작하기' : '로그인';
      }
    },
  },
  h('div', { class: 'tabs2' },
    h('button', { type: 'button', class: !isSignup ? 'on' : '', onclick: () => { state.authMode = 'login'; renderAuth(); } }, '로그인'),
    h('button', { type: 'button', class: isSignup ? 'on' : '', onclick: () => { state.authMode = 'signup'; renderAuth(); } }, '회원가입')),
  msg,
  h('div', { class: 'field' },
    h('label', { for: 'auth-id' }, '아이디'),
    h('div', { class: 'with-btn-wrap' }, idInput, isSignup ? checkBtn : null),
    h('div', { class: 'hint' }, '영문 소문자·숫자·밑줄 4~16자')),
  h('div', { class: 'field' },
    h('label', { for: 'auth-pw' }, '비밀번호'),
    pwInput,
    h('div', { class: 'hint' }, '6자 이상')),
  isSignup ? h('div', { class: 'field' }, h('label', {}, '비밀번호 확인'), pw2Input) : null,
  submit);

  idInput.id = 'auth-id';
  pwInput.id = 'auth-pw';

  screen.replaceChildren(h('div', { class: 'auth-wrap' },
    h('div', { class: 'auth-logo' },
      h('span', { html: '<svg viewBox="0 0 48 48" width="56" height="56"><rect x="4" y="10" width="40" height="28" rx="7" fill="#1f6feb"/><rect x="9" y="16" width="14" height="10" rx="2" fill="#fff"/><circle cx="34" cy="20" r="3.2" fill="#ffd166"/><rect x="9" y="30" width="30" height="3" rx="1.5" fill="#fff" opacity=".75"/></svg>' }),
      h('h1', {}, '알바체험'),
      h('p', {}, '편의점·카페·패스트푸드까지 8가지 아르바이트를 미리 경험하고, 내 업무 능력과 적성을 확인해 보세요.')),
    form,
    h('p', { class: 'demo-note' }, '체험 기록·레벨·도감은 서버에 저장되어 다른 기기에서도 이어집니다.\n이 앱은 재미를 위한 체험이며 실제 자격을 인증하지 않습니다.')));
}

/* ---------- 홈 ---------- */
function renderHome() {
  const u = state.me.user;
  const jobs = state.jobs.filter((j) => j.isPublic !== false);
  const agg = new Map((state.me.jobs || []).map((j) => [j.job_key, j]));
  const rec = todayRecommendation(jobs);
  const popular = [...jobs].sort((a, b) => a.popularity - b.popularity).slice(0, 5);
  const fresh = jobs.filter((j) => j.isNew);
  const beginner = jobs.filter((j) => j.beginnerFriendly);
  const lvlPct = Math.round(((u.into_level || 0) / Math.max(1, u.need || 1)) * 100);

  const hero = h('div', { class: 'hero' },
    h('div', { class: 'hero-top' },
      avatar(44),
      h('div', { style: 'flex:1;min-width:0' },
        h('div', { class: 'hero-name' }, `${u.username}님, 오늘도 출근 준비 완료!`),
        h('div', { class: 'hero-sub' }, `Lv.${u.level} · ${u.exp} XP · 다음 레벨까지 ${Math.max(0, (u.need || 0) - (u.into_level || 0))} XP`),
        h('div', { class: 'lvl-bar', role: 'progressbar', 'aria-valuenow': lvlPct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `width:${lvlPct}%` })))),
    h('div', { class: 'hero-stats' },
      h('div', { class: 'hero-stat' }, h('b', {}, `${u.level}`), h('span', {}, '레벨')),
      h('div', { class: 'hero-stat' }, h('b', {}, `${u.records}`), h('span', {}, '체험 횟수')),
      h('div', { class: 'hero-stat' }, h('b', {}, `${u.dex_percent}%`), h('span', {}, '알바 도감'))));

  const today = h('div', { class: 'card today' },
    h('div', { class: 'today-art', style: `background:linear-gradient(135deg,${rec.color},${rec.color2})` }, rec.emoji),
    h('div', { style: 'flex:1;min-width:0' },
      h('h3', {}, `오늘의 추천 알바 · ${rec.name}`),
      h('div', { class: 'sub' }, rec.tagline),
      h('button', { class: 'btn primary sm go', onclick: () => go(`job/${rec.key}`) }, '체험 시작하기')),
    );

  const quick = h('div', { class: 'quickstart' },
    h('div', { class: 'qs-txt' },
      h('b', {}, '처음이세요? 초보자 모드로 시작하세요'),
      h('p', {}, '안내가 자세하고 시간이 넉넉합니다.')),
    h('button', { class: 'btn', onclick: () => { state.difficulty = 'beginner'; go('jobs'); } }, '알바 고르기'));

  const jobRow = (j, rank) => {
    const a = agg.get(j.key);
    return h('button', { class: 'card job-card', onclick: () => go(`job/${j.key}`) },
      rank ? h('div', { class: 'rank' }, rank) : null,
      h('div', { class: 'job-art', style: `background:linear-gradient(135deg,${j.color}22,${j.color2}33)` }, j.emoji),
      h('div', { class: 'job-meta' },
        h('h3', {}, j.name, a && a.cleared ? h('span', { class: 'pill ok' }, '완료') : null, j.isNew ? h('span', { class: 'pill' }, 'NEW') : null),
        h('div', { class: 'tags' }, j.mainTasks),
        h('div', { class: 'chip-row' },
          h('span', { class: `pill ${j.difficulty === '쉬움' ? 'ok' : j.difficulty === '어려움' ? 'bad' : 'gray'}` }, `난이도 ${j.difficulty}`),
          h('span', { class: 'pill gray' }, j.est),
          a ? h('span', { class: 'pill' }, `최고 ${a.best_score}점`) : null)),
      h('span', { class: 'arrow muted' }, '›'));
  };

  const notice = state.notices[0];

  screen.replaceChildren(h('div', {},
    hero,
    h('div', { class: 'home-grid' },
      h('div', {},
        h('div', { class: 'section' }, today),
        h('div', { class: 'section' },
          h('div', { class: 'section-head' }, h('h2', {}, '인기 알바 TOP 5'), h('button', { class: 'more', onclick: () => go('jobs') }, '전체 보기 ›')),
          h('div', { class: 'stack' }, ...popular.map((j, i) => jobRow(j, i + 1)))),
      ),
      h('div', {},
        quick,
        h('div', { class: 'section' },
          h('div', { class: 'section-head' }, h('h2', {}, '신규 체험 콘텐츠')),
          h('div', { class: 'job-grid' }, ...fresh.map((j) => h('button', { class: 'job-mini', onclick: () => go(`job/${j.key}`) },
            h('div', { class: 'job-art', style: `background:linear-gradient(135deg,${j.color}22,${j.color2}33)` }, j.emoji),
            h('div', {}, h('b', {}, j.name), h('span', {}, j.est + ' · ' + j.difficulty)))))),
        h('div', { class: 'section' },
          h('div', { class: 'section-head' }, h('h2', {}, '초보자 추천 알바')),
          h('div', { class: 'job-grid' }, ...beginner.map((j) => h('button', { class: 'job-mini', onclick: () => go(`job/${j.key}`) },
            h('div', { class: 'job-art', style: `background:linear-gradient(135deg,${j.color}22,${j.color2}33)` }, j.emoji),
            h('div', {}, h('b', {}, j.name), h('span', {}, '안내 자세히 · ' + j.est)))))),
        notice ? h('div', { class: 'section' },
          h('div', { class: 'section-head' }, h('h2', {}, '공지사항'), h('button', { class: 'more', onclick: () => go('me') }, '더 보기 ›')),
          h('div', { class: 'card notice-item' }, h('b', {}, notice.title), h('span', { class: 'when' }, dateKo(notice.created_at)), h('p', {}, notice.body))) : null,
        h('p', { class: 'tiny muted', style: 'margin:18px 4px 6px;line-height:1.7' },
          '알바체험은 아르바이트를 미리 경험해 보는 체험형 시뮬레이션입니다. 재미를 위한 콘텐츠이며 실제 취업 능력이나 자격을 인증하지 않습니다.'),
      )),
  ));
}

/* ---------- 알바 목록 ---------- */
function renderJobs() {
  const agg = new Map((state.me.jobs || []).map((j) => [j.job_key, j]));
  const filters = [
    ['all', '전체'], ['쉬움', '쉬움'], ['보통', '보통'], ['어려움', '어려움'],
    ['done', '체험 완료'], ['todo', '미체험'],
  ];
  const list = state.jobs.filter((j) => {
    if (j.isPublic === false) return false;
    const a = agg.get(j.key);
    if (state.filter === 'all') return true;
    if (state.filter === 'done') return !!(a && a.cleared);
    if (state.filter === 'todo') return !a;
    return j.difficulty === state.filter;
  });

  const card = (j) => {
    const a = agg.get(j.key);
    return h('button', { class: 'card job-card', onclick: () => go(`job/${j.key}`) },
      h('div', { class: 'job-art', style: `background:linear-gradient(135deg,${j.color}22,${j.color2}33)` }, j.emoji),
      h('div', { class: 'job-meta' },
        h('h3', {}, j.name, a && a.cleared ? h('span', { class: 'pill ok' }, '완료') : null),
        h('div', { class: 'tags' }, j.tagline),
        h('div', { class: 'chip-row' },
          h('span', { class: `pill ${j.difficulty === '쉬움' ? 'ok' : j.difficulty === '어려움' ? 'bad' : 'gray'}` }, j.difficulty),
          h('span', { class: 'pill gray' }, j.est),
          h('span', { class: 'pill gray' }, j.skills.join(' · ')),
          a ? h('span', { class: 'pill' }, `최고 ${a.best_score}점 · ${a.plays}회`) : null)),
      h('span', { class: 'arrow muted' }, '›'));
  };

  screen.replaceChildren(h('div', {},
    h('div', { class: 'page-head' }, h('h1', {}, '알바 체험'), h('p', {}, `8가지 아르바이트 · 8단계 실제 업무 흐름 · 완료 ${state.me.user.completed_jobs}/${JOB_COUNT}`)),
    h('div', { class: 'filters' }, ...filters.map(([k, label]) => h('button', {
      class: `filter${state.filter === k ? ' on' : ''}`,
      onclick: () => { state.filter = k; renderJobs(); },
    }, label))),
    list.length ? h('div', { class: 'job-grid' }, ...list.map(card))
      : h('div', { class: 'card empty' }, '조건에 맞는 알바가 없습니다.'),
  ));
}

/* ---------- 알바 상세 ---------- */
function renderJobDetail(key) {
  const job = state.jobs.find((j) => j.key === key);
  if (!job) { go('jobs'); return; }
  const agg = (state.me.jobs || []).find((j) => j.job_key === key);
  const diff = DIFFICULTIES[state.difficulty];

  const stageList = h('div', { class: 'stage-list' },
    ...job.stages.map((s, i) => h('div', { class: 'stage-item' },
      h('div', { class: 'stage-num' }, i + 1),
      h('div', {}, h('b', { style: 'font-size:13.5px' }, s.title), h('div', { class: 'tiny muted' }, s.tasks.map((t) => t.prompt || '업무').join(' · '))))),
    h('div', { class: 'stage-item' }, h('div', { class: 'stage-num' }, 8), h('div', {}, h('b', { style: 'font-size:13.5px' }, '근무 결과 및 평가'), h('div', { class: 'tiny muted' }, '7가지 항목 평가 · 등급 · 적성 분석'))));

  screen.replaceChildren(h('div', {},
    h('div', { class: 'detail-hero', style: `background:linear-gradient(135deg,${job.color},${job.color2})` },
      h('div', { class: 'dh-art' }, job.emoji),
      h('h1', {}, job.name),
      h('p', {}, job.tagline),
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, `난이도 ${job.difficulty}`),
        h('span', { class: 'chip' }, `예상 ${job.est}`),
        h('span', { class: 'chip' }, `8단계`),
        agg ? h('span', { class: 'chip' }, `최고 ${agg.best_score}점`) : null)),

    h('div', { class: 'card', style: 'margin-top:12px' },
      h('dl', { class: 'kv' },
        h('dt', {}, '주요 업무'), h('dd', {}, job.mainTasks),
        h('dt', {}, '필요한 능력'), h('dd', {}, job.skills.join(' · ')),
        h('dt', {}, '체험 내용'), h('dd', {}, job.summary))),

    h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, '난이도 선택')),
      h('div', { class: 'card' },
        h('div', { class: 'diff-pick' },
          ...Object.values(DIFFICULTIES).map((d) => h('button', {
            class: `diff${state.difficulty === d.key ? ' on' : ''}`,
            onclick: () => { state.difficulty = d.key; renderJobDetail(key); },
          }, h('b', {}, d.label), h('span', {}, d.short)))),
        h('p', { class: 'small muted', style: 'padding:0 14px 14px' }, diff.desc))),

    h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, '8단계 업무 흐름')),
      h('div', { class: 'card' }, stageList)),

    h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, '이 알바에 맞는 사람')),
      h('div', { class: 'card', style: 'padding:14px' }, h('p', { class: 'small muted', style: 'line-height:1.7' }, job.aptitudes))),

    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary block', style: 'padding:15px', onclick: () => startSim(job) }, `${job.emoji} ${diff.label}로 체험 시작하기`)),
  ));
}

/* ---------- 시뮬레이션 ---------- */
function startSim(job) {
  const sim = new Simulation({
    job,
    difficulty: state.difficulty,
    onExit: () => go(`job/${job.key}`),
    onFinish: (result) => {
      state.lastResult = result;
      state.saveState = 'idle';
      go('result');
      saveResult(result);
    },
  });
  void sim;
}

const RUN = { saved: new Set() };

async function saveResult(result) {
  if (RUN.saved.has(result.endedAt)) return;
  RUN.saved.add(result.endedAt);
  state.saveState = 'saving';
  paintSaveState();
  const payload = {
    runId: (crypto.randomUUID ? crypto.randomUUID() : `run-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    jobKey: result.jobKey,
    jobName: result.jobName,
    difficulty: result.difficulty,
    score: result.score,
    grade: result.grade,
    mistakes: result.mistakes,
    durationSec: result.durationSec,
    stats: {
      accuracy: result.metrics.accuracy,
      speed: result.metrics.speed,
      service: result.metrics.service,
      problem: result.metrics.problem,
      completion: result.metrics.completion,
      overall: result.score,
      calcChecks: result.calcChecks,
      difficultyLabel: result.difficultyLabel,
      good: result.good,
      bad: result.bad,
      tasks: result.tasks.map((t) => ({ s: t.stage + 1, t: t.title, p: t.points, ok: t.ok })),
      version: APP_VERSION,
    },
  };
  try {
    const res = await api.saveRecord(payload);
    state.me = res;
    state.saveState = 'saved';
    result.savedDuplicate = !!res.duplicate;
    renderChrome();
  } catch (e) {
    state.saveState = `error:${e.message || '저장하지 못했습니다.'}`;
    RUN.saved.delete(result.endedAt);
  }
  paintSaveState();
  if (state.lastResult === result) renderResult({ params: new URLSearchParams() });
}

function paintSaveState() {
  const el = document.getElementById('save-state');
  if (!el) return;
  if (state.saveState === 'saving') el.replaceChildren(h('span', { class: 'pill gray' }, '기록 저장 중…'));
  else if (state.saveState === 'saved') el.replaceChildren(h('span', { class: 'pill ok' }, '기록 저장 완료'));
  else if (state.saveState.startsWith('error:')) {
    el.replaceChildren(h('span', { class: 'pill bad' }, '저장 실패'),
      h('button', { class: 'btn sm', style: 'margin-left:6px', onclick: () => { if (state.lastResult) saveResult(state.lastResult); } }, '다시 저장'));
  } else el.replaceChildren();
}

/* ---------- 결과 ---------- */
const METRIC_ROWS = [
  ['accuracy', '업무 정확도'],
  ['speed', '업무 속도'],
  ['service', '손님 응대 능력'],
  ['problem', '문제 해결 능력'],
  ['completion', '업무 완료율'],
];

function renderResult() {
  const r = state.lastResult;
  if (!r) { go('home'); return; }
  const tone = (v) => (v >= 85 ? 'good' : v >= 65 ? '' : v >= 45 ? 'mid' : 'poor');
  const gradeColor = { S: '#7b3ff2', A: '#0f9d58', B: '#1f6feb', C: '#c77700', D: '#d92d20' }[r.grade] || '#1f6feb';

  const bars = h('div', { class: 'bars' },
    ...METRIC_ROWS.map(([k, label]) => h('div', { class: 'bar-row' },
      h('div', { class: 'top' }, h('span', {}, label), h('span', {}, `${r.metrics[k]}`)),
      h('div', { class: 'bar-track' }, h('i', { class: tone(r.metrics[k]), style: `width:${r.metrics[k]}%` })))),
    h('div', { class: 'bar-row' },
      h('div', { class: 'top' }, h('span', {}, '실수 횟수'), h('span', {}, `${r.mistakes}회`)),
      h('div', { class: 'bar-track' }, h('i', { class: r.mistakes === 0 ? 'good' : r.mistakes <= 2 ? 'mid' : 'poor', style: `width:${Math.min(100, r.mistakes * 20)}%` }))),
    h('div', { class: 'bar-row' },
      h('div', { class: 'top' }, h('span', {}, '전체 근무 평가'), h('span', {}, `${r.score}점`)),
      h('div', { class: 'bar-track' }, h('i', { class: tone(r.score), style: `width:${r.score}%` }))));

  screen.replaceChildren(h('div', { class: 'result-wrap' },
    h('div', { class: 'result-hero', style: `background:linear-gradient(150deg,${gradeColor},${gradeColor}cc)` },
      h('div', { class: 'confetti' }),
      h('div', { style: 'position:relative;z-index:1' },
        h('div', { style: 'font-size:12.5px;opacity:.9' }, `${r.jobName} · ${r.difficultyLabel}`),
        h('div', { class: 'big-grade' }, r.grade),
        h('div', { class: 'score' }, `${r.score}점 · ${Math.floor(r.durationSec / 60)}분 ${r.durationSec % 60}초 근무`),
        h('div', { class: 'job' }, r.grade === 'S' ? '완벽에 가까운 근무였습니다!' : r.grade === 'A' ? '실제 매장에서도 통할 실력입니다.' : r.grade === 'B' ? '기본은 갖췄습니다. 한 번 더 도전해 보세요.' : r.grade === 'C' ? '조금 더 연습하면 좋아집니다.' : '괜찮아요. 실수는 누구나 합니다. 다시 도전해 보세요.'))),

    h('div', { class: 'section', style: 'display:flex;justify-content:center' }, h('div', { id: 'save-state', style: 'min-height:24px' })),

    h('div', { class: 'section card', style: 'padding:16px' },
      h('div', { class: 'between' }, h('h2', { style: 'font-size:15px' }, '근무 평가'), h('span', { class: 'pill' }, `Lv.${state.me ? state.me.user.level : '-'}`)),
      bars),

    h('div', { class: 'section card', style: 'padding:16px' },
      h('h2', { style: 'font-size:15px;margin-bottom:8px' }, '잘한 업무'),
      r.good.length ? h('ul', { class: 'bullets good' }, r.good.map((g) => h('li', {}, g))) : h('p', { class: 'small muted' }, '아직 눈에 띄는 항목이 없습니다. 아래 개선 방법을 참고해 다시 도전해 보세요.')),

    r.bad.length ? h('div', { class: 'section card', style: 'padding:16px' },
      h('h2', { style: 'font-size:15px;margin-bottom:8px' }, '실수한 업무'),
      h('ul', { class: 'bullets bad' }, r.bad.map((b) => h('li', {}, b)))) : null,

    h('div', { class: 'section card', style: 'padding:16px' },
      h('h2', { style: 'font-size:15px;margin-bottom:8px' }, (r.weakest && r.weakest.value >= 90) ? '한 번 더 다듬을 점' : '부족했던 능력'),
      h('p', { class: 'small muted' }, (r.weakest && r.weakest.value >= 90)
        ? `모든 항목이 90점 이상입니다. (가장 낮은 항목: ${r.weakest.label} ${r.weakest.value}점)`
        : `가장 낮은 항목은 '${r.weakest ? r.weakest.label : '업무 속도'}'입니다. (${r.weakest ? r.weakest.value : r.metrics.speed}점)`),
      h('h3', { style: 'font-size:13.5px;margin-top:12px' }, '개선 방법'),
      h('ul', { class: 'bullets' }, (r.advice || []).map((a) => h('li', {}, a)))),

    h('div', { class: 'section card', style: 'padding:16px' },
      h('h2', { style: 'font-size:15px;margin-bottom:8px' }, '실제 알바 팁'),
      h('ul', { class: 'bullets' }, (r.tips || []).map((t) => h('li', {}, t)))),

    h('div', { class: 'section card', style: 'padding:16px' },
      h('h2', { style: 'font-size:15px;margin-bottom:8px' }, '적성 평가'),
      h('p', { class: 'small muted', style: 'line-height:1.7' }, r.aptitude)),

    h('div', { class: 'result-actions' },
      h('button', { class: 'btn primary', onclick: () => startSim(state.jobs.find((j) => j.key === r.jobKey) || state.jobs[0]) }, '다시 체험하기'),
      h('button', { class: 'btn', onclick: () => go('jobs') }, '다른 알바 체험하기'),
      h('button', { class: 'btn ghost', onclick: () => go('records') }, '내 기록 보기')),

    h('p', { class: 'tiny muted', style: 'text-align:center;margin-top:14px' }, '이 평가는 체험 결과이며 실제 취업 능력이나 자격을 인증하지 않습니다.'),
  ));
  paintSaveState();
}

/* ---------- 도감 ---------- */
function renderDex() {
  const agg = new Map((state.me.jobs || []).map((j) => [j.job_key, j]));
  const jobs = state.jobs.filter((j) => j.isPublic !== false);
  const done = state.me.user.completed_jobs;
  const ach = state.me.achievements || [];

  screen.replaceChildren(h('div', {},
    h('div', { class: 'page-head' }, h('h1', {}, '알바 도감'), h('p', {}, '체험한 알바와 받은 배지를 모아 보세요.')),

    h('div', { class: 'card dex-progress' },
      h('div', { class: 'between' }, h('b', {}, `진행률 ${done} / ${JOB_COUNT}`), h('span', { class: 'pill' }, `${state.me.user.dex_percent}%`)),
      h('div', { class: 'dex-bar' }, h('i', { style: `width:${state.me.user.dex_percent}%` })),
      h('p', { class: 'tiny muted', style: 'margin-top:8px' }, 'A등급 이상을 받으면 "완료"로 표시됩니다.')),

    h('div', { class: 'dex-grid' },
      ...jobs.map((j) => {
        const a = agg.get(j.key);
        return h('button', { class: `dex-card${a && a.cleared ? '' : ' locked'}`, onclick: () => go(`job/${j.key}`) },
          a && a.cleared ? h('span', { class: 'stamp' }, '완료') : null,
          h('div', { class: 'da' }, j.emoji),
          h('b', {}, j.name),
          h('div', { class: 'tiny muted' }, a ? `${a.plays}회 · 최고 ${a.best_score}점` : '미체험'),
          h('div', { class: 'mini-bar' }, h('i', { style: `width:${a ? a.mastery : 0}%` })));
      })),

    h('div', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, '업적'), h('span', { class: 'more' }, `${ach.filter((a) => a.earned).length} / ${ach.length} 획득`)),
      h('div', { class: 'card' },
        ...ach.map((a) => h('div', { class: `ach${a.earned ? ' on' : ''}` },
          h('div', { class: 'ach-ico' }, a.earned ? '🏅' : '🔒'),
          h('div', {}, h('b', {}, a.title), h('span', {}, a.desc)),
          h('span', { class: 'state' }, a.earned ? '획득' : '미획득'))))),

    h('p', { class: 'tiny muted', style: 'margin-top:14px;text-align:center' }, '경험치·레벨·배지는 앱 안에서의 재미 요소이며 실제 능력을 인증하지 않습니다.'),
  ));
}

/* ---------- 기록 ---------- */
function renderRecords() {
  const recs = state.me.records || [];
  const avgScore = recs.length ? Math.round(recs.reduce((s, r) => s + r.score, 0) / recs.length) : 0;
  const best = recs.reduce((m, r) => (r.score > (m ? m.score : -1) ? r : m), null);

  screen.replaceChildren(h('div', {},
    h('div', { class: 'page-head' }, h('h1', {}, '내 기록'), h('p', {}, '체험할 때마다 남는 근무 기록입니다.')),
    h('div', { class: 'stat-grid', style: 'margin-top:6px' },
      h('div', { class: 'stat' }, h('b', {}, `${state.me.user.records}`), h('span', {}, '총 체험')),
      h('div', { class: 'stat' }, h('b', {}, `${avgScore}`), h('span', {}, '평균 점수')),
      h('div', { class: 'stat' }, h('b', {}, best ? best.grade : '-'), h('span', {}, '최고 등급'))),
    h('p', { class: 'tiny muted', style: 'margin:8px 2px' }, '평균은 최근 30회 기록 기준입니다.'),

    h('div', { class: 'section stack' },
      ...(recs.length ? recs.map((r) => h('button', { class: 'card rec', onclick: () => go(`job/${r.job_key}`) },
        h('div', { class: `grade ${r.grade}` }, r.grade),
        h('div', { style: 'flex:1;min-width:0' },
          h('b', {}, r.job_name),
          h('div', { class: 'meta' }, `${diffLabel(r.difficulty)} · 실수 ${r.mistakes}회 · ${Math.floor((r.duration_sec || 0) / 60)}분 · ${dateKo(r.created_at)}`)),
        h('div', { class: 'score' }, h('b', {}, `${r.score}`), h('span', {}, `+${r.exp} XP`))))
        : [h('div', { class: 'card empty' }, '아직 체험 기록이 없습니다. 첫 알바를 시작해 보세요.')])),

    recs.length ? null : h('button', { class: 'btn primary block', style: 'margin-top:12px', onclick: () => go('jobs') }, '알바 체험하러 가기'),
  ));
}

/* ---------- 마이페이지 ---------- */
function renderMe() {
  const u = state.me.user;
  const lvlPct = Math.round(((u.into_level || 0) / Math.max(1, u.need || 1)) * 100);

  screen.replaceChildren(h('div', {},
    h('div', { class: 'page-head' }, h('h1', {}, '마이페이지')),
    h('div', { class: 'card me-card' },
      avatar(56),
      h('div', { style: 'flex:1;min-width:0' },
        h('h2', {}, u.username),
        h('div', { class: 'small muted' }, `Lv.${u.level} · ${u.exp} XP · ${u.records}회 체험`),
        h('div', { class: 'lvl-bar', style: 'background:#eef0f4;margin-top:8px' }, h('i', { style: `width:${lvlPct}%` })),
        h('div', { class: 'tiny muted', style: 'margin-top:4px' }, `다음 레벨까지 ${Math.max(0, (u.need || 0) - (u.into_level || 0))} XP`))),

    h('div', { class: 'stat-grid', style: 'margin-top:10px' },
      h('div', { class: 'stat' }, h('b', {}, `${u.level}`), h('span', {}, '레벨')),
      h('div', { class: 'stat' }, h('b', {}, `${u.exp}`), h('span', {}, '경험치')),
      h('div', { class: 'stat' }, h('b', {}, `${u.completed_jobs}/${JOB_COUNT}`), h('span', {}, '도감 완료'))),

    h('div', { class: 'section', style: 'margin-top:16px' },
      h('div', { class: 'list' },
        h('button', { class: 'list-item', onclick: () => go('info') }, h('span', { class: 'li-ico' }, '📖'), h('span', {}, '알바 정보 · 취업 준비'), h('span', { class: 'arrow' }, '›')),
        h('button', { class: 'list-item', onclick: () => showNotices() }, h('span', { class: 'li-ico' }, '📢'), h('span', {}, '공지사항'), h('span', { class: 'arrow' }, '›')),
        h('button', { class: 'list-item', onclick: () => go('dex') }, h('span', { class: 'li-ico' }, '🏅'), h('span', {}, '알바 도감 · 업적'), h('span', { class: 'arrow' }, '›')),
      )),

    h('div', { class: 'section' },
      h('div', { class: 'card', style: 'padding:14px' },
        h('p', { class: 'tiny muted', style: 'line-height:1.8' },
          `알바체험 ALBA SIM v${APP_VERSION}\n체험 기록은 서버에 저장되며 다른 기기에서도 같은 아이디로 이어집니다.\n이 앱은 재미를 위한 체험이며 실제 취업 능력이나 자격을 인증하지 않습니다.`))),

    h('div', { class: 'section', style: 'margin-top:14px' },
      h('button', {
        class: 'btn block danger',
        onclick: () => openModal({
          title: '로그아웃할까요?',
          body: '체험 기록은 서버에 그대로 남아 있습니다. 다시 로그인하면 이어서 사용할 수 있습니다.',
          actions: [
            { label: '취소' },
            {
              label: '로그아웃',
              onClick: async () => {
                await api.logout();
                state.me = null;
                state.authMode = 'login';
                location.hash = '#/home';
                renderAuth();
              },
            },
          ],
        }),
      }, '로그아웃')),

    h('p', { class: 'tiny muted', style: 'text-align:center;margin-top:16px' }, '알바체험 · 문의: 앱 관리자'),
  ));
}

function showNotices() {
  const items = state.notices;
  openModal({
    title: '공지사항',
    body: null,
    actions: [{ label: '닫기', kind: 'primary' }],
    dismissible: true,
  });
  const back = modalRoot.lastElementChild;
  const modal = back.querySelector('.modal');
  const box = h('div', { style: 'margin-top:8px' },
    items.length ? items.map((n) => h('div', { class: 'notice-item', style: 'padding:12px 0' },
      h('b', {}, n.title), h('span', { class: 'when' }, dateKo(n.created_at)), h('p', {}, n.body)))
      : h('p', { class: 'small muted' }, '등록된 공지사항이 없습니다.'));
  modal.insertBefore(box, modal.querySelector('.modal-actions'));
}

function renderInfoScreen() {
  screen.replaceChildren(renderInfo());
}

/* ---------- 시작 ---------- */
boot();
