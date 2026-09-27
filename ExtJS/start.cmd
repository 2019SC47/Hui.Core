@echo off
cd /d "%~dp0hui"
if exist "D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" (
    "D:\Program Files\Sencha\Cmd\7.0.0.40\sencha.exe" app watch
) else (
    sencha app watch
)
