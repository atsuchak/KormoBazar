# Production image for Render, which has no native Java runtime.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
# Google's copy of Maven Central: the original answers 429 to the shared addresses of Render.
RUN mkdir -p /root/.m2 && echo '<settings><mirrors><mirror><id>google</id><mirrorOf>central</mirrorOf><url>https://maven-central.storage-download.googleapis.com/maven2</url></mirror></mirrors></settings>' > /root/.m2/settings.xml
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
