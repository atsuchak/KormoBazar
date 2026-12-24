# Production image for Render, which has no native Java runtime.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
# Tests run before a merge, they are not part of the image build.
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
USER nobody
# Half of the memory for the heap: the free plan has 512 MB and Java also needs room outside the heap.
CMD ["java", "-XX:MaxRAMPercentage=50", "-jar", "app.jar"]
