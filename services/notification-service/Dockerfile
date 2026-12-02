# =====================================================================
# notification-service
#
# Multistage build (Unit 4, guideline #6): wheels are built in a throwaway
# stage so the runtime image carries no compilers or build caches.
# The Dockerfile builds the image; Docker Compose runs it locally.
# =====================================================================

# ---------- stage 1: build wheels ----------
FROM python:3.12-slim AS builder

WORKDIR /build
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip wheel \
 && pip wheel --no-cache-dir --wheel-dir /wheels -r requirements.txt

# ---------- stage 2: runtime ----------
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    SERVICE_PORT=8006

WORKDIR /app

COPY --from=builder /wheels /wheels
COPY requirements.txt .
RUN pip install --no-cache-dir --no-index --find-links=/wheels -r requirements.txt \
 && rm -rf /wheels

# Run as a non-root user.
RUN useradd --create-home --shell /bin/sh appuser

COPY app ./app
COPY migrations ./migrations
RUN mkdir -p /app/data && chown -R appuser:appuser /app

USER appuser
EXPOSE 8006

# Container-level liveness check, pointed at the liveness probe.
HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=5 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8006/ping', timeout=3).status == 200 else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8006"]
