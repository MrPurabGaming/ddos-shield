const { spawn } = require('child_process');

function execCommand(command, args = []) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (data) => { stdout += data.toString(); });
    proc.stderr.on('data', (data) => { stderr += data.toString(); });
    proc.on('close', (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(`Command failed: ${command} ${args.join(' ')}\n${stderr.trim()}`));
    });
    proc.on('error', reject);
  });
}

function execCommandStream(command, args = [], onData, onError, onClose) {
  const proc = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
  proc.stdout.on('data', (data) => { if (onData) onData(data.toString()); });
  proc.stderr.on('data', (data) => { if (onError) onError(data.toString()); });
  proc.on('close', (code) => { if (onClose) onClose(code); });
  return proc;
}

function spawnCommand(command, args = []) {
  return spawn(command, args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    detached: false,
  });
}

module.exports = { execCommand, execCommandStream, spawnCommand };
