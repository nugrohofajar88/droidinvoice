# Pioneer CNC Mobile

Aplikasi mobile sederhana berbasis Expo React Native untuk monitoring operasional Pioneer CNC menggunakan endpoint API dari `pioneer-cnc-be`.

## Fitur Utama

- Login menggunakan endpoint backend yang sudah ada
- Dashboard monitor untuk melihat:
  - Pendapatan hari ini
  - Pendapatan bulan ini
  - Pendapatan tahun ini
  - Jumlah transaksi hari ini
  - Ringkasan status invoice dan operasional
- Daftar invoice terbaru
- Detail invoice lengkap beserta riwayat pembayaran
- Daftar pembayaran terbaru
- Detail pembayaran dan lampiran file
- Penyimpanan token login secara aman dengan `expo-secure-store`

## Tech Stack

- Expo
- React Native
- TypeScript
- Axios
- Expo Secure Store

## Struktur Singkat

- `App.tsx` : shell aplikasi, login state, dan navigasi tab sederhana
- `src/config.ts` : konfigurasi base URL API
- `src/services/api.ts` : instance axios dan bearer token
- `src/services/storage.ts` : helper penyimpanan sesi login
- `src/screens/` : screen login, dashboard, invoice, dan pembayaran
- `src/components/` : komponen UI reusable
- `src/utils/format.ts` : helper format rupiah dan tanggal

## Konfigurasi API

Ubah file `src/config.ts` sesuai URL backend:

```ts
export const API_BASE_URL = 'https://invoicev2-be.pioneerlasercutting.com/api';
```

## Menjalankan Project

Install dependency:

```bash
npm install
```

Jalankan Expo:

```bash
npx expo start
```

## Cara Testing di HP

1. Install aplikasi `Expo Go` di Android atau iPhone.
2. Jalankan `npx expo start` dari folder project ini.
3. Scan QR code dari terminal atau browser Expo.
4. Login menggunakan user yang sudah terdaftar di backend.

Karena backend sudah menggunakan domain publik, HP tidak perlu tersambung ke localhost backend. Yang penting HP bisa mengakses internet dan project Expo sedang berjalan.

## Endpoint yang Dipakai

- `POST /api/login`
- `GET /api/dashboard/summary`
- `GET /api/invoices`
- `GET /api/invoices/{id}`
- `GET /api/payments`

## Catatan

- Aplikasi ini saat ini fokus untuk monitoring dan view data.
- Belum ada fitur create, edit, atau approval dari mobile.
- Semua data mengikuti autentikasi token dari backend Laravel API.
