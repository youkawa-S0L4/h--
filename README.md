# Hentai Aggregator (Open Source) – v7 Pro

Tổng hợp link hentai thế giới, phân loại rõ ràng theo ngôn ngữ.

## 🆕 Tính năng v7 Pro

### Giao diện & UX
- 🔞 Age-gate xác nhận 18+ (session-based)
- 🌙 Dark/Light mode + tự động lưu
- 🌐 Đa ngôn ngữ UI (Việt / Anh)
- 📊 Stats bar với animation đếm số
- ☁️ Tag cloud – click để lọc nhanh
- ▦/☰ Chuyển đổi view lưới / danh sách
- 💀 Skeleton loading khi tải dữ liệu
- 🔔 Toast notification thay alert
- ✨ Highlight từ khóa tìm kiếm

### Tính năng nâng cao
- 🔍 Search debounce 200ms
- 📄 Load-more phân trang (24/trang)
- ❤️ Favorites + 📝 Ghi chú cá nhân cho từng trang
- 🕒 History (tối đa 15) + đếm số lượt xem
- 🎲 Random site (nút FAB + phím R)
- 📤 Export/Import đầy đủ (fav + history + notes + viewed count)
- ⌨️ Phím tắt: `Ctrl+K` tìm kiếm, `Esc` đóng, `R` random
- 📲 PWA – cài đặt như app, service worker cache

### Kỹ thuật
- Chống XSS (escape HTML, addEventListener)
- Validate + giới hạn import data
- noindex/nofollow, og:tags, favicon
- File build inline cho chế độ file://

## Chạy

**Server (khuyên dùng):**
```bash
npx serve .
# hoặc python -m http.server 8080
```

**Mở trực tiếp file://** – dùng bản `hentai-aggregator-file-build/`

## Deploy
Netlify / Vercel / GitHub Pages

## License
MIT
