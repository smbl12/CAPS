@echo off
setlocal EnableExtensions

cd /d "%~dp0"

echo [INFO] AI server environment setup started.
echo [INFO] Working directory: %CD%
echo.

where py >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python launcher 'py' was not found.
    echo [INFO] Install Python 3.10 or 3.11 and ensure the launcher is available.
    pause
    exit /b 1
)

if exist ".venv" (
    echo [INFO] Existing .venv found.
    choice /C YN /N /M "Recreate virtual environment to avoid version conflicts? [Y/N]: "
    if errorlevel 2 goto keep_venv
    echo [INFO] Removing old .venv...
    rmdir /s /q ".venv"
)

:keep_venv
if not exist ".venv" (
    echo [INFO] Creating virtual environment with Python 3.10...
    py -3.10 -m venv .venv
    if errorlevel 1 (
        echo [WARN] Python 3.10 venv creation failed. Trying default launcher...
        py -m venv .venv
        if errorlevel 1 (
            echo [ERROR] Failed to create virtual environment.
            pause
            exit /b 1
        )
    )
)

if not exist ".venv\Scripts\activate.bat" (
    echo [ERROR] Virtual environment activation script was not created.
    pause
    exit /b 1
)

call ".venv\Scripts\activate.bat"
if errorlevel 1 (
    echo [ERROR] Failed to activate virtual environment.
    pause
    exit /b 1
)

echo [INFO] Python version in venv:
python --version
if errorlevel 1 (
    echo [ERROR] Python is not working inside the virtual environment.
    pause
    exit /b 1
)
echo.

echo [INFO] Upgrading pip/setuptools/wheel...
python -m pip install --upgrade pip setuptools wheel
if errorlevel 1 (
    echo [ERROR] Failed to upgrade pip/setuptools/wheel.
    pause
    exit /b 1
)

echo [INFO] Cleaning conflicting core packages...
pip uninstall -y torch torchvision torchaudio numpy >nul 2>&1

echo [INFO] Installing PyTorch (GPU preferred: CUDA 12.1)...
pip install torch==2.4.1 torchvision==0.19.1 --index-url https://download.pytorch.org/whl/cu121
if errorlevel 1 (
    echo [WARN] GPU install failed. Falling back to CPU build...
    pip install torch==2.4.1 torchvision==0.19.1 --index-url https://download.pytorch.org/whl/cpu
    if errorlevel 1 (
        echo [ERROR] Failed to install both GPU and CPU PyTorch builds.
        pause
        exit /b 1
    )
)

echo [INFO] Installing project requirements...
pip install -r requirements.txt
if errorlevel 1 (
    echo [ERROR] Failed to install requirements.txt
    pause
    exit /b 1
)

echo.
echo [INFO] Checking CUDA availability...
python -c "import torch; print('CUDA Available:', torch.cuda.is_available()); print('Torch CUDA version:', torch.version.cuda)"
if errorlevel 1 (
    echo [ERROR] Failed to verify PyTorch CUDA status.
    pause
    exit /b 1
)

echo.
echo [INFO] Verifying critical imports...
python -c "import torch, torchvision, numpy, fastapi, uvicorn, ultralytics, transformers, segment_anything; print('OK')"
if errorlevel 1 (
    echo [ERROR] Critical package import check failed.
    pause
    exit /b 1
)

echo.
echo [INFO] Setup completed successfully.
echo [INFO] Next step: run_ai_server.bat
pause
exit /b 0
