# 🚀 무료로 "진짜 링크" 만들기 — Render + Turso 배포 가이드

이 가이드를 따라 하면 **인터넷 어디서나 접속되는 링크**(`https://...onrender.com`)가 생기고,
데이터(학생 계정·출결·공부기록)는 **무료 클라우드 DB(Turso)**에 안전하게 보관됩니다. 전부 **무료**입니다.

> 왜 이렇게 하나요? Render 무료 서버는 잠들 때 내부 파일이 지워집니다. 그래서 데이터는 서버 밖(Turso)에 저장해
> 잠들었다 깨어나도 기록이 남도록 합니다.

준비물: **GitHub · Render · Turso** 계정 3개(모두 무료). 이메일만 있으면 됩니다.
전체 소요 시간 약 15~20분. 순서대로만 따라오세요.

---

## 1단계 — Turso에서 데이터베이스 만들기 (데이터 저장소)

Turso는 명령어(터미널)로 설정합니다. 아래를 **그대로 복사해서 붙여넣기**만 하면 됩니다.

### (1) 터미널 열기
- **Windows**: 시작 → `PowerShell` 검색 → 실행
- **Mac**: `터미널`(Terminal) 앱 실행

### (2) Turso CLI 설치
Windows(PowerShell)에 붙여넣기:
```powershell
irm https://tur.so/install.ps1 | iex
```
Mac에 붙여넣기:
```bash
curl -sSfL https://tur.so/install.sh | bash
```
설치 후 안내에 따라 터미널을 껐다 다시 켜세요.

### (3) 가입 + 로그인 (브라우저가 열립니다)
```bash
turso auth signup
```
GitHub 계정으로 로그인하면 됩니다. (이미 계정이 있으면 `turso auth login`)

### (4) 데이터베이스 생성
```bash
turso db create studyplan
```

### (5) 접속 주소(URL) 확인 — 메모장에 복사해 두세요
```bash
turso db show studyplan --url
```
→ `libsql://studyplan-계정이름.turso.io` 같은 주소가 나옵니다. **이게 `TURSO_DATABASE_URL`입니다.**

### (6) 토큰 발급 — 역시 메모장에 복사
```bash
turso db tokens create studyplan
```
→ `eyJ...`로 시작하는 긴 문자열이 나옵니다. **이게 `TURSO_AUTH_TOKEN`입니다.**

✅ 이제 **URL**과 **토큰** 두 값을 확보했습니다. 다음 단계에서 씁니다.

> 무료 플랜으로 소규모 학원 사용에는 충분합니다. (여러 개 DB·넉넉한 저장/조회 용량 제공)
> CLI가 어렵다면 이 단계에서 막히실 수 있어요 — 편하게 알려주시면 화면 보며 같이 진행하겠습니다.

---

## 2단계 — GitHub에 코드 올리기

Render는 GitHub에 있는 코드를 가져다 배포합니다.

1. [github.com](https://github.com) 로그인 → 오른쪽 위 **＋ → New repository**
2. Repository name에 `studyplan` 입력 → **Create repository**
3. 다음 화면에서 **"uploading an existing file"** 링크 클릭
4. 받으신 압축(zip)을 푼 **`study-app` 폴더 안의 파일들**을 화면에 **드래그해서 올립니다.**
   - `server.js`, `db.js`, `package.json`, `render.yaml`, `public` 폴더 등이 모두 올라가야 합니다.
   - ⚠️ `node_modules` 폴더는 올리지 마세요(용량이 크고 불필요). 압축에는 처음부터 빠져 있습니다.
5. 아래 **Commit changes** 버튼 클릭 → 업로드 완료

---

## 3단계 — Render에서 배포하기

1. [render.com](https://render.com) → **Get Started** → GitHub 계정으로 로그인
2. 상단 **New +** → **Blueprint** 선택
3. 방금 만든 `studyplan` 저장소를 연결(Connect)합니다.
   - Render가 폴더 안의 `render.yaml`을 자동으로 읽어 설정을 채웁니다.
4. **환경변수(Environment Variables)** 입력란이 나오면 아래 값을 채웁니다:
   | 변수 | 넣을 값 |
   |------|---------|
   | `TURSO_DATABASE_URL` | 1단계 (5)의 `libsql://...` 주소 |
   | `TURSO_AUTH_TOKEN` | 1단계 (6)의 `eyJ...` 토큰 |
   | `ADMIN_PASSWORD` | 원하는 관리자 첫 비밀번호 |
   | `JWT_SECRET` | (자동 생성됨 — 그대로 두세요) |
5. **Apply / Deploy** 클릭 → 몇 분 기다리면 배포 완료
6. 완료되면 상단에 **`https://studyplan-xxxx.onrender.com`** 주소가 생깁니다. **이게 접속 링크입니다!** 🎉

---

## 4단계 — 첫 로그인 & 마무리

1. 생성된 주소로 접속 → 관리자 로그인
   - 아이디 `admin` / 비밀번호: 3단계에서 넣은 `ADMIN_PASSWORD`
2. **설정 → 비밀번호 변경**으로 한 번 더 바꿔두면 안전합니다.
3. **계정관리**에서 학생들을 등록하고, 학생들에게 같은 링크를 공유하세요.
4. 학부모에게는 학생 상세 → **학부모 링크**를 보내면 됩니다.

---

## 알아두면 좋은 점

- **무료 서버는 15분간 접속이 없으면 잠듭니다.** 다음 접속 때 깨어나느라 **처음 한 번은 30초~1분** 로딩이 걸릴 수 있어요.
  (자율학습 시간엔 계속 사용되니 대부분 빠릅니다. 항상 즉시 반응하게 하려면 Render 유료 플랜으로 올리면 됩니다.)
- **데이터는 Turso에 안전하게 남습니다.** 서버가 잠들거나 재배포돼도 기록은 그대로예요.
- **코드를 고쳐 다시 배포**하려면 GitHub에 파일을 다시 올리기만 하면 Render가 자동으로 재배포합니다.
- 막히는 단계가 있으면 **어느 단계 몇 번에서 무엇이 안 되는지** 알려주세요. 바로 도와드리겠습니다.
