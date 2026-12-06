# Excel → Google Sheets tanpa login

Pengunjung langsung membuka halaman upload, memilih Excel/CSV, melihat pratinjau dan mendapat tautan Google Sheets. Semua hasil masuk ke satu folder **sheetsupload** milik pengelola. Siapa saja yang memiliki tautan dapat membaca dan mengedit. Pengunjung tidak perlu alamat email maupun akun Google. Pada perangkat bersama, riwayat lokal bisa dihapus melalui tombol Hapus riwayat.

## 1. Hubungkan folder yang sudah ada (sekali di komputer pengelola)

Gunakan Node.js 22.13 atau lebih baru dalam seri 22. Buka Git Bash di dalam folder hasil ekstrak yang berisi package.json.

1. Pilih satu project di Google Cloud Console. Aktifkan **Google Drive API** dan **Google Picker API** di APIs & Services → Library.
2. Di Google Auth Platform lengkapi Branding dan Audience. Untuk Testing tambahkan **akun pengelola saja** ke test users. Untuk pemakaian berkelanjutan selesaikan persyaratan Google dan ubah publishing status menjadi **In production**, kemudian jalankan setup lagi. Refresh token OAuth eksternal untuk scope Drive umumnya kedaluwarsa setelah 7 hari pada mode Testing. Status ini hanya menyangkut izin pengelola.
3. Di Data Access gunakan scope https://www.googleapis.com/auth/drive.file. Buat OAuth client tipe **Web application**. Authorized JavaScript origin: http://127.0.0.1:3210 . Authorized redirect URI: http://127.0.0.1:3210/callback . Tidak ada callback publik di Vercel.
4. Buat API key di project yang sama. Batasi ke **Google Picker API** dan HTTP referrer http://127.0.0.1:3210/* . Catat **Project number** numerik dari dashboard project (berbeda dari Project ID).
5. Jalankan perintah berikut.

```bash
npm ci
cp .env.example .env.local
```

Isi AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, GOOGLE_PICKER_API_KEY dan GOOGLE_CLOUD_PROJECT_NUMBER di .env.local. Kemudian jalankan:

```bash
npm run setup:drive
```

Buka alamat loopback yang dicetak terminal. Login sebagai pengelola, izinkan akses, pilih folder **sheetsupload** yang sudah ada dan dapat ditulisi. Skrip memeriksa nama dan izin folder, lalu mengisi GOOGLE_DRIVE_FOLDER_ID dan GOOGLE_DRIVE_REFRESH_TOKEN secara lokal. Pengelola perlu hak untuk membuat file dan membagikannya sebagai editor publik. Kebijakan Workspace dapat membatasi berbagi ke luar organisasi. Jika akses dicabut, ulangi setup dan perbarui env Vercel.

```bash
npm run dev
```

Buka http://localhost:3000. Gunakan alamat origin yang sama dengan APP_URL.

## 2. Upload ke GitHub dari Git Bash

Buat repository kosong di GitHub. Di folder yang berisi package.json jalankan:

```bash
git init
git add .
git status
git commit -m "Aplikasi konversi spreadsheet publik"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

Ganti USERNAME dan NAMA-REPO. Periksa git status sebelum commit. .env.local, .vercel, file secret OAuth, node_modules dan build diabaikan. GitHub Actions menjalankan lint, TypeScript, unit test, build dan E2E tanpa kredensial asli. Commit isi folder hasil ekstrak sehingga package.json dan .github berada di root repo.

## 3. Deploy ke Vercel

Di Vercel pilih **Add New → Project → Import Git Repository**, pilih repo tadi. Gunakan preset Next.js, Node.js 22.x, root directory yang berisi package.json, install command npm ci dan build command npm run build. Buat database Upstash Redis lalu ambil REST URL dan REST token dengan akses tulis. Tambahkan berikut ke Environment Variables untuk Production sebelum deploy:

| Variabel                                           | Nilai                                                        |
| -------------------------------------------------- | ------------------------------------------------------------ |
| APP_URL                                            | Origin HTTPS produksi, contoh https://nama-proyek.vercel.app |
| AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET                 | OAuth client pengelola                                       |
| GOOGLE_DRIVE_REFRESH_TOKEN, GOOGLE_DRIVE_FOLDER_ID | Dari .env.local setelah setup                                |
| UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN   | Koneksi REST Redis untuk pembatas upload publik              |
| MAX_UPLOAD_MB                                      | 50                                                           |

Gunakan domain yang sama dengan APP_URL saat menguji. Jika domain pertama berbeda, perbarui APP_URL dan redeploy. Simpan nilai sensitif sebagai secret Vercel, tanpa awalan NEXT_PUBLIC_. Dua variabel Picker hanya untuk setup di komputer. Jika mengaktifkan Preview, gunakan kredensial dan origin terpisah untuk preview yang dipercaya. Periksa pengaturan Deployment Protection pada domain produksi jika pengunjung masih diminta login ke Vercel.

## Pemeriksaan

```bash
npm run lint && npm run typecheck && npm test && npm run build
npx playwright install chromium
npm run test:e2e
```

Tes browser menggunakan Drive tiruan dan sesi pengunjung kosong. Untuk uji produksi, buka situs di Incognito, unggah tests/fixtures/multi.xlsx, cek hasil ada di folder yang tepat, lalu buka link dengan browser anonim lain dan ubah sel. Periksa formula, merge dan kedua lembar. Jika unggahan langsung tidak tersedia pada jaringan/browser tertentu, jalur cadangan membatasi file hingga 4 MiB. Lihat docs/DECISIONS.md untuk detail.

Dokumentasi: [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [Google Picker](https://developers.google.com/workspace/drive/picker/guides/overview), [OAuth token expiration](https://developers.google.com/identity/protocols/oauth2#expiration), [GitHub dan Vercel](https://vercel.com/docs/git/vercel-for-github).
