#!/usr/bin/env bash
set -euo pipefail

# Deploys the Headless Multi-Protocol Engine (200+ Traccar Protocols) on Custom Ports (+2000 offset: 7001 - 7350)
# - Zero Traccar UI exposed publicly (web bound strictly to 127.0.0.1:8082)
# - Every Traccar protocol port 5xxx is automatically remapped to your custom 7xxx port
# - All decoded GPS + CANBUS + Fuel + Cold-Chain + OBD-II + RFID data forwards directly to SFTMGPS backend

ENGINE_DIR="/opt/sftm-protocol-engine"
REPO_DIR="/root/fleet-management"
PORT_OFFSET=2000
BRIDGE_SECRET=$(grep -E '^JWT_SECRET=' "$REPO_DIR/apps/backend/.env" 2>/dev/null | head -n 1 | cut -d'=' -f2- | tr -d '"' | tr -d "'" || true)
if [ -z "$BRIDGE_SECRET" ]; then
  BRIDGE_SECRET="motwakilin-contabo-super-secret-jwt-key-change-in-prod"
fi

mkdir -p "$ENGINE_DIR/conf" "$ENGINE_DIR/logs" "$ENGINE_DIR/data"

echo "=== 1. Pulling official headless protocol engine image ==="
docker pull traccar/traccar:latest

echo "=== 2. Extracting all 200+ protocol definitions and shifting ports by +$PORT_OFFSET (5xxx -> 7xxx) ==="
docker run --rm --entrypoint cat traccar/traccar:latest /opt/traccar/conf/default.xml > "$ENGINE_DIR/default.xml"

python3 - "$ENGINE_DIR/default.xml" "$ENGINE_DIR/conf/traccar.xml" "$REPO_DIR/deploy/protocol-ports.json" "$PORT_OFFSET" "$BRIDGE_SECRET" << 'PYEOF'
import json, re, sys

default_xml_path, out_xml_path, out_json_path, offset_str, secret = sys.argv[1:6]
offset = int(offset_str)

raw = open(default_xml_path, "r", encoding="utf-8", errors="ignore").read()
entries = re.findall(r"<entry\s+key='([a-zA-Z0-9_]+)\.port'>(\d+)</entry>", raw)

remapped = []
xml_lines = [
    "<?xml version='1.0' encoding='UTF-8'?>",
    "<!DOCTYPE properties SYSTEM 'http://java.sun.com/dtd/properties.dtd'>",
    "<properties>",
    "    <entry key='config.default'>./conf/default.xml</entry>",
    "    <!-- Bind internal web only to localhost so no external Traccar UI is exposed -->",
    "    <entry key='web.address'>127.0.0.1</entry>",
    "    <entry key='web.port'>8082</entry>",
    "    <entry key='database.driver'>org.h2.Driver</entry>",
    "    <entry key='database.url'>jdbc:h2:./data/database</entry>",
    "    <entry key='database.user'>sa</entry>",
    "    <entry key='database.password'></entry>",
    "    <!-- Auto-register unknown IMEIs so every protocol forwards immediately to SFTMGPS -->",
    "    <entry key='database.registerUnknown'>true</entry>",
    "    <entry key='database.registerUnknown.defaultCategory'>default</entry>",
    "    <!-- Forward all decoded positions + multi-sensors in real-time JSON to SFTMGPS backend -->",
    "    <entry key='forward.enable'>true</entry>",
    "    <entry key='forward.json'>true</entry>",
    "    <entry key='forward.url'>http://127.0.0.1:3001/api/v1/telemetry/traccar-bridge</entry>",
    f"    <entry key='forward.header'>x-bridge-secret: {secret}</entry>",
    "    <!-- Custom SFTMGPS Protocol Ports (Original Traccar Port + 2000) -->",
]

seen = set()
for proto, orig_port_str in entries:
    if proto in ("web", "database", "mail", "sms"):
        continue
    orig_port = int(orig_port_str)
    if orig_port < 5000 or orig_port > 5999:
        continue
    if proto in seen:
        continue
    seen.add(proto)
    custom_port = orig_port + offset
    xml_lines.append(f"    <entry key='{proto}.port'>{custom_port}</entry>")
    remapped.append({
        "protocol": proto,
        "customPort": custom_port,
        "legacyPort": orig_port,
    })

xml_lines.append("</properties>\n")
open(out_xml_path, "w", encoding="utf-8").write("\n".join(xml_lines))

remapped.sort(key=lambda x: x["customPort"])
catalog = {
    "total": len(remapped),
    "portOffset": offset,
    "portRange": f"{remapped[0]['customPort']}-{remapped[-1]['customPort']}" if remapped else "",
    "serverIp": "212.56.41.133",
    "protocols": remapped,
}
open(out_json_path, "w", encoding="utf-8").write(json.dumps(catalog, indent=2))
print(f"Generated {len(remapped)} custom protocol ports ({catalog['portRange']})!")
PYEOF

echo "=== 3. Starting headless sftm-protocol-engine container ==="
docker rm -f sftm-protocol-engine >/dev/null 2>&1 || true
docker run -d \
  --name sftm-protocol-engine \
  --restart unless-stopped \
  --network host \
  -v "$ENGINE_DIR/conf/traccar.xml:/opt/traccar/conf/traccar.xml:ro" \
  -v "$ENGINE_DIR/logs:/opt/traccar/logs:rw" \
  -v "$ENGINE_DIR/data:/opt/traccar/data:rw" \
  traccar/traccar:latest

echo "=== 4. Opening custom protocol port range 7000:7350 in UFW (if active) ==="
if ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 7000:7350/tcp || true
  ufw allow 7000:7350/udp || true
fi

echo "=== 5. Waiting for engine startup ==="
sleep 6
docker ps --filter name=sftm-protocol-engine --format "table {{.Names}}\t{{.Status}}"
ss -tln | grep -E ':7[0-3][0-9]{2}' | wc -l | xargs -I{} echo "Active listening custom 7xxx TCP ports: {}"
