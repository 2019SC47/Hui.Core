@echo off
setlocal

set "ROOT=%~dp0"

echo ========================================
echo PEMS - Start All Development Projects
echo ========================================

echo [1/7] Core API      http://localhost:5000
start "PEMS Core" cmd /k "cd /d "%ROOT%Core" && set ASPNETCORE_URLS=http://localhost:5000 && dotnet run --project hosts\Hui.Core.HttpApi.Host\Hui.Core.HttpApi.Host.csproj"

echo [2/7] AdminWeb      http://localhost:3000
start "PEMS AdminWeb" cmd /k "cd /d "%ROOT%AdminWeb" && npm run dev"

echo [3/7] Web           http://localhost:5173
start "PEMS Web" cmd /k "cd /d "%ROOT%Web" && npm run dev"

echo [4/7] H5            http://localhost:5174
start "PEMS H5" cmd /k "cd /d "%ROOT%H5" && npm run dev"

echo [5/7] UniApp H5     http://localhost:5175
start "PEMS UniApp" cmd /k "cd /d "%ROOT%UniApp" && npm run dev:h5 -- --port 5175"

echo [6/7] Electron
start "PEMS Electron" cmd /k "cd /d "%ROOT%Electron" && npm run dev"

echo [7/7] ExtJS         Sencha dev server
start "PEMS ExtJS" cmd /k "cd /d "%ROOT%ExtJS" && sencha app watch"

echo.
echo All available projects have been launched.
echo.
echo Core      : http://localhost:5000
echo AdminWeb  : http://localhost:3000
echo Web       : http://localhost:5173
echo H5        : http://localhost:5174
echo UniApp H5 : http://localhost:5175
echo ExtJS      : http://localhost:1841/hui/
echo.

echo Opening PEMS launcher...
start "" "%ROOT%index.html"

endlocal
