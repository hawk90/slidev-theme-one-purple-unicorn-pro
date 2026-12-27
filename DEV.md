# One Purple Unicorn Pro Theme Development

## 개발 환경 설정

### 요구 사항
- **Node 24**: `.node-version`에 고정돼 있고, mise·fnm이 자동으로 읽어요.
- **npm 11 이상**: Node 24에 딸린 npm 11이면 돼요.
- 둘 다 `package.json`의 `devEngines`로 검사해요. 버전이 다르면 npm이 `install`·`ci`·`run`을 멈춰요(`EBADDEVENGINES`). 테마를 설치해서 쓰는 사람에게는 적용되지 않아요.

### 초기 설정 (최초 1회)
```bash
scripts/bootstrap.sh   # mise install(Node) → 루트 npm ci, example/ npm install → git 훅 연결
```
다시 돌려도 안전해요. 수동으로 하려면:
```bash
npm ci                                  # 테마 루트: setup/·utils/ 가 쓰는 의존성(@slidev/types, katex)
(cd example && npm install)             # 예시 덱: Slidev CLI (lockfile은 커밋하지 않음)
git config core.hooksPath .githooks
```

### 의존성 자동 동기화
- `.githooks/`의 post-merge / post-checkout / post-rewrite 훅이 `scripts/sync-deps.sh`를 불러요. pull·checkout·rebase 뒤에 `package-lock.json`이 바뀌었을 때만 `npm ci`를 다시 돌리고, `commit --amend` 때는 건너뛰어요.
- lockfile을 커밋하지 않는 `example/`은 `package.json`이 바뀌면 `npm install`을 돌려요.
- 의존성 업데이트는 Renovate(`renovate.json`)가 월요일 아침에 묶음 PR로 올려요. CI가 없는 저장소라 자동 머지는 꺼져 있어요.

### 개발 워크플로우
```bash
cd example
npm run dev          # http://localhost:3031 (slides.md, theme: ../)
```
- 테마 파일(CSS, Vue)을 수정하면 HMR로 바로 반영돼요. 새 파일이나 의존성을 추가했을 때는 서버를 재시작하세요.
- `example/slides.md`가 모든 레이아웃·컴포넌트·효과의 데모예요. 기능을 추가하면 여기에도 슬라이드를 추가하세요.

## 파일 구조

```
slidev-theme-one-purple-unicorn-pro/
├── package.json         # 테마 설정(slidev 필드: 폰트, colorSchema), 배포 파일 목록
├── styles.css           # CSS 엔트리 (import 순서가 우선순위에 영향)
├── styles/
│   ├── colors.css       # 색 토큰 (다크 기본값)
│   ├── light-theme.css  # 라이트 모드 팔레트 재정의, 루트 복사본(--_root-*), 어두운 레이아웃 복원
│   ├── content.css      # 본문 슬라이드 공통 스타일 (slide-bare 제외)
│   ├── main.css         # 타이포그래피, 링크, 목록, 이미지, 표, 인용, 구분선
│   ├── blocks.css       # .card, .box-shell, .tint-chip/.tint-pill, .alert-*
│   ├── animations.css   # anim-* / hover-* (컴포넌트 스타일보다 뒤에 로드), 효과의 내보내기 정지 화면
│   ├── layout-fix.css   # 넘침 방지, grid/flex/absolute 가드(변수로 조절)
│   ├── print.css        # 내보내기 보조(다시 그린 가상 요소 숨김, PWA 알림), 맨 뒤에 로드
│   └── ...
├── layouts/             # 레이아웃 (옛 이름은 프리셋 별칭)
├── components/          # 공개 컴포넌트 (Badge, StoryBox, ...)
│   └── internal/        # 레이아웃 빌딩 블록 (CenteredSlide, GridColumns, ...)
├── utils/               # 공용 로직 (레이아웃 목록, $...$ 렌더링, 테두리 빛)
├── setup/               # Slidev 셋업 (shiki 테마, 앱 셋업)
├── global-top.vue       # 스테이지 표시
├── global-bottom.vue    # 진행바, 페이지 번호
└── example/             # 데모 덱 (배포에는 포함 안 됨)
```

## 규칙

- **Slidev 내부에 기대는 곳**: 공개 API가 아니라서 Slidev를 올리면 `npm run check:slidev`(scripts/check-slidev-internals.mjs)로 아직 있는지 확인해요. JS 쪽 이름은 `utils/slidev-dom.ts` 한 곳에 있어요.
  - DOM: `#slide-content > #slideshow`, 슬라이드마다 `.slidev-page[data-slidev-no]`(나머지는 v-show로 `display: none`), `.slidev-layout`, 내보내기 페이지의 `.print-slide-container`, 슬라이드 전환의 `*-enter-from/-active`, `slidev export`가 기다리는 `.slidev-slide-loading`
  - CSS: `.slidev-code-tab[style*="tab-active-text-color"]`(code-theme.css), `.slidev-pwa-indicator`(animations.css), 변수 `--slidev-code-radius`·`--slidev-code-font-size`·`--slidev-transition-duration`
- **파일을 넘나드는 비공개 변수**: 이름이 `--_`로 시작하면 테마 내부용이에요. 여러 파일이 같이 쓰는 건 다음 둘이에요.
  - `--_root-*` (light-theme.css): 라이트 모드가 바꾸기 전 루트 값의 복사본이에요. 어두운 레이아웃 복원에 쓰이고, 라이트 모드에서도 다크 값을 그대로 써야 하는 곳(animations.css의 반짝임 색, code-theme.css의 코드 창 제목·줄 번호)이 직접 읽어요.
  - `--_progress-track-default` (light-theme.css → global-bottom.vue): 라이트 모드의 진행바 바탕색이에요. 어두운 레이아웃에서는 `initial`로 지워 다크 기본값이 돌아와요.
- **내보내기(print-mode) 규칙**: `html.print-mode`(utils/print-mode.ts)에 걸어요. 컴포넌트 전용 규칙은 그 컴포넌트의 scoped 스타일 맨 끝에 `.print-mode .클래스`로(scoped 속성은 마지막 요소에만 붙어요. `:global()`로 감싸면 Vue가 선택자 전체를 `.print-mode`로 바꿔 페이지가 통째로 숨어요), 전역 효과 클래스(`anim-*`, `hover-*`)는 `styles/animations.css`의 내보내기 구역에 둬요. `@media print`는 쓰지 않아요(`slidev export`는 screen 미디어로 렌더링).
- **레이아웃 역할 클래스**: 레이아웃 루트에 `slide-title`(cover·intro·section·end), `slide-dark`(라이트 모드에서도 어두운 배경), `slide-bare`(본문 공통 스타일 제외)를 붙여요. CSS는 레이아웃 이름 목록 대신 이 클래스로 판단해요. JS 쪽 목록은 `utils/layouts.ts` 하나만 써요.
- **공용 조각**: 옅은 색 칩은 `.tint-chip`(`--tint`, `--tint-amount`), 열 레이아웃은 `components/internal/ColumnsLayout.vue`, 가운데 정렬 레이아웃 prop은 `utils/layout-props.ts`를 써요.
- **효과 변수**: 기본값을 요소에 직접 선언하지 말고 `--_이름: var(--공개이름, 기본값)` 형태의 내부 변수로 풀어 쓰세요. 그래야 사용자가 `:root`나 부모 요소에서 값을 바꿀 수 있어요.
- **파라미터화**: 값은 `var(--이름, 기본값)` 형태로 열어 두고, 기본값은 현재 모습 그대로 유지해요. 새 변수는 README의 Customization 표에 추가하세요.
- **색**: 직접 색 값 대신 `colors.css`의 토큰을 쓰세요. 라이트 모드 값은 `light-theme.css`에서 재정의해요. 다른 변수를 참조하는 변수(`--content-*` 등)는 재정의할 때 같이 다시 선언해야 해요.
- **Vue scoped CSS**: `:global(A) B`는 B가 빠질 수 있어서 쓰지 마세요. `html.dark .x`처럼 일반 선택자를 쓰면 돼요.

## 검증

커밋할 때마다 `.githooks/pre-commit`이 아래 검사를 한꺼번에 돌리고(몇 초), 하나라도 걸리면 커밋을 막아요.
```bash
npm run lint             # ESLint + Stylelint + 타입(vue-tsc) + 단위 테스트 + 매니페스트 확인
npm run lint -- --fix    # 자동으로 고칠 수 있는 것은 고쳐요
```
- 테마 규칙도 검사해요: 컴포넌트에 직접 쓴 색 값과 시간 값, `var(--x)-out`처럼 뒤에 글자가 붙은 변수(`stylelint.config.js`).
- 예외가 필요하면 `stylelint-disable-next-line 규칙 -- 이유`처럼 이유를 적어요. 이유가 없거나 필요 없어진 예외는 오류예요.
- 타입 검사는 `example/`에 설치된 Slidev의 타입을 써요.

변경 전후로 데모 덱 전체를 다크·라이트로 캡처해서 비교하면 의도하지 않은 변경을 잡을 수 있어요. 특히 선택자 우선순위를 바꾸는 리팩터링은 꼭 비교하세요.
```bash
npm test                         # 단위 테스트 (node --test)
npm run regress -- --base main   # 데모 덱: main과 작업 트리 비교, 결과는 regress-out/index.html
npm run regress -- --base main --engine dev --clicks   # 클릭 단계마다도 비교 ("4.2" = 4번 슬라이드의 두 번째 클릭)
```

regress는 슬라이드를 번호로 짝지어요. 슬라이드를 추가한 브랜치에서는 그 뒤가 전부 밀려서 달라 보이니, 그럴 때는 `--range`로 앞부분만 보거나 아래 `check:decks`로 main의 데모 덱을 두 테마로 비교하세요.

배포 전에는 이 테마를 쓰는 실제 덱으로 확인하세요. 덱마다 지금 쓰는 테마와 이 저장소의 테마로 각각 Slidev를 띄워 모든 슬라이드를 캡처하고, 달라진 슬라이드를 diff 이미지와 함께 `./deck-check`에 남겨요. 덱 프로젝트는 건드리지 않아요.
```bash
npm run check:decks -- ../career_slide/slides.md --mode both
# --pages 1-20, --current <theme>(테마를 CLI로 지정하는 덱), --out <dir>, --threshold <pixels>, --clicks(클릭 단계마다)
```

npm에 올라가는 모습 그대로도 확인하세요. 패키지를 묶어 새 덱에 설치하고, `slidev build --base /sub/`로 하위 경로에 빌드한 뒤 모든 슬라이드를 열어서 404, 페이지 오류, `/sub/` 밖에서 불러오는 이미지·배경을 찾아요. `package.json`의 `files`에서 빠진 파일도 여기서 걸려요.
```bash
npm run check:pack               # --keep: 임시 디렉터리를 남겨요
```

## 배포

```bash
npm version <x.y.z> --no-git-tag-version
git commit -am "chore(release): bump version to vX.Y.Z"
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin main --follow-tags
npm publish          # 2FA: 브라우저에서 승인
```
