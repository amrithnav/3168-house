@echo off
title 3168 House - Website, POS & Backend Server
cd /d "%~dp0"
echo Starting 3168 House Server at http://localhost:3168 ...
start "" http://localhost:3168
node server/index.js
pause
