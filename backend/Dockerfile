# 1단계: 빌드 환경 (Maven Wrapper 및 의존성 캐싱 활용)
FROM eclipse-temurin:17-jdk-alpine AS builder
WORKDIR /app

# Maven Wrapper 및 설정 파일 복사
COPY mvnw .
COPY .mvn .mvn
COPY pom.xml .

# 실행 권한 부여
RUN chmod +x ./mvnw

# 의존성 패키지 사전 다운로드 (소스 변경 시 빌드 캐시 최적화)
RUN ./mvnw dependency:go-offline -B

# 소스 코드 복사 및 패키징 (테스트 단계 건너뜀)
COPY src src
RUN ./mvnw clean package -DskipTests

# 2단계: 경량화된 실행 환경 (JRE)
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# 1단계에서 빌드된 jar 파일 복사 (Maven 빌드 결과물은 target 폴더에 생성됨)
COPY --from=builder /app/target/*.jar app.jar

# 5577 포트 지정 및 실행
EXPOSE 5577
ENTRYPOINT ["java", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]