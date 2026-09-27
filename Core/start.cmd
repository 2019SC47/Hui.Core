@echo off
cd /d "%~dp0"
set ASPNETCORE_URLS=http://localhost:5000
dotnet run --project hosts\Hui.Core.HttpApi.Host\Hui.Core.HttpApi.Host.csproj
