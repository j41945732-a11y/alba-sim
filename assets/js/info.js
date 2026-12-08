/* 알바체험 — 실제 알바 정보 · 취업 준비 페이지 */
import { h } from './engine.js?v=11';
import { JOBS } from './content/jobs.js?v=11';

export const MIN_WAGE = { year: 2026, hourly: 10320, monthly: 2156880, hours: 209, source: '고용노동부고시 제2025-47호 (2025.8.5.)' };

const FAQ = [
  {
    q: '알바 면접에서 자기소개는 어떻게 해야 하나요?',
    a: '길게 말할 필요 없습니다. "안녕하세요, ○○동에 사는 ○○○입니다. 학교(또는 일)와 병행하면서 주 3일, 저녁 시간에 꾸준히 일할 수 있습니다. 손님 응대를 좋아하고, 배우면 오래 일하는 편입니다."처럼 ① 누구인지 ② 언제 일할 수 있는지 ③ 오래 일할 수 있다는 점을 30초 안에 말하면 충분합니다.',
  },
  {
    q: '경험이 없는데 괜찮을까요?',
    a: '대부분의 매장은 경험보다 성실성과 근무 가능 시간을 봅니다. "처음이라 잘 모르지만, 배우는 대로 정확히 하겠습니다"라고 솔직하게 말하고, 첫 달은 시간을 비워 두겠다는 의지를 보여 주세요.',
  },
  {
    q: '근무 가능 시간을 물으면 어떻게 답하나요?',
    a: '실제로 나갈 수 있는 시간만 말해야 합니다. 학교 시간표·시험 기간·가족 일정을 생각해 "평일 18시 이후, 주말은 종일 가능합니다"처럼 구체적으로 답하세요. 처음에 많이 약속하고 나중에 못 지키면 신뢰를 잃습니다.',
  },
  {
    q: '급여는 언제, 어떻게 받나요?',
    a: '보통 매월 정해진 날(1일~10일)에 계좌로 받습니다. 면접 때 ① 시급 ② 급여일 ③ 주휴수당 포함 여부 ④ 식사·교통비 제공 여부를 확인하세요. 근로계약서에 적혀 있어야 합니다.',
  },
  {
    q: '주휴수당이 뭔가요?',
    a: '1주 소정근로시간이 15시간 이상이고 그 주의 근무일을 모두 채운 경우, 유급으로 쉬는 날(주휴일) 하루치 임금을 더 받는 제도입니다. 시급제라면 "주 15시간 이상"이면 대상이 되는 경우가 많습니다. 정확한 계산은 고용노동부 상담(1350)이나 최저임금위원회 자료로 확인하세요.',
  },
  {
    q: '손님이 화를 내면 어떻게 해야 하나요?',
    a: '먼저 사과하고, 사실을 확인한 뒤, 할 수 있는 해결책을 제시합니다. "불편을 드려 죄송합니다. 확인해서 바로 처리해 드리겠습니다." 그 뒤 매니저에게 보고합니다. 감정적으로 맞서지 않는 것이 가장 중요합니다.',
  },
  {
    q: '일이 맞지 않아 그만두고 싶을 때는요?',
    a: '그만두겠다는 의사를 매니저에게 미리 말하고, 근무표 조정 기간을 두는 것이 일반적입니다. 급여를 받지 못했거나 계약과 다른 근무를 시킨 경우에는 고용노동부(1350)에 상담할 수 있습니다.',
  },
  {
    q: '첫 출근에서 가장 많이 하는 실수는?',
    a: '① 출근 시간을 착각하는 것 ② 유니폼·신발을 준비하지 않는 것 ③ 모르는 것을 물어보지 않는 것입니다. 10분 일찍 도착하고, 준비물을 미리 챙기고, 모르면 바로 물어보세요.',
  },
];

const PREP = [
  { t: '신분증', d: '근로계약서 작성과 본인 확인에 필요합니다. 학생증보다 주민등록증·운전면허증이 좋습니다.' },
  { t: '통장 사본(계좌번호)', d: '급여 입금에 필요합니다. 본인 명의 계좌여야 합니다.' },
  { t: '유니폼·앞치마·모자', d: '매장에서 주는 경우가 많지만, 첫날은 검은 바지·편한 신발을 챙기세요.' },
  { t: '필기도구·메모', d: '교육 내용과 인수인계를 적어 두면 다음 근무가 쉬워집니다.' },
  { t: '미끄럼 방지 신발', d: '주방·홀·물류 업무라면 필수입니다.' },
  { t: '보건증', d: '식품 관련 업무(카페·음식점·편의점 조리)는 보건증을 요구하는 경우가 있습니다. 보건소에서 발급합니다.' },
];

const CONTRACT = [
  '근로계약서는 반드시 서면으로 작성하고, 한 부를 받아 두세요. 사진으로 찍어 보관해도 됩니다.',
  '확인할 항목: 근무 장소, 업무 내용, 근로시간(시작·종료), 휴게시간, 시급, 급여일, 주휴수당, 4대보험 적용 여부.',
  '수습기간을 이유로 최저임금보다 적게 줄 수 없습니다. 수습 감액은 1년 이상 계약·단순노무가 아닌 경우에만 3개월간 10%까지 가능합니다.',
  '시급은 반드시 최저임금 이상이어야 합니다. 2026년 최저임금은 시간급 10,320원입니다.',
  '구두 약속만 있고 계약서가 없다면, 근무 시작 전에 서면 작성을 요청하세요.',
];

const CAUTIONS = [
  { t: '근무 시간 기록', d: '출퇴근 시간을 직접 메모해 두세요. 급여가 맞지 않을 때 근거가 됩니다.' },
  { t: '현금·카드 정산', d: '계산대 업무는 시재 확인과 정산이 기본입니다. 돈이 맞지 않으면 바로 보고합니다.' },
  { t: '개인정보', d: '손님의 카드번호·연락처를 메모하거나 저장하지 않습니다.' },
  { t: '휴게시간', d: '4시간 근무 시 30분, 8시간 근무 시 1시간 이상의 휴게시간이 보장됩니다.' },
  { t: '신분증 확인', d: '담배·주류 판매는 나이 확인이 필수입니다. 확인을 요구하는 것은 정당합니다.' },
  { t: '안전', d: '위험하다고 느끼면 즉시 멈추고 알리세요. 참고 계속하는 것이 가장 위험합니다.' },
];

const SERVICE_TIPS = [
  '손님을 볼 때 먼저 눈을 맞추고 "어서 오세요" 한마디면 충분합니다.',
  '말이 빠르면 다시 확인합니다. "○○ 맞으시죠?" 한 번이 실수를 막습니다.',
  '모르면 "확인해 드릴게요"라고 말하고 실제로 확인합니다. 추측은 금지입니다.',
  '불만을 말하는 손님에게는 먼저 사과, 그다음 사실 확인, 마지막에 해결책입니다.',
  '바쁠 때는 "잠시만 기다려 주세요"라고 미리 말합니다. 침묵이 더 불안하게 합니다.',
  '감정이 상해도 목소리는 낮게. 문제는 매니저와 함께 해결합니다.',
];

const MISTAKES = [
  { t: '계산대에서 같은 상품 두 번 스캔', d: '합계를 소리 내어 확인하면 바로 발견할 수 있습니다.' },
  { t: '거스름돈을 건넨 뒤 받은 돈을 수납', d: '받은 돈은 계산대 위에 두고, 손님이 거스름돈을 챙긴 뒤 수납합니다.' },
  { t: '유통기한 임박 상품을 앞쪽에 진열', d: '먼저 들어온 상품이 앞에 오도록(FIFO) 진열합니다.' },
  { t: '온도(아이스/핫) 확인 없이 음료 제조', d: '주문 단계에서 아이스·핫, 사이즈, 시럽을 한 번에 확인합니다.' },
  { t: '주문 순서를 무시하고 쉬운 것부터', d: '접수 순서가 기본입니다. 예외는 매니저와 상의합니다.' },
  { t: '뜨거운 기름에 물기 있는 도구 사용', d: '물기가 있으면 기름이 크게 튑니다. 도구를 완전히 말립니다.' },
  { t: '무거운 상자를 허리로 들기', d: '무릎을 굽히고 다리 힘으로 들며, 허리를 비틀지 않습니다.' },
  { t: '모르는 것을 물어보지 않기', d: '첫날 실수는 대부분 물어보지 않아서 생깁니다.' },
];

const SAFETY = [
  { t: '공통', d: '위험을 느끼면 즉시 멈추고 알립니다. 장신구는 빼고, 미끄럼 방지 신발을 착용합니다.' },
  { t: '주방·패스트푸드', d: '튀김기 기름에 물이 닿지 않게 합니다. 기름이 넘치면 불을 끄고 천천히 처리하며, 물을 붓지 않습니다.' },
  { t: '물류·창고', d: '무거운 상자는 무릎을 굽혀 들고, 통로에 상자를 쌓지 않습니다. 지게차 작업 구역에 들어가지 않습니다.' },
  { t: '심야 근무', d: '귀가 길은 밝은 곳으로, 가능하면 동행합니다. 매장 내 비상 연락처를 확인합니다.' },
  { t: '화상·베임', d: '화상은 즉시 흐르는 찬물에 15분 이상 식힌 뒤 보고합니다. 상처를 방치하지 않습니다.' },
  { t: '신고', d: '산업재해는 근로복지공단에 신청할 수 있습니다. 중대한 사고는 즉시 119에 신고합니다.' },
];

const RESOURCES = [
  { t: '최저임금위원회', d: '연도별 최저임금 고시 확인', url: 'https://www.minimumwage.go.kr' },
  { t: '고용노동부', d: '근로계약·임금·주휴수당 안내', url: 'https://www.moel.go.kr' },
  { t: '고용노동 상담 1350', d: '임금 체불·계약 상담 (무료)', url: 'https://1350.moel.go.kr' },
  { t: '국가법령정보센터', d: '근로기준법·최저임금법 원문', url: 'https://www.law.go.kr' },
];

export function renderInfo() {
  const wageInput = h('input', { class: 'input', type: 'number', value: String(MIN_WAGE.hourly), inputmode: 'numeric', 'aria-label': '시급' });
  const hoursInput = h('input', { class: 'input', type: 'number', value: '20', inputmode: 'numeric', 'aria-label': '주 근무시간' });
  const out = h('div', { class: 'card', style: 'padding:14px;margin-top:12px' });
  const calc = () => {
    const wage = Math.max(0, Number(wageInput.value) || 0);
    const hours = Math.max(0, Number(hoursInput.value) || 0);
    const week = wage * hours;
    const month = week * 4.345;
    const weeklyAllowance = hours >= 15 ? (hours / 40) * 8 * wage : 0;
    out.replaceChildren(
      h('div', { class: 'between' }, h('span', { class: 'small muted' }, '주급(근무시간 기준)'), h('b', {}, `${Math.round(week).toLocaleString('ko-KR')}원`)),
      h('div', { class: 'between', style: 'margin-top:6px' }, h('span', { class: 'small muted' }, '월 예상(4.345주)'), h('b', {}, `${Math.round(month).toLocaleString('ko-KR')}원`)),
      h('div', { class: 'between', style: 'margin-top:6px' },
        h('span', { class: 'small muted' }, '주휴수당 예상(주 15시간 이상)'),
        h('b', {}, weeklyAllowance ? `${Math.round(weeklyAllowance).toLocaleString('ko-KR')}원` : '해당 없음')),
      h('p', { class: 'tiny muted', style: 'margin-top:8px' }, '세금·4대보험과 실제 근무일수에 따라 달라집니다. 정확한 금액은 급여명세서와 고용노동부 자료로 확인하세요.'),
    );
  };
  wageInput.addEventListener('input', calc);
  hoursInput.addEventListener('input', calc);
  calc();

  return h('div', {},
    h('div', { class: 'page-head' },
      h('h1', {}, '알바 정보 · 취업 준비'),
      h('p', {}, '처음 알바를 시작하기 전에 알아 두면 좋은 것들을 정리했습니다.')),

    h('section', { class: 'card info-block', id: 'info-wage' },
      h('h2', {}, '💰 급여와 시급 계산'),
      h('p', {}, `2026년 최저임금은 시간급 ${MIN_WAGE.hourly.toLocaleString('ko-KR')}원입니다. 월 환산액은 ${MIN_WAGE.monthly.toLocaleString('ko-KR')}원(주 40시간, 월 209시간 기준)입니다.`),
      h('p', { class: 'tiny muted' }, `출처: ${MIN_WAGE.source} · 적용 기간 2026.1.1.~2026.12.31.`),
      h('div', { class: 'calc' },
        h('div', {}, h('label', {}, '시급(원)'), wageInput),
        h('div', {}, h('label', {}, '주 근무시간'), hoursInput)),
      out,
      h('div', { class: 'tip-box' }, h('b', {}, '직접 확인하세요'), '최저임금과 급여 규정은 매년 바뀝니다. 최저임금위원회(minimumwage.go.kr)와 고용노동부(moel.go.kr)의 최신 고시를 확인하세요. 이 계산기는 참고용입니다.'),

      h('h3', {}, '주휴수당이란?'),
      h('p', {}, '1주 소정근로시간이 15시간 이상인 근로자가 그 주의 근무일을 모두 채우면, 유급 휴일 하루치 임금을 추가로 받습니다. 시급제 알바도 조건을 채우면 대상이 될 수 있습니다.'),
      h('h3', {}, '급여가 맞지 않을 때'),
      h('p', {}, '출퇴근 기록과 급여명세서를 보관하세요. 임금을 받지 못했다면 고용노동부 1350(무료)에 상담하거나 사업장 관할 고용노동청에 진정할 수 있습니다.'),
    ),

    h('section', { class: 'card info-block', id: 'info-interview' },
      h('h2', {}, '🗣️ 면접 자주 묻는 질문'),
      ...FAQ.map((f) => h('details', { class: 'qa' }, h('summary', {}, f.q), h('div', { class: 'a' }, f.a))),
    ),

    h('section', { class: 'card info-block', id: 'info-prep' },
      h('h2', {}, '🎒 첫 출근 전 준비물'),
      h('ul', {}, PREP.map((p) => h('li', {}, h('b', {}, p.t + ' — '), p.d))),
    ),

    h('section', { class: 'card info-block', id: 'info-contract' },
      h('h2', {}, '📄 근로계약서 기초'),
      h('ul', {}, CONTRACT.map((c) => h('li', {}, c))),
      h('div', { class: 'tip-box' }, h('b', {}, '서명 전에 확인'), '빈칸이 있는 계약서에는 서명하지 마세요. 시급·근무시간·급여일이 적혀 있는지 확인하고, 한 부를 받아 두세요.'),
    ),

    h('section', { class: 'card info-block', id: 'info-care' },
      h('h2', {}, '⚠️ 근무 중 주의점'),
      h('ul', {}, CAUTIONS.map((c) => h('li', {}, h('b', {}, c.t + ' — '), c.d))),
    ),

    h('section', { class: 'card info-block', id: 'info-service' },
      h('h2', {}, '🙂 손님 응대 팁'),
      h('ul', {}, SERVICE_TIPS.map((s) => h('li', {}, s))),
    ),

    h('section', { class: 'card info-block', id: 'info-jobs' },
      h('h2', {}, '🧾 알바별 실제 업무'),
      ...JOBS.map((j) => h('details', { class: 'qa' },
        h('summary', {}, `${j.emoji} ${j.name} — ${j.mainTasks}`),
        h('div', { class: 'a' }, `${j.summary}\n\n필요한 능력: ${j.skills.join(' · ')}\n예상 체험 시간: ${j.est}`))),
    ),

    h('section', { class: 'card info-block', id: 'info-mistakes' },
      h('h2', {}, '🙅 초보자가 자주 하는 실수'),
      h('ul', {}, MISTAKES.map((m) => h('li', {}, h('b', {}, m.t + ' — '), m.d))),
    ),

    h('section', { class: 'card info-block', id: 'info-safety' },
      h('h2', {}, '🦺 기본 안전수칙'),
      h('ul', {}, SAFETY.map((s) => h('li', {}, h('b', {}, s.t + ' — '), s.d))),
    ),

    h('section', { class: 'card info-block', id: 'info-links' },
      h('h2', {}, '🔗 공식 자료'),
      h('p', { class: 'small muted' }, '아래 기관에서 최신 기준을 확인할 수 있습니다.'),
      h('div', { class: 'list', style: 'margin-top:10px;border:0' },
        ...RESOURCES.map((r) => h('a', { class: 'list-item', href: r.url, target: '_blank', rel: 'noopener noreferrer' },
          h('span', { class: 'li-ico' }, '↗'),
          h('span', {}, h('b', {}, r.t), h('span', { class: 'tiny muted', style: 'display:block' }, r.d)),
          h('span', { class: 'arrow' }, '›')))),
      h('p', { class: 'tiny muted', style: 'margin-top:12px' }, '알바체험은 재미를 위한 체험 앱이며, 실제 취업 능력이나 자격을 인증하지 않습니다. 법령과 임금 기준은 바뀔 수 있으므로 공식 자료를 확인하세요.'),
    ),
  );
}
