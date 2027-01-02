@echo off
reg delete "HKCU\Software\Classes\navi" /f
rmdir /s /q "%LOCALAPPDATA%\NaviIA"
echo Actions de Navi-IA retirees.
pause
