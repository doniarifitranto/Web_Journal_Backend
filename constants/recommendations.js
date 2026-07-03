const RECOMMENDATION_DATA = {
  tier_1: {
    level: "Burnout Rendah",
    range: [0, 35],
    focus: "Refleksi & Pencegahan",
    description:
      "User belum stres berat, masih punya kapasitas kognitif untuk mengetik atau membaca.",
    activities: [
      {
        id: "gratitude_jar",
        title: "Toples Rasa Syukur (Gratitude Jar)",
        type: "interactive_input",
        description: "Latih pikiranmu untuk melihat hal-hal positif dengan menuliskan tiga hal kecil yang kamu syukuri hari ini. Mempraktikkan rasa syukur terbukti ampuh untuk meningkatkan mood dan menggeser fokus dari stres harian ke momen-momen bermakna.",
        config: {
          maxInputs: 3,
          animationType: "scale_into_jar",
        },
      },
      {
        id: "affirmation_card_swipe",
        title: "Affirmation Card Swipe",
        type: "swipe_cards",
        description: "Dapatkan dorongan semangat melalui kumpulan afirmasi positif ini. Geser kartu satu per satu untuk meresapi kata-kata yang dirancang khusus untuk membangun kembali rasa percaya diri dan ketenangan batinmu.",
        config: {
          cards: [
            "Aku sudah melakukan yang terbaik hari ini.",
            "Istirahat adalah bagian dari produktivitas.",
            "Tidak apa-apa jika hari ini tidak berjalan sesuai rencana.",
          ],
        },
      },
      {
        id: "micro_habit_checklist",
        title: "Interactive Micro-Habit Checklist",
        type: "checklist",
        description:
          "Jaga momentum positifmu dengan menyelesaikan tugas-tugas kecil yang mudah dilakukan. Checklist ini membantu kamu tetap produktif tanpa merasa terbebani, memberikan sensasi pencapaian kecil yang berarti.",
        config: {
          items: [
            "Minum air putih",
            "Lihat tanaman hijau",
            "Peregangan 1 menit",
          ],
        },
      },
    ],
  },
  tier_2: {
    level: "Burnout Sedang",
    range: [36, 70],
    focus: "Ketenangan Aktif & Grounding",
    description:
      "User mulai merasa jenuh dan cemas. Butuh dialihkan dari pikirannya lewat panduan fisik yang terstruktur.",
    activities: [
      {
        id: "box_breathing",
        title: "Box Breathing (4-4-4-4)",
        type: "breathing_exercise",
        description:
          "Box Breathing adalah teknik pernapasan taktis untuk menenangkan sistem saraf pusat. Dengan pola 4 detik menarik napas, menahan, menghembuskan, dan menahan kembali, teknik ini sangat efektif meredakan cemas dan mengembalikan fokus.",
        config: {
          pattern: [4000, 4000, 4000, 4000],
          instructions: ["Tarik Napas", "Tahan", "Hembuskan", "Tahan"],
        },
      },
      {
        id: "478_breathing",
        title: "4-7-8 Breathing (Deep Calming)",
        type: "breathing_exercise",
        description:
          "Dikenal sebagai teknik relaksasi napas dalam, pola 4-7-8 dirancang khusus untuk menurunkan detak jantung dengan cepat. Latihan ini membantu membawa tubuh ke kondisi relaksasi mendalam, sangat cocok saat merasa tertekan.",
        config: {
          pattern: [4000, 7000, 8000],
          instructions: ["Tarik Napas", "Tahan", "Hembuskan perlahan"],
        },
      },
      {
        id: "54321_grounding",
        title: "5-4-3-2-1 Grounding Technique",
        type: "stepper",
        description: "Teknik 5-4-3-2-1 membantu menarik pikiranmu yang sedang cemas kembali ke momen saat ini (mindfulness). Melalui identifikasi objek di sekitarmu menggunakan panca indera, kamu bisa memutus siklus kepanikan dengan cepat.",
        config: {
          steps: [
            "Sebutkan 5 benda yang kamu lihat.",
            "Sebutkan 4 benda yang bisa kamu sentuh.",
            "Sebutkan 3 hal yang bisa kamu dengar.",
            "Sebutkan 2 hal yang bisa kamu cium baunya.",
            "Sebutkan 1 hal yang bisa kamu kecap/rasakan.",
          ],
        },
      },
      {
        id: "finger_pace_clicker",
        title: "Finger Pace Clicker",
        type: "rhythmic_tap",
        description:
          "Ritme fisik sangat memengaruhi ritme jantung. Dengan mengetuk layar mengikuti tempo lambat yang disediakan, kamu secara tidak langsung membimbing detak jantung dan pikiranmu untuk ikut melambat dan menjadi lebih tenang.",
        config: {
          targetBPM: 60,
        },
      },
    ],
  },
  tier_3: {
    level: "Burnout Tinggi",
    range: [71, 100],
    focus: "Pelepasan & Relaksasi Sensorik Minimal",
    description:
      "User lelah mental ekstrem. Fokus pada stimulasi audio dan visual minimalis.",
    activities: [
      {
        id: "body_scan_meditation",
        title: "Body Scan Meditation",
        type: "audio_guided",
        description:
          "Lepaskan segala beban kognitifmu. Dengarkan panduan audio ini sambil memejamkan mata di depan layar yang meredup. Meditasi ini akan menuntunmu merilekskan setiap ketegangan otot dari ujung kepala hingga kaki secara perlahan.",
        config: {
          audioUrl: "https://your-server.com/audios/body_scan.mp3",
          durationSeconds: 300,
          fadeScreen: true,
        },
      },
      {
        id: "pmr_visual_guide",
        title: "Progressive Muscle Relaxation (PMR)",
        type: "audio_visual_sync",
        description:
          "Progressive Muscle Relaxation (PMR) adalah metode sistematis untuk melepaskan stres fisik. Ikuti panduan visual dan audio untuk secara sadar mengencangkan lalu melepaskan ketegangan pada kelompok otot utama.",
        config: {
          audioUrl: "https://your-server.com/audios/pmr.mp3",
          timeline: [
            { time: 10, part: "shoulders", action: "tense" },
            { time: 15, part: "shoulders", action: "relax" },
            { time: 25, part: "hands", action: "tense" },
          ],
        },
      },
      {
        id: "ambient_sound_mixer",
        title: "Ambient Sound Mixer",
        type: "sound_mixer",
        description:
          "Ciptakan zona tenangmu sendiri dengan kombinasi suara alam yang rileks. Mengontrol suasana audio di sekitarmu dapat memblokir kebisingan pemicu stres dan memberikan ruang sensorik yang aman untuk memulihkan energi mentalmu.",
        config: {
          sounds: [
            {
              id: "rain",
              label: "Hujan",
              url: "https://your-server.com/audios/rain.mp3",
            },
            {
              id: "waves",
              label: "Ombak",
              url: "https://your-server.com/audios/waves.mp3",
            },
            {
              id: "wind",
              label: "Angin Nocturnal",
              url: "https://your-server.com/audios/wind.mp3",
            },
            {
              id: "white_noise",
              label: "White Noise",
              url: "https://your-server.com/audios/white_noise.mp3",
            },
          ],
        },
      },
    ],
  },
};

module.exports = {
  RECOMMENDATION_DATA,
};
