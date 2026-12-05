# Minecraft Multi-Bot Controller

A Node.js-based Minecraft bot controller powered by [Mineflayer](https://github.com/PrismarineJS/mineflayer). This project allows you to manage multiple Minecraft accounts through a single terminal interface.

## Features

- **Multi-Account Support** – Manage multiple Minecraft bot accounts from one application.
- **Automated Login** – Automatically log in to Minecraft accounts and enter the Island.
- **Sequential Login** – Connect and log in to accounts one by one with configurable delays.
- **Chat Control** – Send messages using a selected bot.
- **Island Chat** – Enable Island chat for individual or all connected bots.
- **FixGens** – Automatically open the FixGens menu and select a designated slot.
- **GUI Interaction** – View Minecraft inventory menus and interact with specific slots.
- **Bot Status** – Monitor connection and login status.
- **Connection Management** – Disconnect individual bots or all bots.
- **Terminal Pause System** – Temporarily pause Minecraft message output while entering commands or interacting with menus.

## Requirements

Before running this project, make sure you have:

- [Node.js](https://nodejs.org/) (LTS recommended)
- npm
- A Minecraft server that permits bot connections
- Minecraft account usernames configured for your server

## Installation

**1. Clone the repository**

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
```

**2. Enter the project directory**

```bash
cd YOUR_REPOSITORY
```

**3. Install dependencies**

```bash
npm install
```

**4. Create your environment file**

Copy `.env.example` and rename the copy to `.env`.

On Windows:

```bash
copy .env.example .env
```

On Linux/macOS:

```bash
cp .env.example .env
```

**5. Configure your environment variables**

Open `.env` and fill in your Minecraft server and account information.

```env
MC_HOST=your-minecraft-server.com
MC_PORT=25565
MC_PASSWORD=your_password

BOT_USERNAMES=MainBot,AltBot1,AltBot2,AltBot3
```

Replace the example values with your own configuration.

**6. Start the application**

```bash
node index.js
```

## Available Commands

| Command | Description |
|---|---|
| `login all` | Connect and log in all bots sequentially |
| `login <username>` | Connect and log in a specific bot |
| `/chat` | Enter interactive chat mode |
| `chat <username> "message"` | Send a message using a specific bot |
| `is-chat` | Enable Island chat for all bots |
| `is-chat <username>` | Enable Island chat for a specific bot |
| `fixgens` | Execute FixGens for all bots |
| `fixgens <username>` | Execute FixGens for a specific bot |
| `click <username> <slot>` | Click a specific GUI menu slot |
| `status` | Display the status of all bots |
| `exit <username>` | Disconnect a specific bot |
| `exit all` | Disconnect all bots |

## Project Structure

```text
Minecraft-Bot/
│
├── index.js
├── .env
├── .env.example
├── .gitignore
├── package.json
└── package-lock.json
```

| File | Description |
|---|---|
| `index.js` | Main application and bot controller |
| `.env` | Private server and account configuration |
| `.env.example` | Example environment configuration |
| `.gitignore` | Excludes sensitive files and dependencies |
| `package.json` | Project dependencies and metadata |

## Security

This project uses environment variables to protect sensitive configuration.

- Server address and port are stored in `.env`.
- Minecraft passwords are stored in `.env`.
- Bot usernames are stored in `.env`.
- `.env` is excluded from Git using `.gitignore`.
- `.env.example` contains placeholder values only.

**Important:** Never upload your actual `.env` file or expose your passwords and other credentials in public commits.

## Disclaimer

This project is intended for educational and personal automation purposes.

Please make sure that automated bot connections comply with the Minecraft server's rules and policies. The author is not responsible for misuse or violations of third-party server rules.

## License

This project is available under the MIT License.