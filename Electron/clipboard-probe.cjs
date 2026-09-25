const { app, clipboard, ClipboardItem } = require('electron');
app.whenReady().then(async () => {
  console.log('clipboard.readText type:', typeof clipboard.readText);
  console.log('clipboard.read type:', typeof clipboard.read);
  console.log('global ClipboardItem:', typeof globalThis.ClipboardItem);
  console.log('required ClipboardItem:', typeof ClipboardItem);
  try {
    await clipboard.writeText('aster clipboard test');
    console.log('writeText ok ->', await clipboard.readText());
    const items = await clipboard.read();
    console.log('read items:', items.length, items.map((i) => i.types));
  } catch (error) {
    console.log('clipboard error:', error.message);
  }
  app.exit(0);
});
