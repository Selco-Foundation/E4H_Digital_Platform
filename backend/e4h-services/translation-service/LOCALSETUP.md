# Local Setup

Needs Java 17 and Maven. No database, Redis or Kafka.

```
mvn package
BHASHINI_INFERENCE_KEY=<key> SERVER_PORT=8080 java -jar target/translation-service-1.0.0.jar
curl localhost:8080/translation-service/health
```
