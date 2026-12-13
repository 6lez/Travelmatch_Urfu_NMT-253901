# Запуск TravelMatch через START.bat

Этот файл находится рядом с `START.bat`. Для обычного запуска на Windows достаточно дважды нажать `START.bat` из папки `ПО`.

## Перед первым запуском

Установите Python 3.12+ и Node.js 20 LTS; в командной строке должны работать:

```bat
python --version
npm --version
```

Откройте `ПО\backend\Project vs`, скопируйте пример настроек и заполните локальный `.env`:

```powershell
Copy-Item '.env.example' '.env'
```

Минимальная конфигурация:

```env
APP_ENV=development
JWT_SECRET=replace-with-a-long-random-secret
DEMO_USER_PASSWORD=local-demo-password-at-least-12-chars
DEV_SEED=1
DEMO_SEED_UPDATE_PASSWORDS=0
FRONTEND_URL=http://localhost:5173
```

Случайный `JWT_SECRET` можно создать так:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

`.env` нельзя передавать другим людям или добавлять в Git.

## Что делает START.bat

1. Находит backend и frontend независимо от того, запускается ли он из корня репозитория или из `ПО`.
2. Создаёт `backend\Project vs\.venv`, если его ещё нет.
3. Устанавливает Python-зависимости и применяет Alembic-миграции без удаления базы.
4. Создаёт demo-данные только при `DEV_SEED=1`.
5. Запускает API на `http://localhost:8000` и React/Vite на `http://localhost:5173` в отдельных окнах.

После старта откройте:

- frontend: `http://localhost:5173`;
- Swagger: `http://localhost:8000/docs`;
- health-check: `http://localhost:8000/health`.

## Demo-пользователи

При `DEV_SEED=1` создаются `admin@travelmatch.test`, `travel.manager@travelmatch.test`, `manager@travelmatch.test`, `employee@travelmatch.test`, `employee2@travelmatch.test` и `pending@travelmatch.test`. Пароль — значение `DEMO_USER_PASSWORD` из `.env`.

Для однократного обновления хэшей уже существующих demo-паролей задайте `DEMO_SEED_UPDATE_PASSWORDS=1`, запустите seed, затем верните значение в `0`.

## Первый администратор

Если demo-seed не используется, первоначального администратора можно создать из backend-папки:

```powershell
$env:INITIAL_ADMIN_EMAIL='admin@example.test'
$env:INITIAL_ADMIN_PASSWORD='long-local-password'
python -m App.create_admin
```

Команда не повышает права существующего пользователя и не создаёт второго первоначального ADMIN.

## Если запуск не удался

- `python` или `npm` не найден: установите Python/Node.js и перезапустите окно терминала.
- Порт 8000 или 5173 занят: закройте старый процесс API/Vite либо освободите соответствующий порт.
- Ошибка миграции: не удаляйте `travelmatch.db`; сохраните текст ошибки и выполните `python -m alembic upgrade head` из backend-папки.
- `DEV_SEED=1 требует DEMO_USER_PASSWORD`: заполните `DEMO_USER_PASSWORD` в backend `.env`.
- Ошибка входа demo-пользователя: убедитесь, что `DEV_SEED=1`, затем выполните `python -m App.seed_auth` из backend-папки.
