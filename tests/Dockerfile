# Test runner. Mounted read-only over the repo by docker-compose, so the
# same container can lint the services and run the suites against them.
FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
CMD ["pytest", "-q", "/app/tests"]
