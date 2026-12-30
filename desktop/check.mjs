// Installs the built program on a clean Windows, opens it the way a person would, and removes it again.
//   node check.mjs <the installer> <folder for the picture>
// Only ever run on GitHub's machines: it installs, and it closes every window of the program.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

assert.equal(process.env.GITHUB_ACTIONS, 'true', 'this is not a GitHub machine')
const [setup, pictures] = process.argv.slice(2)
const HOME = 'https://moamen-elsharkawy.github.io/testahel/'
const folder = join(process.env.LOCALAPPDATA, 'تستاهل')
const program = join(folder, 'Testahel.exe')
const powershell = (command) => execFileSync('pwsh', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim()
const icon = join(powershell('[Environment]::GetFolderPath("Desktop")'), 'تستاهل.lnk')
const running = () => Number(powershell('@(Get-Process Testahel -ErrorAction SilentlyContinue).Count'))
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
/** What there is to see: a picture of the whole screen, and what is running. */
function report() {
  mkdirSync(pictures, { recursive: true })
  const look = (command) => {
    try {
      console.log(powershell(command))
    } catch (e) {
      console.log(String(e))
    }
  }
  look(`Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'testahel|webview2' -and $_.CommandLine -notmatch '--type=' } | ForEach-Object { $_.Name + ' ' + $_.CommandLine } | Out-String -Width 1500`)
  look(`Get-Process Testahel -ErrorAction SilentlyContinue | Format-List MainWindowTitle, Responding, StartTime`)
  look(`Get-WinEvent -FilterHashtable @{ LogName = 'Application'; Level = 1, 2; StartTime = (Get-Date).AddMinutes(-5) } -ErrorAction SilentlyContinue | Format-List TimeCreated, Message`)
  look(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $p = New-Object System.Drawing.Bitmap $b.Width, $b.Height; [System.Drawing.Graphics]::FromImage($p).CopyFromScreen(0, 0, 0, 0, $p.Size); $p.Save('${join(process.cwd(), pictures, 'screen.png')}')`)
}
async function until(what, test, seconds = 60) {
  for (let i = 0; i < seconds * 2; i++) {
    const found = await test().catch(() => null)
    if (found) return found
    await wait(500)
  }
  report()
  throw new Error(`waited ${seconds} seconds for ${what}`)
}

execFileSync(setup, ['/S'], { stdio: 'inherit' })
assert(existsSync(program), 'the program is not where it should be')
assert(existsSync(icon), 'there is no icon on the desktop')
console.log('installed, with an icon on the desktop')

const open = () => spawn(program, { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9333' }, detached: true, stdio: 'ignore' }).unref()
open()
const page = await until('the window', async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page' && t.url.startsWith(HOME)))
const socket = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((ok, no) => ((socket.onopen = ok), (socket.onerror = no)))
const answers = new Map()
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data)
  answers.get(m.id)?.(m)
}
let asked = 0
const ask = (method, params = {}) =>
  new Promise((ok, no) => {
    const id = ++asked
    answers.set(id, ({ result, error }) => (error ? no(new Error(error.message)) : ok(result)))
    socket.send(JSON.stringify({ id, method, params }))
  })
const run = async (expression) => {
  const { result, exceptionDetails } = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  return result.value
}

await until('the app itself', () => run(`document.body.innerText.includes('النهارده')`))
assert.equal(await run('window.testahelDesktop'), true)
await until('the copy that works without a network', () => run(`navigator.serviceWorker.ready.then((r) => r.active?.state === 'activated')`))
// A page that tries to reach the computer gets nothing.
const reached = await run(`Promise.race([
  window.__TAURI_INTERNALS__?.invoke('plugin:window|close').then(() => 'closed', () => 'refused') ?? 'refused',
  new Promise((ok) => setTimeout(ok, 5000, 'refused')),
])`)
assert.equal(reached, 'refused')
console.log(`opened ${await run('location.href')}, ${await run('innerWidth + " by " + innerHeight')}, notifications: ${await run('Notification.permission')}`)
mkdirSync(pictures, { recursive: true })
writeFileSync(join(pictures, 'window.png'), Buffer.from((await ask('Page.captureScreenshot')).data, 'base64'))

await ask('Network.enable')
await ask('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
await run(`localStorage.setItem('check', 'kept'); document.body.innerText = ''`)
await ask('Page.reload')
await until('it to open without a network', () => run(`document.body.innerText.includes('النهارده')`))
console.log('opens without a network')

open()
await wait(4000)
assert.equal(running(), 1, 'a second click opened a second window')
powershell('(Get-Process Testahel).CloseMainWindow()')
await until('it to close', async () => running() === 0, 20)
open()
const again = await until('the second start', async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page' && t.url.startsWith(HOME)))
assert.notEqual(again.id, page.id)
report()
console.log('opens once, closes, and opens again')

powershell('Stop-Process -Name Testahel -Force')
await wait(2000)
execFileSync(join(folder, 'uninstall.exe'), ['/S'], { stdio: 'inherit' })
await until('it to be gone', async () => !existsSync(program) && !existsSync(icon))
console.log('removed again, icon and all')
process.exit(0)
