const { spawn } = require('child_process');
const fs = require('fs');

const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new',
  '--remote-debugging-port=9231',
  '--window-size=1280,950',
  '--hide-scrollbars',
  'http://localhost:5173'
]);

setTimeout(async () => {
  try {
    const res = await fetch('http://127.0.0.1:9231/json');
    const tabs = await res.json();
    const tab = tabs.find(t => t.url.includes('localhost:5173')) || tabs[0];
    const wsUrl = tab.webSocketDebuggerUrl;
    
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      // Set session storage and reload
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: `sessionStorage.setItem('aquago_sea_loaded', 'true'); window.location.reload();`
        }
      }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === 1) {
        // Wait 1.5s after reload
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 2,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1500);
      } else if (msg.id === 2) {
        fs.writeFileSync('clean_desktop_home_final.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_home_final.png');
        chromeProc.kill();
        process.exit(0);
      }
    };
  } catch (err) {
    console.error('Error:', err);
    chromeProc.kill();
    process.exit(1);
  }
}, 1000);
