@echo off
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 (
    py -3 app.py --open
) else (
    where python >nul 2>&1
    if errorlevel 1 (
        echo Python was not found. Opening the offline demo instead.
        start "" "%~dp0Data-Detective.html"
        goto :end
    )
    python app.py --open
)
if errorlevel 1 (
    echo Could not start Python. Opening the offline demo instead.
    start "" "%~dp0Data-Detective.html"
)
:end
pause
