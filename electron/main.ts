import { app, BrowserWindow, ipcMain } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { LoomService, parseApply } from './service'

const service = new LoomService()

function iconPath(): string | undefined {
  const icon = path.join(__dirname, '../../build/icon.png')
  return fs.existsSync(icon) ? icon : undefined
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1100,
    minHeight: 720,
    show: false,
    backgroundColor: '#070708',
    autoHideMenuBar: true,
    title: 'LOOM',
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  win.once('ready-to-show', () => {
    win.show()
  })

  const devUrl = process.env.LOOM_DEV === '1' ? 'http://127.0.0.1:5173' : ''
  if (devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(path.join(__dirname, '../../dist/index.html'))
  }

  const shot = process.env.LOOM_SCREENSHOT
  if (shot) {
    win.webContents.on('did-finish-load', () => {
      const delay = Number(process.env.LOOM_SCREENSHOT_DELAY_MS ?? '1600')
      setTimeout(() => {
        void (async () => {
          const script = process.env.LOOM_SCREENSHOT_SCRIPT
          if (script) {
            try {
              await win.webContents.executeJavaScript(script)
            } catch {
              /* The page can reject a probe without hiding the capture. */
            }
          }
          const wait = Number(process.env.LOOM_SCREENSHOT_AFTER_MS ?? '400')
          await new Promise((resolve) => setTimeout(resolve, wait))
          const image = await win.webContents.capturePage()
          fs.writeFileSync(shot, image.toPNG())
          const textPath = process.env.LOOM_SCREENSHOT_TEXT
          if (textPath) {
            const text = await win.webContents.executeJavaScript('document.body.innerText')
            fs.writeFileSync(textPath, String(text))
          }
          if (process.env.LOOM_SCREENSHOT_QUIT === '1') app.quit()
        })()
      }, Number.isFinite(delay) ? delay : 1600)
    })
  }

  return win
}

if (process.env.LOOM_DISABLE_GPU === '1') {
  app.disableHardwareAcceleration()
}

app.setName('LOOM')
app.setAppUserModelId('com.loom.desktop')

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })

  app.whenReady().then(() => {
    ipcMain.handle('loom:get-state', () => service.getState())
    ipcMain.handle('loom:refresh', () => service.refresh())
    ipcMain.handle('loom:apply', (event, raw: unknown) => {
      void event
      const request = parseApply(raw)
      if (!request) return { ok: false, message: 'Those lighting settings are not valid.' }
      return service.apply(request)
    })
    service.onState((state) => {
      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('loom:state', state)
      }
    })
    service.start()
    createWindow()
  })

  app.on('window-all-closed', () => {
    service.stop()
    app.quit()
  })
}
