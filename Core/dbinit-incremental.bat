@echo off
setlocal

set "DBINIT_ROOT=%~dp0"
set "DBINIT_CONFIG=%ASTER_DBINIT_CONFIG%"
set "DBINIT_SEED="
set "DBINIT_CONFIG_SET="
if not defined DBINIT_CONFIG set "DBINIT_CONFIG=%DBINIT_ROOT%..\..\Hui.Api.Core\Hui.Core.Api.Integrate\AppConfig\dbconn.Development.json"

:parse_args
if "%~1"=="" goto run
if /i "%~1"=="--help" goto help
if /i "%~1"=="/?" goto help
if /i "%~1"=="--seed" goto seed
set "DBINIT_ARG=%~1"
if "%DBINIT_ARG:~0,2%"=="--" goto invalid_arg
if defined DBINIT_CONFIG_SET goto invalid_arg
set "DBINIT_CONFIG=%~f1"
set "DBINIT_CONFIG_SET=1"
shift /1
goto parse_args

:seed
set "DBINIT_SEED=--seed"
shift /1
goto parse_args

:run
for %%I in ("%DBINIT_CONFIG%") do set "DBINIT_CONFIG=%%~fI"
if not exist "%DBINIT_CONFIG%" (
    echo Connection config not found. Pass a local config JSON path or set ASTER_DBINIT_CONFIG.
    exit /b 1
)
if not exist "%DBINIT_ROOT%dotnet-safe.cmd" (
    echo dotnet-safe.cmd was not found.
    exit /b 1
)
pushd "%DBINIT_ROOT%"
if errorlevel 1 exit /b 1
echo Applying pending migrations to aster. Previously applied scripts will be skipped.
call "%DBINIT_ROOT%dotnet-safe.cmd" run --project "%DBINIT_ROOT%tools\Hui.Core.DbInit\Hui.Core.DbInit.csproj" -- "%DBINIT_CONFIG%" aster "%DBINIT_ROOT%sql" %DBINIT_SEED%
set "DBINIT_EXIT_CODE=%ERRORLEVEL%"
popd
if not "%DBINIT_EXIT_CODE%"=="0" echo DbInit failed. Exit code: %DBINIT_EXIT_CODE%
exit /b %DBINIT_EXIT_CODE%

:invalid_arg
echo Invalid arguments. Use --help for usage. Forced script replay is not supported by this entry point.
exit /b 2

:help
echo Usage: dbinit-incremental.bat [local-config.json] [--seed]
echo.
echo Config: explicit path, then ASTER_DBINIT_CONFIG, then the legacy local Development config.
echo Database: aster. SQL directory: Core\sql.
echo Default: pending schema migrations only. --seed also applies pending seed scripts.
echo Existing databases keep their data. An empty database uses DbInit's normal initialization.
echo No --only or --configure-host forwarding.
exit /b 0
