const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const UI_DIR = path.join(REPO_ROOT, 'cobb-ui');
const BACKEND_DIR = __dirname;
const LOG_FILE = path.join(BACKEND_DIR, 'auto_updater.log');
const BRANCH = process.env.AUTO_UPDATE_BRANCH || 'main';
const INTERVAL_MS = Number(process.env.AUTO_UPDATE_INTERVAL_MS || 60 * 1000);
const MAX_LOG_BYTES = 2 * 1024 * 1024; // 2 MB

const NODE_DIR = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'nodejs');
const ENV = {
  ...process.env,
  PATH: `${NODE_DIR};C:\\Program Files\\nodejs;${process.env.PATH || ''}`,
  GIT_TERMINAL_PROMPT: '0',
};

let isUpdating = false;

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > MAX_LOG_BYTES) {
      fs.writeFileSync(LOG_FILE, `[${new Date().toISOString()}] Log rotated\n`);
    }
    fs.appendFileSync(LOG_FILE, `${line}\n`);
  } catch (_) {
    // Non-fatal
  }
}

function run(cmd, args, cwd, timeoutMs = 120000) {
  return execFileSync(cmd, args, {
    cwd,
    env: ENV,
    encoding: 'utf8',
    timeout: timeoutMs,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function runCmd(commandString, cwd, timeoutMs = 300000) {
  return execFileSync('cmd.exe', ['/c', commandString], {
    cwd,
    env: ENV,
    encoding: 'utf8',
    timeout: timeoutMs,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function checkForUpdates() {
  if (isUpdating) return;
  isUpdating = true;

  try {
    run('git', ['fetch', 'origin', BRANCH], REPO_ROOT, 60000);

    const localHead = run('git', ['rev-parse', 'HEAD'], REPO_ROOT, 15000);
    const remoteHead = run('git', ['rev-parse', `origin/${BRANCH}`], REPO_ROOT, 15000);

    if (!remoteHead || localHead === remoteHead) {
      return;
    }

    log(`Update detected: ${localHead.slice(0, 7)} -> ${remoteHead.slice(0, 7)}`);

    const changedFilesRaw = run(
      'git',
      ['diff', '--name-only', `${localHead}..${remoteHead}`],
      REPO_ROOT,
      15000
    );
    const changedFiles = changedFilesRaw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    log(`Changed files (${changedFiles.length}): ${changedFiles.slice(0, 10).join(', ')}${changedFiles.length > 10 ? '...' : ''}`);

    // Pull safely while preserving local store runtime files/config
    try {
      const pullOut = run(
        'git',
        ['pull', '--rebase', '--autostash', 'origin', BRANCH],
        REPO_ROOT,
        120000
      );
      log(`git pull succeeded: ${pullOut.replace(/\r?\n/g, ' | ')}`);
    } catch (pullErr) {
      log(`git pull failed, aborting rebase to keep repo safe: ${pullErr.stderr || pullErr.message}`);
      try {
        run('git', ['rebase', '--abort'], REPO_ROOT, 15000);
      } catch (_) {}
      return;
    }

    const uiDepsChanged = changedFiles.some(
      (f) => f === 'cobb-ui/package.json' || f === 'cobb-ui/package-lock.json'
    );
    const uiChanged = changedFiles.some((f) => f.startsWith('cobb-ui/'));
    const backendDepsChanged = changedFiles.some(
      (f) => f === 'CobbDashboard/package.json' || f === 'CobbDashboard/package-lock.json'
    );
    const backendCodeChanged = changedFiles.some(
      (f) =>
        f.startsWith('CobbDashboard/') &&
        (f.endsWith('.js') || f.endsWith('.py')) &&
        f !== 'CobbDashboard/auto_updater.js'
    );

    if (uiDepsChanged) {
      log('Installing cobb-ui dependencies...');
      runCmd('npm install', UI_DIR, 300000);
      log('cobb-ui dependencies installed.');
    }

    if (uiChanged) {
      log('Rebuilding cobb-ui frontend...');
      runCmd('npm run build', UI_DIR, 300000);
      log('cobb-ui rebuild complete. Open desktop window will auto-reload.');
    }

    if (backendDepsChanged) {
      log('Installing CobbDashboard dependencies...');
      runCmd('npm install', BACKEND_DIR, 300000);
      log('CobbDashboard dependencies installed.');
    }

    if (backendCodeChanged) {
      log('Restarting cobb-backend and cobb-sync via PM2...');
      runCmd('npx pm2 restart cobb-backend cobb-sync', BACKEND_DIR, 60000);
      log('Backend services restarted.');
    }

    log(`Update complete: now at ${remoteHead.slice(0, 7)}`);
  } catch (err) {
    // Offline or transient git/network errors are expected on store PCs
    log(`Update check error: ${(err.stderr || err.message || String(err)).split(/\r?\n/)[0]}`);
  } finally {
    isUpdating = false;
  }
}

log(`Auto-updater started (branch: ${BRANCH}, interval: ${Math.round(INTERVAL_MS / 1000)}s)`);
checkForUpdates();
setInterval(checkForUpdates, INTERVAL_MS);
