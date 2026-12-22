@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
"%CSC%" /nologo /target:winexe /optimize+ /out:RebornBridge.template.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Xml.dll /reference:System.Security.dll /reference:System.Web.Extensions.dll ../windows/Core.cs ../windows/Program.cs ../windows/LaunchStatusForm.cs ../windows/AssemblyInfo.cs TrustedSite.cs
exit /b %errorlevel%
