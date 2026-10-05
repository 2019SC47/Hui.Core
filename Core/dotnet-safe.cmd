@echo off
setlocal

set "PEMS_DOTNET_ENV_REPAIRED="

if not defined SYSTEMROOT call :read_nt SYSTEMROOT SystemRoot
if not defined SYSTEMDRIVE (
    set "SYSTEMDRIVE=%SYSTEMROOT:~0,2%"
    set "PEMS_DOTNET_ENV_REPAIRED=1"
)
if not defined PROGRAMFILES call :read_machine PROGRAMFILES ProgramFilesDir

set "PEMS_PROGRAMFILES_X86=%ProgramFiles(x86)%"
if defined PEMS_PROGRAMFILES_X86 goto program_files_x86_ready
call :read_machine PEMS_PROGRAMFILES_X86 "ProgramFilesDir (x86)"
if defined PEMS_PROGRAMFILES_X86 set "PEMS_DOTNET_ENV_REPAIRED=1"
:program_files_x86_ready
if defined PEMS_PROGRAMFILES_X86 set "ProgramFiles(x86)=%PEMS_PROGRAMFILES_X86%"

if not defined PROGRAMDATA (
    set "PROGRAMDATA=%SYSTEMDRIVE%\ProgramData"
    set "PEMS_DOTNET_ENV_REPAIRED=1"
)
if not defined USERPROFILE call :read_user USERPROFILE USERPROFILE
if not defined APPDATA call :read_user APPDATA APPDATA
if not defined LOCALAPPDATA call :read_user LOCALAPPDATA LOCALAPPDATA
if not defined HOMEDRIVE call :read_user HOMEDRIVE HOMEDRIVE
if not defined PROCESSOR_ARCHITECTURE call :read_system PROCESSOR_ARCHITECTURE PROCESSOR_ARCHITECTURE
if not defined HOMEPATH call :read_user HOMEPATH HOMEPATH
if not defined USERNAME call :read_user USERNAME USERNAME
if not defined DOTNET_CLI_HOME set "DOTNET_CLI_HOME=%USERPROFILE%"

set "PEMS_DOTNET=%PROGRAMFILES%\dotnet\dotnet.exe"
if not exist "%PEMS_DOTNET%" set "PEMS_DOTNET=dotnet.exe"

if defined PEMS_DOTNET_ENV_REPAIRED "%PEMS_DOTNET%" build-server shutdown >nul 2>nul
"%PEMS_DOTNET%" %*
exit /b %ERRORLEVEL%

:read_user
for /f "tokens=2,*" %%A in ('reg query "HKCU\Volatile Environment" /v "%~2" 2^>nul ^| findstr /i "REG_"') do set "%~1=%%B"
if defined %~1 set "PEMS_DOTNET_ENV_REPAIRED=1"
exit /b 0

:read_machine
for /f "tokens=2,*" %%A in ('reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion" /v "%~2" 2^>nul ^| findstr /i "REG_"') do set "%~1=%%B"
if defined %~1 set "PEMS_DOTNET_ENV_REPAIRED=1"
exit /b 0

:read_nt
for /f "tokens=2,*" %%A in ('reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion" /v "%~2" 2^>nul ^| findstr /i "REG_"') do set "%~1=%%B"
if defined %~1 set "PEMS_DOTNET_ENV_REPAIRED=1"
exit /b 0

:read_system
for /f "tokens=2,*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v "%~2" 2^>nul ^| findstr /i "REG_"') do set "%~1=%%B"
if defined %~1 set "PEMS_DOTNET_ENV_REPAIRED=1"
exit /b 0
