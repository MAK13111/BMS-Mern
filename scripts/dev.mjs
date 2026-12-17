import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const services = [
  { name: 'backend', cwd: path.join(rootDir, 'backend'), command: 'npm run dev' },
  { name: 'frontend', cwd: path.join(rootDir, 'frontend'), command: 'npm run dev' },
];

const children = [];
let shuttingDown = false;

function prefixOutput(stream, label, writer) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      writer.write(`[${label}] ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      writer.write(`[${label}] ${buffer}\n`);
    }
  });
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (!child.killed) {
      if (process.platform === 'win32' && child.pid) {
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    }
  }

  setTimeout(() => process.exit(exitCode), 250);
}

for (const svc of services) {
  const child = spawn(svc.command, {
    cwd: svc.cwd,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  children.push(child);
  prefixOutput(child.stdout, svc.name, process.stdout);
  prefixOutput(child.stderr, svc.name, process.stderr);

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[${svc.name}] exited with code ${code ?? 0}`);
      shutdown(code ?? 1);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
