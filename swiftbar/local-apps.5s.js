#!/opt/homebrew/bin/node
// <xbar.title>Local Apps</xbar.title>
// <xbar.version>v1.0</xbar.version>
// <xbar.desc>Start, open, and stop local web apps on demand</xbar.desc>
// <swiftbar.hideAbout>true</swiftbar.hideAbout>
// <swiftbar.hideRunInTerminal>true</swiftbar.hideRunInTerminal>
// <swiftbar.hideLastUpdated>true</swiftbar.hideLastUpdated>
// <swiftbar.hideDisablePlugin>true</swiftbar.hideDisablePlugin>
// <swiftbar.hideSwiftBar>false</swiftbar.hideSwiftBar>

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');

const APPS_ROOT = path.resolve(__dirname, '..');
const SCRIPT_PATH = __filename;
const RUNTIME_DIR = path.join(APPS_ROOT, '.runtime');
const PIDS_DIR = path.join(RUNTIME_DIR, 'pids');
const LOGS_DIR = path.join(RUNTIME_DIR, 'logs');
const PROFILES_DIR = path.join(RUNTIME_DIR, 'profiles');
const PORTS_FILE = path.join(RUNTIME_DIR, 'ports.json');

const NODE_BIN = '/opt/homebrew/bin/node';
const NPM_BIN = '/opt/homebrew/bin/npm';
const NPX_BIN = '/opt/homebrew/bin/npx';
const CHROME_APP = '/Applications/Google Chrome.app';
const BASE_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin';

const PREFERRED_PORTS = {
  folio: 4321,
};

function ensureRuntimeDirs() {
  fs.mkdirSync(PIDS_DIR, { recursive: true });
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  fs.mkdirSync(PROFILES_DIR, { recursive: true });
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

function hashPort(name) {
  let hash = 2166136261;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 4100 + (Math.abs(hash) % 850);
}

function getPortMap(appNames) {
  ensureRuntimeDirs();
  const map = readJsonSafe(PORTS_FILE, {});
  const used = new Set(Object.values(map).filter((v) => typeof v === 'number'));
  let changed = false;

  for (const name of appNames) {
    if (typeof map[name] === 'number') continue;
    let candidate = PREFERRED_PORTS[name] || hashPort(name);
    while (used.has(candidate)) {
      candidate += 1;
      if (candidate > 4999) candidate = 4100;
    }
    map[name] = candidate;
    used.add(candidate);
    changed = true;
  }

  if (changed) {
    writeJsonAtomic(PORTS_FILE, map);
  }
  return map;
}

function discoverApps() {
  const entries = fs.readdirSync(APPS_ROOT, { withFileTypes: true });
  const folders = entries
    .filter(
      (e) =>
        e.isDirectory() &&
        !e.name.startsWith('.') &&
        e.name !== 'node_modules' &&
        e.name !== 'swiftbar'
    )
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));

  const valid = folders.filter((name) => {
    const dir = path.join(APPS_ROOT, name);
    return (
      fs.existsSync(path.join(dir, 'package.json')) ||
      fs.existsSync(path.join(dir, 'index.html'))
    );
  });

  const ports = getPortMap(valid);
  return valid.map((name) => ({
    name,
    dir: path.join(APPS_ROOT, name),
    port: ports[name],
  }));
}

function isPortOpen(port, timeoutMs = 150) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

function isPidAlive(pid) {
  if (!pid || typeof pid !== 'number') return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function getPidFile(name) {
  return path.join(PIDS_DIR, `${name}.json`);
}

function getLogFile(name) {
  return path.join(LOGS_DIR, `${name}.log`);
}

function notifyMac(title, message) {
  try {
    const safeTitle = String(title).replace(/"/g, '\\"');
    const safeMsg = String(message).replace(/"/g, '\\"');
    execFileSync('/usr/bin/osascript', [
      '-e',
      `display notification "${safeMsg}" with title "${safeTitle}"`,
    ]);
  } catch {
    // ignore notification failures
  }
}

function getProfileDir(name) {
  return path.join(PROFILES_DIR, name);
}

function getChromePidsForApp(name) {
  const marker = `--user-data-dir=${getProfileDir(name)}`;
  try {
    const out = execFileSync('/usr/bin/pgrep', ['-f', marker], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .split(/\s+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 1 && n !== process.pid);
  } catch {
    return [];
  }
}

function closeAppWindow(name) {
  for (const pid of getChromePidsForApp(name)) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // ignore
    }
  }
}

async function openUrl(url, { appWindow = true, appName = null } = {}) {
  if (appWindow && appName && /^https?:\/\//i.test(url) && fs.existsSync(CHROME_APP)) {
    const profileDir = getProfileDir(appName);
    fs.mkdirSync(profileDir, { recursive: true });

    // Close any lingering 0-window or background Chrome instance for this app profile
    // and wait briefly for SingletonLock to release before opening a fresh app window.
    if (getChromePidsForApp(appName).length > 0) {
      closeAppWindow(appName);
      const deadline = Date.now() + 1200;
      while (Date.now() < deadline && getChromePidsForApp(appName).length > 0) {
        await new Promise((r) => setTimeout(r, 80));
      }
    }

    spawn(
      '/usr/bin/open',
      [
        '-na',
        CHROME_APP,
        '--args',
        `--app=${url}`,
        `--user-data-dir=${profileDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--window-size=1240,840',
      ],
      {
        detached: true,
        stdio: 'ignore',
      }
    ).unref();
    return;
  }
  spawn('/usr/bin/open', [url], { detached: true, stdio: 'ignore' }).unref();
}

function detectLaunchSpec(app) {
  const pkgPath = path.join(app.dir, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? readJsonSafe(pkgPath, null) : null;
  const scripts = (pkg && pkg.scripts) || {};
  const deps = { ...((pkg && pkg.dependencies) || {}), ...((pkg && pkg.devDependencies) || {}) };

  const startScript = typeof scripts.start === 'string' ? scripts.start.trim() : '';
  const devScript = typeof scripts.dev === 'string' ? scripts.dev.trim() : '';
  const isPythonHttp = (cmd) => /^python3?\s+-m\s+http\.server\b/.test(cmd);

  // 1. Vite SPA (no custom server start script)
  const usesVite =
    Boolean(deps.vite) ||
    /\bvite\b/.test(devScript);
  const hasCustomStart =
    Boolean(startScript) &&
    !isPythonHttp(startScript) &&
    !/^vite\b/.test(startScript);

  if (hasCustomStart) {
    const hasDist =
      fs.existsSync(path.join(app.dir, 'dist')) ||
      fs.existsSync(path.join(app.dir, '.next')) ||
      fs.existsSync(path.join(app.dir, 'build'));
    return {
      mode: 'node-start',
      needsInstall: !fs.existsSync(path.join(app.dir, 'node_modules')),
      needsBuild: Boolean(scripts.build) && !hasDist,
      command: NPM_BIN,
      args: ['run', 'start'],
      env: { PORT: String(app.port), HOST: '127.0.0.1' },
    };
  }

  if (usesVite) {
    return {
      mode: 'vite',
      needsInstall: !fs.existsSync(path.join(app.dir, 'node_modules')),
      needsBuild: false,
      command: NPX_BIN,
      args: ['vite', '--port', String(app.port), '--strictPort', '--host', '127.0.0.1'],
      env: { PORT: String(app.port) },
    };
  }

  if (devScript && !isPythonHttp(devScript)) {
    return {
      mode: 'node-dev',
      needsInstall: !fs.existsSync(path.join(app.dir, 'node_modules')),
      needsBuild: false,
      command: NPM_BIN,
      args: ['run', 'dev'],
      env: { PORT: String(app.port), HOST: '127.0.0.1' },
    };
  }

  // Fallback: static folder (index.html or python http.server script)
  return {
    mode: 'static',
    needsInstall: false,
    needsBuild: false,
    command: NODE_BIN,
    args: [SCRIPT_PATH, '_serve', app.dir, String(app.port)],
    env: {},
  };
}

async function startApp(name, shouldOpen = true) {
  ensureRuntimeDirs();
  const apps = discoverApps();
  const app = apps.find((a) => a.name === name);
  if (!app) {
    notifyMac('Local Apps', `App "${name}" not found.`);
    process.exit(1);
  }

  const url = `http://localhost:${app.port}`;
  if (await isPortOpen(app.port)) {
    if (shouldOpen) await openUrl(url, { appWindow: true, appName: app.name });
    return;
  }

  const spec = detectLaunchSpec(app);
  const logPath = getLogFile(app.name);
  const logFd = fs.openSync(logPath, 'w');
  const childEnv = {
    ...process.env,
    PATH: `${BASE_PATH}:${process.env.PATH || ''}`,
    ...spec.env,
  };

  try {
    if (spec.needsInstall) {
      fs.writeSync(logFd, `[local-apps] Installing dependencies for ${app.name}...\n`);
      execFileSync(NPM_BIN, ['install'], {
        cwd: app.dir,
        env: childEnv,
        stdio: ['ignore', logFd, logFd],
      });
    }

    if (spec.needsBuild) {
      fs.writeSync(logFd, `[local-apps] Building ${app.name}...\n`);
      execFileSync(NPM_BIN, ['run', 'build'], {
        cwd: app.dir,
        env: childEnv,
        stdio: ['ignore', logFd, logFd],
      });
    }

    fs.writeSync(
      logFd,
      `[local-apps] Starting ${app.name} (${spec.mode}) on ${url}\n`
    );

    const child = spawn(spec.command, spec.args, {
      cwd: app.dir,
      env: childEnv,
      detached: true,
      stdio: ['ignore', logFd, logFd],
    });

    writeJsonAtomic(getPidFile(app.name), {
      pid: child.pid,
      port: app.port,
      mode: spec.mode,
      startedAt: new Date().toISOString(),
    });

    child.unref();
  } catch (err) {
    fs.writeSync(logFd, `[local-apps] Launch error: ${err.message}\n`);
    fs.closeSync(logFd);
    notifyMac('Local Apps', `Failed to start ${app.name}. Opening log.`);
    openUrl(logPath);
    process.exit(1);
  }

  fs.closeSync(logFd);

  // Wait up to 15s for port to open
  const pidInfo = readJsonSafe(getPidFile(app.name), null);
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (await isPortOpen(app.port, 120)) {
      if (shouldOpen) await openUrl(url, { appWindow: true, appName: app.name });
      return;
    }
    if (pidInfo && !isPidAlive(pidInfo.pid)) {
      break;
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  notifyMac('Local Apps', `${app.name} failed to start on :${app.port}. Opening log.`);
  openUrl(logPath);
}

function getListeningPidsForPort(port) {
  try {
    const out = execFileSync(
      '/usr/sbin/lsof',
      ['-nP', '-ti', `tcp:${port}`, '-sTCP:LISTEN'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    return out
      .split(/\s+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 1);
  } catch {
    return [];
  }
}

async function stopApp(name) {
  ensureRuntimeDirs();
  closeAppWindow(name);
  const apps = discoverApps();
  const app = apps.find((a) => a.name === name);
  const pidFile = getPidFile(name);
  const info = readJsonSafe(pidFile, null);

  // Kill managed process group first
  if (info && typeof info.pid === 'number') {
    try {
      process.kill(-info.pid, 'SIGTERM');
    } catch {
      try {
        process.kill(info.pid, 'SIGTERM');
      } catch {
        // already exited
      }
    }
  }

  // Fallback: kill anything listening on that app's assigned port
  const targetPort = (app && app.port) || (info && info.port);
  if (targetPort) {
    for (const pid of getListeningPidsForPort(targetPort)) {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        // ignore
      }
    }

    // Wait up to 1.5s for clean shutdown, then SIGKILL stragglers
    const deadline = Date.now() + 1500;
    while (Date.now() < deadline && (await isPortOpen(targetPort, 100))) {
      await new Promise((r) => setTimeout(r, 100));
    }

    if (await isPortOpen(targetPort, 100)) {
      if (info && typeof info.pid === 'number') {
        try {
          process.kill(-info.pid, 'SIGKILL');
        } catch {
          // ignore
        }
      }
      for (const pid of getListeningPidsForPort(targetPort)) {
        try {
          process.kill(pid, 'SIGKILL');
        } catch {
          // ignore
        }
      }
    }
  }

  try {
    fs.unlinkSync(pidFile);
  } catch {
    // ignore
  }
}

async function stopAllApps() {
  const apps = discoverApps();
  await Promise.all(
    apps.map(async (app) => {
      const running = (await isPortOpen(app.port)) || fs.existsSync(getPidFile(app.name));
      if (running) {
        await stopApp(app.name);
      }
    })
  );
}

// Built-in lightweight static file server for plain HTML/JS apps (e.g. squigglemap)
function runStaticServer(rootDir, port) {
  const resolvedRoot = path.resolve(rootDir);
  const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.wasm': 'application/wasm',
    '.txt': 'text/plain; charset=utf-8',
    '.canvas': 'application/json; charset=utf-8',
  };

  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];
    let decoded;
    try {
      decoded = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const relative = decoded.replace(/^\/+/, '');
    let targetPath = path.resolve(resolvedRoot, relative || 'index.html');
    if (targetPath !== resolvedRoot && !targetPath.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
      targetPath = path.join(targetPath, 'index.html');
    }

    if (!fs.existsSync(targetPath)) {
      const fallback = path.join(resolvedRoot, 'index.html');
      if (fs.existsSync(fallback) && !path.extname(decoded)) {
        targetPath = fallback;
      } else {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
    }

    const ext = path.extname(targetPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(targetPath).pipe(res);
  });

  server.listen(Number(port), '127.0.0.1', () => {
    console.log(`[local-apps] Static server listening at http://localhost:${port}`);
  });
}

function sbQuote(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function sbAction(action, appName) {
  const parts = [
    `shell=${NODE_BIN}`,
    `param1=${sbQuote(SCRIPT_PATH)}`,
    `param2=${action}`,
  ];
  if (appName) {
    parts.push(`param3=${sbQuote(appName)}`);
  }
  parts.push('terminal=false', 'refresh=true');
  return parts.join(' ');
}

async function renderSwiftBarMenu() {
  const apps = discoverApps();
  const statuses = await Promise.all(
    apps.map(async (app) => {
      const running = await isPortOpen(app.port, 120);
      if (!running) {
        const pidFile = getPidFile(app.name);
        if (fs.existsSync(pidFile)) {
          const info = readJsonSafe(pidFile, null);
          if (!info || !isPidAlive(info.pid)) {
            try {
              fs.unlinkSync(pidFile);
            } catch {
              // ignore
            }
          }
        }
      }
      return { ...app, running };
    })
  );

  const runningApps = statuses.filter((a) => a.running);
  const lines = [];

  // Menu Bar Header
  if (runningApps.length > 0) {
    lines.push(
      ` ${runningApps.length} | sfimage=square.grid.2x2.fill sfcolor=#3d8b59`
    );
  } else {
    lines.push('| sfimage=square.grid.2x2');
  }

  lines.push('---');
  lines.push(
    runningApps.length > 0
      ? `Local Apps — ${runningApps.length} running | size=12`
      : 'Local Apps | size=12'
  );
  lines.push('---');

  if (statuses.length === 0) {
    lines.push('No apps found in Local Apps | size=12');
  } else {
    for (const app of statuses) {
      if (app.running) {
        lines.push(
          `${app.name}  :${app.port} | sfimage=circle.fill sfcolor=#3d8b59 ${sbAction('open', app.name)}`
        );
        lines.push(
          `   Stop ${app.name} | size=12 sfimage=stop.circle ${sbAction('stop', app.name)}`
        );
      } else {
        lines.push(
          `${app.name}  :${app.port} | sfimage=circle sfcolor=#8e8e93 ${sbAction('start', app.name)}`
        );
      }
    }
  }

  lines.push('---');

  if (runningApps.length > 0) {
    lines.push(
      `Stop All (${runningApps.length}) | sfimage=stop.fill ${sbAction('stop-all')}`
    );
  }

  if (statuses.length > 0) {
    lines.push('Manage | sfimage=slider.horizontal.3');
    for (const app of statuses) {
      const logPath = getLogFile(app.name);
      lines.push(`--${app.name} (:${app.port})`);
      if (app.running) {
        lines.push(
          `----Open App Window | sfimage=macwindow ${sbAction('open', app.name)}`
        );
        lines.push(
          `----Open in Default Browser | sfimage=safari ${sbAction('open-browser', app.name)}`
        );
        lines.push(
          `----Restart | sfimage=arrow.clockwise ${sbAction('restart', app.name)}`
        );
        lines.push(
          `----Stop | sfimage=stop.circle ${sbAction('stop', app.name)}`
        );
      } else {
        lines.push(
          `----Start & Open | sfimage=play.circle ${sbAction('start', app.name)}`
        );
      }
      if (fs.existsSync(logPath)) {
        lines.push(
          `----View Logs | sfimage=doc.text shell=/usr/bin/open param1=${sbQuote(logPath)} terminal=false`
        );
      }
      lines.push(
        `----Open Folder | sfimage=folder shell=/usr/bin/open param1=${sbQuote(app.dir)} terminal=false`
      );
      lines.push(
        `----Open in Terminal | sfimage=terminal shell=/usr/bin/open param1=-a param2=Terminal param3=${sbQuote(app.dir)} terminal=false`
      );
    }
  }

  lines.push(
    `Open Local Apps Folder | sfimage=folder shell=/usr/bin/open param1=${sbQuote(APPS_ROOT)} terminal=false`
  );
  lines.push('Refresh | sfimage=arrow.clockwise refresh=true');

  process.stdout.write(lines.join('\n') + '\n');
}

async function main() {
  const [, , cmd, arg1, arg2] = process.argv;

  switch (cmd) {
    case 'start':
      await startApp(arg1, true);
      break;
    case 'start-silent':
      await startApp(arg1, false);
      break;
    case 'open': {
      const app = discoverApps().find((a) => a.name === arg1);
      if (app) {
        if (await isPortOpen(app.port)) {
          await openUrl(`http://localhost:${app.port}`, { appWindow: true, appName: app.name });
        } else {
          await startApp(arg1, true);
        }
      }
      break;
    }
    case 'open-browser': {
      const app = discoverApps().find((a) => a.name === arg1);
      if (app) {
        if (await isPortOpen(app.port)) {
          await openUrl(`http://localhost:${app.port}`, { appWindow: false });
        } else {
          await startApp(arg1, false);
          await openUrl(`http://localhost:${app.port}`, { appWindow: false });
        }
      }
      break;
    }
    case 'stop':
      await stopApp(arg1);
      break;
    case 'restart':
      await stopApp(arg1);
      await startApp(arg1, true);
      break;
    case 'stop-all':
      await stopAllApps();
      break;
    case '_serve':
      runStaticServer(arg1, arg2);
      break;
    default:
      await renderSwiftBarMenu();
      break;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
