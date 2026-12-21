@echo off
setlocal EnableExtensions
title Upload Dashboard LnD ke Google Apps Script

cd /d "%~dp0"

echo ======================================================================
echo   UPLOAD DASHBOARD LnD - PANI GOLD PROJECT KE GOOGLE APPS SCRIPT
echo ======================================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js belum terpasang atau tidak ditemukan di PATH.
  echo         Silakan install Node.js terlebih dahulu dari https://nodejs.org
  echo.
  pause
  exit /b 1
)

where npx >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npx tidak ditemukan di PATH. Pastikan npm/Node.js terpasang benar.
  echo.
  pause
  exit /b 1
)

echo [1/3] Membangun paket Apps Script ke folder dist-gas\ ...
node build-gas.js
if errorlevel 1 (
  echo.
  echo [ERROR] Proses build-gas.js gagal. Upload dibatalkan.
  echo.
  pause
  exit /b 1
)
set "SCRIPT_ID="
for /f "usebackq delims=" %%I in (`node -p "require('./dist-gas/.clasp.json').scriptId"`) do set "SCRIPT_ID=%%I"
if "%SCRIPT_ID%"=="" (
  echo [ERROR] Tidak dapat membaca scriptId dari dist-gas\.clasp.json.
  pause
  exit /b 1
)
echo   Script ID (dari build-gas.js / .clasp.json): %SCRIPT_ID%
echo.

if not exist "%USERPROFILE%\.clasprc.json" (
  echo [2/3] Belum login clasp. Membuka browser untuk login akun Google ...
  echo       Pastikan Google Apps Script API sudah ON di:
  echo       https://script.google.com/home/usersettings
  echo.
  call npx --yes @google/clasp login
  if errorlevel 1 (
    echo.
    echo [ERROR] Login clasp gagal atau dibatalkan.
    echo.
    pause
    exit /b 1
  )
) else (
  echo [2/3] Sesi login clasp terdeteksi ^(%USERPROFILE%\.clasprc.json^).
)
echo.

:DO_PUSH
echo [3/3] Mengunggah seluruh file di dist-gas\ ke Google Apps Script ...
echo       Catatan: "push --force" akan menimpa edit manual di editor Apps Script.
set "USE_FORCE=N"
set /p "USE_FORCE=Gunakan --force untuk menimpa file remote? (Y/N, default N): "
pushd "%~dp0dist-gas"
if /i "%USE_FORCE%"=="Y" (
  call npx --yes @google/clasp push --force
) else (
  call npx --yes @google/clasp push
)
set "PUSH_ERR=%ERRORLEVEL%"
popd

if not "%PUSH_ERR%"=="0" (
  echo.
  echo [ERROR] Upload gagal ^(kode %PUSH_ERR%^).
  echo         Kemungkinan penyebab:
  echo         1. Google Apps Script API belum aktif: https://script.google.com/home/usersettings
  echo         2. Sesi login Google kedaluwarsa atau akun berbeda.
  echo         3. Koneksi internet terputus.
  echo.
  set /p "RETRY=Ingin login ulang clasp lalu coba push lagi? (Y/N): "
  if /i "%RETRY%"=="Y" (
    echo.
    call npx --yes @google/clasp login
    if not errorlevel 1 goto :DO_PUSH
  )
  echo.
  pause
  exit /b %PUSH_ERR%
)

echo.
echo ======================================================================
echo   UPLOAD BERHASIL!
echo   Langkah terakhir di browser:
echo   Terapkan ^> Kelola penerapan ^> ikon pensil ^> Versi baru ^> Terapkan
echo ======================================================================
echo.
set /p "OPEN_ED=Buka editor Apps Script di browser sekarang? (Y/N): "
if /i "%OPEN_ED%"=="Y" (
  start "" "https://script.google.com/u/0/home/projects/%SCRIPT_ID%/edit"
)

echo.
pause
endlocal
