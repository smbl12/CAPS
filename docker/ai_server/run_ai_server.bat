@echo off
setlocal EnableExtensions

cd /d "%~dp0"

if not exist ".venv\Scripts\activate.bat" (
    echo [ERROR] Virtual environment not found.
    echo [INFO] Run setup_ai_server.bat first.
    pause
    exit /b 1
)

call ".venv\Scripts\activate.bat"
if errorlevel 1 (
    echo [ERROR] Failed to activate virtual environment.
    pause
    exit /b 1
)

echo [INFO] Checking runtime environment...
python -c "import torch, torchvision, numpy, fastapi, uvicorn, ultralytics, transformers, segment_anything; print('CUDA Available:', torch.cuda.is_available()); print('OK')"
if errorlevel 1 (
    echo [ERROR] Runtime package check failed.
    echo [INFO] Run setup_ai_server.bat again.
    pause
    exit /b 1
)

echo [INFO] Starting AI server on http://127.0.0.1:9000
uvicorn app.main:app --host 0.0.0.0 --port 9000 --reload

set EXIT_CODE=%ERRORLEVEL%
echo.
if not "%EXIT_CODE%"=="0" (
    echo [ERROR] Uvicorn exited with code %EXIT_CODE%.
) else (
    echo [INFO] Server stopped normally.
)
pause
exit /b %EXIT_CODE%
