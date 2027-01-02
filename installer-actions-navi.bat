@echo off
rem Installe les actions de Navi-IA pour ton compte Windows (liens navi:)
set "D=%LOCALAPPDATA%\NaviIA"
set "F=%D%\navi.ps1"
if not exist "%D%" mkdir "%D%"
>"%F%" echo param([string]$u)
>>"%F%" echo switch ($u.TrimEnd('/')) {
>>"%F%" echo 'navi:calculatrice' { Start-Process calc.exe }
>>"%F%" echo 'navi:blocnotes' { Start-Process notepad.exe }
>>"%F%" echo 'navi:paint' { Start-Process mspaint.exe }
>>"%F%" echo 'navi:explorateur' { Start-Process explorer.exe }
>>"%F%" echo 'navi:documents' { Invoke-Item ([Environment]::GetFolderPath('MyDocuments')) }
>>"%F%" echo 'navi:telechargements' { Invoke-Item "$env:USERPROFILE\Downloads" }
>>"%F%" echo 'navi:parametres' { Start-Process 'ms-settings:' }
>>"%F%" echo }
set "K=HKCU\Software\Classes\navi"
reg add "%K%" /ve /d "URL:Navi-IA" /f >nul
reg add "%K%" /v "URL Protocol" /d "" /f >nul
reg add "%K%\shell\open\command" /ve /d "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"%F%\" \"%%1\"" /f >nul
echo Installation terminee.
pause
