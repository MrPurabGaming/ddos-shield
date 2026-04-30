#!/bin/bash

# DDoS Shield Start Script

set -e

echo "Starting DDoS Shield..."

# Check if node_modules exist, install if not
if [ ! -d "backend/node_modules" ]; then
    echo "Installing backend dependencies..."
    cd backend && npm install && cd ..
fi

if [ ! -d "frontend/node_modules" ]; then
    echo "Installing frontend dependencies..."
    cd frontend && npm install && cd ..
fi

# Create data directory if not exists
mkdir -p backend/data

# Start backend
echo "Starting backend on port 3000..."
cd backend
PORT=3000 nohup node src/realtime/server.js > ../logs/backend.log 2>&1 &
cd ..

# Wait for backend to start
echo "Waiting for backend to start..."
sleep 3

# Check if backend is running
if curl -s http://localhost:3000/api/health > /dev/null 2>&1; then
    echo "Backend started successfully!"
else
    echo "Warning: Backend may not have started correctly. Check logs/backend.log"
fi

# Start frontend
echo "Starting frontend on port 5173..."
cd frontend
npm run dev -- --host > ../logs/frontend.log 2>&1 &
cd ..

echo ""
echo "DDoS Shield is starting up!"
echo "- Backend: http://localhost:3000"
echo "- Frontend: http://localhost:5173"
echo "- API Health: http://localhost:3000/api/health"
echo ""
echo "Logs:"
echo "- Backend: logs/backend.log"
echo "- Frontend: logs/frontend.log"
echo ""
echo "Default login: admin / admin123"
