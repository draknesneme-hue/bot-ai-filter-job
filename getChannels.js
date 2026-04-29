// getChannels.js - Simple Version
const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");

const client = new Client({
  authStrategy: new LocalAuth({ clientId: "wa-auto-forward" }),
  puppeteer: {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  },
});

client.on("qr", (qr) => {
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("✅ Bot aktif!\n");
  console.log("================================================");
  console.log("📌 Cara dapat ID saluran:");
  console.log("================================================");
  console.log("Tunggu saja pesan baru dari saluran yang");
  console.log("kamu ikuti, ID nya akan otomatis muncul disini");
  console.log("================================================\n");
  console.log("⏳ Menunggu pesan dari saluran...\n");
});

const foundChannels = new Set();

client.on("message", async (msg) => {
  const id = msg.from;

  // Deteksi saluran
  if (id.includes("@newsletter")) {

    if (!foundChannels.has(id)) {
      foundChannels.add(id);

      const chat = await msg.getChat().catch(() => null);
      const name = chat?.name || "Tanpa Nama";

      console.log("================================================");
      console.log(`📡 SALURAN DITEMUKAN!`);
      console.log(`   Nama : ${name}`);
      console.log(`   ID   : ${id}`);
      console.log("================================================\n");
    }
  }
});

client.initialize();