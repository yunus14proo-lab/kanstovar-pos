@echo off
cd /d "%~dp0.."
node scripts\backup-db.mjs %*
set "CODE=%errorlevel%"
rem Task Scheduler uchun: "backup-db.bat" oldidan POS_NO_PAUSE=1 qo'ying.
if not "%POS_NO_PAUSE%"=="1" pause
exit /b %CODE%
