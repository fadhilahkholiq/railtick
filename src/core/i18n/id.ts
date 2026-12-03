import type { Dictionary } from './types';

export const idDictionary: Dictionary = {
  locale: 'id',
  regex: {
    pattern: {
      title: 'Ekspresi Reguler',
      description: 'Pola utama ekspresi reguler',
      emptyDescription: 'Pola kosong (cocok dengan string kosong di setiap posisi)',
    },
    alternative: {
      title: (index) => `Cabang #${index + 1}`,
      description: 'Rangkaian token berurutan yang semuanya harus cocok',
      alternationTitle: 'Alternasi',
      alternationDescription: (count) => `Cocok dengan salah satu dari ${count} cabang alternatif`,
    },
    group: {
      nonCapturingTitle: 'Grup Non-Capturing',
      nonCapturingDescription: 'Mengelompokkan token tanpa menyimpan hasil tangkapan grup',
      capturingTitle: (index) => `Grup #${index}`,
      capturingDescription: (index) => `Menangkap teks yang cocok sebagai grup #${index}`,
      namedCapturingTitle: (name, index) => `Grup ?<${name}> (#${index})`,
      namedCapturingDescription: (name, index) =>
        `Menangkap teks yang cocok dengan nama "${name}" (indeks #${index})`,
      modifiersTitle: (flags) => `Grup Pengubah (?${flags})`,
      modifiersDescription: (flags) => `Menerapkan flag lokal (${flags}) ke pola di dalamnya`,
    },
    assertion: {
      startTitle: 'Awal String',
      startDescription: 'Memastikan posisi berada di awal string input',
      startMultilineDescription: 'Memastikan posisi berada di awal string atau baris (flag m)',
      endTitle: 'Akhir String',
      endDescription: 'Memastikan posisi berada di akhir string input',
      endMultilineDescription: 'Memastikan posisi berada di akhir string atau baris (flag m)',
      wordBoundaryTitle: 'Batas Kata',
      wordBoundaryDescription: 'Memastikan posisi berada di antara karakter kata dan non-kata',
      nonWordBoundaryTitle: 'Bukan Batas Kata',
      nonWordBoundaryDescription: 'Memastikan posisi bukan merupakan batas kata',
      positiveLookaheadTitle: 'Lookahead Positif',
      positiveLookaheadDescription: 'Memastikan teks tepat setelahnya cocok dengan subpola ini',
      negativeLookaheadTitle: 'Lookahead Negatif',
      negativeLookaheadDescription:
        'Memastikan teks tepat setelahnya TIDAK cocok dengan subpola ini',
      positiveLookbehindTitle: 'Lookbehind Positif',
      positiveLookbehindDescription: 'Memastikan teks tepat sebelumnya cocok dengan subpola ini',
      negativeLookbehindTitle: 'Lookbehind Negatif',
      negativeLookbehindDescription:
        'Memastikan teks tepat sebelumnya TIDAK cocok dengan subpola ini',
    },
    characterClass: {
      title: 'Kelas Karakter',
      negatedTitle: 'Kelas Karakter Negasi',
      description: (itemsSummary) => `Cocok dengan satu karakter dari: ${itemsSummary}`,
      negatedDescription: (itemsSummary) =>
        `Cocok dengan satu karakter apa pun SELAIN: ${itemsSummary}`,
      rangeLabel: (from, to) => `${from} hingga ${to}`,
      intersectionLabel: 'Irisan himpunan (&&)',
      subtractionLabel: 'Pengurangan himpunan (--)',
      stringDisjunctionLabel: 'Disjungsi string (\\q{...})',
    },
    characterSet: {
      anyTitle: 'Karakter Apa Saja',
      anyDescription: 'Cocok dengan satu karakter apa pun kecuali pemisah baris (\\n, \\r)',
      anyDotAllDescription: 'Cocok dengan satu karakter apa pun termasuk baris baru (flag s)',
      digitTitle: 'Digit',
      digitDescription: 'Cocok dengan satu angka ASCII (0–9)',
      nonDigitTitle: 'Bukan Digit',
      nonDigitDescription: 'Cocok dengan karakter apa pun selain angka ASCII ([^0-9])',
      wordTitle: 'Karakter Kata',
      wordDescription: 'Cocok dengan huruf, angka, atau garis bawah ([A-Za-z0-9_])',
      nonWordTitle: 'Bukan Karakter Kata',
      nonWordDescription: 'Cocok dengan karakter selain karakter kata ([^A-Za-z0-9_])',
      spaceTitle: 'Spasi Putih',
      spaceDescription: 'Cocok dengan karakter spasi putih (spasi, tab, baris baru)',
      nonSpaceTitle: 'Bukan Spasi Putih',
      nonSpaceDescription: 'Cocok dengan karakter apa pun selain spasi putih',
      unicodePropertyTitle: (property, negate) =>
        negate ? `Non-Properti Unicode \\P{${property}}` : `Properti Unicode \\p{${property}}`,
      unicodePropertyDescription: (property, negate) =>
        negate
          ? `Cocok dengan karakter tanpa properti Unicode "${property}"`
          : `Cocok dengan karakter dengan properti Unicode "${property}"`,
    },
    character: {
      literalTitle: (display) => `Literal "${display}"`,
      literalDescription: (display, codePoint) =>
        `Cocok secara persis dengan karakter "${display}" (${codePoint})`,
      whitespaceCharNames: {
        tab: 'Tab (\\t)',
        newline: 'Baris Baru (\\n)',
        carriageReturn: 'Carriage Return (\\r)',
        verticalTab: 'Tab Vertikal (\\v)',
        formFeed: 'Form Feed (\\f)',
        nullByte: 'Null Byte (\\0)',
        space: 'Spasi',
      },
    },
    quantifier: {
      zeroOrMoreTitle: 'Nol atau lebih (*)',
      oneOrMoreTitle: 'Satu atau lebih (+)',
      optionalTitle: 'Opsional (?)',
      exactTitle: (min) => `Tepat ${min} kali ({${min}})`,
      atLeastTitle: (min) => `Minimal ${min} kali ({${min},})`,
      rangeTitle: (min, max) => `Antara ${min} hingga ${max} kali ({${min},${max}})`,
      greedyLabel: 'greedy',
      lazyLabel: 'lazy',
      description: (targetTitle, min, max, greedy) => {
        const mode = greedy
          ? 'greedy (mencocokkan sebanyak mungkin)'
          : 'lazy (mencocokkan sesedikit mungkin)';
        if (min === 0 && max === Infinity) {
          return `Mengulang "${targetTitle}" 0 kali atau lebih, ${mode}`;
        }
        if (min === 1 && max === Infinity) {
          return `Mengulang "${targetTitle}" 1 kali atau lebih, ${mode}`;
        }
        if (min === 0 && max === 1) {
          return `Mencocokkan "${targetTitle}" 0 atau 1 kali (opsional), ${mode}`;
        }
        if (min === max) {
          return `Mengulang "${targetTitle}" tepat ${min} kali`;
        }
        if (max === Infinity) {
          return `Mengulang "${targetTitle}" minimal ${min} kali, ${mode}`;
        }
        return `Mengulang "${targetTitle}" antara ${min} hingga ${max} kali, ${mode}`;
      },
    },
    backreference: {
      numberedTitle: (ref) => `Referensi Balik \\${ref}`,
      numberedDescription: (ref) =>
        `Cocok dengan teks persis sama yang sebelumnya ditangkap oleh grup #${ref}`,
      namedTitle: (name) => `Referensi Balik \\k<${name}>`,
      namedDescription: (name) =>
        `Cocok dengan teks persis sama yang sebelumnya ditangkap oleh grup "${name}"`,
    },
    errors: {
      emptySyntaxError: 'Sintaks ekspresi reguler tidak valid',
      invalidPatternPrefix: 'Kesalahan sintaks Regex',
    },
  },
  cron: {
    segments: {
      second: { label: 'Detik', description: 'Detik dalam menit (0–59)' },
      minute: { label: 'Menit', description: 'Menit dalam jam (0–59)' },
      hour: { label: 'Jam', description: 'Jam dalam sehari format 24 jam (0–23)' },
      dayOfMonth: { label: 'Tanggal', description: 'Tanggal dalam bulan (1–31)' },
      month: { label: 'Bulan', description: 'Bulan dalam tahun (1–12 atau JAN–DEC)' },
      dayOfWeek: { label: 'Hari', description: 'Hari dalam minggu (0–6/7 atau SUN–SAT)' },
      year: { label: 'Tahun', description: 'Tahun kalender opsional (mis. 1970–2099)' },
    },
    dialects: {
      unix: {
        name: 'Unix Standar',
        summary: 'Cron POSIX/Vixie 5 kolom (menit hingga hari); mendukung 0 & 7 sebagai Minggu.',
      },
      cloudflare: {
        name: 'Cloudflare Cron Triggers',
        summary: 'Ketat 5 kolom dievaluasi dalam UTC; tanpa token Quartz ?, L, W, # atau @macro.',
      },
      github: {
        name: 'GitHub Actions',
        summary: 'Cron POSIX 5 kolom dalam UTC; interval praktis tercepat sekitar ~5 menit.',
      },
      quartz: {
        name: 'Quartz/Extended',
        summary: '6 atau 7 kolom (detik + tahun opsional); mendukung pengubah ?, L, W, dan #.',
      },
    },
    segmentTokens: {
      every: (unit) => `Setiap ${unit.toLowerCase()}`,
      unspecified: 'Tidak ditentukan (?)',
      lastDayOfMonth: 'Hari terakhir bulan ini (L)',
      lastWeekdayOfMonth: 'Hari kerja terakhir (Sen–Jum) bulan ini (LW)',
      lastSpecificWeekday: (day) => `${day} terakhir pada bulan ini`,
      nearestWeekday: (day) => `Hari kerja terdekat (Sen–Jum) dari tanggal ${day}`,
      nthWeekday: (day, nth) => `${day} ke-${nth} pada bulan ini`,
      stepFromStart: (step, unit) => `Setiap ${step} ${unit.toLowerCase()}`,
      stepInRange: (step, start, end) => `Setiap ${step} dari ${start} sampai ${end}`,
      range: (start, end) => `Dari ${start} sampai ${end}`,
      list: (items) => `Pada ${items.join(', ')}`,
      exact: (value) => `Pada ${value}`,
    },
    warnings: {
      domDowOrTrap: {
        title: 'Jebakan "OR" Tanggal + Hari',
        message:
          'Tanggal (DOM) dan Hari (DOW) sama-sama dibatasi. Pada cron Unix, Cloudflare, dan GitHub, jadwal berjalan jika SALAH SATU cocok (logika OR), bukan keduanya sekaligus.',
      },
      impossibleDate: {
        title: 'Tanggal Kalender Mustahil',
        message: (month, day) =>
          `Bulan ${month} tidak pernah memiliki ${day} hari. Jadwal ini tidak akan pernah berjalan.`,
      },
      leapDayOnly: {
        title: 'Jadwal Hari Kabisat',
        message: 'Tanggal 29 Februari hanya terjadi pada tahun kabisat (setiap 4 tahun).',
      },
      highFrequencyMinute: {
        title: 'Jadwal Frekuensi Tinggi',
        message: 'Berjalan setiap menit (1.440 kali per hari). Periksa kuota komputasi Anda.',
      },
      highFrequencySecond: {
        title: 'Jadwal Per Detik',
        message: 'Berjalan setiap detik (86.400 kali per hari). Pastikan eksekusi jauh di bawah 1 detik.',
      },
      githubIntervalNote: {
        title: 'Interval Minimum GitHub Actions',
        message:
          'Workflow terjadwal GitHub Actions tidak dapat berjalan lebih sering dari setiap 5 menit dan dapat tertunda saat antrean padat.',
      },
      quartzQuestionMarkNote: {
        title: 'Konvensi "?" Quartz',
        message:
          'Quartz mewajibkan "?" pada Tanggal atau Hari ketika salah satunya diisi.',
      },
    },
    errors: {
      emptyExpression: 'Ekspresi cron tidak boleh kosong.',
      invalidFieldCount: (expected, actual) =>
        `Diperlukan ${expected} kolom yang dipisahkan spasi, tetapi ditemukan ${actual}.`,
      unsupportedToken: (token, dialect, field) =>
        `Token "${token}" pada ${field} tidak didukung oleh dialek ${dialect}.`,
      invalidFieldValue: (value, field, range) =>
        `Nilai tidak valid "${value}" untuk ${field} (harus ${range}).`,
      quartzMissingQuestionMark:
        'Cron Quartz mewajibkan "?" pada Tanggal atau Hari jika keduanya dibatasi.',
      quartzBothQuestionMark:
        'Cron Quartz tidak mengizinkan "?" pada Tanggal dan Hari secara bersamaan.',
      unsupportedMacro: (macro) =>
        `Makro "${macro}" tidak didukung pada dialek ini; jabarkan ke dalam kolom eksplisit.`,
    },
    relativeTime: {
      now: 'sekarang',
      inPrefix: (formatted) => `dalam ${formatted}`,
      agoSuffix: (formatted) => `${formatted} lalu`,
      days: (n) => `${n}h`,
      hours: (n) => `${n}j`,
      minutes: (n) => `${n}m`,
      seconds: (n) => `${n}d`,
    },
  },
};
