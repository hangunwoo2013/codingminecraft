# Voxel Commons — 배포 가이드

AI가 건물을 지어주는 복셀 샌드박스입니다. 이 묶음으로 **GitHub Pages(게임)** + **Cloudflare Worker(관리자 키 보관)** 를 연결해,
사용자는 키 없이 바로 AI 건축을 쓰고, 원하면 자기 키를 넣어 쓸 수도 있게 만듭니다.

```
voxel-commons/
├─ index.html        게임 본체 (GitHub Pages에 올림)
├─ worker/worker.js  AI 중계 서버 코드 (Cloudflare에 붙여넣음)
├─ .nojekyll         GitHub Pages가 파일을 그대로 서비스하게 함
├─ .gitignore        키 파일이 실수로 올라가지 않게 막음
└─ README.md         이 문서
```

## 0. 준비물 (모두 무료로 시작 가능)
- GitHub 계정 / Cloudflare 계정 / Groq 계정

## 1. Groq 키 새로 발급 (가장 먼저)
1. 채팅 등에 노출된 적 있는 **예전 키는 Groq 콘솔(console.groq.com/keys)에서 삭제**합니다.
2. 새 키를 발급해 메모장에 잠깐만 복사해 둡니다. (`gsk_`로 시작)
   - 이 키는 **3단계의 Cloudflare 비밀값에만** 넣습니다. index.html, GitHub, 채팅 어디에도 넣지 마세요.

## 2. GitHub에 게임 올리기
1. GitHub → 우측 상단 **+ → New repository**. 이름 예: `voxel-commons`, **Public** 선택 → Create.
2. **uploading an existing file** 링크 → 이 폴더의 `index.html`, `.nojekyll`, `README.md`, `.gitignore`, `worker/` 폴더를 끌어다 놓기 → **Commit changes**.
   - 숨김 파일(`.nojekyll`)이 안 보이면 건너뛰어도 대부분 동작합니다.
3. 저장소 **Settings → Pages** → Source: **Deploy from a branch**, Branch: **main / (root)** → Save.
4. 1~2분 뒤 같은 화면 위쪽에 주소가 뜹니다: `https://내아이디.github.io/voxel-commons/`
   - 이 주소를 메모해 둡니다. (6단계에서 사용)
   - 비공개(Private) 저장소로 Pages를 쓰려면 GitHub 요금제 제한이 있을 수 있으니 Public을 권합니다.

## 3. Cloudflare에 중계 서버(Worker) 만들기
1. Cloudflare 대시보드 → **Workers & Pages → Create → Create Worker** (이름 예: `voxel-ai`) → **Deploy**.
2. **Edit code**를 눌러 기본 코드를 모두 지우고 `worker/worker.js` 내용 전체를 붙여넣고 **Deploy**.
3. Worker **Settings → Variables and Secrets → Add**
   - Type **Secret**, 이름 `GROQ_API_KEY`, 값: 1단계의 새 키 → Deploy
4. Worker 주소를 복사합니다. 예: `https://voxel-ai.내계정.workers.dev`
   - 메뉴 이름은 Cloudflare 화면 개편에 따라 조금 다를 수 있습니다.

## 4. 게임에 서버 주소 연결
1. GitHub 저장소의 `index.html` → 연필(편집) 아이콘.
2. 파일 맨 위 근처의 `const CONFIG={proxyUrl:'', ...}` 를 찾아 주소를 넣습니다.
   ```js
   const CONFIG={proxyUrl:'https://voxel-ai.내계정.workers.dev',sharedKey:'',sharedModel:'llama-3.3-70b-versatile'};
   ```
   `sharedKey`는 **반드시 비워 둡니다.** (여기 넣으면 누구나 소스에서 키를 봅니다)
3. **Commit changes** → 1~2분 뒤 게임 주소를 새로고침.

## 5. 다른 사이트에서 서버를 못 쓰게 잠그기
Worker **Settings → Variables**에 일반 변수(Text)로 추가:
- `ALLOW_ORIGIN` = `https://내아이디.github.io` (뒤에 저장소 이름·슬래시 **붙이지 않음**)

## 6. 동작 확인 체크리스트
- [ ] 게임 주소가 열리고 걸을 수 있다
- [ ] ✨ AI 건축을 열면 "기본 AI가 연결돼 있어서 바로 쓸 수 있어"라고 나온다
- [ ] "2층 카페를 지어줘"를 보내면 건물이 올라간다
- [ ] 입력칸에 내 키를 넣어도(선택) 정상 동작한다

## 문제 해결
| 증상 | 원인 / 조치 |
|---|---|
| 패널에 `Failed to fetch` | `proxyUrl` 오타, 또는 `ALLOW_ORIGIN`이 게임 주소와 다름 (끝 슬래시·저장소명 확인) |
| `서버에 GROQ_API_KEY가 설정되지 않았습니다` | 3-3의 비밀값 이름/저장 확인 후 재배포 |
| `요청이 너무 많아요` | 서버의 간이 제한(IP당 10분 20회). `worker.js`의 `LIMIT` 조정 |
| Groq 오류 메시지(모델/한도) | 모델명이 바뀌었거나 무료 한도 소진. Worker 변수 `MODEL`에 현재 모델명을 넣으면 교체됨 |
| 항상 내장(오프라인) 설계만 나옴 | `proxyUrl`이 비어 있거나 저장이 반영 안 됨. 캐시를 지우고 새로고침 |

## 보안 메모 (솔직한 한계)
- 키는 Cloudflare 비밀값에만 있어 사용자에게 보이지 않습니다.
- 다만 Worker 주소 자체는 공개라서, 마음먹은 사람은 브라우저 밖에서 호출을 시도할 수 있습니다. `ALLOW_ORIGIN`과 요청 제한은 **남용을 줄이는 장치이지 완벽한 방어가 아닙니다.** 한도가 급히 소진되면 Groq 키를 교체하세요(3-3에서 값만 바꾸면 됩니다).
- 키가 유출됐다고 의심되면: Groq에서 키 삭제 → 새 키 발급 → Cloudflare 비밀값 교체. 게임 파일은 고칠 필요가 없습니다.
