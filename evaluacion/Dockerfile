# Evaluación de Cap Dollar: solo biblioteca estándar de Python, no se instala nada
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    TZ=America/Bogota \
    EV_HOST=0.0.0.0 \
    EV_PUERTO=8081 \
    EV_DATOS=/app/datos \
    EV_MINIATURAS=/app/miniaturas

RUN useradd --uid 10021 --no-create-home evaluacion
WORKDIR /app
COPY servidor.py niveles.json ./
COPY sitio ./sitio
COPY miniaturas ./miniaturas
RUN mkdir -p /app/datos && chown evaluacion /app/datos

USER evaluacion
EXPOSE 8081
CMD ["python", "servidor.py"]
