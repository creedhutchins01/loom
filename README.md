# LOOM

LOOM is a Windows desktop app for RGB lighting. It replaces opening Corsair iCUE, ASUS Armoury Crate, MSI Mystic Light, and NZXT CAM. One window lists every device OpenRGB can see, and one set of controls drives them.

LOOM does not install, launch, or talk to those vendor apps. It speaks the [OpenRGB SDK](https://openrgb.org/) on `localhost:6742`. That SDK is a small binary protocol (packets start with `ORGB`) on TCP port 6742. OpenRGB has to be running with its SDK server started.

## Install OpenRGB

1. Download OpenRGB for Windows from [openrgb.org](https://openrgb.org/).
2. Install it and start it. The first run can ask for device access or a driver such as WinUSB. That step belongs to OpenRGB.
3. Open the **SDK Server** tab. Leave the port at **6742** and click **Start Server**. Turn on the option to start the server automatically if your build shows one.
4. Quit **Corsair iCUE**, **ASUS Armoury Crate**, **MSI Mystic Light**, and **NZXT CAM**, and keep them from starting with Windows. If one of them is open it will hold the devices, and OpenRGB will miss them or fight them for control.
5. In OpenRGB, confirm the devices you care about show up. LOOM lists exactly what OpenRGB reports. A missing device has to be detected there first (some hardware needs an OpenRGB plugin).

## Run LOOM

Install [Node.js 20 or newer](https://nodejs.org/), then from this folder:

```bash
npm install
npm run dev
```

`npm run dev` starts the app against a local Vite server. For a production build of the same window:

```bash
npm run build
npm start
```

Those commands compile on Linux and on Windows. The window is a desktop app, not a browser page.

When OpenRGB is not running, LOOM shows that on the main stage and tells you to start the SDK server and to close iCUE, Armoury Crate, Mystic Light, and CAM.

## What you can do

Devices are grouped into Corsair, ASUS, MSI, NZXT, and Other, based on the vendor and device name. Pick a device, then pick Entire device, one zone, or a single LED when that zone has only a few lights. Choose a color, set brightness and speed, and pick Static, Breathing, Rainbow, Wave, or Off. That change goes to the selected part. **Apply to all devices** still sends the look to every device, using each device as a whole.

If a device has a matching OpenRGB mode, LOOM uses it. If it does not, LOOM paints the effect on that device's LEDs through the SDK.

## Build a Windows installer

On Windows:

```bash
npm run dist:win
```

The NSIS installer is written to `release/LOOM-Setup-0.1.0.exe`. It is a normal desktop install with a shortcut named LOOM.

On Linux, `npm run build` is the compile step and `npm start` runs the app. `npm run dist:win` can cross-compile the Windows installer when Wine is installed, because the NSIS packaging step is a Windows toolchain. You do not need Wine to compile or run LOOM itself.

## Tests

```bash
npm test
```
