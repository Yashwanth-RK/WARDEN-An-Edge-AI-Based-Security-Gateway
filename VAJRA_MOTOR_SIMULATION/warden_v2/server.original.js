
// ============================================================
// WARDEN Dashboard Server - Hardware Integration Build
//
// CURRENT HARDWARE SETUP:
// Laptop 1:
//   ESP32 Sender   -> USB Serial
//   ESP32 Receiver -> USB Serial
//
// Laptop 2:
//   ESP32 Intruder -> Separate dashboard
//
// Standalone:
//   Arduino Uno + DRV8825 + NEMA-17
//   No COM port required
//
// WINDOWS CMD:
// set SENDER_PORT=COM5 && set RECEIVER_PORT=COM9 && set MOTOR_PORT= && set INTRUDER_PORT= && node server.js
//
// DEMO MODE:
// node server.js
// ============================================================

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { SerialPort, ReadlineParser } = require('serialport');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 3000);
const BAUD_RATE = 115200;

const clients = new Set();
const serial = Object.create(null);

const lineState = {
    sender: {},
    receiver: { authenticated: false }
};

const cfg = {
    sender: (process.env.SENDER_PORT || '').trim(),
    receiver: (process.env.RECEIVER_PORT || '').trim(),
    motor: (process.env.MOTOR_PORT || '').trim(),
    intruder: (process.env.INTRUDER_PORT || '').trim()
};

// Demo runs only when no hardware serial port is configured.
const DEMO = !Object.values(cfg).some(Boolean);

// ============================================================
// SERVER-SENT EVENTS
// ============================================================

function emit(event) {
    const packet = `data:${JSON.stringify(event)}\n\n`;

    for (const client of clients) {
        if (!client.destroyed && client.writable) {
            try {
                client.write(packet);
            } catch (_) {
                // Client disconnected
            }
        }
    }
}

function valueAfterColon(line) {
    const i = line.indexOf(':');
    return i >= 0 ? line.slice(i + 1).trim() : '';
}

function numberAfterColon(line) {
    const n = Number.parseFloat(valueAfterColon(line));
    return Number.isFinite(n) ? n : null;
}

// ============================================================
// SENDER PARSER
// ============================================================

function parseSender(line) {

    if (line.startsWith('Packet #:')) {
        lineState.sender.n =
            Number.parseInt(valueAfterColon(line), 10);
    }

    else if (line.startsWith('Temperature:')) {
        lineState.sender.temp = numberAfterColon(line);
    }

    else if (line.startsWith('Humidity:')) {
        lineState.sender.hum = numberAfterColon(line);
    }

    else if (line.startsWith('Vibration ADC:')) {

        emit({
            t: 'sender',
            n: lineState.sender.n ?? null,
            temp: lineState.sender.temp,
            hum: lineState.sender.hum,
            vib: numberAfterColon(line),
            source: 'hardware'
        });
    }

    else if (line.startsWith('[HALT]')) {
        emit({ t: 'halt', v: true, source: 'sender' });
    }

    else if (line.startsWith('[RESUME]')) {
        emit({ t: 'halt', v: false, source: 'sender' });
    }

    else if (line.startsWith('[ERROR]')) {
        emit({ t: 'log', src: 'SND', line });
    }
}

// ============================================================
// RECEIVER / IDS PARSER
// ============================================================

function parseReceiver(line) {

    if (line.startsWith('[PACKET RECEIVED]')) {

        lineState.receiver = {
            authenticated: false
        };

        emit({ t: 'rxraw' });
    }

    else if (line.includes('[AUTH OK]')) {
        lineState.receiver.authenticated = true;
    }

    else if (
        line.includes('[AUTH FAIL]') ||
        line.includes('[AUTH FAILED]')
    ) {

        lineState.receiver.authenticated = false;

        emit({
            t: 'log',
            src: 'IDS',
            line
        });
    }

    else if (line.startsWith('Source:')) {
        lineState.receiver.src = valueAfterColon(line);
    }

    else if (line.startsWith('Counter:')) {
        lineState.receiver.n =
            Number.parseInt(valueAfterColon(line), 10);
    }

    else if (line.startsWith('Temperature:')) {
        lineState.receiver.temp = numberAfterColon(line);
    }

    else if (line.startsWith('Humidity:')) {
        lineState.receiver.hum = numberAfterColon(line);
    }

    else if (line.startsWith('Vibration ADC:')) {

        emit({
            t: 'rx',
            src: lineState.receiver.src || 'UNKNOWN',
            n: lineState.receiver.n ?? null,
            temp: lineState.receiver.temp,
            hum: lineState.receiver.hum,
            vib: numberAfterColon(line),
            authenticated: lineState.receiver.authenticated,
            source: 'hardware'
        });
    }

    else if (line.startsWith('Reason:')) {
        lineState.receiver.reason = valueAfterColon(line);
    }

    else if (line.startsWith('Alert count:')) {

        emit({
            t: 'alert',
            n: Number.parseInt(valueAfterColon(line), 10),
            reason: lineState.receiver.reason || 'IDS alert'
        });
    }

    else if (line.includes('IDS CUTOFF ACTIVATED')) {
        emit({ t: 'cutoff' });
    }

    else if (line.includes('RESUME COMMAND SENT')) {
        emit({ t: 'resume' });
    }

    else if (line.startsWith('[ACCEPTED]')) {

        emit({
            t: 'log',
            src: 'IDS',
            line
        });
    }

    else if (
        line.startsWith('[CRITICAL]') ||
        line.startsWith('[CONTROL]')
    ) {

        emit({
            t: 'log',
            src: 'RX',
            line
        });
    }
}

// ============================================================
// OPTIONAL MOTOR PARSER
// ============================================================

function parseMotor(line) {

    if (line.includes('[MOTOR] Direction toggled')) {
        emit({ t: 'log', src: 'MOTOR', line });
    }

    else if (
        line.startsWith('[HALT]') ||
        line.startsWith('[RESUME]')
    ) {
        emit({ t: 'log', src: 'MOTOR', line });
    }

    else if (line.includes('MOTOR CONTROLLER READY')) {
        emit({ t: 'log', src: 'MOTOR', line });
    }
}

// ============================================================
// OPTIONAL INTRUDER PARSER
// ============================================================

function parseIntruder(line) {

    if (line.startsWith('[')) {
        emit({
            t: 'log',
            src: 'INT',
            line
        });
    }
}

const parsers = {
    sender: parseSender,
    receiver: parseReceiver,
    motor: parseMotor,
    intruder: parseIntruder
};

// ============================================================
// SERIAL PORT INITIALIZATION
// ============================================================

function openSerial(role, devicePath) {

    // IMPORTANT:
    // Skip empty ports instead of attempting to open them.

    if (!devicePath || !devicePath.trim()) {

        console.log(
            `[${role}] Skipping - no COM port configured`
        );

        return;
    }

    console.log(
        `[${role}] Opening ${devicePath}`
    );

    const port = new SerialPort({
        path: devicePath,
        baudRate: BAUD_RATE,
        autoOpen: false
    });

    const parser = port.pipe(
        new ReadlineParser({
            delimiter: '\n'
        })
    );

    parser.on('data', (rawLine) => {

        const line = String(rawLine)
            .replace(/\r$/, '')
            .trim();

        if (!line) return;

        try {
            parsers[role](line);
        }

        catch (error) {

            console.error(
                `[${role}] Parser error:`,
                error.message,
                '| line:',
                line
            );
        }
    });

    port.on('open', () => {

        console.log(
            `[${role}] Connected on ${devicePath}`
        );
    });

    port.on('close', () => {

        console.log(
            `[${role}] Serial connection closed (${devicePath})`
        );
    });

    port.on('error', (error) => {

        console.error(
            `[${role}] Serial error: ${error.message}`
        );

        emit({
            t: 'log',
            src: 'SRV',
            line: `${role} serial error: ${error.message}`
        });
    });

    port.open((error) => {

        if (error) {

            console.error(
                `[${role}] Could not open ${devicePath}: ${error.message}`
            );

            emit({
                t: 'log',
                src: 'SRV',
                line: `Could not open ${role} on ${devicePath}: ${error.message}`
            });
        }
    });

    serial[role] = port;
}

// Open only configured ports.

if (!DEMO) {

    for (const [role, devicePath] of Object.entries(cfg)) {

        openSerial(role, devicePath);
    }
}

// ============================================================
// DEMO MODE
// ============================================================

let demoPacket = 0;
let demoAlerts = 0;
let demoCutoff = false;
let demoDirection = 1;
let demoToggles = 0;

function demoMotorEvent() {

    emit({
        t: 'motor',
        run: !demoCutoff,
        dir: demoDirection,
        tog: demoToggles,
        rpm: demoCutoff ? 0 : 187.5
    });
}

function demoCut(on) {

    demoCutoff = on;

    if (on) {

        emit({ t: 'cutoff' });
        emit({ t: 'halt', v: true });

    } else {

        demoAlerts = 0;

        emit({ t: 'resume' });
        emit({ t: 'halt', v: false });
    }

    demoMotorEvent();
}

function demoAttack(mode) {

    if (mode === 'n') {

        emit({
            t: 'log',
            src: 'INT',
            line: '[MODE] n - Normal forwarding'
        });

        return;
    }

    if (demoCutoff) return;

    const descriptions = {
        f: 'Sensor value anomaly',
        r: 'Sender packet replay detected',
        b: 'Packet flooding detected',
        d: 'Sensor communication timeout'
    };

    demoAlerts++;

    emit({
        t: 'alert',
        n: demoAlerts,
        reason: descriptions[mode] || 'Simulated attack'
    });

    emit({
        t: 'log',
        src: 'INT',
        line: `[DEMO ATTACK] ${mode}`
    });

    if (demoAlerts >= 2) {
        demoCut(true);
    }
}

if (DEMO) {

    setInterval(() => {

        if (demoCutoff) return;

        demoPacket++;

        const temp = +(27 + Math.random() * 2).toFixed(1);
        const hum = +(55 + Math.random() * 5).toFixed(1);
        const vib = Math.round(300 + Math.random() * 500);

        emit({
            t: 'sender',
            n: demoPacket,
            temp,
            hum,
            vib,
            source: 'demo'
        });

        setTimeout(() => {

            emit({ t: 'rxraw' });

            emit({
                t: 'rx',
                src: 'SENT',
                n: demoPacket,
                temp,
                hum,
                vib,
                authenticated: true,
                source: 'demo'
            });

        }, 400);

    }, 2000);

    setInterval(() => {

        if (demoCutoff) return;

        demoDirection *= -1;
        demoToggles++;

        demoMotorEvent();

    }, 320);
}

// ============================================================
// HTTP HELPERS
// ============================================================

function sendJson(res, status, data) {

    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });

    res.end(JSON.stringify(data));
}

function readJson(req) {

    return new Promise((resolve, reject) => {

        let raw = '';

        req.on('data', chunk => {

            raw += chunk;

            if (raw.length > 100000) {

                reject(new Error('Request body too large'));
                req.destroy();
            }
        });

        req.on('end', () => {

            try {
                resolve(JSON.parse(raw || '{}'));
            }

            catch (_) {
                reject(new Error('Invalid JSON'));
            }
        });

        req.on('error', reject);
    });
}

function writeSerial(role, data) {

    const port = serial[role];

    if (!port || !port.isOpen) {
        return false;
    }

    port.write(data, (error) => {

        if (error) {
            console.error(
                `[${role}] Write error: ${error.message}`
            );
        }
    });

    return true;
}

// ============================================================
// HTTP SERVER
// ============================================================

const server = http.createServer(async (req, res) => {

    const requestUrl = new URL(
        req.url,
        `http://${req.headers.host || 'localhost'}`
    );

    const pathname = requestUrl.pathname;

    // --------------------------------------------------------
    // SERVER SENT EVENTS
    // --------------------------------------------------------

    if (req.method === 'GET' && pathname === '/events') {

        res.writeHead(200, {

            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no'
        });

        if (res.flushHeaders) {
            res.flushHeaders();
        }

        if (res.socket) {
            res.socket.setNoDelay(true);
        }

        res.write(`data:${JSON.stringify({

            t: 'hello',
            demo: DEMO,
            ports: Object.keys(serial),

            configured: Object.fromEntries(
                Object.entries(cfg).map(
                    ([key, value]) => [key, !!value]
                )
            )

        })}\n\n`);

        clients.add(res);

        req.on('close', () => {
            clients.delete(res);
        });

        return;
    }

    // --------------------------------------------------------
    // CONNECTION STATUS
    // --------------------------------------------------------

    if (
        req.method === 'GET' &&
        pathname === '/api/status'
    ) {

        return sendJson(res, 200, {

            mode: DEMO ? 'DEMO' : 'LIVE SERIAL',

            configuredPorts: cfg,

            openPorts: Object.fromEntries(
                Object.entries(serial).map(
                    ([key, port]) => [key, !!port.isOpen]
                )
            )
        });
    }

    // --------------------------------------------------------
    // CUTOFF / RESUME
    // --------------------------------------------------------

    if (
        req.method === 'POST' &&
        pathname === '/api/cutoff'
    ) {

        try {

            const data = await readJson(req);

            if (typeof data.on !== 'boolean') {

                return sendJson(res, 400, {
                    error: 'Expected {"on":true|false}'
                });
            }

            if (DEMO) {

                demoCut(data.on);

                return sendJson(res, 200, {
                    ok: true,
                    mode: 'demo'
                });
            }

            // Receiver USB serial commands:
            // H = HALT
            // R = RESUME

            const sent = writeSerial(
                'receiver',
                data.on ? 'H' : 'R'
            );

            if (!sent) {

                return sendJson(res, 503, {
                    error: 'Receiver serial port is not connected'
                });
            }

            return sendJson(res, 200, {
                ok: true,
                command: data.on ? 'H' : 'R'
            });

        }

        catch (error) {

            return sendJson(res, 400, {
                error: error.message
            });
        }
    }

    // --------------------------------------------------------
    // ATTACK CONTROL
    // --------------------------------------------------------

    if (
        req.method === 'POST' &&
        pathname === '/api/attack'
    ) {

        try {

            const data = await readJson(req);

            const mode = String(data.mode || '').toLowerCase();

            if (!['n', 'f', 'b', 'd', 'r'].includes(mode)) {

                return sendJson(res, 400, {
                    error: 'Invalid attack mode. Use n, f, b, d or r.'
                });
            }

            if (DEMO) {

                demoAttack(mode);

                return sendJson(res, 200, {
                    ok: true,
                    mode,
                    demo: true
                });
            }

            // Intruder is connected to Laptop 2.
            // Its own dashboard controls its operation.

            const sent = writeSerial('intruder', mode);

            if (!sent) {

                return sendJson(res, 503, {
                    error: 'Intruder is on Laptop 2. Use its separate dashboard.'
                });
            }

            return sendJson(res, 200, {
                ok: true,
                mode
            });

        }

        catch (error) {

            return sendJson(res, 400, {
                error: error.message
            });
        }
    }

    // --------------------------------------------------------
    // STATIC DASHBOARD FILES
    // --------------------------------------------------------

    if (req.method === 'GET') {

        let relative = pathname === '/'
            ? 'index.html'
            : decodeURIComponent(pathname.slice(1));

        const publicRoot = path.resolve(
            __dirname,
            'public'
        );

        const filePath = path.resolve(
            publicRoot,
            relative
        );

        if (
            filePath !== publicRoot &&
            !filePath.startsWith(publicRoot + path.sep)
        ) {

            return sendJson(res, 403, {
                error: 'Forbidden'
            });
        }

        fs.readFile(filePath, (error, data) => {

            if (error) {

                return sendJson(res, 404, {
                    error: 'Not found'
                });
            }

            const ext = path.extname(filePath).toLowerCase();

            const contentTypes = {

                '.html': 'text/html; charset=utf-8',
                '.js': 'text/javascript; charset=utf-8',
                '.css': 'text/css; charset=utf-8',
                '.svg': 'image/svg+xml',
                '.png': 'image/png',
                '.jpg': 'image/jpeg',
                '.ico': 'image/x-icon'
            };

            res.writeHead(200, {

                'Content-Type':
                    contentTypes[ext] ||
                    'application/octet-stream',

                'Cache-Control': 'no-cache'
            });

            res.end(data);
        });

        return;
    }

    sendJson(res, 404, {
        error: 'Route not found'
    });
});

// ============================================================
// HEARTBEAT
// ============================================================

const heartbeat = setInterval(() => {

    for (const client of clients) {

        if (!client.destroyed && client.writable) {

            try {
                client.write(': heartbeat\n\n');
            }

            catch (_) {
                // Client disconnected
            }
        }
    }

}, 15000);

// ============================================================
// START SERVER
// ============================================================

server.listen(PORT, HOST, () => {

    console.log('');

    console.log('========== WARDEN DASHBOARD ==========');

    console.log(`URL: http://localhost:${PORT}`);

    console.log(
        `Mode: ${DEMO ? 'DEMO' : 'LIVE SERIAL'}`
    );

    console.log(
        `Sender:   ${cfg.sender || 'disabled'}`
    );

    console.log(
        `Receiver: ${cfg.receiver || 'disabled'}`
    );

    console.log(
        `Motor:    ${cfg.motor || 'standalone / disabled'}`
    );

    console.log(
        `Intruder: ${cfg.intruder || 'separate laptop / disabled'}`
    );

    console.log('======================================');

});

// ============================================================
// CLEAN SHUTDOWN
// ============================================================

function shutdown() {

    console.log('\nShutting down WARDEN...');

    clearInterval(heartbeat);

    for (const [role, port] of Object.entries(serial)) {

        if (port && port.isOpen) {

            port.close(() => {
                console.log(`[${role}] Closed`);
            });
        }
    }

    server.close(() => {
        process.exit(0);
    });

    setTimeout(() => {
        process.exit(1);
    }, 2000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
