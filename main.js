const {app, BrowserWindow, Menu} = require('electron');
const log = require('electron-log');
const {autoUpdater} = require("electron-updater");
const fs = require('node:fs');
//-------------------------------------------------------------------
// Logging
//
// THIS SECTION IS NOT REQUIRED
//
// This logging setup is not required for auto-updates to work,
// but it sure makes debugging easier :)
//-------------------------------------------------------------------
autoUpdater.logger = log;
autoUpdater.allowPrerelease = true;
autoUpdater.logger.transports.file.level = 'info';
autoUpdater.channel = "latest-${arch}";
log.info('App starting...');

//-------------------------------------------------------------------
// Define the menu
//
// THIS SECTION IS NOT REQUIRED
//-------------------------------------------------------------------
let template = []
if (process.platform === 'darwin') {
  // OS X
  const name = app.getName();
  template.unshift({
    label: name,
    submenu: [
      {
        label: 'About ' + name,
        role: 'about'
      },
      {
        label: 'Quit',
        accelerator: 'Command+Q',
        click() { app.quit(); }
      },
    ]
  })
}


//-------------------------------------------------------------------
// Open a window that displays the version
//
// THIS SECTION IS NOT REQUIRED
//
// This isn't required for auto-updates to work, but it's easier
// for the app to show a window than to have to click "About" to see
// that updates are working.
//-------------------------------------------------------------------
let win, worker;

function sendStatusToWindow(text) {
  log.info(text);
  win.webContents.send('message', text);
}
function createDefaultWindow() {
  const win = new BrowserWindow({webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }});
  win.webContents.openDevTools();
  // win.on('closed', () => {
  //   win = null;
  // });

  win.loadURL(`file://${__dirname}/version.html#v${app.getVersion()}`);
  return win;
}
autoUpdater.on('checking-for-update', () => {
  sendStatusToWindow('Checking for update...');
})
autoUpdater.on('update-available', (ev, info) => {
  sendStatusToWindow('Update available.');
})
autoUpdater.on('update-not-available', (ev, info) => {
  sendStatusToWindow('Update not available.');
})
autoUpdater.on('error', (ev, err) => {
  sendStatusToWindow('Error in auto-updater.');
})
autoUpdater.on('download-progress', (ev, progressObj) => {
  sendStatusToWindow('Download progress...');
})
autoUpdater.on('update-downloaded', (ev, info) => {
  sendStatusToWindow('Update downloaded; will install in 5 seconds');
});

let DEBUG, DB_CLOSED, QUITTING;
async function exitHandler(options, exitCode) {
  if (options.cleanup) {
    // clean up settings.json litter
    const conf = app.getPath("userData");
    fs.readdir(conf, (err, files) => {
      if (err) {
        console.error("Error reading folder:", err);
        return;
      }
      files.forEach((file) => {
        if (file.startsWith("settings.json.")) {
          fs.unlink(path.join(conf, file), (err) => {
            if (err) {
              console.error("Error deleting file:", err);
            } else {
              DEBUG && console.log("Deleted file:", file);
            }
          });
        }
      });
    });

    // Disable debug mode here?
  } else {
    DEBUG && console.log("no clean");
  }
  if (exitCode || exitCode === 0) {
    DEBUG && console.log(exitCode);
  }
  if (options.exit) {
    process.exit();
  }
}
//do something when app is closing
process.on("exit", exitHandler.bind(undefined, { cleanup: true }));
//catches ctrl+c event (but not in main process!)
process.on("SIGINT", exitHandler.bind(undefined, { exit: true }));
// catches "kill pid" (for example: nodemon restart)
process.on("SIGUSR1", exitHandler.bind(undefined, { exit: true }));
process.on("SIGUSR2", exitHandler.bind(undefined, { exit: true }));
//catches uncaught exceptions
process.on("uncaughtException", exitHandler.bind(undefined, { exit: true }));

process.stdin.resume(); //so the program will not close instantly

app.on('ready', function() {
  // Create the Menu
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  win = createDefaultWindow();
  worker = createDefaultWindow();

  if (process.platform === 'darwin') {
      app.dock.setIcon(__dirname + '/img/icon/icon.png');
      app.dock.bounce();
  } else {
      // Quit when all windows are closed.
      app.on('window-all-closed', () => {
          app.quit()
      })
      const filePath = undefined;
      if (filePath) {
          mainWindow.webContents.once('did-finish-load', () => {
              mainWindow.webContents.send('open-file', filePath);
          });
      }
  }

});
app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', async (event) => {
  if (DB_CLOSED || QUITTING) return
  event.preventDefault(); // Prevent default quit until cleanup is done
  QUITTING = true
  try{
    win.webContents.postMessage("close-database", null);
  } catch {
    console.log('workerWindow closed before DB close call')
  }
  // Add timeout to force quit after 5 seconds
  setTimeout(() => {
    if (!DB_CLOSED) {
      console.warn('Database closure timed out after 5 seconds, forcing quit...');
      DB_CLOSED = true;
      app.quit();
    }
  }, 5000);
});

//-------------------------------------------------------------------
// Auto updates
//
// For details about these events, see the Wiki:
// https://github.com/electron-userland/electron-builder/wiki/Auto-Update#events
//
// The app doesn't need to listen to any events except `update-downloaded`
//
// Uncomment any of the below events to listen for them.  Also,
// look in the previous section to see them being used.
//-------------------------------------------------------------------
// autoUpdater.on('checking-for-update', () => {
// })
// autoUpdater.on('update-available', (ev, info) => {
// })
// autoUpdater.on('update-not-available', (ev, info) => {
// })
// autoUpdater.on('error', (ev, err) => {
// })
// autoUpdater.on('download-progress', (ev, progressObj) => {
// })
autoUpdater.on('update-downloaded', (ev, info) => {
  // Wait 5 seconds, then quit and install
  // In your application, you don't need to wait 5 seconds.
  // You could call autoUpdater.quitAndInstall(); immediately
  setTimeout(function() {
    autoUpdater.quitAndInstall();  
  }, 3000)
})

app.on('ready', function()  {
  autoUpdater.checkForUpdates();
});