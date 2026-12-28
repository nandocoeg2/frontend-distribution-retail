const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

let printSequence = 0;

// Cetak dari jendela tersembunyi milik main process, terpisah dari jendela
// aplikasi. Reload aplikasi (mis. saat pindah PT) tidak memutus job yang
// sedang jalan, dan cetakan PT lain bisa dikirim bersamaan.
const printHtml = async (html) => {
  printSequence += 1;
  const filePath = path.join(app.getPath('temp'), `erp-print-${process.pid}-${printSequence}.html`);
  let printWindow;

  try {
    await fs.writeFile(filePath, html, 'utf8');
    printWindow = new BrowserWindow({
      show: false,
      webPreferences: { javascript: false, sandbox: true, contextIsolation: true },
    });
    await printWindow.loadFile(filePath);

    return await new Promise((resolve) => {
      printWindow.webContents.print({}, (success, failureReason) => {
        resolve({ success, failureReason });
      });
    });
  } finally {
    if (printWindow && !printWindow.isDestroyed()) printWindow.destroy();
    await fs.rm(filePath, { force: true });
  }
};

const registerPrintHandler = () => {
  ipcMain.handle('print:html', (_event, html) => printHtml(html));
};

module.exports = { printHtml, registerPrintHandler };
