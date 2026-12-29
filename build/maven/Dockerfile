# Java4Shell (CVE-2026-114938): use the Temurin 17 JRE image (patched builds; picks up fixes on rebuild)
FROM eclipse-temurin:17-jre

WORKDIR /opt/egov

ARG JAR_FILE

COPY ${JAR_FILE} app.jar

COPY build/maven/start.sh start.sh

RUN chmod +x /opt/egov/start.sh

# Run as a non-root user. /opt/egov stays writable because some services write work files there.
RUN chown 65532:65532 /opt/egov
USER 65532:65532

CMD ["/opt/egov/start.sh"]
