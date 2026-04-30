#!/bin/bash

# DDoS Shield - VPS Auto-Setup Script
# Run this on a fresh VPS: bash <(curl -sL https://raw.githubusercontent.com/MrPurabGaming/ddos-shield/main/vps-setup.sh)

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}DDoS Shield - VPS Setup${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo -e "${RED}Please run as root (use sudo)${NC}"
    exit 1
fi

# Detect OS
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$ID
else
    echo -e "${RED}Cannot detect OS${NC}"
    exit 1
fi

echo -e "${YELLOW}Detected OS: $PRETTY_NAME${NC}"
echo ""

# Update system
echo -e "${GREEN}[1/8] Updating system...${NC}"
if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
    apt update -y && apt upgrade -y
elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ] || [ "$OS" = "fedora" ]; then
    yum update -y
else
    echo -e "${YELLOW}Unknown OS, skipping system update${NC}"
fi

# Install dependencies
echo -e "${GREEN}[2/8] Installing dependencies...${NC}"
if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
    apt install -y curl git iptables ipset build-essential
elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ]; then
    yum install -y curl git iptables ipset gcc gcc-c++ make
fi

# Install Node.js 18
echo -e "${GREEN}[3/8] Installing Node.js 18...${NC}"
if ! command -v node &> /dev/null || [[ $(node -v 2>/dev/null | cut -d. -f1 | tr -d v) -lt 18 ]]; then
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
        apt install -y nodejs
    elif [ "$OS" = "centos" ] || [ "$OS" = "rhel" ]; then
        yum install -y nodejs
    fi
else
    echo "Node.js already installed: $(node -v)"
fi

# Install PM2
echo -e "${GREEN}[4/8] Installing PM2...${NC}"
npm install -g pm2

# Clone repository
echo -e "${GREEN}[5/8] Cloning DDoS Shield...${NC}"
if [ -d "ddos-shield" ]; then
    echo "Directory exists, pulling updates..."
    cd ddos-shield && git pull && cd ..
else
    git clone https://github.com/MrPurabGaming/ddos-shield.git
fi

cd ddos-shield

# Install backend dependencies
echo -e "${GREEN}[6/8] Installing backend dependencies...${NC}"
cd backend
npm install
cd .

# Install frontend dependencies and build
echo -e "${GREEN}[7/8] Installing frontend and building...${NC}"
cd frontend
npm install
npm run build
cd .

# Setup environment
echo -e "${GREEN}[8/8] Setting up environment...${NC}"
cd backend
if [ ! -f ".env" ]; then
    cp .env.example .env
    # Generate random JWT secret
    JWT_SECRET=$(openssl rand -hex 32)
    sed -i "s/your-super-secret-jwt-key-change-this/$JWT_SECRET/" .env
fi
cd .

# Setup iptables
echo -e "${GREEN}Setting up firewall rules...${NC}"
iptables -N DDOS_SHIELD 2>/dev/null || true
ipset create ddos_blacklist hash:ip 2>/dev/null || true
iptables -I INPUT 1 -m set --match-set ddos_blacklist src -j DROP 2>/dev/null || true

# Save iptables (Ubuntu/Debian)
if [ "$OS" = "ubuntu" ] || [ "$OS" = "debian" ]; then
    apt install -y iptables-persistent 2>/dev/null || true
    netfilter-persistent save 2>/dev/null || true
fi

# Start with PM2
echo -e "${GREEN}Starting services with PM2...${NC}"
pm2 start backend/src/realtime/server.js --name ddos-shield-backend -- --port 3000
pm2 serve frontend/dist 5173 --name ddos-shield-frontend --spa
pm2 save

# Setup PM2 startup
echo -e "${GREEN}Setting up auto-start...${NC}"
pm2 startup | tail -1 | bash

# Get server IP
SERVER_IP=$(curl -s ifconfig.me || curl -s icanhazip.com || echo "your-server-ip")

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Installation Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "Dashboard URL: ${YELLOW}http://$SERVER_IP:5173${NC}"
echo -e "Default Login: ${YELLOW}admin / admin123${NC}"
echo ""
echo -e "${YELLOW}IMPORTANT: Change the default password immediately!${NC}"
echo ""
echo "Useful commands:"
echo "  pm2 status                    - Check status"
echo "  pm2 logs ddos-shield-backend  - View backend logs"
echo "  pm2 restart all               - Restart services"
echo ""
echo -e "${GREEN}Happy protecting!${NC}"
