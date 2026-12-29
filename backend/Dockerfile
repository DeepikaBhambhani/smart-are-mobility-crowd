FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend /app/backend
COPY peakpilot /app/peakpilot
COPY data /app/data
RUN useradd --create-home appuser && mkdir -p /app/runtime-data && chown appuser:appuser /app/runtime-data && chmod 700 /app/runtime-data
USER appuser
EXPOSE 8000
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--port","8000"]
