#!/usr/bin/env python3
"""
Test script to verify backend connectivity from mobile app
"""

import requests
import socket

def get_local_ip():
    """Get the local IP address"""
    try:
        # Create a socket to get local IP
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except:
        return "127.0.0.1"

if __name__ == "__main__":
    local_ip = get_local_ip()
    port = 8001
    
    print(f"Local IP: {local_ip}")
    print(f"Backend running on: http://{local_ip}:{port}")
    print(f"Mobile should connect to: http://{local_ip}:{port}")
    
    # Test health endpoint
    try:
        response = requests.get(f"http://localhost:{port}/health", timeout=5)
        print(f"✅ Backend health check: {response.status_code} - {response.json()}")
    except Exception as e:
        print(f"❌ Backend health check failed: {e}")
