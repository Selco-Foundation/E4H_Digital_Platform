# Java4Shell (CVE-2026-114938): use the Temurin 17 JRE image (patched builds; picks up fixes on rebuild)
FROM eclipse-temurin:17-jre

# ffmpeg and cpulimit come from Ubuntu's apt repos (Temurin images are Ubuntu-based).
# Installed as root, before switching to the non-root user, and before the JAR copy so this layer stays cached.
# apt puts ffmpeg/ffprobe in /usr/bin; the symlinks keep the old /usr/local/bin paths working.
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ffmpeg cpulimit \
    && ln -sf /usr/bin/ffmpeg /usr/local/bin/ffmpeg \
    && ln -sf /usr/bin/ffprobe /usr/local/bin/ffprobe \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/egov

ARG JAR_FILE

COPY ${JAR_FILE} app.jar

COPY build/maven/start.sh start.sh

RUN chmod +x /opt/egov/start.sh

# Run as a non-root user. /opt/egov stays writable because some services write work files there.
RUN chown 65532:65532 /opt/egov
USER 65532:65532

CMD ["/opt/egov/start.sh"]
