@echo off
rem Kassani ishga tushiradi (server ishlamayotgan bo'lsa) va ilova oynasini ochadi.
setlocal
cd /d "%~dp0.."
set "APPDIR=%CD%"
set "URL=http://localhost:3000"
set "NEXT_TELEMETRY_DISABLED=1"
set "CHECKPOINT_DISABLE=1"

call :is_up
if not errorlevel 1 goto open

set "MSG=3000-portni boshqa dastur band qilgan."
curl.exe -s -o nul --max-time 5 %URL%
if not errorlevel 1 goto fail

set "MSG=Node.js topilmadi."
where npm >nul 2>nul
if errorlevel 1 goto fail

set "MSG=Dastur yig'ilmagan: node_modules yoki .next papkasi yo'q. OFFLINE_SETUP.md ga qarang."
if not exist "node_modules" goto fail
if not exist ".next\BUILD_ID" goto fail

if not exist "logs" mkdir logs
powershell -NoProfile -Command "Start-Process -FilePath $env:ComSpec -ArgumentList '/c','npm run start -- -H 127.0.0.1 -p 3000 >> logs\server.log 2>&1' -WorkingDirectory $env:APPDIR -WindowStyle Hidden"

set "MSG=Server 60 soniyada javob bermadi. logs\server.log faylini ko'ring."
set /a TRIES=0
:wait
call :is_up
if not errorlevel 1 goto open
set /a TRIES+=1
if %TRIES% geq 60 goto fail
ping -n 2 127.0.0.1 >nul
goto wait

:open
if "%POS_NO_BROWSER%"=="1" exit /b 0
set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if defined BROWSER (start "" "%BROWSER%" --app=%URL%) else (start "" %URL%)
exit /b 0

:is_up
curl.exe -s --max-time 5 %URL% 2>nul | "%SystemRoot%\System32\find.exe" "Yunu POS" >nul
exit /b %errorlevel%

:fail
echo %MSG%
if "%POS_NO_BROWSER%"=="1" exit /b 1
powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show($env:MSG, 'Yunu POS')"
exit /b 1
