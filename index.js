const mineflayer = require("mineflayer");
const readline = require("readline");

// ==========================================
// KONFIGURASI
// ==========================================

const HOST = "play.alwination.id";
const PORT = 25565;
const PASSWORD = "halohalo";

const usernames = ["AlliefFirdaus", "Llief", "Stranders", "Sulie"];

const bots = {};
const botStatus = {};

let loginAllRunning = false;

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

  bot.on("spawn", () => {
    console.log(`[${username}] Berhasil spawn!`);
    botStatus[username].spawned = true;
  });

  // Pesan chat
  bot.on("message", (message, position) => {
    if (position === "chat") {
      console.log(`[${username}] ${message.toString()}`);
    }
  });

  // Abaikan Action Bar
  bot.on("actionBar", () => {});

  bot.on("kicked", (reason) => {
    console.log(`[${username}] Kicked:`, reason);
  });

  bot.on("error", (err) => {
    console.log(`[${username}] Error: ${err.message}`);
  });

  bot.on("end", () => {
    console.log(`[${username}] Terputus dari server.`);

    botStatus[username].spawned = false;
    botStatus[username].loggedIn = false;
    botStatus[username].loggingIn = false;
  });

  return bot;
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
// LOGIN DAN MASUK TYCOON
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
    // Tunggu sampai bot spawn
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
// LOGIN SEMUA BOT BERGANTIAN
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
        console.log(`[${username}] Gagal login. Lanjut ke akun berikutnya.`);
      }

      // Jeda 3 detik sebelum akun berikutnya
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

function exitBot(username) {
  const bot = bots[username];

  if (!bot) {
    console.log(`[${username}] Bot belum dibuat atau sudah terputus.`);
    return;
  }

  console.log(`[${username}] Memutuskan koneksi...`);

  bot.quit();

  bots[username] = null;

  botStatus[username] = {
    spawned: false,
    loggedIn: false,
    loggingIn: false,
  };

  console.log(`[${username}] Berhasil diperintahkan untuk disconnect.`);
}

// ==========================================
// MEMBUAT TERMINAL
// ==========================================

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log("\n========================================");
console.log("          MINECRAFT BOT CONTROL");
console.log("========================================");
console.log("Bot belum masuk server.");
console.log("");
console.log("LOGIN:");
console.log("login all");
console.log("login AlliefFirdaus");
console.log("login Llief");
console.log("login Stranders");
console.log("login Sulie");
console.log("");
console.log("ISLAND:");
console.log("is-chat");
console.log("is-chat Llief");
console.log("");
console.log("FIX GENS:");
console.log("fixgens");
console.log("fixgens Llief");
console.log("");
console.log("LAINNYA:");
console.log("status");
console.log("exit");
console.log("========================================\n");

// ==========================================
// COMMAND HANDLER
// ==========================================

let commandQueue = Promise.resolve();

rl.on("line", (input) => {
  commandQueue = commandQueue
    .then(async () => {
      const args = input.trim().split(/\s+/);
      const command = args[0].toLowerCase();
      const target = args[1];

      if (!command) return;

      // LOGIN ALL
      if (command === "login" && target?.toLowerCase() === "all") {
        await loginAll();
      }

      // LOGIN SATU BOT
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

      // IS CHAT
      else if (command === "is-chat") {
        const selectedBots = target
          ? [getUsername(target)].filter(Boolean)
          : usernames;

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

      // FIX GENS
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

      // STATUS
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
      // EXIT SATU BOT ATAU SEMUA BOT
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
      } else {
        console.log(`Perintah "${command}" tidak diketahui.`);
      }
    })
    .catch((err) => {
      console.log("Command error:", err.message);
    });
});
