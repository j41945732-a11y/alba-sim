/* 알바체험 — 시뮬레이션 엔진 (8단계 · 12가지 업무 유형) */
import { DIFFICULTIES } from './content/jobs.js?v=11';

/* ---------- DOM 헬퍼 ---------- */
export function h(tag, props, ...kids) {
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

const won = (n) => `${Number(n || 0).toLocaleString('ko-KR')}원`;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null);

function deepMerge(base, patch) {
  if (!patch) return { ...base };
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = deepMerge(base[k], v);
    } else out[k] = v;
  }
  return out;
}

const TASK_LABEL = {
  brief: '근무 안내', scan: 'POS 계산', num: '금액 계산', choice: '응대 판단',
  order: '업무 순서', pick: '품목 선택', map: '매장 안내', queue: '우선순위',
  sort: '분류 정리', timing: '조리 타이밍', checklist: '마감 점검', hotspot: '매장 정리',
};


/* 받침에 따라 '으로/로' 선택 */
function ro(word) {
  const w = String(word || '').trim();
  const last = w.charCodeAt(w.length - 1) - 0xac00;
  if (last < 0 || last > 11171) return '로';
  return last % 28 === 0 || last % 28 === 8 ? '로' : '으로';
}

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ---------- 시뮬레이션 ---------- */
export class Simulation {
  constructor({ job, difficulty = 'normal', onFinish, onExit }) {
    this.job = job;
    this.diffKey = DIFFICULTIES[difficulty] ? difficulty : 'normal';
    this.diff = DIFFICULTIES[this.diffKey];
    this.onFinish = onFinish;
    this.onExit = onExit;

    this.stages = job.stages;
    this.stageIndex = 0;
    this.taskIndex = 0;
    this.results = [];
    this.mistakes = 0;
    this.calcChecks = 0;
    this.startedAt = Date.now();
    this.resolved = false;
    this.timer = null;
    this.timerEnd = 0;
    this.limit = 0;

    this.steps = [];
    this.stages.forEach((stage, si) => {
      if (si > 0) this.steps.push({ kind: 'cover', stage: si });
      stage.tasks.forEach((task, ti) => this.steps.push({ kind: 'task', stage: si, task: ti }));
    });
    this.stepIndex = 0;

    this.root = h('div', { class: 'sim' });
    this.inner = h('div', { class: 'sim-inner' });
    this.top = h('div', { class: 'sim-top' });
    this.prog = h('div', { class: 'sim-prog' });
    this.body = h('div', { class: 'sim-body' });
    this.foot = h('div', { class: 'sim-foot' });
    this.inner.append(this.top, this.prog, this.body, this.foot);
    this.root.append(this.inner);
    document.body.append(this.root);
    document.body.style.overflow = 'hidden';

    this.renderTop();
    this.renderProgress();
    this.next();
  }

  /* ---------- 뼈대 ---------- */
  renderTop() {
    const t = this.currentTask();
    this.top.replaceChildren(
      h('button', { class: 'sim-back', 'aria-label': '그만하기', onclick: () => this.confirmExit() }, '✕'),
      h('div', { style: 'min-width:0;flex:1' },
        h('div', { class: 'sim-title' }, `${this.job.emoji} ${this.job.name} · ${this.diff.label}`),
        h('div', { class: 'sim-sub', id: 'sim-sub' }, this.stageTitle())),
      this.timerEl || (this.timerEl = h('div', { class: 'timer', id: 'sim-timer' },
        h('span', { text: '00:00' }), h('div', { class: 'bar' }, h('i', { style: 'width:100%' })))),
    );
    void t;
  }

  stageTitle() {
    const s = this.stages[this.stageIndex];
    return `${this.stageIndex + 1}단계 · ${s ? s.title : ''}`;
  }

  renderProgress() {
    this.prog.replaceChildren(...this.stages.map((_, i) => h('i', {
      class: i < this.stageIndex ? 'done' : i === this.stageIndex ? 'on' : '',
    })), h('i', { class: '' }));
  }

  currentStep() { return this.steps[this.stepIndex]; }
  currentStage() { return this.stages[this.stageIndex]; }
  currentTask() {
    const st = this.currentStep();
    return st && st.kind === 'task' ? this.stages[st.stage].tasks[st.task] : null;
  }

  next() {
    this.stopTimer();
    if (this.stepIndex >= this.steps.length) { this.finish(); return; }
    const step = this.currentStep();
    this.stageIndex = step.stage;
    this.renderProgress();
    this.renderTop();
    const sub = this.top.querySelector('#sim-sub');
    if (sub) sub.textContent = this.stageTitle();

    if (step.kind === 'cover') this.renderCover();
    else this.renderTask();
    this.body.scrollTop = 0;
  }

  advance() {
    this.stepIndex += 1;
    this.next();
  }

  setFoot(...nodes) {
    this.foot.replaceChildren(...nodes.filter(Boolean));
  }

  confirmExit() {
    const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) back.remove(); } },
      h('div', { class: 'modal' },
        h('h3', {}, '체험을 그만할까요?'),
        h('div', { class: 'modal-body' }, '지금 나가면 이번 근무 기록은 저장되지 않습니다.'),
        h('div', { class: 'modal-actions' },
          h('button', { class: 'btn', onclick: () => back.remove() }, '계속하기'),
          h('button', { class: 'btn', danger: true, style: 'background:#fdeceb;color:#d92d20;border-color:#f6c8c4', onclick: () => { back.remove(); this.destroy(); this.onExit && this.onExit(); } }, '그만하기'))));
    document.body.append(back);
  }

  destroy() {
    this.stopTimer();
    if (typeof this.teardown === 'function') { try { this.teardown(); } catch { /* noop */ } }
    document.body.style.overflow = '';
    this.root.remove();
  }

  /* ---------- 타이머 ---------- */
  startTimer(seconds, onTimeout) {
    this.stopTimer();
    if (!seconds) { this.timerEl.style.display = 'none'; return; }
    this.timerEl.style.display = '';
    this.limit = seconds;
    this.timerEnd = Date.now() + seconds * 1000;
    const label = this.timerEl.querySelector('span');
    const bar = this.timerEl.querySelector('i');
    const tick = () => {
      const left = Math.max(0, this.timerEnd - Date.now());
      const s = Math.ceil(left / 1000);
      label.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      bar.style.width = `${clamp((left / (seconds * 1000)) * 100, 0, 100)}%`;
      this.timerEl.classList.toggle('hot', left < 10000);
      if (left <= 0) {
        this.stopTimer();
        onTimeout && onTimeout();
      }
    };
    tick();
    this.timer = setInterval(tick, 250);
  }

  stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /* ---------- 스테이지 안내 ---------- */
  renderCover() {
    const stage = this.currentStage();
    const idx = this.stageIndex;
    this.setFoot(h('button', {
      class: 'btn primary block',
      onclick: () => this.advance(),
    }, '업무 시작하기'));

    const plan = stage.tasks.map((t) => h('li', {}, t.prompt || TASK_LABEL[t.type] || '업무'));
    this.body.replaceChildren(h('div', { class: 'stage-intro' },
      h('div', { class: 'stage-eyebrow' }, `${idx + 1} / 8 단계`),
      h('h1', {}, stage.title),
      h('p', { class: 'lead' }, this.stageLead(stage, idx)),
      h('div', { class: 'brief-card card' },
        h('h3', {}, '이번 단계에서 할 일'),
        h('ul', { class: 'bullets' }, plan)),
      this.diff.showTip && stage.tasks[0] && stage.tasks[0].edu
        ? h('div', { class: 'tip-box' }, h('b', {}, '참고'), stage.tasks[0].edu)
        : null,
    ));
  }

  stageLead(stage, idx) {
    const leads = {
      0: '오늘의 근무를 시작합니다. 안내를 읽고 업무를 시작하세요.',
      1: '업무 도구와 매장 구조를 먼저 익힙니다. 손님을 안내하기 전에 내 자리를 알아야 합니다.',
      2: '실제 업무를 수행합니다. 정확하게, 안내된 순서대로 처리해 보세요.',
      3: '손님을 응대합니다. 정답 하나를 고르는 문제가 아니라, 상황에 맞는 판단을 연습합니다.',
      4: '바쁜 시간대입니다. 여러 일이 동시에 생길 때 무엇을 먼저 할지 판단합니다.',
      5: '돌발 상황이 생겼습니다. 당황하지 말고 매뉴얼과 안전을 먼저 생각하세요.',
      6: '마감 업무입니다. 돈, 위생, 안전을 확인하고 정리합니다.',
    };
    return leads[idx] || stage.title;
  }

  /* ---------- 업무 렌더 ---------- */
  renderTask() {
    const task = this.currentTask();
    const params = task.d && task.d[this.diffKey] ? deepMerge(task, task.d[this.diffKey]) : task;
    this.resolved = false;

    const ctx = {
      params,
      task,
      diff: this.diff,
      isCalc: task.type === 'num' || (task.type === 'scan' && params.pay === 'cash'),
      answer: (result) => this.answerTask(result),
      mistake: (n = 1) => { this.mistakes += n; },
      toast: (msg) => this.toast(msg),
      countCalc: () => { this.calcChecks += 1; },
    };

    if (task.type === 'brief') {
      this.renderBrief(ctx);
      return;
    }

    this.taskStart = Date.now();
    this.teardown = null;
    ctx.onTeardown = (fn) => { this.teardown = fn; };
    ctx.locked = false;
    const built = (RENDERERS[task.type] || RENDERERS.choice)(ctx);
    this.body.replaceChildren(...[].concat(built.body));
    this.setFoot(built.foot || null);

    const seconds = params.time ? Math.max(8, Math.round(params.time * this.diff.timeMul)) : 0;
    if (seconds) {
      this.startTimer(seconds, () => {
        if (this.resolved) return;
        ctx.answer({
          ok: false, points: 0, timeout: true, mistakes: 0,
          feedback: {
            tone: 'bad', title: '시간 초과',
            body: '정해진 시간 안에 업무를 마치지 못했습니다. 실제 매장에서도 근무 시간 안에 처리해야 합니다.',
            edu: params.edu || '다음에는 순서를 먼저 머릿속으로 정리하고 시작하면 빨라집니다.',
          },
        });
      });
    } else {
      this.timerEl.style.display = 'none';
    }
  }

  renderBrief(ctx) {
    const t = ctx.params;
    const stage = this.currentStage();
    this.body.replaceChildren(h('div', { class: 'stage-intro' },
      h('div', { class: 'stage-eyebrow' }, `1 / 8 단계 · ${stage.title}`),
      h('h1', {}, t.title || stage.title),
      h('p', { class: 'lead' }, t.lead || ''),
      t.points ? h('div', { class: 'brief-card card' },
        h('h3', {}, '오늘의 근무 안내'),
        h('ul', { class: 'bullets' }, t.points.map((p) => h('li', {}, p)))) : null,
      t.tip ? h('div', { class: 'tip-box' }, h('b', {}, '첫 출근 팁'), t.tip) : null,
    ));
    this.timerEl.style.display = 'none';
    this.setFoot(h('button', {
      class: 'btn primary block',
      onclick: () => {
        this.results.push({ stage: this.stageIndex, title: TASK_LABEL.brief, type: 'brief', area: 'none', points: 100, ok: true, ms: 0, note: '' });
        this.advance();
      },
    }, '출근 도장 찍고 시작하기'));
  }

  answerTask(result) {
    if (this.resolved) return;
    this.resolved = true;
    this.stopTimer();
    this.timerEl.style.display = 'none';
    if (typeof this.teardown === 'function') { try { this.teardown(); } catch { /* noop */ } }

    const task = this.currentTask();
    const params = task.d && task.d[this.diffKey] ? deepMerge(task, task.d[this.diffKey]) : task;

    const elapsed = this.taskStart ? Date.now() - this.taskStart : 0;
    const ratio = this.limit ? clamp(this.limit / Math.max(1, elapsed / 1000), 0, 1.25) : 1;

    if (result.mistakes) this.mistakes += result.mistakes;
    else if (!result.ok && !result.timeout && (result.points || 0) < 60) this.mistakes += 1;

    this.results.push({
      stage: this.stageIndex,
      title: params.prompt || TASK_LABEL[params.type] || '업무',
      type: params.type,
      area: params.area || 'accuracy',
      points: clamp(Math.round(result.points || 0), 0, 100),
      ok: !!result.ok,
      ms: elapsed,
      limit: this.limit || 0,
      timeRatio: ratio,
      timed: !!this.limit,
      note: result.feedback && result.feedback.body ? result.feedback.body : '',
      timeout: !!result.timeout,
    });

    if (result.feedback) {
      const fb = result.feedback;
      this.body.append(h('div', { class: `feedback ${fb.tone || (result.ok ? 'ok' : 'bad')}` },
        h('b', {}, fb.title || (result.ok ? '잘했어요' : '다시 생각해 볼까요')),
        h('span', {}, fb.body || ''),
        fb.edu ? h('span', { class: 'edu' }, `왜 그런가요? ${fb.edu}`) : null));
      this.body.append(h('div', { style: 'height:8px' }));
    }

    const isLastTask = this.stepIndex >= this.steps.length - 1;
    const nextIsNewStage = !isLastTask && this.steps[this.stepIndex + 1].stage !== this.stageIndex;
    const label = isLastTask ? '근무 결과 보기' : nextIsNewStage ? '다음 단계로' : '다음 업무';
    this.setFoot(h('button', { class: 'btn primary block', onclick: () => this.advance() }, label));
    this.body.scrollTo({ top: this.body.scrollHeight, behavior: 'smooth' });
  }

  toast(msg) {
    let root = document.querySelector('#toast-root');
    if (!root) { root = h('div', { class: 'toast-root', id: 'toast-root' }); document.body.append(root); }
    const t = h('div', { class: 'toast' }, msg);
    root.append(t);
    setTimeout(() => t.remove(), 2200);
  }

  /* ---------- 결과 ---------- */
  computeResult() {
    const byArea = (area) => this.results.filter((r) => r.area === area && r.area !== 'none');
    const accTasks = byArea('accuracy');
    const svcTasks = byArea('service');
    const prbTasks = byArea('problem');
    const timed = this.results.filter((r) => r.timed);

    const accuracy = Math.round(avg(accTasks.map((r) => r.points)) ?? 0);
    const service = Math.round(avg(svcTasks.map((r) => r.points)) ?? 0);
    const problem = Math.round(avg(prbTasks.map((r) => r.points)) ?? 0);
    const speed = timed.length
      ? Math.round(avg(timed.map((r) => {
        const expected = Math.max(3, r.limit * 0.55);
        return clamp((expected / Math.max(1, r.ms / 1000)) * 100, 25, 100);
      })))
      : Math.round(avg(this.results.map((r) => (r.ok ? 100 : 60))) ?? 70);
    const completion = Math.round((this.results.filter((r) => !r.timeout).length / Math.max(1, this.results.length)) * 100);

    const has = (n) => (n === null ? 60 : n);
    const parts = [
      [has(accuracy), accTasks.length ? 0.34 : 0],
      [has(service), svcTasks.length ? 0.16 : 0],
      [has(problem), prbTasks.length ? 0.16 : 0],
      [speed, 0.16],
      [completion, 0.18],
    ];
    const weight = parts.reduce((s, [, w]) => s + w, 0) || 1;
    let score = Math.round(parts.reduce((s, [v, w]) => s + v * w, 0) / weight);
    const mistakePenalty = { beginner: 1, normal: 2, expert: 3 }[this.diffKey] || 2;
    score = clamp(score - this.mistakes * mistakePenalty, 0, 100);

    const grade = score >= 92 ? 'S' : score >= 82 ? 'A' : score >= 68 ? 'B' : score >= 52 ? 'C' : 'D';

    const good = this.results.filter((r) => r.ok && r.points >= 85).map((r) => r.title);
    const bad = this.results.filter((r) => !r.ok || r.points < 60).map((r) => r.title);

    const weak = [
      { key: 'accuracy', label: '업무 정확도', value: has(accuracy) },
      { key: 'speed', label: '업무 속도', value: speed },
      { key: 'service', label: '손님 응대', value: has(service) },
      { key: 'problem', label: '문제 해결', value: has(problem) },
    ].filter((w) => true).sort((a, b) => a.value - b.value);

    const ADVICE = {
      accuracy: '정확도가 가장 낮습니다. 스캔·계산 전에 상품 수와 금액을 소리 내어 확인하는 습관을 들이면 실수가 크게 줄어요.',
      speed: '속도가 부족합니다. 안내를 다 읽고 움직이기보다, 순서를 먼저 정해 두고 바로 움직이는 연습을 해 보세요.',
      service: '응대 점수가 낮습니다. 손님 말을 한 번 더 확인하고("아이스로 드릴까요?") 대안을 함께 제시해 보세요.',
      problem: '문제 해결 점수가 낮습니다. 돌발 상황에서는 ① 안전 ② 손님 안내 ③ 보고 순서로 판단해 보세요.',
    };

    return {
      jobKey: this.job.key,
      jobName: this.job.name,
      difficulty: this.diffKey,
      difficultyLabel: this.diff.label,
      score, grade,
      metrics: { accuracy: has(accuracy), speed, service: has(service), problem: has(problem), completion },
      mistakes: this.mistakes,
      calcChecks: this.calcChecks,
      durationSec: Math.round((Date.now() - this.startedAt) / 1000),
      tasks: this.results,
      good: good.slice(0, 6),
      bad: bad.slice(0, 6),
      weakest: weak[0],
      advice: weak[0].value >= 85
        ? ['모든 항목이 85점 이상입니다. 난이도를 "일반"이나 "숙련자"로 올려 한 단계 더 도전해 보세요.',
           '속도를 더 끌어올리려면 업무 순서를 먼저 정해 두고 손이 먼저 움직이게 해 보세요.']
        : weak.slice(0, 2).map((w) => ADVICE[w.key]),
      tips: this.job.tips,
      aptitude: this.job.aptitudes,
      endedAt: Date.now(),
    };
  }

  finish() {
    this.stopTimer();
    const result = this.computeResult();
    document.body.style.overflow = '';
    this.root.remove();
    this.onFinish && this.onFinish(result);
  }
}

/* ============================================================
   업무 유형별 렌더러
   ============================================================ */
const RENDERERS = {};

function taskHead(t, kindLabel) {
  return h('div', { class: 'card task-card' },
    h('div', { class: 'task-kind' }, h('span', { class: 'k' }, kindLabel || TASK_LABEL[t.type] || '업무')),
    h('h2', {}, t.prompt || ''),
    t.sub ? h('p', { class: 'sub' }, t.sub) : null,
    t.customer ? h('div', { class: 'customer' },
      h('div', { class: 'face' }, '🙂'),
      h('div', { class: 'say' }, h('b', {}, t.customer.name || '손님'), t.customer.say || '')) : null);
}

function hintBox(t, diff) {
  if (!t.hint || !diff.showHint) return null;
  return h('div', { class: 'tip-box' }, h('b', {}, '힌트'), t.hint);
}

/* --- 숫자 키패드 --- */
function numPad({ onSubmit, maxLen = 8 }) {
  let value = '';
  const display = h('div', { class: 'amount-display' },
    h('div', { class: 'lbl' }, '입력한 금액'),
    h('div', { class: 'val', id: 'pad-val' }, '0'));
  const valEl = display.querySelector('#pad-val');
  const setVal = (v) => {
    value = v;
    valEl.textContent = value ? Number(value).toLocaleString('ko-KR') : '0';
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '←'];
  const pad = h('div', { class: 'keypad' });
  keys.forEach((k) => {
    pad.append(h('button', {
      type: 'button',
      onclick: () => {
        if (k === '←') setVal(value.slice(0, -1));
        else if (value.length < maxLen) setVal((value + k).replace(/^0+(?=\d)/, ''));
      },
    }, k));
  });
  const submitBtn = h('button', { class: 'btn primary block', type: 'button', onclick: () => onSubmit(value) }, '확인');
  return { display, pad, submitBtn, get value() { return value; }, setVal };
}

/* --- POS --- */
RENDERERS.scan = (ctx) => {
  const t = ctx.params;
  const scanned = new Set();
  let wrong = 0;
  let phase = 'scan';
  let total = 0;
  let changeOk = false;

  const posTotal = h('div', { class: 'pos-screen' }, won(0));
  const posLines = h('ul', { class: 'pos-lines' });
  const pos = h('div', { class: 'pos' },
    h('div', { class: 'pos-head' }, h('span', {}, 'POS · 계산'), h('span', {}, t.pay === 'cash' ? '현금' : t.pay === 'none' ? '검수' : '카드')),
    posTotal, posLines);

  const cartWrap = h('div', { class: 'cart-items' });
  const cartBtns = [];
  const renderCart = () => {
    if (cartBtns.length) return;
    t.cart.forEach((it, i) => {
      const btn = h('button', {
        class: 'cart-item',
        onclick: () => {
          if (phase !== 'scan' || ctx.locked) return;
          if (scanned.has(i)) { ctx.toast('이미 스캔한 상품입니다.'); return; }
          scanned.add(i);
          total += it.price * (it.qty || 1);
          btn.classList.add('scanned');
          btn.lastElementChild.textContent = '스캔됨';
          posTotal.textContent = won(total);
          posLines.append(h('li', {}, h('span', {}, it.name), h('span', {}, won(it.price * (it.qty || 1)))));
          if (scanned.size === t.cart.length) startPay();
        },
      },
      h('div', { style: 'flex:1;min-width:0' },
        h('div', { class: 'ci-name' }, it.name),
        h('div', { class: 'ci-meta' }, `${it.barcode || ''} · ${won(it.price)}${it.qty > 1 ? ` × ${it.qty}` : ''}`)),
      h('div', { class: 'ci-price' }, won(it.price * (it.qty || 1))));
      cartBtns.push(btn);
      cartWrap.append(btn);
    });
  };

  const shelfWrap = h('div', { class: 'shelf' });
  if (t.shelf && t.shelf.length) {
    t.shelf.forEach((it) => {
      shelfWrap.append(h('button', {
        class: 'shelf-item',
        onclick: () => {
          if (phase !== 'scan' || ctx.locked) return;
          wrong += 1;
          ctx.mistake(1);
          ctx.toast(`${it.name}은(는) 손님 상품이 아닙니다.`);
        },
      }, h('b', {}, it.name), h('span', {}, won(it.price))));
    });
  }

  const payArea = h('div');
  const startPay = () => {
    phase = 'pay';
    if (t.pay === 'cash') {
      ctx.countCalc();
      const pad = numPad({
        onSubmit: (v) => {
          if (ctx.locked) return;
          const val = Number(v || 0);
          const expect = Number(t.received) - total;
          if (val === expect) {
            changeOk = true;
            pad.display.querySelector('.lbl').textContent = '거스름돈';
            ctx.answer({
              ok: true, points: 100 - wrong * 12, mistakes: 0,
              feedback: {
                tone: 'ok', title: '거스름돈 정확합니다',
                body: `받은 돈 ${won(t.received)} − 결제 ${won(total)} = 거스름돈 ${won(expect)}. 손님이 돈을 챙긴 뒤 수납하면 됩니다.`,
                edu: t.edu,
              },
            });
            pad.submitBtn.disabled = true;
          } else {
            ctx.mistake(1);
            wrong += 1;
            pad.display.querySelector('.lbl').textContent = '다시 계산해 주세요';
            pad.setVal('');
            if (wrong >= 3) {
              ctx.answer({
                ok: false, points: 20, mistakes: 0,
                feedback: { tone: 'bad', title: '거스름돈이 맞지 않습니다', body: `정답은 ${won(expect)}입니다. 받은 돈에서 결제 금액을 빼면 됩니다.`, edu: t.edu },
              });
              pad.submitBtn.disabled = true;
            } else {
              ctx.toast('금액이 맞지 않습니다. 다시 계산해 보세요.');
            }
          }
        },
      });
      payArea.replaceChildren(
        h('div', { class: 'card', style: 'padding:14px;margin-top:12px' },
          h('div', { class: 'between' },
            h('b', {}, '현금 결제'), h('span', { class: 'pill' }, `받은 돈 ${won(t.received)}`)),
          h('p', { class: 'small muted', style: 'margin-top:6px' }, `결제 금액 ${won(total)} · 거스름돈을 계산해 입력하세요.`),
          pad.display, pad.pad, pad.submitBtn));
    } else {
      const label = t.pay === 'none' ? '검수 완료' : '카드 결제';
      payArea.replaceChildren(h('div', { class: 'card', style: 'padding:14px;margin-top:12px' },
        h('div', { class: 'between' }, h('b', {}, t.pay === 'none' ? '출고 검수' : '카드 결제'), h('span', { class: 'pill' }, `합계 ${won(total)}`)),
        h('button', {
          class: 'btn primary block', style: 'margin-top:10px',
          onclick: () => {
            if (ctx.locked) return;
            ctx.answer({
              ok: wrong === 0, points: 100 - wrong * 12,
              feedback: {
                tone: wrong === 0 ? 'ok' : 'mid',
                title: wrong === 0 ? '결제가 완료되었습니다' : '결제는 마쳤지만 실수가 있었습니다',
                body: `총 ${t.cart.length}개, 합계 ${won(total)}. ${wrong ? `엉뚱한 상품을 ${wrong}번 스캔했습니다.` : '품목 수와 합계가 정확합니다.'}`,
                edu: t.edu,
              },
            });
          },
        }, label)));
    }
  };

  renderCart();
  const body = h('div', { class: 'stack' },
    taskHead(t),
    h('div', { class: 'card', style: 'padding:14px' },
      h('p', { class: 'small muted', style: 'margin-bottom:8px' }, '① 손님 상품을 하나씩 눌러 스캔하세요. 진열대 상품을 누르면 실수로 기록됩니다.'),
      cartWrap, t.shelf && t.shelf.length ? h('div', { class: 'divider' }) : null,
      t.shelf && t.shelf.length ? h('p', { class: 'small muted', style: 'margin-bottom:2px' }, '진열대(손님 상품 아님)') : null,
      shelfWrap),
    pos, payArea, hintBox(t, ctx.diff));

  ctx.locked = false;
  return { body };
};

/* --- 숫자 계산 --- */
RENDERERS.num = (ctx) => {
  const t = ctx.params;
  let attempts = 0;
  const pad = numPad({
    onSubmit: (v) => {
      if (ctx.locked) return;
      const val = Number(v || 0);
      attempts += 1;
      if (val === Number(t.answer)) {
        ctx.answer({
          ok: attempts === 1,
          points: attempts === 1 ? 100 : 65,
          feedback: {
            tone: attempts === 1 ? 'ok' : 'ok',
            title: attempts === 1 ? '정확합니다' : '두 번째에 맞혔습니다',
            body: `정답은 ${Number(t.answer).toLocaleString('ko-KR')}${t.unit || '원'}입니다.`,
            edu: t.edu,
          },
        });
        pad.submitBtn.disabled = true;
      } else if (attempts >= 2) {
        ctx.mistake(1);
        ctx.answer({
          ok: false, points: 20,
          feedback: { tone: 'bad', title: '아직 맞지 않습니다', body: `정답은 ${Number(t.answer).toLocaleString('ko-KR')}${t.unit || '원'}입니다. ${t.info ? '' : ''}`, edu: t.edu },
        });
        pad.submitBtn.disabled = true;
      } else {
        ctx.mistake(1);
        ctx.toast('다시 계산해 보세요.');
        pad.setVal('');
        pad.display.querySelector('.lbl').textContent = '다시 입력';
      }
    },
  });

  const body = h('div', { class: 'stack' },
    taskHead(t),
    h('div', { class: 'card', style: 'padding:14px' },
      t.info && ctx.diff.key !== 'expert'
        ? h('ul', { class: 'bullets' }, t.info.map((i) => h('li', {}, i)))
        : (ctx.diff.key === 'expert' ? h('p', { class: 'small muted', style: 'margin-bottom:8px' }, '숙련자 모드: 계산 근거가 표시되지 않습니다. 직접 계산해 보세요.') : null),
      pad.display, pad.pad, pad.submitBtn),
    hintBox(t, ctx.diff));
  return { body };
};

/* --- 선택형 응대 --- */
RENDERERS.choice = (ctx) => {
  const t = ctx.params;
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const list = h('div', { class: 'opt-list' });
  const opts = t.options || [];
  opts.forEach((o, i) => {
    list.append(h('button', {
      class: 'opt',
      onclick: () => {
        if (ctx.locked) return;
        ctx.locked = true;
        const quality = o.quality || (o.best ? 'best' : 'bad');
        const points = quality === 'best' ? 100 : quality === 'ok' ? 70 : 15;
        const tone = quality === 'best' ? 'ok' : quality === 'ok' ? 'mid' : 'bad';
        [...list.children].forEach((btn, bi) => {
          btn.disabled = true;
          const q = opts[bi].quality || (opts[bi].best ? 'best' : 'bad');
          if (q === 'best') btn.classList.add('correct');
          if (bi === i && q !== 'best') btn.classList.add(q === 'ok' ? 'mid' : 'wrong');
        });
        ctx.answer({
          ok: quality === 'best', points, mistakes: quality === 'bad' ? 1 : 0,
          feedback: { tone, title: quality === 'best' ? '좋은 판단입니다' : quality === 'ok' ? '나쁘지 않은 판단입니다' : '다시 생각해 볼까요', body: o.feedback || '', edu: o.edu || t.edu },
        });
      },
    }, h('span', { class: 'letter' }, letters[i] || '·'), h('span', {}, o.text)));
  });

  return { body: h('div', { class: 'stack' }, taskHead(t), list) };
};

/* --- 순서 맞추기 --- */
RENDERERS.order = (ctx) => {
  const t = ctx.params;
  const answer = t.answer || t.items;
  const pool = shuffle(t.items);
  const chosen = [];
  let wrong = 0;
  const seq = h('div', { class: 'order-seq' });
  const grid = h('div', { class: 'pick-grid' });
  const renderSeq = () => seq.replaceChildren(...chosen.map((v, i) => h('span', { class: 'seq-chip' }, `${i + 1}. ${v}`)));

  const btns = pool.map((item) => {
    const btn = h('button', {
      class: 'pick-item',
      onclick: () => {
        if (ctx.locked) return;
        if (chosen.includes(item)) return;
        if (answer[chosen.length] === item) {
          chosen.push(item);
          btn.disabled = true;
          btn.classList.add('on');
          btn.querySelector('.pi-sub').textContent = '완료';
          renderSeq();
          if (chosen.length === answer.length) {
            ctx.answer({
              ok: wrong === 0, points: 100 - wrong * 18, mistakes: 0,
              feedback: {
                tone: wrong === 0 ? 'ok' : 'mid',
                title: wrong === 0 ? '순서를 정확히 지켰습니다' : '순서가 조금 틀렸습니다',
                body: `정답 순서는 ${answer.map((a, i) => `${i + 1}) ${a}`).join(' → ')} 입니다.`,
                edu: t.edu,
              },
            });
          }
        } else {
          wrong += 1;
          ctx.mistake(1);
          ctx.toast('지금 단계에서 할 일이 아닙니다.');
        }
      },
    }, item, h('span', { class: 'pi-sub' }, ''));
    grid.append(btn);
    return btn;
  });
  renderSeq();
  void btns;

  return {
    body: h('div', { class: 'stack' },
      taskHead(t),
      h('div', { class: 'card', style: 'padding:14px' },
        h('p', { class: 'small muted' }, '아래 항목을 올바른 순서대로 눌러 주세요.'),
        seq, grid),
      hintBox(t, ctx.diff)),
  };
};

/* --- 품목 선택 --- */
RENDERERS.pick = (ctx) => {
  const t = ctx.params;
  const items = t.items || [];
  const picked = new Set();
  const grid = h('div', { class: 'pick-grid' });
  const btns = items.map((it, i) => {
    const btn = h('button', {
      class: 'pick-item',
      onclick: () => {
        if (ctx.locked) return;
        if (picked.has(i)) { picked.delete(i); btn.classList.remove('on'); }
        else { picked.add(i); btn.classList.add('on'); }
      },
    }, it.name, it.sub ? h('span', { class: 'pi-sub' }, it.sub) : null);
    grid.append(btn);
    return btn;
  });

  const submit = h('button', {
    class: 'btn primary block',
    onclick: () => {
      if (ctx.locked) return;
      ctx.locked = true;
      const goods = items.map((it, i) => ({ it, i })).filter((x) => x.it.good);
      const total = goods.length;
      let correct = 0; let extra = 0;
      items.forEach((it, i) => {
        const sel = picked.has(i);
        if (it.good && sel) correct += 1;
        if (!it.good && sel) extra += 1;
      });
      btns.forEach((btn, i) => {
        const it = items[i];
        btn.disabled = true;
        if (it.good) btn.classList.add('correct');
        if (picked.has(i) && !it.good) btn.classList.add('wrong');
      });
      const missing = total - correct;
      const points = clamp(Math.round((total ? (correct / total) * 100 : 0) - extra * 25 - missing * 10), 0, 100);
      const reasons = items.filter((it, i) => (picked.has(i) !== !!it.good) && it.why).map((it) => it.why).join(' ');
      ctx.answer({
        ok: correct === total && extra === 0,
        points, mistakes: extra,
        feedback: {
          tone: correct === total && extra === 0 ? 'ok' : 'mid',
          title: correct === total && extra === 0 ? '정확하게 골랐습니다' : '고른 품목을 다시 확인해 보세요',
          body: `맞게 고른 항목 ${correct}/${total}개${extra ? `, 잘못 고른 항목 ${extra}개` : ''}${missing ? `, 놓친 항목 ${missing}개` : ''}.`,
          edu: `${reasons ? reasons + ' ' : ''}${t.edu || ''}`,
        },
      });
    },
  }, '선택 완료');

  return {
    body: h('div', { class: 'stack' }, taskHead(t), h('div', { class: 'card', style: 'padding:14px' }, grid), hintBox(t, ctx.diff)),
    foot: submit,
  };
};

/* --- 매장 지도 --- */
RENDERERS.map = (ctx) => {
  const t = ctx.params;
  const plan = h('div', { class: 'floorplan' });
  (t.zones || []).forEach((z) => {
    plan.append(h('button', {
      class: 'zone',
      style: `left:${z.x}%;top:${z.y}%;width:${z.w}%;height:${z.h}%`,
      onclick: (e) => {
        if (ctx.locked) return;
        ctx.locked = true;
        e.currentTarget.classList.add(z.id === t.answer ? 'correct' : 'wrong');
        if (z.id !== t.answer) {
          const right = plan.querySelector(`[data-z="${t.answer}"]`);
          if (right) right.classList.add('correct');
        }
        ctx.answer({
          ok: z.id === t.answer, points: z.id === t.answer ? 100 : 20,
          mistakes: z.id === t.answer ? 0 : 1,
          feedback: {
            tone: z.id === t.answer ? 'ok' : 'bad',
            title: z.id === t.answer ? '정확한 위치입니다' : '다른 구역입니다',
            body: z.id === t.answer ? `${z.name}${ro(z.name)} 안내하면 됩니다.` : `정답은 "${(t.zones.find((x) => x.id === t.answer) || {}).name}"입니다.`,
            edu: t.edu,
          },
        });
      },
    }, h('span', { 'data-z': z.id }, z.name)));
  });
  return { body: h('div', { class: 'stack' }, taskHead(t), h('div', { class: 'card', style: 'padding:14px' }, plan), hintBox(t, ctx.diff)) };
};

/* --- 우선순위 --- */
RENDERERS.queue = (ctx) => {
  const t = ctx.params;
  const list = h('div', { class: 'opt-list' });
  (t.orders || []).forEach((o, i) => {
    list.append(h('button', {
      class: 'opt',
      onclick: () => {
        if (ctx.locked) return;
        ctx.locked = true;
        [...list.children].forEach((b) => { b.disabled = true; });
        if (o.best) list.children[i].classList.add('correct');
        else {
          list.children[i].classList.add('mid');
          const bi = t.orders.findIndex((x) => x.best);
          if (bi >= 0) list.children[bi].classList.add('correct');
        }
        ctx.answer({
          ok: !!o.best, points: o.best ? 100 : 40,
          feedback: {
            tone: o.best ? 'ok' : 'mid',
            title: o.best ? '좋은 판단입니다' : '다른 일이 더 급합니다',
            body: o.feedback || (o.best ? '' : '우선순위를 다시 생각해 보세요.'),
            edu: o.edu || t.edu,
          },
        });
      },
    }, h('span', { class: 'letter' }, String(i + 1)), h('span', {}, o.text, o.detail ? h('span', { class: 'pi-sub', style: 'display:block;font-size:11.5px;color:#6d7480;font-weight:500;margin-top:2px' }, o.detail) : null)));
  });
  return { body: h('div', { class: 'stack' }, taskHead(t), list) };
};

/* --- 분류 정리 --- */
RENDERERS.sort = (ctx) => {
  const t = ctx.params;
  const bins = t.bins || [...new Set((t.items || []).map((i) => i.bin))];
  const answers = new Map();
  const board = h('div', { class: 'sort-board' });
  const rows = [];
  (t.items || []).forEach((it, i) => {
    const binBtns = bins.map((b) => h('button', {
      type: 'button',
      onclick: () => {
        if (ctx.locked) return;
        answers.set(i, b);
        render();
        if (answers.size === t.items.length) evaluate();
      },
    }, b));
    const row = h('div', { class: 'sort-item' }, h('span', { class: 'si-name' }, it.name, h('span', { class: 'pi-sub', style: 'display:block;font-size:11px;color:#6d7480;font-weight:500' }, it.sub || '')), h('div', { class: 'sort-bin' }, binBtns));
    rows.push({ row, binBtns });
    board.append(row);
  });
  const render = () => {
    rows.forEach((r, i) => {
      const pick = answers.get(i);
      r.binBtns.forEach((b, bi) => {
        b.classList.toggle('on', bins[bi] === pick);
      });
    });
  };
  const evaluate = () => {
    ctx.locked = true;
    let correct = 0;
    rows.forEach((r, i) => {
      const pick = answers.get(i);
      const right = t.items[i].bin;
      r.binBtns.forEach((b, bi) => {
        b.disabled = true;
        if (bins[bi] === right) b.classList.add('correct');
        if (bins[bi] === pick && pick !== right) b.classList.add('wrong');
      });
      if (pick === right) correct += 1;
    });
    const total = t.items.length;
    ctx.answer({
      ok: correct === total, points: Math.round((correct / total) * 100),
      mistakes: total - correct,
      feedback: {
        tone: correct === total ? 'ok' : correct / total >= 0.6 ? 'mid' : 'bad',
        title: correct === total ? '정확하게 분류했습니다' : `${total}개 중 ${correct}개를 맞혔습니다`,
        body: `틀린 항목: ${t.items.filter((it, i) => answers.get(i) !== it.bin).map((it) => `${it.name}(${it.bin})`).join(', ') || '없음'}`,
        edu: t.edu,
      },
    });
  };
  return { body: h('div', { class: 'stack' }, taskHead(t), h('div', { class: 'card', style: 'padding:14px' }, board), hintBox(t, ctx.diff)) };
};

/* --- 타이밍 --- */
RENDERERS.timing = (ctx) => {
  const t = ctx.params;
  const zone = t.zone || [0.6, 0.8];
  const speed = t.speed || 0.6;
  const track = h('div', { class: 'timing-track' },
    h('div', { class: 'timing-zone', style: `left:${zone[0] * 100}%;width:${(zone[1] - zone[0]) * 100}%` }),
    h('div', { class: 'timing-needle', style: 'left:0%' }));
  const needle = track.querySelector('.timing-needle');
  let pos = 0; let dir = 1; let raf = 0;
  const step = () => {
    const dt = 1 / 60;
    pos += dir * speed * dt;
    if (pos >= 1) { pos = 1; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }
    needle.style.left = `${pos * 100}%`;
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  ctx.onTeardown(() => cancelAnimationFrame(raf));

  const stop = h('button', {
    class: 'btn primary block', style: 'margin-top:14px;padding:16px;font-size:16px',
    onclick: () => {
      if (ctx.locked) return;
      ctx.locked = true;
      cancelAnimationFrame(raf);
      const inZone = pos >= zone[0] && pos <= zone[1];
      const center = (zone[0] + zone[1]) / 2;
      const dist = Math.abs(pos - center) / ((zone[1] - zone[0]) / 2);
      const points = inZone ? Math.round(100 - clamp(dist, 0, 1) * 12) : 35;
      ctx.answer({
        ok: inZone, points,
        feedback: {
          tone: inZone ? 'ok' : 'bad',
          title: inZone ? '알맞게 조리했습니다' : pos < zone[0] ? t.early || '너무 이릅니다' : t.late || '너무 늦었습니다',
          body: inZone ? '적정 구간에서 멈췄습니다.' : `적정 구간은 ${Math.round(zone[0] * 100)}~${Math.round(zone[1] * 100)}% 구간입니다.`,
          edu: t.edu,
        },
      });
      stop.disabled = true;
    },
  }, '지금 멈추기');

  return {
    body: h('div', { class: 'stack' },
      taskHead(t),
      h('div', { class: 'card', style: 'padding:14px' },
        h('div', { class: 'timing-box' }, track,
          h('div', { class: 'timing-scale' }, h('span', {}, '덜 익음'), h('span', {}, '적정'), h('span', {}, '과조리'))),
        stop)),
  };
};

/* --- 체크리스트 --- */
RENDERERS.checklist = (ctx) => {
  const t = ctx.params;
  const checked = new Set();
  const list = h('div');
  const btns = (t.items || []).map((it, i) => {
    const btn = h('button', {
      class: 'chk',
      onclick: () => {
        if (ctx.locked) return;
        if (checked.has(i)) { checked.delete(i); btn.classList.remove('on'); }
        else { checked.add(i); btn.classList.add('on'); }
      },
    }, h('span', { class: 'box' }, '✓'), h('span', { class: 'txt' }, it.text));
    list.append(btn);
    return btn;
  });

  const submit = h('button', {
    class: 'btn primary block',
    onclick: () => {
      if (ctx.locked) return;
      ctx.locked = true;
      const real = (t.items || []).map((it, i) => ({ it, i })).filter((x) => x.it.real);
      let done = 0;
      const wrongPicks = [];
      (t.items || []).forEach((it, i) => {
        const sel = checked.has(i);
        if (it.real && sel) done += 1;
        if (!it.real && sel) wrongPicks.push(it);
      });
      btns.forEach((btn, i) => {
        const it = t.items[i];
        btn.disabled = true;
        if (it.real && !checked.has(i)) btn.classList.add('wrong');
        if (!it.real && checked.has(i)) btn.classList.add('wrong');
      });
      const points = clamp(Math.round((done / Math.max(1, real.length)) * 100 - wrongPicks.length * 20), 0, 100);
      const why = wrongPicks.map((it) => it.why).filter(Boolean).join(' ');
      ctx.answer({
        ok: done === real.length && wrongPicks.length === 0, points, mistakes: wrongPicks.length,
        feedback: {
          tone: done === real.length && wrongPicks.length === 0 ? 'ok' : 'mid',
          title: done === real.length && wrongPicks.length === 0 ? '마감을 정확히 마쳤습니다' : '빠진 항목이 있습니다',
          body: `해야 할 일 ${done}/${real.length}개 완료${wrongPicks.length ? `, 하지 않아도 되는 일 ${wrongPicks.length}개 선택` : ''}.`,
          edu: `${why ? why + ' ' : ''}${t.edu || ''}`,
        },
      });
    },
  }, '마감 완료');

  return {
    body: h('div', { class: 'stack' }, taskHead(t), h('div', { class: 'card', style: 'padding:14px' }, list), hintBox(t, ctx.diff)),
    foot: submit,
  };
};

/* --- 청소/정리 --- */
RENDERERS.hotspot = (ctx) => {
  const t = ctx.params;
  const spots = t.spots || [];
  let cleaned = 0; let extraTaps = 0;
  const dirtyCount = spots.filter((s) => s.dirty).length;
  const grid = h('div', { class: 'clean-grid' });

  const render = () => grid.replaceChildren(...spots.map((s, i) => h('button', {
    class: `spot${s.dirty ? ' dirty' : ''}${s.cleaned ? ' clean' : ''}`,
    disabled: ctx.locked,
    onclick: (e) => {
      if (ctx.locked) return;
      if (!s.dirty) { extraTaps += 1; ctx.mistake(1); ctx.toast('아직 깨끗합니다.'); return; }
      if (s.cleaned) return;
      s.cleaned = true;
      cleaned += 1;
      e.currentTarget.classList.add('clean');
      e.currentTarget.classList.remove('dirty');
      if (cleaned === dirtyCount) evaluate();
    },
  }, h('span', { class: 'ico' }, s.cleaned ? '✅' : s.ico), h('span', {}, s.label))));
  const evaluate = () => {
    ctx.locked = true;
    ctx.answer({
      ok: true, points: clamp(100 - extraTaps * 10, 0, 100),
      feedback: {
        tone: 'ok', title: '정리를 마쳤습니다',
        body: `청소가 필요했던 곳 ${dirtyCount}곳을 모두 정리했습니다.`,
        edu: t.edu,
      },
    });
  };
  render();
  void render;
  return { body: h('div', { class: 'stack' }, taskHead(t), h('div', { class: 'card', style: 'padding:14px' }, grid), hintBox(t, ctx.diff)) };
};

export { TASK_LABEL };
