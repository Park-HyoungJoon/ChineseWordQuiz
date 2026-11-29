### 현재 dict.json파일에 있는 단어 목록이 약간 불안정합니다. 추후 업로드로 계속 HSK 5급 단어에 맞게 dict.json파일 수정중입니다.

# 🇨🇳 ChineseWordQuiz (중국어 단어 퀴즈 & DB 연동 오답노트 웹 앱)

개인 학습용 단어장 및 HSK 단어 데이터를 기반으로 **간체 ↔ 뜻 4지선다 퀴즈**, **MySQL 영구 보존 오답노트(5회 정답 시 자동 졸업)**, **단어장 관리 및 `dict.json` 내보내기** 기능을 제공하는 풀스택 웹 애플리케이션입니다.

외부 LLM API 호출 시 발생하는 지연 시간, 비용, 포맷 불일치 문제를 해결하기 위해 **정제된 로컬 표준 사전(`dict.json`) 1순위 조회 + 미등록 단어 번역기 Fallback** 방식의 하이브리드 매핑 구조를 적용했습니다.

---

## 🛠 기술 스택 (Tech Stack)

* **Backend:** Java, Spring Boot, Spring Data JPA, Jackson
* **Frontend:** React (Vite), JavaScript, Nginx
* **Database:** MySQL 8.0
* **Infrastructure:** Docker, Docker Compose

---

## 📂 프로젝트 및 파일 구조

```text
ChineseWordQuiz/
├── docker-compose.yml                  # MySQL, Backend, Frontend 통합 컨테이너 오케스트레이션
├── backend/
│   ├── Dockerfile                      # Spring Boot 백엔드 빌드 및 실행 이미지 설정
│   ├── pom.xml                         # Maven 의존성 관리 (Spring Web, JPA, MySQL, Lombok 등)
│   └── src/main/
│       ├── java/com/example/demo/
│       │   ├── config/
│       │   │   └── DataInitializer.java        # 최초 실행 시 DB가 비어 있을 때만 dict.json 시드 적재
│       │   ├── controller/
│       │   │   ├── VocabularyController.java   # 단어 조회·등록·수정·삭제 및 dict.json 내보내기 API
│       │   │   └── WrongAnswerController.java  # 오답노트 조회, 오답 기록, 복습 정답 카운트(5회 졸업) API
│       │   ├── entity/
│       │   │   ├── Vocabulary.java             # 단어 테이블 엔티티 (간체, 병음, 뜻)
│       │   │   └── WrongAnswer.java            # 오답노트 테이블 엔티티 (퀴즈 모드별 오답 및 누적 정답 수)
│       │   └── repository/
│       │       ├── VocabularyRepository.java   # 단어 JPA 레포지토리
│       │       └── WrongAnswerRepository.java  # 오답노트 JPA 레포지토리
│       └── resources/
│           ├── application.yml                 # DB 접속 정보 및 JPA 설정
│           └── dict.json                       # 전처리·정제를 마친 중국어 간체-병음-뜻 표준 사전 데이터
└── frontend/
    ├── Dockerfile                      # React 빌드 및 Nginx 정적 서빙 이미지 설정
    ├── nginx.conf                      # 프론트엔드 서빙 및 /api 백엔드 리버스 프록시 설정
    ├── package.json                    # 프론트엔드 패키지 및 스크립트 정의
    └── src/
        └── App.jsx                     # 퀴즈 진행, 오답노트 복습, 단어 관리 및 dict.json 내보내기 UI



```
✨ 주요 기능
1. 하이브리드 단어 매핑 & 대량 등록
단어 입력 시 백엔드 리소스(backend/src/main/resources/dict.json)를 1순위로 조회하여 병음과 뜻을 빠르게 매핑합니다.

사전에 없는 미등록 단어는 단어관리 - 추가를 통해 목록에 추가할 수 있습니다.

2. 양방향 4지선다 퀴즈
간체 → 뜻, 뜻 → 간체 두 가지 학습 모드를 지원합니다.

같은 뜻을 가진 단어가 오답 보기로 중복 출제되지 않도록 필터링 로직이 적용되어 있습니다.

3. 영구 보존 오답노트 & 자동 졸업 시스템
Docker MySQL DB(WrongAnswer)에 오답 이력을 저장하여 브라우저나 컨테이너 재시작 후에도 학습 기록이 유지됩니다.

퀴즈 모드별로 오답을 분리 관리하며, 오답 복습 퀴즈에서 누적 5회 정답을 달성하면 해당 단어는 오답노트에서 자동으로 졸업 처리됩니다.

4. 데이터 영속성 보장 & dict.json 동기화
DataInitializer 시드 보호: 서버 재기동 시 DB에 이미 단어가 존재하면 초기화를 건너뛰어 사용자가 웹에서 수정·삭제한 단어 데이터가 원본으로 덮어씌워지지 않습니다. -> 개인이 수정한 단어가 dict.json으로 인해 다시 덮어씌워지는 것을 방지

**해당 기능은 일반 사용자에겐 필요없는 기능입니다.**

dict.json 내보내기 (/api/vocab/export-dict): 웹 UI에서 추가·수정·삭제한 최신 DB 단어 목록을 dict.json 파일로 내려받아 프로젝트 리소스(backend/src/main/resources/dict.json)에 반영할 수 있습니다.


🚀 실행 방법 (Docker Compose)

1. 컨테이너 빌드 및 실행
프로젝트 루트 경로에서 아래 명령어를 실행합니다.
```
docker compose up -d --build
```
2. 서비스 접속
웹 주소에 localhost 입력

3. 컨테이너 중지 및 재시작 주의사항
평소 컨테이너를 끄고 켤 때는 저장된 단어 및 오답노트 DB 볼륨(mysql_data)을 유지하기 위해 아래 명령어를 사용합니다.
```
docker compose stop      # 중지
docker compose start     # 재시작
```


📌 향후 개선 계획 (Roadmap)

1. dict.json 단어 목록 보완

2. **LLM 재적용 개선 방향 (사전 구축·보완 한정 활용)**
  * 실시간 퀴즈·일괄 매핑에서 제외한 이유: 매 퀴즈 진행이나 대량 단어 등록마다 외부 LLM API를 호출하니 응답 지연, 출력 포맷 불일치로 사용성에서 오히려 더 불쾌함을 주기에 제외했습니다.
  * 개선 적용 방식: LLM을 실시간 출제기가 아닌 오프라인/배치 보조 도구로만 제한해 활용 예정
    * 소규모 배치(20~50개 단위) 분할 호출 및 고정 JSON 스키마(`{"간체": {"pinyin": "...", "meaning": "..."}}`) 강제
    * 미등록 단어의 뜻·뉘앙스 초안 생성 후 `dict.json` 및 DB에 영구 캐싱하여, 이후 학습과 재실행에서는 LLM을 재호출하지 않도록 구성
