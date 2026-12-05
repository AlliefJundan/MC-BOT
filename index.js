require("dotenv").config();

const mineflayer = require("mineflayer");
const readline = require("readline");

// ==========================================
// KONFIGURASI
// ==========================================

const HOST = process.env.MC_HOST;
const PORT = Number(process.env.MC_PORT);
const PASSWORD = process.env.MC_PASSWORD;

const waitingResponses = {};

const usernames = process.env.BOT_USERNAMES
  .split(",")
  .map((username) => username.trim());

const bots = {};
const botStatus = {};
const openWindows = {};

let loginAllRunning = false;

// ==========================================
// SISTEM PAUSE TERMINAL
// ==========================================

let chatInputActive = false;
let chatInputStage = null;

let pausedMessages = [];
const MAX_PAUSED_MESSAGES = 500;

function isOutputPaused() {
  const menuOpen = Object.values(openWindows).some(Boolean);

  return chatInputActive || menuOpen;
}

function flushPausedMessages() {
  if (isOutputPaused()) return;

  if (pausedMessages.length === 0) return;

  console.log("\n========== PESAN TERTAHAN ==========");

  pausedMessages.forEach((message) => {
    console.log(message);
  });

  console.log("====================================\n");

  pausedMessages = [];
}

function updatePauseState(wasPaused) {
  const nowPaused = isOutputPaused();

  if (!wasPaused && nowPaused) {
    console.log("\n[TERMINAL] Output Minecraft dijeda.");
  }

  if (wasPaused && !nowPaused) {
    console.log("\n[TERMINAL] Output Minecraft dilanjutkan.");

    flushPausedMessages();
  }
}

function pauseChat() {
  const wasPaused = isOutputPaused();

  chatInputActive = true;

  updatePauseState(wasPaused);
}

function resumeChat() {
  const wasPaused = isOutputPaused();

  chatInputActive = false;

  updatePauseState(wasPaused);
}

function displayMessage(message) {
  if (isOutputPaused()) {
    if (pausedMessages.length < MAX_PAUSED_MESSAGES) {
      pausedMessages.push(message);
    }

    return;
  }

  console.log(message);
}

// ==========================================
// HELPER
// ==========================================

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getUsername(name) {
  return usernames.find(
    (username) => username.toLowerCase() === name?.toLowerCase(),
  );
}

// ==========================================
// MEMBUAT BOT
// ==========================================

function createBot(username) {
  if (bots[username]) {
    console.log(`[${username}] Bot sudah pernah dibuat.`);
    return bots[username];
  }

  const bot = mineflayer.createBot({
    host: HOST,
    port: PORT,
    username: username,
    version: false,
    auth: "offline",
  });

  bots[username] = bot;

  botStatus[username] = {
    spawned: false,
    loggedIn: false,
    loggingIn: false,
  };

  console.log(`[${username}] Menghubungkan ke server...`);

  // ==========================================
  // SPAWN
  // ==========================================

  bot.on("spawn", () => {
    console.log(`[${username}] Berhasil spawn!`);

    botStatus[username].spawned = true;
  });

  // ==========================================
  // MEMBACA CHAT DAN PESAN SERVER
  // ==========================================

  bot.on("message", (message, position) => {
    const text = message.toString();

    if (!text.trim()) return;

    if (position === "game_info") return;

    if (/❤\s*\d+\s*\/\s*\d+/.test(text) && /✎\s*\d+\s*\/\s*\d+/.test(text)) {
      return;
    }

    // Hanya tampilkan respons setelah bot mengirim chat
    if (waitingResponses[username]) {
      displayMessage(`[${username}] ${text}`);
    }
  });

  // Action Bar tidak ditampilkan
  bot.on("actionBar", () => {});

  // ==========================================
  // MENU GUI
  // ==========================================

  bot.on("windowOpen", (window) => {
    const wasPaused = isOutputPaused();

    openWindows[username] = window;

    updatePauseState(wasPaused);

    console.log("");
    console.log("========================================");
    console.log(`[${username}] MENU TERBUKA`);
    console.log(`Judul: ${window.title}`);
    console.log("========================================");

    window.slots.forEach((item, index) => {
      if (item) {
        console.log(
          `Slot ${index + 1}: ${item.count}x ${item.displayName || item.name}`,
        );
      }
    });

    console.log("========================================");
    console.log(`Gunakan: click ${username} NOMOR_SLOT`);
    console.log("========================================");
  });

  bot.on("windowClose", (window) => {
    const wasPaused = isOutputPaused();

    if (openWindows[username] === window) {
      openWindows[username] = null;
    }

    console.log(`[${username}] Menu ditutup.`);

    updatePauseState(wasPaused);
  });

  // ==========================================
  // KICK
  // ==========================================

  bot.on("kicked", (reason) => {
    console.log(`[${username}] Kicked:`, reason);
  });

  // ==========================================
  // ERROR
  // ==========================================

  bot.on("error", (err) => {
    console.log(`[${username}] Error: ${err.message}`);
  });

  // ==========================================
  // DISCONNECT
  // ==========================================

  bot.on("end", () => {
    console.log(`[${username}] Terputus dari server.`);

    const wasPaused = isOutputPaused();

    openWindows[username] = null;

    botStatus[username].spawned = false;
    botStatus[username].loggedIn = false;
    botStatus[username].loggingIn = false;

    if (bots[username] === bot) {
      bots[username] = null;
    }

    updatePauseState(wasPaused);
  });

  return bot;
}

async function sendChat(username, message) {
  const bot = bots[username];

  if (!bot || !bot.player) {
    console.log(`[${username}] Bot belum online.`);
    return;
  }

  waitingResponses[username] = true;

  bot.chat(message);

  console.log(`[${username}] Mengirim: ${message}`);

  // Tunggu 5 detik untuk respons server
  await sleep(5000);

  waitingResponses[username] = false;
}

// ==========================================
// MENUNGGU BOT SPAWN
// ==========================================

function waitForSpawn(bot, username, timeoutMs = 60000) {
  if (bot.player && botStatus[username].spawned) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Timeout menunggu spawn."));
    }, timeoutMs);

    function onSpawn() {
      cleanup();
      resolve();
    }

    function onEnd() {
      cleanup();
      reject(new Error("Bot terputus sebelum spawn."));
    }

    function cleanup() {
      clearTimeout(timeout);

      bot.removeListener("spawn", onSpawn);
      bot.removeListener("end", onEnd);
    }

    bot.once("spawn", onSpawn);
    bot.once("end", onEnd);

    if (bot.player && botStatus[username].spawned) {
      cleanup();
      resolve();
    }
  });
}

// ==========================================
// LOGIN BOT
// ==========================================

async function loginBot(username) {
  let bot = bots[username];

  if (!bot) {
    bot = createBot(username);
  }

  const status = botStatus[username];

  if (status.loggingIn) {
    console.log(`[${username}] Sedang diproses.`);
    return false;
  }

  if (status.loggedIn) {
    console.log(`[${username}] Sudah selesai login.`);
    return true;
  }

  status.loggingIn = true;

  try {
    await waitForSpawn(bot, username);

    console.log(`[${username}] Mengirim login...`);

    bot.chat(`/login ${PASSWORD}`);

    await sleep(5000);

    console.log(`[${username}] Menuju Tycoon...`);

    bot.chat("/move tycoon");

    await sleep(6000);

    console.log(`[${username}] Membuka Island...`);

    bot.chat("/is");

    await sleep(2000);

    status.loggedIn = true;

    console.log(`[${username}] Selesai login dan masuk Island!`);

    return true;
  } catch (err) {
    console.log(`[${username}] Login gagal: ${err.message}`);
    return false;
  } finally {
    status.loggingIn = false;
  }
}

// ==========================================
// LOGIN SEMUA BOT
// ==========================================

async function loginAll() {
  if (loginAllRunning) {
    console.log("Proses login semua bot sedang berjalan.");
    return;
  }

  loginAllRunning = true;

  try {
    console.log("\n=== MEMULAI LOGIN SEMUA BOT ===\n");

    for (let i = 0; i < usernames.length; i++) {
      const username = usernames[i];

      console.log(`\n--- Memproses ${username} ---`);

      const success = await loginBot(username);

      if (success) {
        console.log(`[${username}] Berhasil login!`);
      } else {
        console.log(`[${username}] Gagal login.`);
      }

      if (i < usernames.length - 1) {
        console.log("Menunggu 3 detik sebelum akun berikutnya...");
        await sleep(3000);
      }
    }

    console.log("\n=== SEMUA AKUN SELESAI DIPROSES ===\n");
  } finally {
    loginAllRunning = false;
  }
}

// ==========================================
// FIX GENS
// ==========================================

async function fixGens(bot, username) {
  if (!bot || !bot.player) {
    console.log(`[${username}] Bot belum online.`);
    return;
  }

  if (!botStatus[username]?.loggedIn) {
    console.log(`[${username}] Belum masuk Island.`);
    return;
  }

  const windowPromise = new Promise((resolve) => {
    const timeout = setTimeout(() => {
      bot.removeListener("windowOpen", onWindow);
      resolve(null);
    }, 10000);

    function onWindow(window) {
      clearTimeout(timeout);
      resolve(window);
    }

    bot.once("windowOpen", onWindow);
  });

  bot.chat("/fixgens");

  console.log(`[${username}] Membuka menu FixGens...`);

  const window = await windowPromise;

  if (!window) {
    console.log(`[${username}] Menu tidak terbuka.`);
    return;
  }

  await sleep(1000);

  const slot = 13;

  if (!window.slots[slot]) {
    console.log(`[${username}] Slot 14 kosong.`);
    return;
  }

  try {
    await bot.clickWindow(slot, 0, 0);

    console.log(`[${username}] Memilih slot 14.`);
  } catch (err) {
    console.log(`[${username}] Gagal klik: ${err.message}`);
  }
}

// ==========================================
// KLIK MENU
// ==========================================

async function clickMenu(username, slotNumber) {
  const bot = bots[username];

  if (!bot || !bot.player) {
    console.log(`[${username}] Bot belum online.`);
    return;
  }

  const window = openWindows[username];

  if (!window) {
    console.log(`[${username}] Tidak ada menu yang terbuka.`);
    return;
  }

  const slot = slotNumber - 1;

  if (!Number.isInteger(slot) || slot < 0 || slot >= window.slots.length) {
    console.log(`[${username}] Nomor slot tidak valid.`);
    return;
  }

  if (!window.slots[slot]) {
    console.log(`[${username}] Slot ${slotNumber} kosong.`);
    return;
  }

  try {
    const item = window.slots[slot];

    console.log(
      `[${username}] Mengeklik slot ${slotNumber}: ${
        item.displayName || item.name
      }`,
    );

    await bot.clickWindow(slot, 0, 0);

    console.log(`[${username}] Klik berhasil.`);

    await sleep(500);

    if (bot.currentWindow === window) {
      bot.closeWindow(window);
    }
  } catch (err) {
    console.log(`[${username}] Gagal klik: ${err.message}`);
  }
}

// ==========================================
// EXIT BOT
// ==========================================

function exitBot(username) {
  const bot = bots[username];

  if (!bot) {
    console.log(`[${username}] Bot belum dibuat atau sudah terputus.`);
    return;
  }

  console.log(`[${username}] Memutuskan koneksi...`);

  bot.quit();

  console.log(`[${username}] Perintah disconnect dikirim.`);
}

// ==========================================
// TERMINAL
// ==========================================

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log("\n========================================");
console.log("          MINECRAFT BOT CONTROL");
console.log("========================================");

console.log("\nLOGIN:");
console.log("login all");
console.log("login AlliefFirdaus");
console.log("login Llief");
console.log("login Stranders");
console.log("login Sulie");

console.log("\nCHAT:");
console.log("/chat");

console.log("\nISLAND:");
console.log("is-chat");
console.log("is-chat Llief");

console.log("\nFIX GENS:");
console.log("fixgens");
console.log("fixgens Llief");

console.log("\nMENU:");
console.log("click AlliefFirdaus 14");
console.log("click Llief 22");

console.log("\nLAINNYA:");
console.log("status");
console.log("exit Llief");
console.log("exit all");

console.log("========================================\n");

// ==========================================
// INPUT CHAT MODE
// ==========================================

function startChatInput() {
  pauseChat();

  chatInputStage = {
    step: "username",
    username: null,
  };

  console.log("\n========== CHAT MODE ==========");
  console.log("Masukkan nama bot:");
}

async function handleChatInput(input) {
  if (!chatInputStage) return false;

  // Memasukkan nama bot
  if (chatInputStage.step === "username") {
    const username = getUsername(input.trim());

    if (!username) {
      console.log("Nama bot tidak ditemukan.");
      console.log("Masukkan nama bot yang benar:");

      return true;
    }

    const bot = bots[username];

    if (!bot || !bot.player) {
      console.log(`[${username}] Bot belum online.`);
      chatInputStage = null;
      resumeChat();

      return true;
    }

    chatInputStage.username = username;
    chatInputStage.step = "message";

    console.log(`Bot dipilih: ${username}`);
    console.log("Masukkan isi chat:");

    return true;
  }

  // Memasukkan isi chat
  if (chatInputStage.step === "message") {
    const username = chatInputStage.username;
    const bot = bots[username];

    if (bot && bot.player) {
      await sendChat(username, input);
    }

    chatInputStage = null;

    console.log("========== CHAT SELESAI ==========\n");

    resumeChat();

    return true;
  }

  return false;
}

// ==========================================
// COMMAND HANDLER
// ==========================================

let commandQueue = Promise.resolve();

rl.on("line", (input) => {
  // Jika sedang mengisi chat, prioritaskan input tersebut
  if (chatInputStage) {
    handleChatInput(input);
    return;
  }

  commandQueue = commandQueue
    .then(async () => {
      const trimmed = input.trim();

      if (!trimmed) return;

      const args = trimmed.split(/\s+/);

      const command = args[0].toLowerCase();
      const target = args[1];

      // ==========================================
      // CHAT MODE
      // ==========================================

      if (command === "/chat" || command === "chat") {
        // Mendukung /chat langsung dengan nama dan pesan
        const match = trimmed.match(/^\/?chat\s+(\S+)\s+"([\s\S]*)"\s*$/i);

        if (match) {
          const username = getUsername(match[1]);

          if (!username) {
            console.log("Nama bot tidak ditemukan.");
            return;
          }

          const bot = bots[username];

          if (!bot || !bot.player) {
            console.log(`[${username}] Bot belum online.`);
            return;
          }

          bot.chat(match[2]);

          console.log(`[${username}] Mengirim: ${match[2]}`);

          return;
        }

        startChatInput();
        return;
      }

      // ==========================================
      // LOGIN ALL
      // ==========================================

      if (command === "login" && target?.toLowerCase() === "all") {
        await loginAll();
      }

      // ==========================================
      // LOGIN SATU BOT
      // ==========================================
      else if (command === "login") {
        const username = getUsername(target);

        if (!username) {
          console.log("Gunakan: login Llief / login all");
          return;
        }

        const success = await loginBot(username);

        if (success) {
          console.log(`[${username}] Siap digunakan.`);
        }
      }

      // ==========================================
      // IS CHAT
      // ==========================================
      else if (command === "is-chat") {
        const selectedBots = target
          ? [getUsername(target)].filter(Boolean)
          : usernames;

        if (target && selectedBots.length === 0) {
          console.log("Nama bot tidak ditemukan.");
          return;
        }

        for (const username of selectedBots) {
          const bot = bots[username];

          if (bot && bot.player && botStatus[username]?.loggedIn) {
            bot.chat("/is chat");

            console.log(`[${username}] Mengirim /is chat`);
          } else {
            console.log(`[${username}] Belum siap.`);
          }
        }
      }

      // ==========================================
      // FIX GENS
      // ==========================================
      else if (command === "fixgens") {
        const selectedBots = target
          ? [getUsername(target)].filter(Boolean)
          : usernames;

        if (!selectedBots.length) {
          console.log("Nama bot tidak ditemukan.");
          return;
        }

        for (const username of selectedBots) {
          await fixGens(bots[username], username);
        }
      }

      // ==========================================
      // CLICK MENU
      // ==========================================
      else if (command === "click") {
        const username = getUsername(target);
        const slotNumber = Number(args[2]);

        if (!username) {
          console.log("Nama bot tidak ditemukan.");
          return;
        }

        if (!Number.isInteger(slotNumber) || slotNumber < 1) {
          console.log("Gunakan: click AlliefFirdaus 14");
          return;
        }

        await clickMenu(username, slotNumber);
      }

      // ==========================================
      // STATUS
      // ==========================================
      else if (command === "status") {
        for (const username of usernames) {
          const bot = bots[username];
          const status = botStatus[username];

          let state = "Belum dibuat";

          if (bot && bot.player) {
            if (status.loggingIn) {
              state = "Sedang login";
            } else if (status.loggedIn) {
              state = "Selesai login";
            } else {
              state = "Online, belum login";
            }
          } else if (bot) {
            state = "Menghubungkan / Offline";
          }

          console.log(`${username}: ${state}`);
        }
      }

      // ==========================================
      // EXIT
      // ==========================================
      else if (command === "exit") {
        if (target && target.toLowerCase() !== "all") {
          const username = getUsername(target);

          if (!username) {
            console.log("Nama bot tidak ditemukan.");
            return;
          }

          exitBot(username);
        } else {
          console.log("Memutuskan semua bot...");

          for (const username of usernames) {
            exitBot(username);
            await sleep(1000);
          }

          console.log("Semua bot sudah diperintahkan disconnect.");
        }
      }

      // ==========================================
      // COMMAND TIDAK DIKENAL
      // ==========================================
      else {
        console.log(`Perintah "${command}" tidak diketahui.`);
      }
    })
    .catch((err) => {
      console.log("Command error:", err.message);
    });
});
