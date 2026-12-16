# NoliKorea · 8.0.0 · Update 05

Ứng dụng học tiếng Hàn Seoul 1A với 8 bài, 224 mục, Workbook, luyện nghe và ôn tập. Tiến độ được lưu trên thiết bị. Gemini là tùy chọn.

[Ứng dụng](https://duytrungnguyen06-blip.github.io/NoliKoreav2/) · [Kế hoạch](docs/DEVELOPMENT_PLAN.md) · [Kiểm tra chuyển đổi](docs/MIGRATION.md)

## Chạy tại máy

Dùng Python 3.10+, Node.js 22 trở lên và npm. Đứng ở thư mục gốc của repo, chạy lần lượt các lệnh sau.

```sh
npm test
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

Mở http://127.0.0.1:8000/ để học thử. Mỗi lần sửa mã, chạy lại `npm run build` hoặc `npm test`. Bản dựng tạo lại toàn bộ `site/`. Không lưu dữ liệu cá nhân hay chỉnh sửa trong thư mục đó.

## Chỉnh sửa đúng nơi

| Đường dẫn | Vai trò |
| --- | --- |
| `web/index.html`, `web/app.js` | Giao diện và khởi động ứng dụng |
| `web/modules/`, `web/lib/` | Học, ôn, tìm kiếm, lưu dữ liệu, AI và audio |
| `web/styles/`, `web/styles.css` | Giao diện |
| `web/curriculum.json`, `web/curriculum-data.js` | Hai biểu diễn của cùng giáo trình, kiểm thử yêu cầu nội dung khớp |
| `web/workbook*.js` | Dữ liệu và giao diện bài tập |
| `web/sw.js`, `web/manifest.json` | Cài đặt PWA và sử dụng ngoại tuyến |
| `tools/` | Dựng site và kiểm thử V8 |

Thư mục `dist/`, trang `index.html` ở gốc, `scripts/` và `tests/` thuộc bản cũ. Giữ chúng để đối chiếu. Lệnh `npm run test:legacy` dành riêng cho bộ kiểm thử cũ và cần `npm ci`. Các kiểm thử Node của V8 dùng thư viện chuẩn.

## Phát hành

Mở PR vào `main`. GitHub Actions chạy kiểm thử Node, rồi kiểm tra Chrome ở 1280 và 390 px dưới đường dẫn /NoliKoreav2/. Để chạy kiểm thử trình duyệt tại máy, cài Chrome và Playwright Python 1.56.0 trong môi trường ảo, chạy `python tools/browser.py` sau khi dựng site.

Chỉ job deploy trên `main` có quyền xuất bản. Xem [lịch sử chạy](https://github.com/duytrungnguyen06-blip/NoliKoreav2/actions/workflows/pages.yml). Sau phát hành, thử mở lại ứng dụng trên thiết bị đang lưu tiến độ, kiểm tra bài gần nhất và chỉ nhận cập nhật khi đã kết thúc phiên học. Không đưa khóa Gemini hoặc bản sao dữ liệu cá nhân lên GitHub.
