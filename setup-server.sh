#!/bin/bash
# ============================================================
# setup-server.sh — Run this on a FRESH EC2 Ubuntu instance
# ============================================================
# This installs Docker, Docker Compose, and configures the server
# Usage: curl -sSL <this-script-url> | bash
# Or: scp this file to the server and run: chmod +x setup-server.sh && ./setup-server.sh
# ============================================================

set -e

echo "═══════════════════════════════════════════════"
echo "  🚀 Agentic AI — EC2 Server Setup"
echo "═══════════════════════════════════════════════"

# Update system
echo "📦 Updating system packages..."
sudo apt-get update -y
sudo apt-get upgrade -y

# Install Docker
echo "🐳 Installing Docker..."
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    sudo usermod -aG docker $USER
    rm get-docker.sh
    echo "✅ Docker installed"
else
    echo "✅ Docker already installed"
fi

# Install Docker Compose (v2 plugin)
echo "🐳 Installing Docker Compose..."
if ! docker compose version &> /dev/null; then
    sudo apt-get install -y docker-compose-plugin
    echo "✅ Docker Compose installed"
else
    echo "✅ Docker Compose already installed"
fi

# Install Git
echo "📦 Installing Git..."
sudo apt-get install -y git curl

# Install sshpass (for Jenkins SSH deployments)
echo "📦 Installing sshpass..."
sudo apt-get install -y sshpass

# Enable password authentication for SSH (needed since no .pem)
echo "🔑 Configuring SSH for password authentication..."
sudo sed -i 's/^#*PasswordAuthentication.*/PasswordAuthentication yes/' /etc/ssh/sshd_config
sudo sed -i 's/^#*ChallengeResponseAuthentication.*/ChallengeResponseAuthentication yes/' /etc/ssh/sshd_config
sudo systemctl restart sshd

# Configure firewall
echo "🔥 Configuring firewall..."
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw allow 8000/tcp  # Backend API (direct, for testing)
sudo ufw --force enable

# Create application directory
echo "📂 Creating application directory..."
sudo mkdir -p /opt/agentic-ai
sudo chown -R $USER:$USER /opt/agentic-ai

# System optimization for Docker
echo "⚙️ Optimizing system for Docker..."
# Increase file descriptors
echo "* soft nofile 65535" | sudo tee -a /etc/security/limits.conf
echo "* hard nofile 65535" | sudo tee -a /etc/security/limits.conf

# Docker log rotation
sudo mkdir -p /etc/docker
sudo tee /etc/docker/daemon.json > /dev/null <<EOF
{
    "log-driver": "json-file",
    "log-opts": {
        "max-size": "10m",
        "max-file": "3"
    }
}
EOF
sudo systemctl restart docker

echo ""
echo "═══════════════════════════════════════════════"
echo "  ✅ Server Setup Complete!"
echo "═══════════════════════════════════════════════"
echo ""
echo "  Next steps:"
echo "  1. Log out and log back in (for Docker group)"
echo "  2. Clone your repo to /opt/agentic-ai"
echo "  3. Add your .env file"
echo "  4. Run: docker compose up -d"
echo ""
echo "  Or configure Jenkins for automated deployments!"
echo "═══════════════════════════════════════════════"
