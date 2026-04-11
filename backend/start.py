#!/usr/bin/env python3
"""
Startup script for MeetMind FastAPI server.
Uses configured port from environment settings.
"""

import uvicorn
from app.config import get_settings

if __name__ == "__main__":
    settings = get_settings()
    
    print(f"Starting MeetMind API server on port {settings.port}")
    print(f"Health check: http://localhost:{settings.port}/health")
    
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=settings.port,
        reload=True,
        log_level="info"
    )
