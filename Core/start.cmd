@echo off
setlocal
cd /d "%~dp0"
set "ASPNETCORE_ENVIRONMENT=Development"
set "ASPNETCORE_URLS=http://localhost:5000"

call "%~dp0dotnet-safe.cmd" build hosts\Hui.Core.HttpApi.Host\Hui.Core.HttpApi.Host.csproj -c Debug --nologo -v:q >nul 2>nul
if errorlevel 1 (
    call "%~dp0dotnet-safe.cmd" build hosts\Hui.Core.HttpApi.Host\Hui.Core.HttpApi.Host.csproj -c Debug --nologo -v:q "-clp:ErrorsOnly;NoSummary"
    exit /b %ERRORLEVEL%
)

call "%~dp0dotnet-safe.cmd" run --project hosts\Hui.Core.HttpApi.Host\Hui.Core.HttpApi.Host.csproj -c Debug --no-build --no-launch-profile
