Untuk memulai proxy dan server:
1. Buat file .env dengan format:
      ADMIN_USERNAME=nama
      ADMIN_PASSWORD=password
      PROXY_SECRET=random string
3. jalankan command node --env-file=.env ReverseProxy
4. jalankan command node --env-file=.env konten
5. tambahkan root-ca.pem ke trusted certificates pada browser
6. buka link https://localhost:8080
