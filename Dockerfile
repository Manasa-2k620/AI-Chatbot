
# Stage 1: Build React frontend
FROM node:22-alpine AS frontend-build

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm install

COPY frontend/ ./
RUN npm run build


# Stage 2: Django backend
FROM python:3.13-slim

WORKDIR /app

# Install backend dependencies
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy Django project
COPY backend/ ./backend/

# Copy React build files
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

WORKDIR /app/backend

# Collect static files
ENV DEBUG=False
ENV DJANGO_SECRET_KEY=build-only-placeholder

RUN python manage.py collectstatic --noinput

# Run migrations and start Gunicorn
CMD ["sh", "-c", "python manage.py migrate && gunicorn config.wsgi:application --bind 0.0.0.0:$PORT"]
