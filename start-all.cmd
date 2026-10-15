@echo off
setlocal

set "ROOT=%~dp0"

echo ========================================
echo PEMS - Start All Development Projects
echo ========================================

echo [1/9] Core API      http://localhost:5000
start "PEMS Core" cmd /k call "%ROOT%Core\start.cmd"

echo [2/9] AdminWeb      http://localhost:3000
start "PEMS AdminWeb" cmd /k call "%ROOT%AdminWeb\start.cmd"

echo [3/9] Web           http://localhost:5173
start "PEMS Web" cmd /k call "%ROOT%Web\start.cmd"

echo [4/9] H5            http://localhost:5174
start "PEMS H5" cmd /k call "%ROOT%H5\start.cmd"

echo [5/9] UniApp H5     http://localhost:5175
start "PEMS UniApp" cmd /k call "%ROOT%UniApp\start.cmd"

echo [6/9] Electron
start "PEMS Electron" cmd /k call "%ROOT%Electron\start.cmd"

echo [7/9] ExtJS         http://localhost:1841/hui/
start "PEMS ExtJS" cmd /k call "%ROOT%ExtJS\start.cmd"

echo [8/9] Wpf
start "PEMS Wpf" cmd /k call "%ROOT%Wpf\start.cmd"

echo [9/9] BigScreen    http://localhost:5184
start "PEMS BigScreen" cmd /k call "%ROOT%BigScreen\start.cmd"

echo.
echo All available projects have been launched.
echo.
echo Core      : http://localhost:5000
echo AdminWeb  : http://localhost:3000
echo Web       : http://localhost:5173
echo H5        : http://localhost:5174
echo UniApp H5 : http://localhost:5175
echo ExtJS      : http://localhost:1841/hui/
echo Wpf        : desktop app
echo Electron   : desktop app
echo BigScreen  : http://localhost:5184
echo.

echo Opening PEMS launcher...
start "" "%ROOT%index.html"

endlocal
