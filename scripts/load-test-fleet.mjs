#!/usr/bin/env node
/**
 * SFTMGPS Production Load Test & WebSocket Verification Suite (500 - 1,000 Vehicles)
 *
 * Usage:
 *   node scripts/load-test-fleet.mjs \
 *     --url=https://212.56.41.133.sslip.io \
 *     --email=medoraelis93@gmail.com \
 *     --password=YOUR_PASSWORD \
 *     --clients=50 \
 *     --requests=300 \
 *     --tcp-host=127.0.0.1 \
 *     --tcp-port=5013 \
 *     --tcp-vehicles=500
 */

import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, ...v] = a.slice(2).split('=');
      return [k, v.join('=') || 'true'];
    }),
);

const BASE_URL = (args.url || 'https://212.56.41.133.sslip.io').replace(/\/$/, '');
const EMAIL = args.email || '';
const PASSWORD = args.password || '';
const CONCURRENCY = Math.max(1, Number(args.clients || 40));
const TOTAL_REQUESTS = Math.max(10, Number(args.requests || 200));
const TCP_HOST = args['tcp-host'] || '';
const TCP_PORT = Number(args['tcp-port'] || 5013);
const TCP_VEHICLES = Number(args['tcp-vehicles'] || 0);

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function login() {
  if (!EMAIL || !PASSWORD) {
    console.log('⚠️  No --email/--password supplied; skipping authenticated API & WebSocket tests.');
    return null;
  }
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) {
    throw new Error(`Login failed with HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token || data.accessToken || data.token || null;
}

/**
 * 1. Verify raw WebSocket Upgrade through Nginx (/socket.io/?EIO=4&transport=websocket)
 */
async function verifyWebSocketUpgrade(token) {
  console.log('\n─── [1/3] WebSocket Upgrade Check (/socket.io/) ───');
  const parsed = new URL(BASE_URL);
  const isHttps = parsed.protocol === 'https:';
  const transport = isHttps ? https : http;
  const key = crypto.randomBytes(16).toString('base64');

  return new Promise((resolve) => {
    const start = performance.now();
    const req = transport.request({
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: `/socket.io/?EIO=4&transport=websocket${token ? `&token=${encodeURIComponent(token)}` : ''}`,
      method: 'GET',
      headers: {
        Upgrade: 'websocket',
        Connection: 'Upgrade',
        'Sec-WebSocket-Key': key,
        'Sec-WebSocket-Version': '13',
        Host: parsed.host,
      },
      timeout: 8000,
    });

    req.on('upgrade', (res, socket) => {
      const ms = Math.round(performance.now() - start);
      console.log(`✅ PASS: HTTP ${res.statusCode} Switching Protocols in ${ms}ms (Nginx WebSocket proxy is ACTIVE!)`);
      socket.destroy();
      resolve(true);
    });

    req.on('response', (res) => {
      console.log(
        `❌ FAIL: Nginx returned HTTP ${res.statusCode} instead of 101 Switching Protocols. Apply deploy/nginx-sftmgps-websocket.conf!`,
      );
      res.resume();
      resolve(false);
    });

    req.on('error', (err) => {
      console.log(`❌ FAIL: WebSocket upgrade error: ${err.message}`);
      resolve(false);
    });

    req.end();
  });
}

/**
 * 2. REST API Concurrency Load Test (/api/v1/telemetry/latest + /api/v1/fleet-tools/system-health)
 */
async function runApiLoadTest(token) {
  console.log(`\n─── [2/3] API Stress Test (${CONCURRENCY} concurrent users, ${TOTAL_REQUESTS} requests) ───`);
  if (!token) {
    console.log('Skipped (missing JWT token).');
    return;
  }

  const latencies = [];
  let okCount = 0;
  let errCount = 0;
  let launched = 0;
  const startedAt = performance.now();

  const worker = async () => {
    while (launched < TOTAL_REQUESTS) {
      launched++;
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}/api/v1/telemetry/latest`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.ok) okCount++;
        else errCount++;
      } catch {
        errCount++;
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const totalSec = (performance.now() - startedAt) / 1000;
  latencies.sort((a, b) => a - b);

  console.log(`Completed: ${okCount} OK / ${errCount} Errors in ${totalSec.toFixed(2)}s (${(okCount / totalSec).toFixed(1)} req/s)`);
  console.log(
    `Latency:   p50=${percentile(latencies, 50).toFixed(0)}ms | p95=${percentile(latencies, 95).toFixed(0)}ms | p99=${percentile(latencies, 99).toFixed(0)}ms | max=${(latencies[latencies.length - 1] || 0).toFixed(0)}ms`,
  );

  // Pull live server health snapshot
  try {
    const hRes = await fetch(`${BASE_URL}/api/v1/fleet-tools/system-health`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (hRes.ok) {
      const h = await hRes.json();
      console.log(
        `Server:    CPU=${h.cpu?.usagePct ?? h.cpuPercent ?? '?'}% | RAM=${h.memory?.usedPct ?? h.ramPercent ?? '?'}% | Disk=${h.disk?.usedPct ?? '?'}%`,
      );
    }
  } catch {}
}

/**
 * 3. Optional 500 - 1,000 Concurrent TCP GPS Tracker Connection Test (H02 / GT06 socket pressure)
 */
async function runTcpFleetTest() {
  if (!TCP_HOST || TCP_VEHICLES <= 0) {
    console.log('\n─── [3/3] TCP 500-1000 Vehicles Test (Skipped — pass --tcp-host=127.0.0.1 --tcp-vehicles=500 to run) ───');
    return;
  }
  console.log(`\n─── [3/3] TCP Fleet Stress Test (${TCP_VEHICLES} concurrent trackers -> ${TCP_HOST}:${TCP_PORT}) ───`);
  let connected = 0;
  let failed = 0;
  const sockets = [];
  const startedAt = performance.now();

  await Promise.all(
    Array.from({ length: TCP_VEHICLES }, (_, idx) => {
      return new Promise((resolve) => {
        const sock = net.createConnection({ host: TCP_HOST, port: TCP_PORT, timeout: 6000 }, () => {
          connected++;
          const imei = String(860000000000000 + idx);
          // Send a valid lightweight H02-style telemetry frame
          const frame = `*HQ,${imei},V1,120000,A,3334.3800,N,00735.3880,W,25.00,120,291226,FFFFFBFF#\r\n`;
          sock.write(frame);
          sockets.push(sock);
          resolve();
        });
        sock.on('error', () => {
          failed++;
          resolve();
        });
        sock.on('timeout', () => {
          failed++;
          sock.destroy();
          resolve();
        });
      });
    }),
  );

  const elapsed = ((performance.now() - startedAt) / 1000).toFixed(2);
  console.log(`TCP Result: ${connected}/${TCP_VEHICLES} trackers connected & transmitted in ${elapsed}s (${failed} failed)`);
  sockets.forEach((s) => s.destroy());
}

(async () => {
  console.log(`=== SFTMGPS Load & WebSocket Verification (${BASE_URL}) ===`);
  const token = await login();
  await verifyWebSocketUpgrade(token);
  await runApiLoadTest(token);
  await runTcpFleetTest();
  console.log('\nDone.');
})().catch((err) => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
