#!/bin/bash
# ============================================================
# init-ssl.sh — First-time SSL setup with Let's Encrypt
# ============================================================
# Usage: ./init-ssl.sh
# Run this ONCE after first deployment to get SSL certificates
# ============================================================

set -e

# ─── CONFIGURATION (CHANGE THESE) ───
DOMAIN="yourdomain.com"
EMAIL="your-email@example.com"
# ─────────────────────────────────────

echo "═══════════════════════════════════════"
echo "  SSL Setup for: ${DOMAIN}"
echo "═══════════════════════════════════════"

# Step 1: Create required directories
echo "📂 Creating certbot directories..."
mkdir -p certbot/www certbot/conf

# Step 2: Start only Nginx (without SSL first) for ACME challenge
echo "🔄 Creating temporary Nginx config (HTTP only)..."

# Backup the real config
cp nginx/conf.d/default.conf nginx/conf.d/default.conf.bak

# Write a temporary HTTP-only config
cat > nginx/conf.d/default.conf << 'TMPCONF'
server {
    listen 80;
    server_name _;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        proxy_pass http://frontend:80/;
    }
}
TMPCONF

# Step 3: Start containers without SSL
echo "🐳 Starting services (HTTP mode)..."
docker compose up -d nginx frontend backend

# Wait for Nginx to be ready
sleep 5

# Step 4: Request SSL certificate
echo "🔒 Requesting SSL certificate from Let's Encrypt..."
docker compose run --rm certbot certonly \
    --webroot \
    --webroot-path=/var/www/certbot \
    --email ${EMAIL} \
    --agree-tos \
    --no-eff-email \
    -d ${DOMAIN} \
    -d www.${DOMAIN}

# Step 5: Restore the full HTTPS config
echo "🔄 Restoring HTTPS Nginx config..."
mv nginx/conf.d/default.conf.bak nginx/conf.d/default.conf

# Step 6: Restart Nginx with SSL
echo "🔄 Restarting Nginx with SSL..."
docker compose restart nginx

echo ""
echo "═══════════════════════════════════════"
echo "  ✅ SSL Setup Complete!"
echo "  🌐 https://${DOMAIN} is now live"
echo "  🔄 Auto-renewal is handled by certbot container"
echo "═══════════════════════════════════════"
