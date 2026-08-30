#!/usr/bin/env bash
# AlphaPulse - One-click start script
# Run: bash start_all.sh

echo "============================================"
echo "  AlphaPulse - Starting All Services"
echo "============================================"
echo ""

# 1. Install jszip (missing dependency)
echo "[Step 1] Installing missing jszip dependency..."
cd "$(dirname "$0")/alphapulse"
npm install jszip @types/jszip --save 2>&1

# 2. Start frontend dev server in background
echo ""
echo "[Step 2] Starting Vite dev server..."
npm run dev &
FRONTEND_PID=$!

echo ""
echo "============================================"
echo "  Frontend: http://localhost:5173/"
echo "  PID: $FRONTEND_PID"
echo "============================================"
echo ""
echo "To start the backend, run in another terminal:"
echo "  F:\\Python\\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
echo ""
echo "Press Ctrl+C to stop the frontend."
wait $FRONTEND_PID
