/* ALBA SIM — Supabase RPC 클라이언트
   모든 서버 호출은 alba_ 로 시작하는 RPC 만 사용한다. */
import { SUPABASE_URL, SUPABASE_ANON_KEY, TOKEN_KEY } from './config.js?v=10';

export class ApiError extends Error {
  constructor(message, { code = 'error', offline = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.offline = offline;
  }
}

let token = '';
try { token = localStorage.getItem(TOKEN_KEY) || ''; } catch { token = ''; }

export const session = {
  get token() { return token; },
  set(v) {
    token = v || '';
    try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); } catch { /* 사생활 모드 */ }
  },
};

async function rpc(fn, params = {}, { timeout = 15000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(params),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(t);
    throw new ApiError('서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', { code: 'offline', offline: true });
  }
  clearTimeout(t);

  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }

  if (!res.ok) {
    const msg = (body && (body.message || body.hint || body.details)) || `요청을 처리하지 못했습니다. (${res.status})`;
    throw new ApiError(String(msg).replace(/^ERROR:\s*/, ''), { code: (body && body.code) || String(res.status) });
  }
  return body;
}

const auth = () => ({ p_token: session.token });

export const api = {
  health: () => rpc('alba_health'),
  checkUsername: (username) => rpc('alba_check_username', { p_username: username }),
  async signup(username, password) {
    const r = await rpc('alba_signup', { p_username: username, p_password: password });
    session.set(r.token);
    return r;
  },
  async login(username, password) {
    const r = await rpc('alba_login', { p_username: username, p_password: password });
    session.set(r.token);
    return r;
  },
  async logout() {
    try { await rpc('alba_logout', auth()); } catch { /* 토큰이 이미 만료 */ }
    session.set('');
  },
  me: () => rpc('alba_me', auth()),
  saveRecord: (rec) => rpc('alba_save_record', {
    ...auth(),
    p_run_id: rec.runId,
    p_job_key: rec.jobKey,
    p_job_name: rec.jobName,
    p_difficulty: rec.difficulty,
    p_score: rec.score,
    p_grade: rec.grade,
    p_stats: rec.stats,
    p_mistakes: rec.mistakes,
    p_duration_sec: rec.durationSec,
  }),
  history: (limit = 30, offset = 0) => rpc('alba_history', { ...auth(), p_limit: limit, p_offset: offset }),
  contents: () => rpc('alba_contents'),
  notices: () => rpc('alba_notices'),
};
