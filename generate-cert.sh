#!/usr/bin/env bash
# Generates a self-signed TLS certificate so server.js can serve HTTPS locally.
# You need this to test camera/mic on a phone over your LAN — browsers only
# treat plain HTTP as a secure context on localhost itself, not on a LAN IP.
#
# Requires openssl (already on macOS/Linux; on Windows use WSL or Git Bash).

set -e

openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout key.pem -out cert.pem -days 365 \
  -subj "/CN=localhost"

echo ""
echo "Created cert.pem and key.pem in this folder."
echo "Restart the server: node server.js"
echo "Then, from your phone (same Wi-Fi), visit: https://<your-computer's-LAN-IP>:8000"
echo "Your phone's browser will warn about the self-signed cert — tap Advanced -> Proceed anyway."
