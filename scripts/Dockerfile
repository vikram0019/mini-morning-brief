# One-shot import job. Build context: repository root.
FROM python:3.13-slim
WORKDIR /app
COPY scripts/requirements.txt scripts/
RUN pip install --no-cache-dir -r scripts/requirements.txt
COPY scripts scripts
COPY data data
CMD ["python", "scripts/import_stocks.py"]
