import makeWASocket, {
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
  } from "@whiskeysockets/baileys";
  import pino from "pino";
  import { Boom } from "@hapi/boom";
  import qrcode from "qrcode-terminal";
  
  // ============================================
  // KONFIGURASI - EDIT BAGIAN INI
  // ============================================
  const CONFIG = {
    TARGET_CHANNELS: [
      "120363426307030702@newsletter", // ganti dengan ID saluran
    ],
  
    TARGET_GROUPS: [
      "120363408114496556@g.us", // ganti dengan ID grup
    ],
  
    KEYWORD: "kaigo",
    AUTH_FOLDER: "./auth/main-bot",
  };
  // ============================================
  
  const logger = pino({ level: "silent" });
  
  async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState(CONFIG.AUTH_FOLDER);
    const { version } = await fetchLatestBaileysVersion();
  
    const sock = makeWASocket({
      version,
      logger,
      printQRInTerminal: false, // matikan deprecated
      auth: state,
      browser: ["WA Bot Kaigo", "Chrome", "1.0.0"],
    });
  
    sock.ev.on("creds.update", saveCreds);
  
    sock.ev.on("connection.update", (update) => {
      const { connection, lastDisconnect, qr } = update;
  
      // Tampilkan QR manual
      if (qr) {
        console.clear();
        console.log("╔══════════════════════════════════════╗");
        console.log("║      📱 SCAN QR CODE INI             ║");
        console.log("║   Buka WA > Perangkat Tertaut > +    ║");
        console.log("╚══════════════════════════════════════╝\n");
        qrcode.generate(qr, { small: true });
        console.log("\n⏳ Menunggu scan...\n");
      }
  
      if (connection === "close") {
        const shouldReconnect =
          new Boom(lastDisconnect?.error)?.output?.statusCode !==
          DisconnectReason.loggedOut;
  
        console.log("❌ Koneksi terputus:", lastDisconnect?.error?.message || "Unknown");
  
        if (shouldReconnect) {
          console.log("🔄 Reconnecting dalam 3 detik...");
          setTimeout(connectToWhatsApp, 3000);
        } else {
          console.log("🚪 Logged out. Hapus folder auth/main-bot dan jalankan ulang.");
          process.exit(0);
        }
      }
  
      if (connection === "open") {
        console.clear();
        console.log("✅ Bot berhasil terhubung!");
        console.log("─".repeat(50));
        console.log(`👁️  Memantau ${CONFIG.TARGET_CHANNELS.length} saluran`);
        console.log(`📤 Target ${CONFIG.TARGET_GROUPS.length} grup`);
        console.log(`🔑 Keyword: "${CONFIG.KEYWORD}"`);
        console.log("─".repeat(50));
        console.log("Bot aktif dan siap menerima pesan...\n");
      }
    });
  
    // ============================================
    // LISTENER PESAN
    // ============================================
    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;
  
      for (const message of messages) {
        try {
          await processMessage(sock, message);
        } catch (err) {
          console.error("❌ Error:", err.message);
        }
      }
    });
  }
  
  // ============================================
  // PROSES PESAN
  // ============================================
  async function processMessage(sock, message) {
    const chatId = message.key.remoteJid;
  
    if (!CONFIG.TARGET_CHANNELS.includes(chatId)) return;
  
    const content = extractMessageContent(message);
    if (!content || !content.text) return;
  
    const containsKeyword = content.text
      .toLowerCase()
      .includes(CONFIG.KEYWORD.toLowerCase());
  
    if (!containsKeyword) return;
  
    console.log(`\n🎯 Keyword "${CONFIG.KEYWORD}" ditemukan!`);
    console.log(`📍 Saluran : ${chatId}`);
    console.log(`💬 Pesan   : ${content.text.substring(0, 100)}`);
    console.log(`⏰ Waktu   : ${new Date().toLocaleString("id-ID")}`);
  
    await forwardToGroups(sock, content);
  }
  
  // ============================================
  // EKSTRAK KONTEN
  // ============================================
  function extractMessageContent(message) {
    const msg = message.message;
    if (!msg) return null;
  
    if (msg.conversation) {
      return { type: "text", text: msg.conversation };
    }
  
    if (msg.extendedTextMessage) {
      return { type: "text", text: msg.extendedTextMessage.text };
    }
  
    if (msg.imageMessage) {
      return {
        type: "image",
        text: msg.imageMessage.caption || "",
        media: msg.imageMessage,
      };
    }
  
    if (msg.videoMessage) {
      return {
        type: "video",
        text: msg.videoMessage.caption || "",
        media: msg.videoMessage,
      };
    }
  
    if (msg.documentMessage) {
      return {
        type: "document",
        text: msg.documentMessage.caption || msg.documentMessage.fileName || "",
        media: msg.documentMessage,
        fileName: msg.documentMessage.fileName,
      };
    }
  
    return null;
  }
  
  // ============================================
  // FORWARD KE GRUP
  // ============================================
  async function forwardToGroups(sock, content) {
    const timestamp = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
    });
  
    const header = `📢 *IKUZEEE INFO JOB KAIGO*\n `;
    let success = 0;
    let fail = 0;
  
    for (const groupId of CONFIG.TARGET_GROUPS) {
      try {
        await delay(1000);
  
        if (content.type === "text") {
          await sock.sendMessage(groupId, {
            text: header + content.text,
          });
        } else if (content.type === "image") {
          await sock.sendMessage(groupId, {
            image: { url: content.media.url },
            caption: header + (content.text || ""),
          });
        } else if (content.type === "video") {
          await sock.sendMessage(groupId, {
            video: { url: content.media.url },
            caption: header + (content.text || ""),
          });
        } else if (content.type === "document") {
          await sock.sendMessage(groupId, {
            document: { url: content.media.url },
            caption: header + (content.text || ""),
            fileName: content.fileName,
          });
        }
  
        console.log(`✅ Terkirim ke: ${groupId}`);
        success++;
      } catch (err) {
        console.error(`❌ Gagal ke ${groupId}:`, err.message);
        fail++;
      }
    }
  
    console.log(`📊 Hasil: ${success} berhasil, ${fail} gagal\n`);
  }
  
  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  
  // ============================================
  // START
  // ============================================
  console.log("🤖 WA Bot Kaigo Starting...");
  console.log("─".repeat(50));
  connectToWhatsApp();