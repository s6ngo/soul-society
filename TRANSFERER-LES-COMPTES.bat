@echo off
cd /d "%~dp0"
title Transferer les comptes
if not exist node_modules call npm install
node transferer.js
pause
