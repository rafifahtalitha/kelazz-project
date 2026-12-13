/*==============================================================*/
/* DBMS name:     MySQL 5.0 / 8.0                               */
/* Skema Kelazz - Revisi Dosen + Log Soal (Nama DB Baru)       */
/*==============================================================*/

DROP DATABASE IF EXISTS db_kelazz_v2;
CREATE DATABASE db_kelazz_v2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE db_kelazz_v2;

DROP TABLE IF EXISTS BUTIR_SOAL;
DROP TABLE IF EXISTS PESERTA_MAIN;
DROP TABLE IF EXISTS RUANG_MAIN;
DROP TABLE IF EXISTS CATATAN;
DROP TABLE IF EXISTS MATERI;
DROP TABLE IF EXISTS PENGGUNA;

/*==============================================================*/
/* Table: PENGGUNA                                              */
/*==============================================================*/
CREATE TABLE PENGGUNA
(
   ID_PENGGUNA          VARCHAR(36) NOT NULL,
   NAMA_PENGGUNA        VARCHAR(100) NOT NULL,
   EMAIL                VARCHAR(150) NOT NULL UNIQUE,
   PASSWORD_HASH        VARCHAR(255) NOT NULL,
   TOTAL_XP             INT DEFAULT 0,
   STREAK_HARIAN        INT DEFAULT 0,
   BIO                  VARCHAR(255) DEFAULT 'Mahasiswa Aktif • Semester 3',
   AVATAR               VARCHAR(50) DEFAULT '👨‍🎓',
   TANGGAL_TERAKHIR_AKTIF DATE,
   AKUN_DIBUAT_PADA     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_PENGGUNA)
);

/*==============================================================*/
/* Table: MATERI                                                */
/*==============================================================*/
CREATE TABLE MATERI
(
   ID_MATERI            VARCHAR(36) NOT NULL,
   ID_PENGGUNA          VARCHAR(36) NOT NULL,
   DESKRIPSI            TEXT,
   NAMA_MATERI          VARCHAR(50) NOT NULL,
   IS_FAVORITE          TINYINT(1) DEFAULT 0,
   MATERI_DIBUAT_PADA   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_MATERI)
);

/*==============================================================*/
/* Table: CATATAN                                               */
/*==============================================================*/
CREATE TABLE CATATAN
(
   ID_CATATAN           VARCHAR(36) NOT NULL,
   ID_MATERI            VARCHAR(36) NOT NULL,
   JUDUL                VARCHAR(255) NOT NULL,
   JENIS_SUMBER         VARCHAR(20) NOT NULL,
   URL_BERKAS           TEXT,
   ISI_CATATAN          TEXT NOT NULL,
   ALUR_ROADMAP         TEXT NOT NULL,
   CATATAN_DIBUAT_PADA  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_CATATAN)
);

/*==============================================================*/
/* Table: BUTIR_SOAL                                            */
/*==============================================================*/
CREATE TABLE BUTIR_SOAL
(
   ID_SOAL              VARCHAR(36) NOT NULL,
   ID_CATATAN           VARCHAR(36) NOT NULL,
   PERTANYAAN           TEXT NOT NULL,
   PILIHAN_JAWABAN      TEXT NOT NULL,
   JAWABAN_BENAR        INT NOT NULL,
   PEMBAHASAN           TEXT,
   PRIMARY KEY (ID_SOAL)
);

/*==============================================================*/
/* Table: RUANG_MAIN                                            */
/*==============================================================*/
CREATE TABLE RUANG_MAIN
(
   ID_RUANG_MAIN        VARCHAR(36) NOT NULL,
   ID_PENGGUNA          VARCHAR(36) NOT NULL,
   ID_CATATAN           VARCHAR(36),
   KODE_GAME            VARCHAR(20) NOT NULL,
   STATUS               VARCHAR(20) NOT NULL DEFAULT 'WAITING',
   LOG_SOAL             LONGTEXT,
   RUANG_DIBUAT_PADA    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_RUANG_MAIN)
);

/*==============================================================*/
/* Table: PESERTA_MAIN                                          */
/*==============================================================*/
CREATE TABLE PESERTA_MAIN
(
   ID_PESERTA           VARCHAR(36) NOT NULL,
   ID_RUANG_MAIN        VARCHAR(36) NOT NULL,
   ID_PENGGUNA          VARCHAR(36) NOT NULL,
   SKOR                 INT DEFAULT 0,
   LOG_JAWABAN          LONGTEXT,
   PESERTA_BERGABUNG_PADA TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_PESERTA)
);

/*==============================================================*/
/* Table: LOG_XP                                                */
/*==============================================================*/
CREATE TABLE LOG_XP
(
   ID_LOG               VARCHAR(36) NOT NULL,
   ID_PENGGUNA          VARCHAR(36) NOT NULL,
   JUMLAH_XP            INT NOT NULL,
   KETERANGAN           VARCHAR(255),
   LOG_DIBUAT_PADA      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_LOG)
);

/*==============================================================*/
/* Table: PUSH_TOKENS (Praktikum Notifikasi Expo + FCM)         */
/*==============================================================*/
CREATE TABLE IF NOT EXISTS PUSH_TOKENS
(
   ID_TOKEN             INT AUTO_INCREMENT PRIMARY KEY,
   ID_PENGGUNA          VARCHAR(36) NOT NULL,
   EXPO_PUSH_TOKEN      VARCHAR(255) NOT NULL UNIQUE,
   DIBUAT_PADA          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   DIPERBARUI_PADA      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

/*==============================================================*/
/* Table: UNDANGAN_KUIS (Undangan Live Quiz berbasis Username)  */
/*==============================================================*/
CREATE TABLE IF NOT EXISTS UNDANGAN_KUIS
(
   ID_UNDANGAN          VARCHAR(36) NOT NULL,
   ID_RUANG_MAIN        VARCHAR(36) NOT NULL,
   ID_PENGIRIM          VARCHAR(36) NOT NULL,
   ID_PENERIMA          VARCHAR(36) NOT NULL,
   KODE_GAME            VARCHAR(20) NOT NULL,
   JUDUL_KUIS           VARCHAR(100),
   STATUS               ENUM('PENDING','ACCEPTED','DECLINED') DEFAULT 'PENDING',
   DIBUAT_PADA          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   PRIMARY KEY (ID_UNDANGAN)
);

/*==============================================================*/
/* Foreign Keys / Relations                                     */
/*==============================================================*/
ALTER TABLE MATERI ADD CONSTRAINT FK_MEMILIKI_MATERI FOREIGN KEY (ID_PENGGUNA)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE CATATAN ADD CONSTRAINT FK_MENYIMPAN_CATATAN FOREIGN KEY (ID_MATERI)
      REFERENCES MATERI (ID_MATERI) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE BUTIR_SOAL ADD CONSTRAINT FK_MENGHASILKAN_BUTIR_SOAL FOREIGN KEY (ID_CATATAN)
      REFERENCES CATATAN (ID_CATATAN) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE RUANG_MAIN ADD CONSTRAINT FK_DIGUNAKAN_DI_RUANG FOREIGN KEY (ID_CATATAN)
      REFERENCES CATATAN (ID_CATATAN) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE RUANG_MAIN ADD CONSTRAINT FK_MENJADI_HOST FOREIGN KEY (ID_PENGGUNA)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE PESERTA_MAIN ADD CONSTRAINT FK_PESERTA_MAIN FOREIGN KEY (ID_RUANG_MAIN)
      REFERENCES RUANG_MAIN (ID_RUANG_MAIN) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE PESERTA_MAIN ADD CONSTRAINT FK_PESERTA_MAIN2 FOREIGN KEY (ID_PENGGUNA)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE LOG_XP ADD CONSTRAINT FK_LOG_XP_PENGGUNA FOREIGN KEY (ID_PENGGUNA)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE PUSH_TOKENS ADD CONSTRAINT FK_PUSH_TOKENS_PENGGUNA FOREIGN KEY (ID_PENGGUNA)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE UNDANGAN_KUIS ADD CONSTRAINT FK_UNDANGAN_RUANG FOREIGN KEY (ID_RUANG_MAIN)
      REFERENCES RUANG_MAIN (ID_RUANG_MAIN) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE UNDANGAN_KUIS ADD CONSTRAINT FK_UNDANGAN_PENGIRIM FOREIGN KEY (ID_PENGIRIM)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE UNDANGAN_KUIS ADD CONSTRAINT FK_UNDANGAN_PENERIMA FOREIGN KEY (ID_PENERIMA)
      REFERENCES PENGGUNA (ID_PENGGUNA) ON DELETE CASCADE ON UPDATE CASCADE;