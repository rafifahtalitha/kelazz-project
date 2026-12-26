import { pool } from './db.js';

export async function runMigration() {
  try {
    // 1. Add BIO and AVATAR to PENGGUNA
    const [colsP] = await pool.query('DESCRIBE PENGGUNA');
    const colNamesP = colsP.map((c) => c.Field);

    if (!colNamesP.includes('BIO')) {
      await pool.query("ALTER TABLE PENGGUNA ADD COLUMN BIO VARCHAR(255) DEFAULT 'Mahasiswa Aktif • Semester 3'");
      console.log('✅ Added BIO column to PENGGUNA');
    }

    if (!colNamesP.includes('AVATAR')) {
      await pool.query('ALTER TABLE PENGGUNA ADD COLUMN AVATAR LONGTEXT');
      console.log('✅ Added AVATAR column to PENGGUNA');
    } else {
      const avatarCol = colsP.find((c) => c.Field === 'AVATAR');
      if (avatarCol && !String(avatarCol.Type || '').toLowerCase().includes('longtext')) {
        await pool.query('ALTER TABLE PENGGUNA MODIFY COLUMN AVATAR LONGTEXT NULL');
        console.log('✅ Upgraded AVATAR column on PENGGUNA to LONGTEXT');
      }
    }

    // 2. Add IS_FAVORITE to MATERI
    const [colsM] = await pool.query('DESCRIBE MATERI');
    const colNamesM = colsM.map((c) => c.Field);

    if (!colNamesM.includes('IS_FAVORITE')) {
      await pool.query('ALTER TABLE MATERI ADD COLUMN IS_FAVORITE TINYINT(1) DEFAULT 0');
      console.log('✅ Added IS_FAVORITE column to MATERI');
    }

    // 3. Create LOG_XP table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS LOG_XP (
        ID_LOG VARCHAR(36) NOT NULL,
        ID_PENGGUNA VARCHAR(36) NOT NULL,
        JUMLAH_XP INT NOT NULL,
        KETERANGAN VARCHAR(255),
        LOG_DIBUAT_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (ID_LOG),
        CONSTRAINT FK_LOG_XP_PENGGUNA FOREIGN KEY (ID_PENGGUNA)
          REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✅ Ensured LOG_XP table');

    // 4. Create PUSH_TOKENS table (Praktikum Push Notification)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS PUSH_TOKENS (
        ID_TOKEN INT AUTO_INCREMENT PRIMARY KEY,
        ID_PENGGUNA VARCHAR(36) NOT NULL,
        EXPO_PUSH_TOKEN VARCHAR(255) NOT NULL UNIQUE,
        DIBUAT_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        DIPERBARUI_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT FK_PUSH_TOKEN_PENGGUNA FOREIGN KEY (ID_PENGGUNA)
          REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✅ Ensured PUSH_TOKENS table');

    // 5. Create RUANG_MAIN table (Live Quiz Room)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS RUANG_MAIN (
        ID_RUANG_MAIN VARCHAR(36) NOT NULL,
        ID_PENGGUNA VARCHAR(36) NOT NULL,
        ID_CATATAN VARCHAR(36) NULL,
        KODE_GAME VARCHAR(20) NOT NULL,
        STATUS ENUM('WAITING','ACTIVE','FINISHED') DEFAULT 'WAITING',
        LOG_SOAL LONGTEXT,
        DIBUAT_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (ID_RUANG_MAIN),
        CONSTRAINT FK_RUANG_PENGGUNA FOREIGN KEY (ID_PENGGUNA)
          REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✅ Ensured RUANG_MAIN table');

    // 6. Create PESERTA_MAIN table (Live Quiz Participants)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS PESERTA_MAIN (
        ID_PESERTA VARCHAR(36) NOT NULL,
        ID_RUANG_MAIN VARCHAR(36) NOT NULL,
        ID_PENGGUNA VARCHAR(36) NOT NULL,
        SKOR INT DEFAULT 0,
        LOG_JAWABAN LONGTEXT,
        PESERTA_BERGABUNG_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (ID_PESERTA),
        CONSTRAINT FK_PESERTA_RUANG FOREIGN KEY (ID_RUANG_MAIN)
          REFERENCES RUANG_MAIN (ID_RUANG_MAIN) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT FK_PESERTA_PENGGUNA FOREIGN KEY (ID_PENGGUNA)
          REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✅ Ensured PESERTA_MAIN table');

    // 7. Ensure persisted live quiz state and answer logs exist on older databases.
    const [colsRoom] = await pool.query('DESCRIBE RUANG_MAIN');
    const colNamesRoom = colsRoom.map((c) => c.Field);
    if (!colNamesRoom.includes('LOG_SOAL')) {
      await pool.query('ALTER TABLE RUANG_MAIN ADD COLUMN LOG_SOAL LONGTEXT');
      console.log('✅ Added LOG_SOAL column to RUANG_MAIN');
    }
    await pool.query('ALTER TABLE RUANG_MAIN MODIFY COLUMN LOG_SOAL LONGTEXT');
    await pool.query('ALTER TABLE RUANG_MAIN MODIFY COLUMN KODE_GAME VARCHAR(20) NOT NULL');

    const [colsPM] = await pool.query('DESCRIBE PESERTA_MAIN');
    const colNamesPM = colsPM.map((c) => c.Field);
    if (!colNamesPM.includes('LOG_JAWABAN')) {
      await pool.query('ALTER TABLE PESERTA_MAIN ADD COLUMN LOG_JAWABAN LONGTEXT');
      console.log('✅ Added LOG_JAWABAN column to PESERTA_MAIN');
    }
    await pool.query('ALTER TABLE PESERTA_MAIN MODIFY COLUMN LOG_JAWABAN LONGTEXT');
    if (!colNamesPM.includes('PESERTA_BERGABUNG_PADA')) {
      await pool.query('ALTER TABLE PESERTA_MAIN ADD COLUMN PESERTA_BERGABUNG_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
      console.log('✅ Added PESERTA_BERGABUNG_PADA column to PESERTA_MAIN');
    }

    // Keep the foreign key; nullable room note references still preserve data integrity.
    await pool.query('ALTER TABLE RUANG_MAIN MODIFY COLUMN ID_CATATAN VARCHAR(36) NULL');
    console.log('✅ Ensured RUANG_MAIN.ID_CATATAN allows NULL');

    // 8. Create UNDANGAN_KUIS table for username-based quiz invitations
    await pool.query(`
      CREATE TABLE IF NOT EXISTS UNDANGAN_KUIS (
        ID_UNDANGAN VARCHAR(36) NOT NULL,
        ID_RUANG_MAIN VARCHAR(36) NOT NULL,
        ID_PENGIRIM VARCHAR(36) NOT NULL,
        ID_PENERIMA VARCHAR(36) NOT NULL,
        KODE_GAME VARCHAR(20) NOT NULL,
        JUDUL_KUIS VARCHAR(100),
        STATUS ENUM('PENDING','ACCEPTED','DECLINED') DEFAULT 'PENDING',
        DIBUAT_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (ID_UNDANGAN),
        CONSTRAINT FK_UNDANGAN_RUANG FOREIGN KEY (ID_RUANG_MAIN)
          REFERENCES RUANG_MAIN (ID_RUANG_MAIN) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT FK_UNDANGAN_PENGIRIM FOREIGN KEY (ID_PENGIRIM)
          REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT FK_UNDANGAN_PENERIMA FOREIGN KEY (ID_PENERIMA)
          REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✅ Ensured UNDANGAN_KUIS table');
  } catch (err) {
    console.error('Migration error:', err);
    throw err;
  }
}

// Auto-run if executed directly
if (process.argv[1]?.endsWith('migrate.js')) {
  runMigration().then(() => process.exit(0)).catch(() => process.exit(1));
}
