import makeWASocket, {
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
  } from "@whiskeysockets/baileys";
  import pino from "pino";
  import { Boom } from "@hapi/boom";
  import readline from "readline";
  import qrcode from "qrcode-terminal";
  
  const logger = pino({ level: "silent" });
  const AUTH_FOLDER = "./auth/get-ids";
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  function question(prompt) {
    return new Promise((resolve) => rl.question(prompt, resolve));
  }
  
  async function connectAndGetIds() {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    const { version } = await fetchLatestBaileysVersion();
  
    const sock = makeWASocket({
      version,
      logger,
      printQRInTerminal: false, // matikan deprecated option
      auth: state,
      browser: ["Get IDs Tool", "Chrome", "1.0.0"],
    });
  
    sock.ev.on("creds.update", saveCreds);
  
    sock.ev.on("connection.update", async (update) => {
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
  
        console.log("❌ Koneksi terputus:", lastDisconnect?.error?.message);
  
        if (shouldReconnect) {
          console.log("🔄 Reconnecting...");
          setTimeout(connectAndGetIds, 3000);
        } else {
          console.log("🚪 Logged out. Hapus folder auth/get-ids lalu jalankan ulang.");
          process.exit(0);
        }
      }
  
      if (connection === "open") {
        console.clear();
        console.log("✅ Berhasil terhubung!");
        console.log("─".repeat(50));
        await showMenu(sock);
      }
    });
  
    // Monitor pesan masuk (untuk capture ID saluran)
    sock.ev.on("messages.upsert", ({ messages }) => {
      for (const msg of messages) {
        if (msg.key.fromMe) continue;
        logIncomingMessage(msg);
      }
    });
  }
  
  // ============================================
  // MENU UTAMA
  // ============================================
  async function showMenu(sock) {
    while (true) {
      console.log("\n╔══════════════════════════════╗");
      console.log("║     📋 MENU ID FINDER        ║");
      console.log("╠══════════════════════════════╣");
      console.log("║ 1. Lihat semua grup          ║");
      console.log("║ 2. Cari grup berdasar nama   ║");
      console.log("║ 3. Monitor pesan masuk       ║");
      console.log("║ 4. Export semua ID ke file   ║");
      console.log("║ 0. Keluar                    ║");
      console.log("╚══════════════════════════════╝");
  
      const choice = await question("\nPilih menu (0-4): ");
  
      switch (choice.trim()) {
        case "1":
          await getAllGroups(sock);
          break;
        case "2":
          await searchGroup(sock);
          break;
        case "3":
          await monitorMessages(sock);
          break;
        case "4":
          await exportAllIds(sock);
          break;
        case "0":
          console.log("👋 Sampai jumpa!");
          rl.close();
          process.exit(0);
        default:
          console.log("❌ Pilihan tidak valid!");
      }
    }
  }
  
  // ============================================
  // LIHAT SEMUA GRUP
  // ============================================
  async function getAllGroups(sock) {
    console.log("\n⏳ Mengambil daftar grup...");
  
    try {
      const chats = await sock.groupFetchAllParticipating();
      const groups = Object.values(chats);
  
      if (groups.length === 0) {
        console.log("❌ Tidak ada grup ditemukan.");
        await question("\nTekan Enter untuk kembali...");
        return;
      }
  
      console.log(`\n📦 Total Grup: ${groups.length}`);
      console.log("─".repeat(75));
      console.log("No".padEnd(5) + "Nama Grup".padEnd(45) + "ID");
      console.log("─".repeat(75));
  
      groups.forEach((group, index) => {
        const no = (index + 1).toString().padEnd(5);
        const name = (group.subject || "Unknown").substring(0, 43).padEnd(45);
        console.log(`${no}${name}${group.id}`);
      });
  
      console.log("─".repeat(75));
    } catch (err) {
      console.error("❌ Error:", err.message);
    }
  
    await question("\nTekan Enter untuk kembali...");
  }
  
  // ============================================
  // CARI GRUP
  // ============================================
  async function searchGroup(sock) {
    const keyword = await question("\n🔍 Masukkan nama grup: ");
    if (!keyword.trim()) {
      console.log("❌ Keyword kosong!");
      return;
    }
  
    console.log(`\n⏳ Mencari "${keyword}"...`);
  
    try {
      const chats = await sock.groupFetchAllParticipating();
      const groups = Object.values(chats);
      const results = groups.filter((g) =>
        g.subject?.toLowerCase().includes(keyword.toLowerCase())
      );
  
      if (results.length === 0) {
        console.log(`❌ Grup "${keyword}" tidak ditemukan.`);
      } else {
        console.log(`\n✅ Ditemukan ${results.length} grup:\n`);
        results.forEach((group, i) => {
          console.log(`${i + 1}. 📌 Nama    : ${group.subject}`);
          console.log(`   🔑 ID      : ${group.id}`);
          console.log(`   👥 Anggota : ${group.participants?.length || 0} orang`);
          console.log("─".repeat(50));
        });
      }
    } catch (err) {
      console.error("❌ Error:", err.message);
    }
  
    await question("\nTekan Enter untuk kembali...");
  }
  
  // ============================================
  // MONITOR PESAN (untuk dapat ID saluran)
  // ============================================
  async function monitorMessages(sock) {
    console.log("\n👁️  MODE MONITOR AKTIF");
    console.log("─".repeat(50));
    console.log("💡 Cara dapat ID Saluran:");
    console.log("   Buka saluran di HP kamu, ID akan muncul di sini");
    console.log("─".repeat(50));
    console.log("Tekan Enter untuk berhenti monitoring...\n");
  
    const monitorListener = ({ messages }) => {
      for (const msg of messages) {
        logIncomingMessage(msg);
      }
    };
  
    sock.ev.on("messages.upsert", monitorListener);
    await question("");
    sock.ev.off("messages.upsert", monitorListener);
    console.log("⏹️  Monitor dihentikan.");
  }
  
  // ============================================
  // LOG PESAN MASUK
  // ============================================
  function logIncomingMessage(msg) {
    const chatId = msg.key.remoteJid;
    if (!chatId) return;
  
    const isChannel = chatId.endsWith("@newsletter");
    const isGroup = chatId.endsWith("@g.us");
    const isPrivate = chatId.endsWith("@s.whatsapp.net");
  
    let type = "❓ Unknown";
    if (isChannel) type = "📢 SALURAN";
    if (isGroup) type = "👥 GRUP";
    if (isPrivate) type = "👤 Private";
  
    const msgObj = msg.message;
    let text = "[kosong]";
    if (msgObj?.conversation) text = msgObj.conversation;
    else if (msgObj?.extendedTextMessage?.text) text = msgObj.extendedTextMessage.text;
    else if (msgObj?.imageMessage?.caption) text = "[Gambar] " + (msgObj.imageMessage.caption || "");
    else if (msgObj?.videoMessage?.caption) text = "[Video] " + (msgObj.videoMessage.caption || "");
    else if (msgObj) text = "[Media]";
  
    const timestamp = new Date().toLocaleString("id-ID");
  
    console.log(`\n${"=".repeat(55)}`);
    console.log(`⏰ ${timestamp}`);
    console.log(`🏷️  Tipe  : ${type}`);
    console.log(`🔑 ID    : ${chatId}`);
    console.log(`💬 Pesan : ${text.substring(0, 80)}`);
    console.log(`${"=".repeat(55)}`);
  }
  
  // ============================================
  // EXPORT ID KE FILE
  // ============================================
  async function exportAllIds(sock) {
    const fs = await import("fs");
    console.log("\n⏳ Mengambil semua data...");
  
    try {
      const chats = await sock.groupFetchAllParticipating();
      const groups = Object.values(chats);
  
      let output = `# WA IDs Export\n`;
      output += `# Tanggal: ${new Date().toLocaleString("id-ID")}\n\n`;
      output += `## DAFTAR GRUP (${groups.length})\n`;
      output += `${"─".repeat(60)}\n`;
  
      groups.forEach((group, i) => {
        output += `${i + 1}. Nama    : ${group.subject}\n`;
        output += `   ID      : ${group.id}\n`;
        output += `   Anggota : ${group.participants?.length || 0}\n\n`;
      });
  
      output += `\n## CATATAN SALURAN\n`;
      output += `# Gunakan menu Monitor untuk mendapatkan ID saluran\n`;
      output += `# Format ID saluran: 120363xxxxxxxxx@newsletter\n`;
  
      const fileName = `ids-export-${Date.now()}.txt`;
      fs.default.writeFileSync(fileName, output, "utf8");
  
      console.log(`\n✅ Berhasil export ke: ${fileName}`);
      console.log(`📦 Total grup: ${groups.length}`);
    } catch (err) {
      console.error("❌ Error:", err.message);
    }
  
    await question("\nTekan Enter untuk kembali...");
  }
  
  // ============================================
  // START
  // ============================================
  console.log("🔍 WA ID Finder Tool");
  console.log("─".repeat(50));
  connectAndGetIds();