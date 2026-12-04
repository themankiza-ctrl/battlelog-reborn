@echo off
setlocal
cd /d "%~dp0"
set "REBORN_CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%REBORN_CSC%" set "REBORN_CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%REBORN_CSC%" (
 echo Install Microsoft .NET Framework 4.8 Developer Pack to build from source.
 pause
 exit /b 1
)
"%REBORN_CSC%" /nologo /target:winexe /out:RebornLauncher.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Xml.dll /reference:System.Security.dll /reference:System.Web.Extensions.dll Core.cs Program.cs TrustedSite.cs LaunchStatusForm.cs AssemblyInfo.cs
if errorlevel 1 exit /b 1
echo Build completed: RebornLauncher.exe
pause
exit /b 0
