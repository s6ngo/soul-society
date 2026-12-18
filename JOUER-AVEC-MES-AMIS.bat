@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Telecharge la version LTS sur https://nodejs.org puis relance ce fichier.
  pause
  exit /b
)
where cloudflared >nul 2>nul
if not errorlevel 1 goto pret
echo Installation de cloudflared, l'outil gratuit qui cree le lien...
winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
echo.
echo Installation terminee. Ferme cette fenetre et relance ce fichier.
pause
exit /b
:pret
if not exist node_modules call npm install
start "Soul Society - ne pas fermer" cmd /k node server.js
timeout /t 3 >nul
echo.
echo Ouvre l'adresse en trycloudflare.com qui va s'afficher, cree la salle, puis envoie le lien d'invitation.
echo Laisse les deux fenetres ouvertes pendant la partie.
echo.
cloudflared tunnel --url http://localhost:3000
pause
