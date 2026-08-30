#!/usr/bin/env python3
"""Start AlphaPulse backend FastAPI server."""
import subprocess
import sys
import os

PYTHON = r"F:\Python\python.exe"
API_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "stock-ai", "api")

print("=" * 50)
print("  AlphaPulse Backend Starting...")
print("=" * 50)
print(f"  Python: {PYTHON}")
print(f"  API dir: {API_DIR}")
print(f"  Server: http://127.0.0.1:8000")
print("=" * 50)

subprocess.run(
    [PYTHON, "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"],
    cwd=API_DIR,
    check=True,
)
