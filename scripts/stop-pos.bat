@echo off
rem Fonda ishlayotgan kassa serverini to'xtatadi (faqat 3000-portdagi node).
powershell -NoProfile -Command "$ids = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; $node = $ids | Where-Object { (Get-Process -Id $_).ProcessName -eq 'node' }; if ($node) { $node | ForEach-Object { Stop-Process -Id $_ -Force }; 'Kassa to''xtatildi.' } else { 'Kassa ishlamayapti.' }"
if not "%POS_NO_PAUSE%"=="1" pause
