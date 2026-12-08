@echo off
cd /d "%~dp0.."
node scripts\migrate-from-neon.mjs %*
set "CODE=%errorlevel%"
rem Task Scheduler uchun: "migrate-from-neon.bat" oldidan POS_NO_PAUSE=1 qo'ying.
if not "%POS_NO_PAUSE%"=="1" pause
exit /b %CODE%
