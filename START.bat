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
if exist ".env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
    if not "%%A"=="" set "%%A=%%B"
  )
)

rem Проверяем, что существующий venv работоспособен (не чужой из Git)
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -V >nul 2>nul
  if errorlevel 1 (
    echo Обнаружен сломанный или чужой .venv, удаляю...
    rmdir /s /q ".venv"
  )
)

if not exist ".venv\Scripts\python.exe" (
  echo [1/4] Создаю виртуальное окружение...
  python -m venv .venv
  if not exist ".venv\Scripts\python.exe" ( echo Не удалось создать venv & popd & pause & exit /b 1 )
)

echo [2/4] Ставлю зависимости Python...
if exist "requirements.txt" (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 ( echo Не удалось установить зависимости & popd & pause & exit /b 1 )
) else (
  ".venv\Scripts\python.exe" -m pip install fastapi uvicorn sqlalchemy pydantic
)
popd

rem --- 5. frontend: зависимости ---
pushd "%FE%"
if not exist "node_modules" (
  echo [3/4] Ставлю зависимости Node.js...
  call npm install
  if errorlevel 1 ( echo Не удалось выполнить npm install & popd & pause & exit /b 1 )
)
popd

rem --- 6. запуск серверов ---
echo [4/4] Запускаю Backend и Frontend...
start "TravelMatch Backend" cmd /k "cd /d "%BE%" && ".venv\Scripts\python.exe" -m uvicorn %PKG%.main:app --reload --port 8000"
start "TravelMatch Frontend" cmd /k "cd /d "%FE%" && npm run dev"

echo Готово! Окна серверов открыты.
pause
