# KADER OS ULTIMATE
## Run
    pip install -r requirements.txt
    python app.py        # http://localhost:5000  (on Android: use Termux)
## Build APK
1. Run the server on a device/PC (Termux: `pkg install python && pip install flask`).
2. `npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init KaderOS com.kader.os`
3. In capacitor.config.json set `server: { url: "http://<server-ip>:5000", cleartext: true }`
4. `npx cap add android && npx cap open android` → Build > Build APK.
## Notes
- AI needs an Anthropic API key + internet (Settings).
- Network radar reads the ARP table: Android blocks this without root; use Scan.
- Files are sandboxed to ./storage. Security scan targets private IPs only.
