# UI/UX BLUEPRINT 2.5D, DESIGN SYSTEM & DANH SÁCH ASSET SẢN XUẤT
**Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (V1.1)  
**Tài liệu:** 05 – 2.5D Art Direction, Design System, 12-Screen Blueprint & Asset Manifest  
**Trạng thái:** Phase 0 – Chờ duyệt kiến trúc

---

## 1. ĐỊNH HƯỚNG MỸ THUẬT 2.5D THUẦN VIỆT ("THỦY MẶC GỐM VIỆT HIỆN ĐẠI")

### 1.1. Tuyên ngôn thẩm mỹ (Chống giao diện game Trung Quốc đại trà)
- **KHÔNG làm:** Nút bấm bóng loáng đỏ-vàng chói gắt, khung rồng phượng nặng nề, huy hiệu VIP nhấp nháy, hàng chục icon nạp tiền/chấm đỏ che kín màn hình hồ cá.
- **LÀM:** Kết hợp **ánh sáng mặt nước trong trẻo tự nhiên**, **men ngọc gốm Chu Đậu / Bát Tràng**, **nét gỗ trầm sơn mài ấm áp** và **họa tiết sóng nước – lá sen tối giản hiện đại**.
- **Chiều sâu 2.5D (5 lớp Parallax chuẩn):**
  1. **Lớp 0 – Hậu cảnh sâu (`z = 0`):** Ánh sáng xuyên mặt nước, bóng đá ngầm, cây thủy sinh mờ nhẹ (blur/tint theo độ sâu).
  2. **Lớp 1 – Trung cảnh sinh thái (`z = 1`):** Lũa tràm, đá tai mèo, chum gốm Việt, bụi rong đuôi chó & lá sen uốn lượn nhẹ theo dòng chảy lọc.
  3. **Lớp 2 – Không gian bơi đa tầng (`z = 2`):** Cá bơi có **depth-sorting theo trục Z ảo (`depthFactor 0.78 -> 1.08`)** — cá bơi ra xa nhỏ hơn nhẹ và ngả sắc xanh nước nhẹ, cá bơi gần kính rõ nét sắc sảo, bóng đổ mềm xuống nền cát đáy!
  4. **Lớp 3 – Hiệu ứng mặt nước & hạt (`z = 3`):** Tia nắng xuyên (*god rays*), lưới ánh sáng đáy (*water caustics*), bong bóng khí từ máy lọc, hạt thức ăn chìm/nổi, gợn sóng khi chạm tay.
  5. **Lớp 4 – Lớp HUD Kính Mờ (`z = 4`):** Giao diện React gọn nhẹ ở rìa màn hình, hỗ trợ **Chế độ Ngắm Cá (Zen Mode)** ẩn 100% HUD chỉ bằng 1 chạm.

---

## 2. DESIGN SYSTEM TOKENS

### 2.1. Bảng màu tự nhiên (Natural Vietnamese Aquatic Palette)
| Token | Mã màu | Vai trò sử dụng |
|---|---|---|
| `--bg-deep-water` | `#091C24` | Nền sâu giao diện tối, thanh điều hướng kính mờ |
| `--bg-pond-slate` | `#102B36` | Nền thẻ (Card), Panel, Modal nền sâu |
| `--surface-ceramic` | `#F4EFE6` | Nền giấy gốm sáng (dùng cho Bách khoa cá, Phả hệ, chi tiết sạch sẽ) |
| `--brand-jade` | `#2FA493` | Màu chủ đạo (Men ngọc thủy sinh), nút hành động chính, thanh nước sạch |
| `--brand-lotus-coral` | `#D96B52` | Điểm nhấn ấm (Đỏ son gốm / Hoa sen), cảnh báo mềm, nút chiến đấu |
| `--accent-amber` | `#D9A441` | Vàng ánh nắng / Vàng tiền tệ (dịu mắt, không chói neon) |
| `--status-healthy` | `#43B581` | Sức khỏe tốt, quan hệ Thân thiện, môi trường đạt chuẩn |
| `--status-warn` | `#E3A03B` | Đói, nước cần vệ sinh, quan hệ Cạnh tranh |
| `--status-danger` | `#D64550` | Xung đột không hòa hợp, cận huyết cao $F \ge 0.25$, lỗi hệ thống |
| `--rarity-n / r / sr / ssr / ur` | `#8FA6AE` / `#4E9F74` / `#4C8FD6` / `#A76BDF` / `#E0A33A` | Nhận diện 5 bậc hiếm hài hòa, dễ phân biệt cả với người mù màu (kèm ký hiệu chữ & số sao) |

### 2.2. Typography & Hệ thống Component bắt buộc
- **Font chữ hỗ trợ 100% dấu tiếng Việt sắc nét:**
  - Tiêu đề bản sắc: `Be Vietnam Pro` (SemiBold/Bold) hoặc `Playfair Display` (cho tên loài & danh hiệu nghệ nhân).
  - Giao diện & số liệu: `Be Vietnam Pro` / `Inter` + `tabular-nums` (đảm bảo đồng hồ đếm ngược, Vàng, HP/ATK không bị rung giật khi thay đổi).
- **Quy chuẩn trạng thái bắt buộc cho mọi màn hình:**
  - **Animation & Micro-interaction:** Hover nâng nhẹ thẻ (`translateY(-2px)`), nút phản hồi gợn sóng nhẹ, chuyển tab mượt 180–240ms.
  - **Tooltip giàu thông tin:** Di chuột (PC) hoặc chạm giữ/icon `?` (Mobile) xem ngay tác động chi tiết của từng Tính cách, Gen, Hệ số $F$, Kỹ năng.
  - **Custom Modal & Confirm Dialog:** **Cấm tuyệt đối `window.alert()`, `window.confirm()`, `window.prompt()`**. Toàn bộ xác nhận (Phóng sinh, Đăng bán chợ, Mua ngay, Lai tạo, Đăng xuất) dùng `<AppModal>` tùy biến có giải thích hậu quả rõ ràng.
  - **Loading / Error / Empty States:** Skeleton loading khớp bố cục; Error Banner có nút *Thử lại*; Empty State có minh họa nhẹ và nút kêu gọi hành động (ví dụ: *"Hồ đang trống — Thả cá từ Kho cá ngay"*).
  - **Toast & Notification Center:** Thông báo trượt gọn góc trên phải (tính cách ẩn mở khóa, bạn bè tặng thức ăn, đấu giá bị vượt giá).

---

## 3. KIẾN TRÚC ĐIỀU HƯỚNG & BLUEPRINT 12 MÀN HÌNH

### 3.1. Sơ đồ điều hướng Responsive (Web PC & Mobile)
- **Web PC (`>= 1024px`):** Thanh điều hướng dọc gọn bên trái (Icon + Nhãn) + Thanh tài nguyên mỏng trên cùng (5 loại tiền tệ + Thông báo + Cài đặt). Hồ 2.5D chiếm `> 80%` diện tích màn hình chính.
- **Mobile (`< 1024px`):** Thanh Dock 5 mục chính cố định dưới đáy (`Hồ Cá`, `Kho Cá`, `Lai Tạo`, `Chiến Đấu`, `Chợ`) + Ngăn kéo mở rộng (`Gacha`, `Bạn Bè`, `Xếp Hạng`, `Hồ Sơ`, `Cài Đặt`). Hỗ trợ thao tác chạm 1 tay (vùng chạm tối thiểu `44x44px`).

```mermaid
flowchart TB
    Home["1. Home / Hồ Cá 2.5D (Trung tâm)"]
    Home --> Col["2. Kho Cá & Bách Khoa"]
    Home --> Feed["4. Chăm Sóc & Dinh Dưỡng"]
    Home --> Breed["5. Trại Lai Tạo 8 Gen"]
    Home --> Gacha["6. Gacha & Đổi Mảnh"]
    Home --> Battle["7. Đấu Trường Auto Battle"]
    Home --> Market["8. Chợ Thủy Tộc"]
    Home --> Social["10. Bạn Bè & Thăm Hồ"]
    Home --> Rank["11. Bảng Xếp Hạng"]
    Home --> Profile["9. Hồ Sơ Nghệ Nhân"]
    Home --> Settings["12. Cài Đặt Hệ Thống"]
    Col --> Detail["3. Chi Tiết Cá Thể (Tính cách, Gen, Phả hệ)"]
    Home -.->|"Chạm trực tiếp vào cá"| Detail
    Social -.->|"Thăm hồ 2.5D bạn bè"| Home
```

### 3.2. Đặc tả 12 Màn hình chuẩn

| # | Màn hình | Bố cục & Thành phần cốt lõi | Tương tác trọng điểm |
|---|---|---|---|
| **1** | **Home / Aquarium** | Toàn cảnh Phaser 3 2.5D; góc trên trái: tên hồ, dung tích, **Chỉ số Sinh thái**, **Chất lượng nước**, **Độ sạch**, **Nhiệt độ**; góc dưới: thanh thao tác nhanh (*Cho ăn, Vệ sinh, Bố trí hồ, Chế độ Ngắm Cá*). | Chạm trực tiếp vào cá đang bơi để vuốt ve/mở thẻ nhanh; thả thức ăn tại vị trí con trỏ; hiển thị bong bóng cảm xúc tính cách & cảnh báo nếu có cặp cá xung đột. |
| **2** | **Fish Collection** | 2 tab: *Kho Cá Của Tôi* (lưới thẻ cá có preview màu/vây, nhãn loài, Rarity, Tính cách, trạng thái khóa) & *Bách Khoa Cá Việt* (tiến độ sưu tầm 10 loài + 30 biến thể + thông tin sinh học). | Bộ lọc đa chiều (Loài, Độ hiếm, Tính cách, Trạng thái khóa, Giới tính), sắp xếp theo Cấp/Lực chiến/Điểm triển lãm/Thế hệ. |
| **3** | **Fish Detail** | Cột trái: khung 2.5D xoay/ngắm cá riêng biệt + đổi biệt danh + nút Phóng sinh; Cột phải 4 tab: *Tổng quan & Bond*, *Tính cách & Khí chất*, *Bộ 8 Gen*, *Phả hệ & Nhật ký*. | Biểu đồ la bàn khí chất 2 trục `(Năng lượng × Xã hội)` có hiển thị vùng giới hạn trôi; hiển thị tiến độ mở **Tính cách ẩn**; cây phả hệ tương tác nhấp xem tổ tiên. |
| **4** | **Feeding & Care** | 3 khu vực: *Kho 5 nhóm Thức ăn* (ghi rõ ưu/nhược & độ hợp loài), *Bảo trì Sinh thái* (thay nước, sưởi/mát, bộ lọc, cây thủy sinh, trang trí), *Lịch cho ăn tự động*. | Cấu hình Auto-Feed theo khung giờ để yên tâm offline; xem trước dự báo độ sạch & sinh thái trước khi thả thêm cá hoặc cây. |
| **5** | **Breeding** | 2 khe chọn Cá Bố & Cá Mẹ + bảng trung tâm *Phân tích Di truyền & Cận huyết* + danh sách *Ổ Ấp đang chạy* + *Lịch sử Lai tạo*. | Thanh đồng hồ trực quan hệ số cận huyết $F$ (Xanh an toàn / Vàng line-breeding / Đỏ bị chặn); biểu đồ xác suất màu, vây, tính cách đời con. |
| **6** | **Gacha** | Banner nghệ thuật thủy mặc; nút Quay x1 / x10; thanh tiến trình **Pity SR (10) & SSR/UR (60/80/160)** hiển thị minh bạch ngay mặt tiền; nút *Bảng Tỷ Lệ*, *Lịch Sử Quay*, *Đổi Mảnh Cá*. | Hiệu ứng mở gacha kiểu vòng sóng nước & ánh sen 2.5D (có nút Bỏ qua nhanh); xem đầy đủ log quay lưu trên server. |
| **7** | **Battle** | 5 thẻ chế độ (*PvE Sông Nước, PvP, Ranked, Boss, Tournament*); giao diện xếp đội hình 3 cá (hiện gợi ý cộng hưởng tính cách); **Đấu trường Phaser 3 2.5D** phát Replay 60 FPS kèm log chiến đấu, tốc độ 1x/2x, thanh tua lại. | Xem lại lịch sử đấu & Replay bất kỳ trận cũ nào; màn hình tổng kết rõ sát thương/hồi máu/khống chế từng cá + điểm thưởng. |
| **8** | **Marketplace** | 4 tab: *Chợ Giá Cố Định*, *Đấu Giá Trực Tiếp*, *Lệnh Đặt Mua*, *Trao Đổi Cá* + nút *Đăng Bán Của Tôi* & *Lịch Sử Giao Dịch*. | Lọc sâu theo Gen, Tính cách, Thế hệ, Độ hiếm; đồng hồ đếm ngược đấu giá realtime qua WebSocket; phòng Trade 2 bên có khóa & xác nhận 2 bước chống đổi giá. |
| **9** | **Profile** | Thẻ danh thiếp Nghệ nhân (Avatar, Danh hiệu, Cấp độ, Điểm Danh Vọng, Điểm Sinh Thái), Hồ trưng bày chính, thống kê dòng cá do mình lai tạo, nhật ký thành tựu. | Sao chép mã ID để kết bạn; thay đổi danh hiệu và hồ trưng bày công khai. |
| **10** | **Friends** | Tìm bạn theo tên/ID, danh sách bạn bè kèm trạng thái hồ, lời mời kết bạn; nút *Thăm Hồ*, *Tặng Thức Ăn* (đếm giới hạn ngày), *Thách Đấu*. | Vào thẳng cảnh Phaser 3 hồ cá của bạn bè, xem cá bạn đang bơi và thả quà thức ăn trực tiếp xuống hồ bạn! |
| **11** | **Ranking** | 4 bảng xếp hạng: *Đấu Trường Ranked*, *Hồ Sinh Thái Đẹp Nhất*, *Triển Lãm Cá Quý*, *Nghệ Nhân Lai Tạo*; hiển thị vị trí cá nhân & phần thưởng mùa. | Nhấp vào người chơi trên BXH để xem hồ sơ công khai & thăm hồ mẫu. |
| **12** | **Settings** | Đồ họa 2.5D (*Thấp / Trung bình / Cao* – điều khiển shader caustic & mật độ bong bóng), Âm lượng Nhạc nền / Nước / SFX, Thông báo, Đổi mật khẩu & quản lý phiên đăng nhập. | Áp dụng tức thì cấu hình đồ họa lên Phaser 3 mà không cần tải lại trang. |

---

## 4. DANH SÁCH ASSET CẦN SẢN XUẤT (2.5D ASSET PRODUCTION MANIFEST)

### 4.1. Chiến lược sản xuất Asset 2.5D (Đảm bảo 10 loài khác biệt hoàn toàn hình thái)
Mỗi loài có **1 bộ giải phẫu 7–9 bộ phận tách rời (Anatomy Rig)** đặt trên trục xương 2.5D (Spine/Procedural Multi-part Mesh trong Phaser 3):
- `head` (đầu, miệng, mắt, nắp mang, râu nếu có), `body_main` (thân), `dorsal_fin` (vây lưng), `pectoral_fin` (vây ngực — lớp trước tạo chiều sâu 2.5D), `pelvic_fin` (vây bụng), `anal_fin` (vây hậu môn), `caudal_fin` (đuôi), `pattern_mask` (mặt nạ hoa văn để shader phối 30+ biến thể sắc nét).
- **Lộ trình chất lượng hình ảnh:**
  - **M1–M2 (Playable High-Craft Pipeline):** Xây dựng bộ SVG/PNG vẽ chi tiết từng bộ phận theo đúng hình thái giải phẫu riêng của từng loài + animation xương/sóng sin 2.5D mượt mà (đập vây, uốn thân, phồng mang, vẫy râu, đớp mồi, nghỉ đáy, nghiêng mình tương tác).
  - **Nâng cấp thương mại (Art Upgrade):** Thay trực tiếp texture atlas bằng bộ vẽ tay Digital Painting / Spine 2D xuất JSON mà **không cần sửa kiến trúc code `FishRig25D`**.

### 4.2. Bảng kê Asset chi tiết

| Nhóm Asset | Số lượng M1 | Số lượng M2 | Số lượng M3 | Chi tiết sản xuất & Đặc tả kỹ thuật |
|---|---|---|---|---|
| **1. Cá 2.5D – Khung giải phẫu riêng theo loài** | 3 loài (`Lia Thia`, `Cá Vàng`, `Cá Trê`) | Đủ **10 loài** thuần Việt | 10 loài + **3 Boss Thủy Quái** | Mỗi loài gồm 7–9 layer giải phẫu khác biệt hoàn toàn (không clone đổi màu). Đạt 512×512px/atlas, hỗ trợ mipmap & WebGL texture packing. |
| **2. Bộ Animation cho mỗi loài** | 5 trạng thái × 3 loài | 6 trạng thái × 10 loài | + Animation kỹ năng & trúng đòn | Bắt buộc: `swim` (bơi thường/nhanh), `eat` (đớp mồi), `rest` (nghỉ tầng đáy/cây), `interact` (phản ứng chạm/phồng mang/lắc thân), `idle`, `skill_cast`, `hit/ko`. |
| **3. Biến thể Màu sắc & Hình thái (Gen)** | 6 biến thể cơ bản | **30+ biến thể** (3+ mỗi loài) | 30+ biến thể + hiệu ứng ánh kim/vảy rồng | Pattern Mask trắng-đen + bảng Palette Gen + bộ phận vây thay thế (`FinGene`: Halfmoon, Crowntail, Butterfly, Dumbo, Swordtail...). |
| **4. Môi trường Hồ 2.5D Parallax** | 1 chủ đề (*Hồ Kính Gốm Việt*) | +2 chủ đề (*Ao Sen Làng Quê*, *Suối Đá Rừng Tràm*) | +1 chủ đề (*Hồ Trưng Bày Thủy Cung*) | Mỗi chủ đề gồm 4 lớp: Background gradient, Midground rocks/wood, Substrate cát/sỏi đáy, Water surface + Caustic shader texture. |
| **5. Cây thủy sinh & Trang trí thuần Việt** | 4 cây + 3 trang trí | 10 cây + 10 trang trí | +5 trang trí phần thưởng Ranked | Rong đuôi chó, Thủy cúc, Rêu Java, Sen mini, Súng nhỏ, Bèo nhật, Lũa tràm, Đá tai mèo, Chum gốm Chu Đậu, Cầu tre, Hang đất nung. |
| **6. Thức ăn & Hạt tương tác** | 5 nhóm thức ăn (1 sprite/hạt mỗi nhóm) | 15 loại thức ăn đầy đủ | Giữ nguyên + hộp quà bạn bè | Hạt nổi (Cơ bản), Trùn/tép chìm chậm (Giàu đạm), Viên đỏ/xanh (Sắc tố), Viên lá bàng (Phục hồi), Mồi ánh kim (Đặc biệt) + bong bóng khí, gợn nước. |
| **7. Đấu trường & Hiệu ứng Kỹ năng (VFX)** | — | — | **5 Đấu trường PvE/PvP** + **10 bộ VFX kỹ năng riêng** | Bối cảnh Sông Nước Việt Nam (Ao Làng, Kênh Miền Tây, Sông Hồng, Hồ Ba Bể, Vịnh Hạ Long); hiệu ứng nước xoáy, gai lưng, sương bùn, sóng cầu vồng, cột nước Long Môn, chuỗi bong bóng ngọc, bão râu... |
| **8. Icon UI & Biểu cảm Tính cách** | 12 icon Tính cách + 5 tiền tệ + icon HUD | +8 icon Tính cách ẩn + 8 icon Gen + huy hiệu Rarity | +5 khung Ranked + icon Chợ/Đấu giá | Bộ icon vector SVG thống nhất nét mảnh hiện đại; bộ bong bóng suy nghĩ nhỏ hiện trên đầu cá trong hồ (*Vui, Đói, Tò mò, Cảnh giác, Giận, Ngại ngùng*). |
| **9. Âm thanh & Soundscape** | Nhạc nền thư giãn + tiếng nước lọc + 5 SFX chăm sóc | +SFX Gacha + SFX Lai tạo/Nở cá con | +Nhạc nền Battle + 10 SFX kỹ năng + SFX Chợ | Định dạng `.ogg` / `.mp3` nén nhẹ (`< 2 MB` tổng gói khởi đầu), lazy-load theo màn hình. |
