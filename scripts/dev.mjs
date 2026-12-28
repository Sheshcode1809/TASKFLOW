import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const windows = process.platform === 'win32'
const venvPython = join(root, 'backend', '.venv', windows ? 'Scripts' : 'bin', windows ? 'python.exe' : 'python')
const vite = join(root, 'frontend', 'node_modules', 'vite', 'bin', 'vite.js')
const npmCli = process.env.npm_execpath
const apiPort = process.env.TASKFLOW_API_PORT || '8000'
const webPort = process.env.TASKFLOW_WEB_PORT || '5173'

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options })
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message || `${command} exited with code ${result.status ?? 'unknown'}`)
  }
}

function prepareDependencies() {
  if (!existsSync(venvPython)) {
    const candidates = windows ? [['py', ['-3']], ['python', []]] : [['python3', []], ['python', []]]
    const python = candidates.find(([command, args]) => spawnSync(command, [...args, '--version'], { stdio: 'ignore' }).status === 0)
    if (!python) throw new Error('Python 3 is required to create the backend environment.')
    run(python[0], [...python[1], '-m', 'venv', join(root, 'backend', '.venv')])
  }
  const imports = spawnSync(venvPython, ['-c', 'import fastapi, uvicorn, dotenv, httpx, pytest'], { stdio: 'ignore' })
  if (imports.status !== 0) {
    run(venvPython, ['-m', 'pip', 'install', '-r', join(root, 'backend', 'requirements.txt')])
  }
  if (!existsSync(vite)) {
    if (npmCli) run(process.execPath, [npmCli, '--prefix', 'frontend', 'install'])
    else if (windows) run('cmd.exe', ['/d', '/c', 'npm', '--prefix', 'frontend', 'install'])
    else run('npm', ['--prefix', 'frontend', 'install'])
  }
}

try {
  prepareDependencies()
} catch (error) {
  console.error(`Unable to prepare Taskflow: ${error.message}`)
  process.exit(1)
}

const children = []
let stopping = false

function stop(code) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue
    if (windows) {
      const result = spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 5000 })
      if (result.status !== 0) child.kill()
    }
    else {
      try { process.kill(-child.pid, 'SIGTERM') } catch { /* Already stopped. */ }
    }
  }
  process.exit(code)
}

function start(name, command, args) {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit', detached: !windows })
  children.push(child)
  child.on('error', error => {
    console.error(`${name} could not start: ${error.message}`)
    stop(1)
  })
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`${name} stopped (${signal || code}). Stopping the other service.`)
      stop(code || 1)
    }
  })
}

process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
console.log('Starting Taskflow frontend and backend. Press Ctrl+C to stop both.')
start('Backend', venvPython, ['-m', 'uvicorn', 'backend.main:app', '--port', apiPort])
start('Frontend', process.execPath, [vite, join(root, 'frontend'), '--config', join(root, 'frontend', 'vite.config.ts'), '--port', webPort, '--strictPort'])
