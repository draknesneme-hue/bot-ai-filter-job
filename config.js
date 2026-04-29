module.exports = {
    // ===========================
    // KEYWORD YANG DICARI
    // ===========================
    KEYWORD: "kaigo",
  
    // Case sensitive? false = "Kaigo" / "KAIGO" / "kaigo" semua ke detect
    CASE_SENSITIVE: false,
  
    // ===========================
    // ID SALURAN YANG DIPANTAU
    // Format: "XXXXXXXXXX@newsletter"
    // Kosongkan [] = pantau SEMUA saluran
    // ===========================
    MONITORED_CHANNELS: [
      "XXXXXXXXXX@newsletter", // ganti dengan ID saluran kamu
    ],
  
    // ===========================
    // ID GRUP TUJUAN FORWARD
    // Format: "120363XXXXXXXXXX@g.us"
    // ===========================
    TARGET_GROUP_ID: "120363XXXXXXXXXX@g.us",
  
    // Tampilkan info sumber saluran atau tidak
    // true  = "📡 Nama Saluran" + pesan asli
    // false = pesan asli doang tanpa tambahan
    SHOW_SOURCE_INFO: true,
  };