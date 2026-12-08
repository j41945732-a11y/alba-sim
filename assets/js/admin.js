/* 알바체험 관리자 콘솔 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=6';

const KEY = 'alba.sim.admin.session.v1';
const $ = (sel) => document.querySelector(sel);

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat(4)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const session = {
  get token() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null')?.token || ''; } catch { return ''; } },
  get user() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null')?.user || null; } catch { return null; } },
  set(v) { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* noop */ } },
  clear() { try { sessionStorage.removeItem(KEY); } catch { /* noop */ } },
};

async function callRpc(fn, params = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(params),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!res.ok) throw new Error((body && body.message) || `요청 실패 (${res.status})`);
  return body;
}

const rpc = (fn, params = {}) => callRpc(fn, { p_token: session.token, ...params });

function toast(msg) {
  const root = $('#toast-root');
  const t = h('div', { class: 'toast' }, msg);
  root.append(t);
  setTimeout(() => t.remove(), 2400);
}

function modal({ title, body, okLabel = '저장', onOk, wide = false }) {
  const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) back.remove(); } },
    h('div', { class: 'modal', style: wide ? 'max-width:640px' : '' },
      h('h3', {}, title),
      body,
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn', onclick: () => back.remove() }, '취소'),
        h('button', { class: 'btn primary', onclick: async (e) => {
          e.currentTarget.disabled = true;
          try { const ok = await onOk(); if (ok !== false) back.remove(); } catch (err) { toast(err.message); e.currentTarget.disabled = false; }
        } }, okLabel))));
  $('#modal-root').append(back);
}

const fmtDate = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};
const fmtTime = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${fmtDate(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const JOBS = [
  ['convenience', '편의점', '🏪'], ['cafe', '카페', '☕'], ['fastfood', '패스트푸드', '🍔'],
  ['restaurant', '음식점', '🍲'], ['apparel', '옷가게', '👕'], ['pcroom', 'PC방', '🖥️'],
  ['cinema', '영화관', '🎬'], ['logistics', '물류센터', '📦'],
];

/* ---------- 로그인 ---------- */
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#login-msg');
  const btn = e.target.querySelector('button');
  msg.hidden = true;
  btn.disabled = true;
  btn.textContent = '확인 중…';
  try {
    const r = await callRpc('alba_login', { p_username: $('#adm-id').value.trim(), p_password: $('#adm-pw').value });
    if (!r.user || !r.user.is_admin) {
      await callRpc('alba_logout', { p_token: r.token }).catch(() => {});
      throw new Error('관리자 권한이 없는 계정입니다.');
    }
    session.set({ token: r.token, user: r.user });
    start();
  } catch (err) {
    msg.hidden = false;
    msg.className = 'form-msg bad';
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = '로그인';
  }
});

$('#adm-logout').addEventListener('click', async () => {
  await callRpc('alba_logout', { p_token: session.token }).catch(() => {});
  session.clear();
  $('#console').hidden = true;
  $('#login').hidden = false;
  $('#adm-pw').value = '';
});

/* ---------- 콘솔 ---------- */
const VIEWS = [
  ['dashboard', '📊 대시보드'],
  ['users', '👥 사용자'],
  ['contents', '🎛️ 콘텐츠'],
  ['notices', '📢 공지사항'],
];

let current = 'dashboard';

function start() {
  $('#login').hidden = true;
  $('#console').hidden = false;
  $('#adm-who').textContent = `${session.user.username} (관리자)`;
  $('#adm-nav').replaceChildren(...VIEWS.map(([k, label]) => h('button', {
    class: `adm-nav-btn${current === k ? ' on' : ''}`, onclick: () => { current = k; start(); },
  }, label)));
  $('#adm-title').textContent = (VIEWS.find((v) => v[0] === current) || [])[1] || '';
  render();
}

async function render() {
  const view = $('#adm-view');
  view.replaceChildren(h('div', { class: 'adm-empty' }, '불러오는 중…'));
  try {
    if (current === 'dashboard') await renderDashboard(view);
    else if (current === 'users') await renderUsers(view);
    else if (current === 'contents') await renderContents(view);
    else await renderNotices(view);
  } catch (err) {
    view.replaceChildren(h('div', { class: 'adm-empty' }, `오류: ${err.message}`));
    if (/관리자|세션/.test(err.message)) { session.clear(); $('#console').hidden = true; $('#login').hidden = false; }
  }
}

$('#adm-refresh').addEventListener('click', render);

async function renderDashboard(view) {
  const s = await rpc('alba_admin_stats');
  const byJob = new Map((s.by_job || []).map((j) => [j.job_key, j]));
  const maxDaily = Math.max(1, ...(s.daily || []).map((d) => d.plays));

  view.replaceChildren(
    h('div', { class: 'adm-cards' },
      h('div', { class: 'card adm-kpi' }, h('b', {}, s.users), h('span', {}, '전체 사용자'), h('div', { class: 'up' }, `+${s.users_7d} 최근 7일`)),
      h('div', { class: 'card adm-kpi' }, h('b', {}, s.records), h('span', {}, '체험 기록'), h('div', { class: 'up' }, `최근 24시간 ${s.records_24h}`)),
      h('div', { class: 'card adm-kpi' }, h('b', {}, `${s.avg_score}점`), h('span', {}, '평균 점수')),
      h('div', { class: 'card adm-kpi' }, h('b', {}, s.active_7d), h('span', {}, '7일 활동 사용자')),
      h('div', { class: 'card adm-kpi' }, h('b', {}, s.admins), h('span', {}, '관리자 수'))),

    h('div', { class: 'adm-grid2' },
      h('div', { class: 'card adm-panel' },
        h('h2', {}, '최근 14일 체험 수'),
        h('div', { class: 'adm-chart' },
          ...(s.daily || []).map((d) => h('div', { class: 'col' },
            h('i', { style: `height:${Math.round((d.plays / maxDaily) * 100)}%`, title: `${d.plays}회` }),
            h('span', {}, d.d))))),
      h('div', { class: 'card adm-panel' },
        h('h2', {}, '등급 분포'),
        ...['S', 'A', 'B', 'C', 'D'].map((g) => {
          const n = Number((s.by_grade || {})[g] || 0);
          const total = Object.values(s.by_grade || {}).reduce((a, b) => a + Number(b), 0) || 1;
          return h('div', { style: 'margin-bottom:8px' },
            h('div', { class: 'between', style: 'font-size:12.5px;font-weight:700' }, h('span', {}, `${g} 등급`), h('span', {}, `${n}건`)),
            h('div', { class: 'adm-bar' }, h('i', { style: `width:${Math.round((n / total) * 100)}%` })));
        }),
        h('p', { class: 'tiny muted', style: 'margin-top:8px' }, `난이도별: ${Object.entries(s.by_difficulty || {}).map(([k, v]) => `${k} ${v}`).join(' · ') || '-'}`))),

    h('div', { class: 'card adm-panel' },
      h('h2', {}, '알바별 체험 통계'),
      h('table', { class: 'adm-table' },
        h('thead', {}, h('tr', {}, ['알바', '체험 수', '참여 사용자', '평균 점수', 'S', 'A'].map((t) => h('th', {}, t)))),
        h('tbody', {}, ...JOBS.map(([key, name, emoji]) => {
          const j = byJob.get(key) || { records: 0, users: 0, avg_score: 0, s_count: 0, a_count: 0 };
          return h('tr', {},
            h('td', {}, `${emoji} ${name}`),
            h('td', { class: 'num' }, j.records),
            h('td', { class: 'num' }, j.users),
            h('td', { class: 'num' }, `${j.avg_score}점`),
            h('td', { class: 'num' }, j.s_count),
            h('td', { class: 'num' }, j.a_count));
        })))),
  );
}

async function renderUsers(view) {
  const q = h('input', { class: 'input', placeholder: '아이디 검색', style: 'max-width:260px' });
  const wrap = h('div');
  const list = h('div', { class: 'card adm-panel' });
  const load = async () => {
    const r = await rpc('alba_admin_users', { p_q: q.value.trim(), p_limit: 50 });
    list.replaceChildren(
      h('div', { class: 'between', style: 'margin-bottom:8px' }, h('h2', {}, `사용자 ${r.total}명`), h('span', { class: 'tag' }, '최대 50명 표시')),
      h('div', { style: 'overflow:auto' }, h('table', { class: 'adm-table' },
        h('thead', {}, h('tr', {}, ['아이디', '가입일', '최근 로그인', '체험', '완료 알바', '평균', '최고', '권한'].map((t) => h('th', {}, t)))),
        h('tbody', {}, ...(r.users || []).map((u) => h('tr', {},
          h('td', {}, h('b', {}, u.username), u.is_admin ? h('span', { class: 'tag on', style: 'margin-left:6px' }, '관리자') : null),
          h('td', {}, fmtDate(u.created_at)),
          h('td', {}, u.last_login_at ? fmtTime(u.last_login_at) : '-'),
          h('td', { class: 'num' }, u.records),
          h('td', { class: 'num' }, u.completed_jobs),
          h('td', { class: 'num' }, u.records ? `${u.avg_score}점` : '-'),
          h('td', {}, u.best_grade),
          h('td', {}, h('button', {
            class: 'btn sm',
            onclick: () => modal({
              title: u.is_admin ? '관리자 권한 해제' : '관리자 권한 부여',
              body: h('p', {}, `"${u.username}" 계정의 관리자 권한을 ${u.is_admin ? '해제' : '부여'}할까요?`),
              okLabel: u.is_admin ? '해제' : '부여',
              onOk: async () => {
                await rpc('alba_admin_set_admin', { p_user_id: u.id, p_is_admin: !u.is_admin });
                toast('변경했습니다.');
                load();
              },
            }),
          }, u.is_admin ? '해제' : '지정'))))))));
  };
  q.addEventListener('input', () => { clearTimeout(q._t); q._t = setTimeout(load, 350); });
  view.replaceChildren(h('div', { class: 'adm-row' }, q), list);
  wrap.remove();
  await load();
}

async function renderContents(view) {
  const r = await rpc('alba_admin_contents');
  const byKey = new Map((r.contents || []).map((c) => [c.job_key, c]));
  view.replaceChildren(...JOBS.map(([key, name, emoji]) => {
    const c = byKey.get(key) || { job_key: key, is_public: true, title: null, summary: null, incidents: [], difficulty_note: {} };
    const incidents = Array.isArray(c.incidents) ? c.incidents : [];
    const titleInput = h('input', { class: 'input', placeholder: name, value: c.title || '' });
    const summaryInput = h('textarea', { class: 'input', placeholder: '앱 카드에 보이는 한 줄 소개' }, c.summary || '');
    const save = async (patch = {}) => rpc('alba_admin_save_content', {
      p_job_key: key,
      p_is_public: patch.is_public !== undefined ? patch.is_public : c.is_public !== false,
      p_title: patch.title !== undefined ? patch.title : (titleInput.value.trim() || null),
      p_summary: patch.summary !== undefined ? patch.summary : (summaryInput.value.trim() || null),
      p_difficulty_note: c.difficulty_note || {},
      p_incidents: patch.incidents !== undefined ? patch.incidents : incidents,
      p_sort_order: c.sort_order ?? null,
    });

    return h('div', { class: 'card adm-job' },
      h('div', { class: 'adm-job-head' },
        h('span', { class: 'emoji' }, emoji), h('b', {}, name),
        h('span', { class: `tag ${c.is_public !== false ? 'on' : 'off'}` }, c.is_public !== false ? '공개' : '비공개'),
        h('div', { style: 'margin-left:auto;display:flex;align-items:center;gap:8px' },
          h('span', { class: 'tiny muted' }, '공개'),
          h('button', {
            class: `switch${c.is_public !== false ? ' on' : ''}`, 'aria-label': '공개 여부',
            onclick: async (e) => {
              const next = !(c.is_public !== false);
              await save({ is_public: next });
              c.is_public = next;
              e.currentTarget.classList.toggle('on', next);
              const tag = e.currentTarget.parentElement.parentElement.querySelector('.tag');
              tag.className = `tag ${next ? 'on' : 'off'}`;
              tag.textContent = next ? '공개' : '비공개';
              toast(`${name} ${next ? '공개' : '비공개'}로 변경했습니다.`);
            },
          }))),
      h('div', { class: 'adm-grid2' },
        h('div', {}, h('label', { class: 'tiny muted' }, '표시 이름'), titleInput),
        h('div', {}, h('label', { class: 'tiny muted' }, '소개 문구'), summaryInput)),
      h('div', { class: 'adm-row' },
        h('button', { class: 'btn sm primary', onclick: async () => { await save(); toast('저장했습니다.'); } }, '저장'),
        h('button', {
          class: 'btn sm',
          onclick: () => addIncident(key, incidents, name, save),
        }, `돌발 상황 추가 (${incidents.length})`)),
      incidents.length ? h('div', { style: 'display:grid;gap:6px' },
        ...incidents.map((inc, i) => h('div', { class: 'adm-inc' },
          h('div', { style: 'display:flex;gap:8px;align-items:center' },
            h('b', {}, `${inc.stage || 6}단계 · ${inc.task?.prompt || '돌발 상황'}`),
            h('button', {
              class: 'del',
              onclick: async () => {
                const next = incidents.filter((_, bi) => bi !== i);
                await save({ incidents: next });
                toast('삭제했습니다.');
                render();
              },
            }, '삭제')),
          h('div', { class: 'tiny muted' }, (inc.task?.options || []).map((o) => `${o.quality === 'best' ? '정답: ' : ''}${o.text}`).join(' / '))))) : null,
    );
  }));
}

function addIncident(jobKey, incidents, jobName, save) {
  const stage = h('select', { class: 'input' }, ...[6, 5, 3, 4].map((n) => h('option', { value: String(n) }, `${n}단계`)));
  const prompt = h('input', { class: 'input', placeholder: '예: 손님이 상품을 잘못 받았다고 합니다' });
  const edu = h('input', { class: 'input', placeholder: '왜 그런지 설명(교육형 피드백)' });
  const opts = [0, 1, 2].map(() => h('input', { class: 'input', placeholder: '선택지' }));
  const best = h('select', { class: 'input' }, h('option', { value: '0' }, 'A를 정답으로'), h('option', { value: '1' }, 'B를 정답으로'), h('option', { value: '2' }, 'C를 정답으로'));

  modal({
    title: `${jobName} · 돌발 상황 추가`,
    wide: true,
    body: h('div', { class: 'stack' },
      h('div', { class: 'adm-grid2' }, h('div', {}, h('label', { class: 'tiny muted' }, '단계'), stage), h('div', {}, h('label', { class: 'tiny muted' }, '정답'), best)),
      h('div', {}, h('label', { class: 'tiny muted' }, '상황 설명'), prompt),
      h('div', { class: 'stack' }, ...opts.map((o, i) => h('div', {}, h('label', { class: 'tiny muted' }, `선택지 ${'ABC'[i]}`), o))),
      h('div', {}, h('label', { class: 'tiny muted' }, '해설 (선택)'), edu)),
    onOk: async () => {
      const texts = opts.map((o) => o.value.trim()).filter(Boolean);
      if (!prompt.value.trim() || texts.length < 2) { toast('상황 설명과 선택지 2개 이상을 입력해 주세요.'); return false; }
      const bestIdx = Number(best.value);
      const task = {
        type: 'choice', area: 'problem',
        prompt: prompt.value.trim(), sub: '상황에 맞는 판단을 고르세요.',
        options: texts.map((t, i) => ({
          text: t,
          quality: i === bestIdx ? 'best' : 'bad',
          feedback: i === bestIdx ? '좋은 판단입니다.' : '다시 생각해 볼까요?',
        })),
        edu: edu.value.trim() || undefined,
      };
      await save({ incidents: [...incidents, { stage: Number(stage.value), task }] });
      toast('돌발 상황을 추가했습니다.');
      render();
    },
  });
}

async function renderNotices(view) {
  const r = await rpc('alba_admin_notices');
  const items = r.notices || [];
  view.replaceChildren(
    h('div', { class: 'adm-row' },
      h('button', { class: 'btn primary sm', onclick: () => editNotice(null, render) }, '새 공지 작성')),
    h('div', { class: 'card adm-panel' },
      items.length ? h('table', { class: 'adm-table' },
        h('thead', {}, h('tr', {}, ['제목', '게시', '고정', '작성일', ''])),
        h('tbody', {}, ...items.map((n) => h('tr', {},
          h('td', {}, h('b', {}, n.title), h('div', { class: 'tiny muted' }, (n.body || '').slice(0, 60))),
          h('td', {}, h('span', { class: `tag ${n.is_published ? 'on' : 'off'}` }, n.is_published ? '게시' : '숨김')),
          h('td', {}, n.pinned ? '📌' : '-'),
          h('td', {}, fmtDate(n.created_at)),
          h('td', {}, h('div', { class: 'adm-row' },
            h('button', { class: 'btn sm', onclick: () => editNotice(n, render) }, '수정'),
            h('button', {
              class: 'btn sm',
              onclick: () => modal({
                title: '공지 삭제', body: h('p', {}, `"${n.title}" 공지를 삭제할까요?`), okLabel: '삭제',
                onOk: async () => { await rpc('alba_admin_delete_notice', { p_id: n.id }); toast('삭제했습니다.'); render(); },
              }),
            }, '삭제'))))))) : h('div', { class: 'adm-empty' }, '등록된 공지사항이 없습니다.')),
  );
}

function editNotice(n, done) {
  const title = h('input', { class: 'input', value: n ? n.title : '', placeholder: '공지 제목' });
  const body = h('textarea', { class: 'input', style: 'min-height:180px', placeholder: '공지 내용' }, n ? n.body : '');
  const pinned = h('button', { class: `switch${n && n.pinned ? ' on' : ''}`, style: 'flex:none' });
  const pub = h('button', { class: `switch${!n || n.is_published ? ' on' : ''}`, style: 'flex:none' });
  pinned.addEventListener('click', () => pinned.classList.toggle('on'));
  pub.addEventListener('click', () => pub.classList.toggle('on'));

  modal({
    title: n ? '공지 수정' : '새 공지',
    wide: true,
    body: h('div', { class: 'stack' },
      h('div', {}, h('label', { class: 'tiny muted' }, '제목'), title),
      h('div', {}, h('label', { class: 'tiny muted' }, '내용'), body),
      h('div', { class: 'adm-row' },
        h('span', { class: 'small' }, '상단 고정'), pinned,
        h('span', { class: 'small', style: 'margin-left:12px' }, '게시'), pub)),
    onOk: async () => {
      if (!title.value.trim() || !body.value.trim()) { toast('제목과 내용을 입력해 주세요.'); return false; }
      await rpc('alba_admin_save_notice', {
        p_id: n ? n.id : null,
        p_title: title.value.trim(),
        p_body: body.value,
        p_pinned: pinned.classList.contains('on'),
        p_published: pub.classList.contains('on'),
      });
      toast('저장했습니다.');
      done && done();
    },
  });
}

/* ---------- 시작 ---------- */
if (session.token) start();
