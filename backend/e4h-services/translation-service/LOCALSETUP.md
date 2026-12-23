# Local Setup

Needs Java 17 and Maven. No database, Redis or Kafka. Reads the language list from MDMS v2, e.g. through
`kubectl port-forward svc/egov-mdms-service 8094:8080`.

```
mvn package
BHASHINI_INFERENCE_KEY=<key> EGOV_MDMS_HOST=http://localhost:8094 SERVER_PORT=8080 java -jar target/translation-service-1.1.0.jar
curl localhost:8080/translation-service/health
```
