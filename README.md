# NoliKorea · 9.9.0 · Seoul 1A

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
| `tools/` | Dựng site và kiểm thử V9 |

Thư mục `dist/`, trang `index.html` ở gốc, `scripts/` và `tests/` thuộc bản cũ. Giữ chúng để đối chiếu. Lệnh `npm run test:legacy` dành riêng cho bộ kiểm thử cũ và cần `npm ci`. Các kiểm thử Node của V9 dùng thư viện chuẩn.

## Phát hành

Mở PR vào `main`. GitHub Actions chạy kiểm thử Node, rồi kiểm tra Chrome ở 1280 và 390 px dưới đường dẫn /NoliKoreav2/. Để chạy kiểm thử trình duyệt tại máy, cài Chrome và Playwright Python 1.56.0 trong môi trường ảo, chạy `python tools/browser.py` sau khi dựng site.

Chỉ job deploy trên `main` có quyền xuất bản. Xem [lịch sử chạy](https://github.com/duytrungnguyen06-blip/NoliKoreav2/actions/workflows/pages.yml). Sau phát hành, thử mở lại ứng dụng trên thiết bị đang lưu tiến độ, kiểm tra bài gần nhất và chỉ nhận cập nhật khi đã kết thúc phiên học. Không đưa khóa Gemini hoặc bản sao dữ liệu cá nhân lên GitHub.

## Học với V9

- Chọn **Hôm nay** để tiếp tục bài đang học. Mở **Nghe ngoại tuyến** khi có mạng và đợi bộ track của bài hiện **Đã tải**. Các tệp giọng đọc, hình hoặc dịch vụ AI chưa tải vẫn có thể cần mạng.
- Vào **Ôn tập → Sổ lỗi Workbook → Làm lại câu này**. Một lần sai đặt lịch sau 10 phút. Khi sửa đúng, ôn tiếp sau một ngày. Đúng thêm lần nữa khi đến hạn sẽ đưa câu ra khỏi danh sách.
- Bản xuất V9 gồm cả Workbook. Nhập bản V8 thiếu Workbook sẽ giữ phần Workbook hiện có trên thiết bị. Bản ghi V8 cũ được giữ nguyên khi nâng cấp. Hãy lưu bản xuất trước khi đổi phiên bản.

## Nghiệm thu phát hành

Thử trên Safari iPhone đã cài PWA và Chrome Android với hồ sơ thử. Mở V8, lưu một bài dở và đáp án Workbook, xuất dữ liệu. Nhận cập nhật khi đóng màn học, kiểm tra tiến độ và tải audio. Chuyển chế độ máy bay, làm bài, đóng và mở lại. Kiểm tra lịch và XP sau khi nhập bản sao V9 vào hồ sơ sạch. Thử Gemini riêng bằng khóa thử. Không ghi khóa vào log. Nếu phải quay lại V8, hoàn tác mã và khôi phục bản sao trước nâng cấp trên hồ sơ thử trước khi sử dụng dữ liệu thật.

## Kế hoạch giao diện 9.0.1

1. **Hôm nay và điều hướng**. Năm đích chính dùng chung thanh bên trên máy tính và thanh dưới trên điện thoại. Cài đặt ở Cá nhân. Đổi giao diện theo sở thích đã lưu.
2. **Học từng mục**. Chọn Bắt đầu học hoặc Giáo trình → một bài → Học từng mục. Thử nghe, nói, đánh dấu, chuyển mục, xem danh sách và mở lại. Vị trí đọc theo mã mục nằm trong reading9 của dữ liệu bổ sung. Việc xem thẻ không ghi điểm hoặc đổi lịch ôn. Mục cuối chuyển sang Ghi nhớ.
3. **Luyện tập và ôn**. Từ Hôm nay có thể mở nghe, nói, bài tập hoặc xem câu sai. Trong Workbook, phát audio trước khi đặt A rồi B cách nhau ít nhất nửa giây. Chọn Tắt lặp để nghe tiếp. Dùng tốc độ 0,5× đến 1,25×.
4. **Kiểm thử**. Chạy npm test và tools/browser.py với hồ sơ mới, dữ liệu V8, màn hình 320, 390 và 1280 px. Kiểm tra lại Bài 6 khi ngoại tuyến, chuyển tối, lưu mục, chuyển sang Ghi nhớ và mở lại. Trước phát hành, kiểm tra cảm ứng, quyền micro và bàn phím trên điện thoại thật. Hoàn tác bằng bản 9.0.0 sau khi xuất dữ liệu.

Hình minh họa được tạo riêng cho tám chủ đề Seoul 1A. Mẫu câu lấy từ dữ liệu bài, tùy mục có thể chỉ có cụm từ. Chưa căn thời gian từng câu trong bản thu.

## Studio 9.0.2 đến 9.0.5

- 9.0.2 thêm minh họa cho thẻ bài và hiệu ứng ngắn theo tùy chọn giảm chuyển động của hệ điều hành.
- 9.0.3 mở luyện nói, đề nghe theo nhóm bài và tải audio từ Giáo trình. Trong Workbook, mở Chọn câu để xem kết quả hoặc chuyển đến câu chưa làm.
- 9.0.4 thêm chuyển câu, nghe lại, tạm dừng, tốc độ và khoảng nghỉ cho Shadowing. Tiếp tục phát lại từ đầu câu đang nghe.
- 9.0.5 hiển thị ngày học trong tuần gần nhất, cấp tiếp theo và phụ kiện Noli trong Tiến độ.

## Kế hoạch và nghiệm thu 9.1.0

1. 9.0.6 cải thiện vùng chạm, bố cục ngang và việc dừng micro khi rời bài. Kiểm tra quyền cấp muộn, lỗi khởi tạo và tải audio ngoại tuyến.
2. 9.1.0 vuốt ngang trên thẻ từ, ẩn nghĩa kèm bản dịch ví dụ, mở hội thoại và ngữ pháp từ thẻ. Kiểm tra cuộn dọc, đổi chiều vuốt, thu gọn ví dụ và chuyển sang hội thoại.
3. Trên iPhone thật, thử Safari và ứng dụng đã thêm vào màn hình chính. Xoay ngang, mở bàn phím, từ chối rồi cấp quyền micro, chuyển ứng dụng khi thu, quay lại thu và nghe bản thu. Xác nhận không còn chỉ báo micro khi rời bài.

## Noli Voice 9.5.0 · Luyện tập → Noli Voice

- 9.2 ôn 5 từ hai chiều hoặc nghe và viết. Tổng kết theo thời gian phiên, kết quả lần đầu, gợi ý và câu mẫu.
- 9.3 ưu tiên mục có tỷ lệ chưa khớp cao. Thống kê riêng trong coach95, không sửa lịch ôn SRS. Lưu số lượt khi kết thúc, không lưu lời thoại vào tiến độ.
- 9.4 có 24 kịch bản ngắn, ba tình huống mỗi bài. Đáp án đối chiếu mẫu sau khi bỏ khoảng trắng và dấu câu. Không dùng để kết luận trình độ hay phát âm. Chế độ tự do dùng Gemini theo lượt, cần mạng và khóa riêng.
- 9.5 ba giọng điệu điều chỉnh tốc độ giọng đọc và hướng dẫn AI. Bật micro để tự gửi từng lượt, chạm Micro khi Noli đang nói để ngắt lời. Nhận giọng và phát âm tùy thiết bị, có thể cần mạng. Kịch bản bằng chữ hoạt động ngoại tuyến sau khi tải ứng dụng.

## Kế hoạch triển khai 9.5.2 đến 9.9

Các chặng dưới đây được gộp vào bản 9.9.0 để chỉ phải cập nhật bộ nhớ ngoại tuyến một lần.

| Chặng | Thay đổi | Nghiệm thu |
|---|---|---|
| 9.5.2 | Cài đặt có kho IndexedDB giữ lần lưu đầu tiên trong tối đa 7 ngày có thay đổi. Xuất, phục hồi hoặc xóa riêng bản sao. Quản lý dung lượng audio. | Kiểm tra dữ liệu cũ, xung đột tab, xuất và nhập. Sao lưu tự động không thay thế tệp JSON ngoài thiết bị. |
| 9.6 | Hôm nay có lời chào và đường vào Coach. Giáo trình cho chọn nhanh từng bài. Cá nhân hiển thị 28 ngày học. | Kiểm tra trên màn hình nhỏ và chế độ tối. |
| 9.7 | Noli Coach tách nghe viết, đọc hiểu, viết từ và hội thoại. Đánh dấu trợ giúp, ưu tiên lỗi trong lượt ôn 3, 5 hoặc 10 mục. | Giữ nhóm từ vựng cũ riêng. Hai lần tự nhớ liên tiếp đưa mục ra khỏi hàng ưu tiên đến khi sai hoặc cần trợ giúp. |
| 9.8 | Chỉ nghe, tốc độ tùy chọn, chữ tạm trong lúc nhận giọng, hủy chờ phản hồi. | Kịch bản ngoại tuyến bằng chữ, mô phỏng giọng và Gemini. Thử riêng Safari, micro và mạng thật. |
| 9.9 | Noli phản ứng khi nghe, suy nghĩ, thử lại, trả lời đúng và kết thúc phiên. | Tôn trọng chế độ giảm chuyển động. |

### Phương án Gemini Live

GitHub Pages hiện chỉ phục vụ tệp tĩnh. Giữ chế độ Gemini theo lượt. Để thử truyền âm thanh hai chiều, cần dịch vụ xác thực phát mã phiên ngắn hạn, giới hạn chi phí, nút dừng luồng và thử độ trễ, tiếng vọng, ngắt lời trên thiết bị thật. Không đưa khóa dùng chung vào mã trang web.

Tài liệu [Live API](https://ai.google.dev/gemini-api/docs/live) và [mã phiên ngắn hạn](https://ai.google.dev/gemini-api/docs/ephemeral-tokens).
