# ── 로컬(내 컴퓨터)에서 실행할 때 ───────────────────────────
# 아무 설정도 필요 없습니다. 그냥 npm start 하면 data/study.db 파일에 저장됩니다.

# ── 인터넷 배포(Render + Turso)할 때만 아래를 설정 ──────────────
# TURSO_DATABASE_URL=libsql://스터디플랜-계정.turso.io
# TURSO_AUTH_TOKEN=eyJhb...(Turso에서 발급한 토큰)
# JWT_SECRET=아무도-모를-긴-랜덤-문자열
# ADMIN_PASSWORD=원하는관리자비밀번호
# ATTEND_START=10:00
# ATTEND_END=22:00
