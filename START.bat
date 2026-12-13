@echo off
chcp 65001 >nul
setlocal
title TravelMatch launcher

rem ============================================================
rem  Скрипт работает как из корня репозитория (рядом с ПО),
rem  так и из самой папки ПО (рядом с backend и frontend).
rem ============================================================

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

rem --- 1. ищем папку backend (родительскую для App) ---
set "BE="
if exist "%ROOT%\ПО\backend\Project vs\App\main.py" set "BE=%ROOT%\ПО\backend\Project vs"
if not defined BE if exist "%ROOT%\backend\Project vs\App\main.py" set "BE=%ROOT%\backend\Project vs"

if not defined BE (
  echo [ОШИБКА] Не нашел backend\Project vs\App\main.py.
  echo Положите START.bat либо в корень репозитория ^(рядом с ПО^), либо внутрь папки ПО.
  pause & exit /b 1
)

rem --- 2. ищем папку frontend ---
set "FE="
if exist "%ROOT%\ПО\frontend\package.json" set "FE=%ROOT%\ПО\frontend"
if not defined FE if exist "%ROOT%\frontend\package.json" set "FE=%ROOT%\frontend"

if not defined FE (
  echo [ОШИБКА] Не нашел frontend\package.json.
  echo Положите START.bat либо в корень репозитория ^(рядом с ПО^), либо внутрь папки ПО.
  pause & exit /b 1
)

rem --- 3. имя python-пакета backend ---
set "PKG=App"

echo Backend : %BE%   (пакет %PKG%)
echo Frontend: %FE%
echo.

where python >nul 2>nul || ( echo [ОШИБКА] python не найден в PATH. Установите Python 3.12. & pause & exit /b 1 )
where npm >nul 2>nul || ( echo [ОШИБКА] npm не найден в PATH. Установите Node.js 20 LTS. & pause & exit /b 1 )

rem --- 4. backend: venv + зависимости ---
pushd "%BE%"
rem Load only simple KEY=VALUE entries from backend\.env for this launcher.
if exist ".env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
    if not "%%A"=="" set "%%A=%%B"
  )
)
if not exist ".venv\Scripts\python.exe" (
  echo [1/4] Создаю виртуальное окружение...
  python -m venv .venv
  if not exist ".venv\Scripts\python.exe" ( echo Не удалось создать venv & popd & pause & exit /b 1 )
)
echo [2/4] Ставлю зависимости Python...
".venv\Scripts\python.exe" -m pip install --upgrade pip -q
if exist requirements.txt (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt -q
  if errorlevel 1 ( echo Не удалось установить зависимости & popd & pause & exit /b 1 )
) else (
  echo      requirements.txt не найден - ставлю fastapi, uvicorn, sqlalchemy
  ".venv\Scripts\python.exe" -m pip install fastapi "uvicorn[standard]" sqlalchemy -q
)

rem --- 5. база: additive Alembic-миграции + idempotent demo seed ---
if exist "%BE%\alembic.ini" (
  echo [3/4] Применяю миграции...
  ".venv\Scripts\python.exe" -m alembic upgrade head
  if errorlevel 1 ( echo Миграция не выполнена & popd & pause & exit /b 1 )
)
if exist "%BE%\%PKG%\seed.py" (
  echo       Заливаю демо-данные...
  ".venv\Scripts\python.exe" -m %PKG%.seed
  if errorlevel 1 ( echo Demo seed failed & popd & pause & exit /b 1 )
)
if "%DEV_SEED%"=="1" if exist "%BE%\%PKG%\seed_auth.py" (
  if not defined DEMO_USER_PASSWORD ( echo DEV_SEED=1 требует DEMO_USER_PASSWORD в backend\.env & popd & pause & exit /b 1 )
  echo       Добавляю demo-пользователей...
  ".venv\Scripts\python.exe" -m %PKG%.seed_auth
  if errorlevel 1 ( echo Demo seed failed & popd & pause & exit /b 1 )
)
popd

rem --- 6. запуск серверов в отдельных окнах ---
echo [4/4] Запускаю API на http://localhost:8000
start "TravelMatch API" /d "%BE%" cmd /k ".venv\Scripts\python.exe -m uvicorn %PKG%.main:app --reload --port 8000"

pushd "%FE%"
if not exist ".env" if exist ".env.example" (
  echo Копирую .env.example -^> .env
  copy /y ".env.example" ".env" >nul
)
if not exist "node_modules" (
  echo Устанавливаю npm-зависимости, это может занять пару минут...
  call npm install
  if errorlevel 1 ( echo npm install упал & popd & pause & exit /b 1 )
)
popd

echo Запускаю UI на http://localhost:5173
start "TravelMatch UI" /d "%FE%" cmd /k "npm run dev"

echo.
echo Готово. Через 5-10 секунд откроется http://localhost:5173
echo Swagger API: http://localhost:8000/docs
timeout /t 6 >nul
start "" http://localhost:5173
endlocal
