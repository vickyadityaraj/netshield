# NetShield: Privacy-Focused Local Firewall & Network Controller

NetShield is a local, lightweight, and secure network controller and firewall dashboard inspired by `simplewall`. It leverages native Windows capabilities (PowerShell and Windows Defender Firewall) to provide real-time connection monitoring, application blocking, and privacy-oriented telemetry blocking, all wrapped in a modern, dark-themed web interface.

---

## 🔒 Security & Zero Data Leakage Design

NetShield is built from the ground up to guarantee that **no network data or process identifiers ever leave your machine**:
1. **Strict Localhost Binding**: The Express server binds exclusively to `127.0.0.1`. It rejects any external network requests, ensuring no other device on your local network can access the control dashboard.
2. **Zero Cloud Dependencies**: The application contains no analytics, no external tracking, and makes absolutely zero remote API calls. All assets are served locally.
3. **Local Reverse DNS**: Hostname resolution for active connections uses Node's native `dns.reverse` API, which queries your local DNS server (e.g., your router), ensuring your connection history is never transmitted to an external service.
4. **Windows Defender Firewall Integration**: Instead of installing custom third-party kernel drivers (which can cause system instability or present security risks), NetShield manages rules directly inside Windows Defender Firewall via PowerShell, relying on Microsoft's vetted filtering platform.

---

## ⚡ Key Features

- **Diagnostic Dashboard**: View system diagnostics, active rule counts, and a custom real-time SVG sparkline showing connection count history.
- **Internet Cut-off (App Blocker)**: A simplified, dedicated panel listing all running user-space applications (e.g. Chrome, Spotify, Discord, or games) with a prominent glowing toggle switch next to each. Turning the switch ON cuts off the app's internet access, causing it to go offline and assume no network is available, while all other applications continue working normally. Windows system core files are automatically filtered out for safety.
- **Active Connections Monitor**: A real-time TCP/UDP connection viewer that maps network activity to running processes and PIDs. Cross-references executable paths against active firewall rules, displaying glowing badges (Blocked, Allowed, or Undefined) and quick block/allow actions.
- **Application Rules Manager**: A central manager to view, modify, or delete NetShield firewall rules, as well as proactively add new program rules before they connect to the internet.
- **Telemetry Shield**: Toggles to block Windows Core Telemetry, Feedback & Diagnostics, Office/Teams Telemetry, and MSN Advertising networks by modifying the local system hosts file. Includes an audit pane to inspect every blocked domain.
- **Custom Rules Editor**: An advanced rule editor to create precise network filtering policies by IP, Port, Protocol, and Action (Block/Allow).
- **Security Audit Logs**: A local event log displaying rule creations, telemetry updates, and system events.

---

## 📋 System Requirements

- **Operating System**: Windows 7 SP1, 10, or 11 (64-bit / ARM64).
- **Runtime**: Node.js (v18.0.0 or higher) and npm (v9.0.0 or higher).
- **Privileges**: Administrator rights are recommended for seamless firewall modifications. Standard user mode is supported via automatic UAC elevation prompts.

---

## 🚀 Quick Start (Pre-Built Version)

All dependencies have already been installed, and the frontend has been compiled into optimized production assets. You can launch NetShield in one click:

1. Double-click or right-click **`run.bat`** in the root folder and select **"Run as administrator"**.
   - *Note: Running as Administrator allows NetShield to apply firewall and hosts rules instantly. Running as a standard user is supported, but Windows will display a UAC confirmation popup each time you block or allow an app.*
2. The script will start the backend core and automatically open your default browser to:
   [http://127.0.0.1:3010](http://127.0.0.1:3010)

---

## 🛠️ Development & Manual Setup

If you want to reinstall dependencies, modify the code, or run NetShield in development mode:

### 1. Install All Dependencies
NetShield uses a root workspace script to install dependencies for the root, backend, and frontend projects in one command:
```bash
npm run setup
```

### 2. Run in Development Mode
To start both the Express backend and the Vite-React frontend (with hot-reloading enabled) simultaneously:
```bash
npm run dev
```
- The frontend will run on: [http://localhost:5173](http://localhost:5173)
- The backend API will run on: [http://127.0.0.1:3010](http://127.0.0.1:3010)

### 3. Build the Frontend
To compile the React frontend into optimized, static production assets (`frontend/dist`):
```bash
npm run build:frontend
```

### 4. Run in Production Mode
Once the frontend is built, you can start the production backend server, which will host both the API and the static frontend assets on a single port:
```bash
npm run start
```
Open your browser and navigate to: [http://127.0.0.1:3010](http://127.0.0.1:3010)

---

## 📁 Project Structure

```
d:\Controller\
├── package.json               # Root package.json (setup, dev, build scripts)
├── run.bat                    # One-click startup script for Windows
├── README.md                  # This documentation file
├── backend\
│   ├── package.json           # Backend dependencies (express, cors)
│   ├── server.js              # Express server (binds strictly to 127.0.0.1)
│   ├── firewall.js            # PowerShell bridge for querying connections and managing rules
│   ├── telemetry.js           # Telemetry shield (manages hosts file modifications)
│   ├── blocklist.json         # Categorized database of telemetry domains to block
│   ├── config.json            # Persisted local user configurations (created on run)
│   └── security_logs.json     # Local security audit logs (created on run)
└── frontend\
    ├── package.json           # Frontend dependencies (react, lucide-react)
    ├── index.html             # HTML page template
    ├── vite.config.js         # Vite compilation configuration
    └── src\
        ├── main.jsx           # React entry point
        ├── App.jsx            # Main container (state, polling, API sync, sidebar layout)
        ├── index.css          # Premium design system (dark mode, glassmorphic card variables)
        └── components\
            ├── Dashboard.jsx  # Metrics widgets, uptime, and custom real-time SVG sparkline
            ├── Cutoff.jsx     # Simplified App Blocker to instantly cut off internet access for any running app
            ├── Connections.jsx# Active connection grid with quick-toggle block/allow buttons
            ├── AppRules.jsx   # Rules list and proactive executable path editor
            ├── Telemetry.jsx  # Privacy shield toggles and domain audit panels
            ├── CustomRules.jsx# Custom rule editor (IP, Port, Protocol, Action)
            └── SecurityLogs.jsx# Local security event log viewer
```

---

## ⚠️ Windows UAC & Privilege Details

NetShield operates at the system layer to secure your machine. Because Windows protects network configurations, certain actions require elevation:
- **Querying Connections & Processes**: Standard users can query TCP/UDP connections and view running user-space process names.
- **Applying Firewall Rules & Hosts Blocks**: Modifying rules requires administrative privileges. 
- **UAC Bridge**: If NetShield is run without administrator privileges, each rule modification will trigger a Windows User Account Control (UAC) dialog. The backend will wait for you to click "Yes" before completing the operation. To avoid these popups, simply launch `run.bat` as an Administrator.
