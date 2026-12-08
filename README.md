# 알바체험 · ALBA SIM

아르바이트를 미리 경험해 보는 체험형 직업 시뮬레이션 웹앱입니다.
모바일 우선으로 만들었고 PC에서도 사용할 수 있습니다.

- 라이브: https://j41945732-a11y.github.io/alba-sim/
- 관리자: https://j41945732-a11y.github.io/alba-sim/admin/ (관리자 계정만 접근)

## 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | 앱 진입점 (해시 라우팅: `#/home`, `#/jobs`, `#/dex`, `#/records`, `#/me`, `#/info`, `#/job/:key`) |
| `assets/js/app.js` | 화면 렌더링·라우팅·로그인·기록 저장 |
| `assets/js/engine.js` | 8단계 시뮬레이션 엔진과 12가지 업무 유형 |
| `assets/js/content/` | 알바 8종의 단계·업무·돌발상황 데이터 |
| `assets/js/info.js` | 실제 알바 정보·취업 준비 콘텐츠 (2026 최저임금 포함) |
| `admin/index.html` | 관리자 콘솔 (사용자·콘텐츠·공지·통계) |
| `assets/js/api.js` | Supabase RPC 클라이언트 |

## 서버

Supabase 프로젝트(공유) 안에서 **`alba_` 접두사 객체만** 사용합니다.
플레이어 앱은 anon 키로 RPC만 호출하고, 테이블은 RLS로 직접 접근이 막혀 있습니다.
관리자 기능은 RPC 안에서 토큰 사용자의 `is_admin`을 서버에서 검증합니다.

| 객체 | 역할 |
| --- | --- |
| `alba_users` / `alba_sessions` | 아이디·비밀번호(bcrypt) 계정과 세션 토큰 |
| `alba_records` | 체험 기록 (run_id 유니크로 중복 저장 방지) |
| `alba_contents` | 콘텐츠 공개 여부·문구·돌발상황 오버라이드 |
| `alba_notices` | 공지사항 |
| `alba_signup`, `alba_login`, `alba_me`, `alba_save_record`, `alba_history`, `alba_contents`, `alba_notices` | 플레이어 RPC |
| `alba_admin_stats`, `alba_admin_users`, `alba_admin_contents`, `alba_admin_save_content`, `alba_admin_notices`, `alba_admin_save_notice`, `alba_admin_delete_notice`, `alba_admin_set_admin` | 관리자 RPC |

## 배포

```bash
./deploy.sh "커밋 메시지"
```

빌드 번호를 올려 모듈 URL의 `?v=`를 갱신한 뒤 `main`과 `gh-pages` 두 브랜치에 올립니다.
GitHub Pages는 `gh-pages` 브랜치를 바라봅니다.

## 안내

이 앱은 재미를 위한 체험이며 실제 취업 능력이나 자격을 인증하지 않습니다.
최저임금·근로 기준은 바뀔 수 있으므로 공식 자료(최저임금위원회, 고용노동부)를 확인하세요.
