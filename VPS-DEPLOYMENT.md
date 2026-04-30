# DDoS Shield - VPS Deployment Guide

## Overview
This guide covers deploying DDoS Shield on a VPS (Virtual Private Server) environment.

## VPS Requirements

- **OS**: Ubuntu 20.04+ / Debian 10+ / CentOS 7+
- **RAM**: Minimum 1GB (2GB+ recommended)
- **CPU**: 1+ cores
- **Storage**: 10GB+ free space
- **Network**: Root access or sudo privileges

## Quick VPS Setup

### 1. Initial VPS Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install dependencies
sudo apt install -y git iptables ipset curl

# Verify installations
node --version  # Should be 18+
npm --version
```

### 2. Clone and Install

```bash
# Clone repository
git clone https://github.com/MrPurabGaming/ddos-shield.git
cd ddos-shield

# Install backend dependencies
cd backend && npm install && cd ..

# Install frontend dependencies
cd frontend && npm install && cd .

# Build frontend for production
cd frontend && npm run build && cd .
```

### 3. Configure Environment

```bash
# Backend configuration
cd backend
cp .env.example .env
nano .env  # Edit with your settings
```

Edit `.env`:
```
PORT=3000
NODE_ENV=production
JWT_SECRET=your-super-secret-jwt-key-change-this
MONGO_URI=mongodb://localhost:27017/ddos-shield
REDIS_HOST=localhost
REDIS_PORT=6379
CORS_ORIGIN=http://your-vps-ip:5173
```

### 4. Setup MongoDB (Optional - uses SQLite by default)

```bash
# Install MongoDB
sudo apt install -y mongodb

# Or use MongoDB Atlas (cloud) - recommended for VPS
# Set MONGO_URI in .env to your Atlas connection string
```

### 5. Setup Firewall Rules

```bash
# Initialize iptables for DDoS Shield
sudo iptables -N DDOS_SHIELD 2>/dev/null || true
sudo ipset create ddos_blacklist hash:ip 2>/dev/null || true

# Make persistent (Ubuntu/Debian)
sudo apt install -y iptables-persistent
sudo netfilter-persistent save
```

### 6. Run with PM2 (Recommended for VPS)

```bash
# Install PM2 globally
sudo npm install -g pm2

# Start backend
cd backend
pm2 start src/realtime/server.js --name ddos-shield-backend

# Serve frontend (using serve or nginx)
cd ../frontend
pm2 serve dist 5173 --name ddos-shield-frontend --spa

# Save PM2 config
pm2 save

# Auto-start on boot
pm2 startup
# Run the command PM2 gives you with sudo
```

### 7. Using Nginx as Reverse Proxy (Optional but Recommended)

```bash
sudo apt install -y nginx
```

Create `/etc/nginx/sites-available/ddos-shield`:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:5173;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /socket.io {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/ddos-shield /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## VPS-Specific Features

### Resource Monitoring
Access the VPS Monitor page at `/vps-monitor` to view:
- CPU load average
- Memory usage
- Disk usage
- Network traffic (RX/TX)
- Active connections per IP
- System uptime

### Auto-Scaling Protection
Configure in Settings:
- Max requests per minute based on VPS resources
- Block duration optimized for VPS
- Threat thresholds adjusted for smaller scale

### Network Interface Detection
The system auto-detects your VPS network interface. Monitor traffic via:
```bash
# Check active connections
ss -tan | grep -v LISTEN | wc -l

# Monitor network traffic
cat /proc/net/dev
```

## Security for VPS

### 1. Change Default Credentials
```bash
# Login to the dashboard
# Go to Settings -> Change Password
```

### 2. Restrict API Access
In `.env`:
```
CORS_ORIGIN=https://your-domain.com
```

### 3. Enable Firewall
```bash
# UFW (Ubuntu)
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable
```

### 4. Regular Updates
```bash
# Create update script
cat > /root/update-ddos-shield.sh << 'EOF'
cd /root/PROJECT
git pull origin main
cd backend && npm install && cd ..
cd frontend && npm install && npm run build && cd ..
pm2 restart all
EOF

chmod +x /root/update-ddos-shield.sh

# Add to cron for weekly updates
# crontab -e
# 0 3 * * 0 /root/update-ddos-shield.sh
```

## Troubleshooting VPS Issues

### Backend won't start
```bash
# Check logs
pm2 logs ddos-shield-backend

# Check if port is in use
sudo lsof -i :3000
```

### Firewall not working
```bash
# Check if running as root/sudo
sudo node backend/src/realtime/server.js

# Check iptables
sudo iptables -L DDOS_SHIELD -n
sudo ipset list ddos_blacklist
```

### High resource usage
- Reduce detection interval in settings
- Lower max connections per IP
- Enable auto-blocking with shorter durations

## Performance Tuning for VPS

Edit `config/settings.json`:
```json
{
  "general": {
    "maxRequestsPerMinute": 500,
    "blockDuration": 1800
  },
  "security": {
    "enableFirewall": true,
    "maxFailedAttempts": 3
  }
}
```

## Support
- GitHub Issues: https://github.com/MrPurabGaming/ddos-shield/issues
- Documentation: See README.md

## License
MIT
