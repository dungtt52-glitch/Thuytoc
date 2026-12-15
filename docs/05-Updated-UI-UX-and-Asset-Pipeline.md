# KIỂM TOÁN & NÂNG CẤP UI/UX 2.5D + ASSET PIPELINE (PHASE 0.2)
**Dự án:** THỦY TỘC – Huyền Thoại Cá Việt (V1.1 → UI/UX Audit V1.2 / Phase 0.2)  
**Tài liệu:** `docs/05-Updated-UI-UX-and-Asset-Pipeline.md` (Kế thừa & nâng cấp từ [05-ui-ux-blueprint-and-assets.md](file:///e:/game/ca/docs/05-ui-ux-blueprint-and-assets.md))  
**Thư mục thiết kế trực quan:** `design/phase-0.2/`  
**Trạng thái:** Phase 0.2 – Hoàn thiện thiết kế & Prototype tương tác, chờ duyệt trước khi code Milestone 1

---

## 1. BÁO CÁO KIỂM TOÁN UI/UX TỪ V1.1 SANG PHASE 0.2

### 1.1. Chẩn đoán thẳng thắn các điểm yếu tiềm ẩn của V1.1
Khi kiểm toán nghiêm khắc bản `05-ui-ux-blueprint-and-assets.md` (V1.1) dưới góc nhìn của một sản phẩm game 2.5D cao cấp thay vì một tài liệu mô tả:
1. **Nguy cơ biến màn hình Home thành "Web Dashboard nuôi cá":** V1.1 đặt cố định 4 thông số môi trường (Chỉ số Sinh thái, Chất lượng nước, Độ sạch, Nhiệt độ) ở góc trên trái + thanh 5 loại tiền tệ trên cùng + thanh điều hướng dọc bên trái + thanh thao tác dưới đáy. Nếu lập trình y nguyên, 4 góc màn hình đều bị khung HUD kẹp chặt → người chơi thấy "bảng số liệu có nền cá bơi" thay vì một **bể thủy sinh sống động**.
2. **Thiết kế Mobile chưa tái cấu trúc thực sự:** V1.1 chỉ co thanh điều hướng thành Dock 5 nút + ngăn kéo mà chưa định nghĩa lại *framing* bể cá dọc, hệ thống *Bottom Sheet 3 nấc*, vùng thao tác 1 tay (thumb zone), và cách hiển thị chi tiết cá mà không che mất con cá đang được ngắm.
3. **Phân cấp màn hình phẳng gây áp lực làm nút giả ở M1:** Liệt kê cả 12 màn hình ngang hàng nhau dễ khiến đội code M1 đưa sẵn các nút *Đấu trường, Chợ, Bang hội, Gacha* ở trạng thái bị khóa hoặc giả lập — vi phạm nguyên tắc *không tạo nút giả, không đưa tính năng chưa có lên giao diện như thể đã hoạt động*.
4. **Design System mới dừng ở bảng màu + chữ:** Thiếu đặc tả chuẩn hóa cho Spacing, Radius, Shadow, Icon System, 21 loại component (Dropdown, Bottom Sheet, Fish Card, Resource Display, Status Badge tiếp cận phi màu sắc...), khiến lúc code dễ phát sinh mỗi màn một kiểu.
5. **Thiếu sản phẩm trực quan bấm thử:** V1.1 mới có bảng mô tả và 1 sơ đồ luồng, chưa có Wireframe PC/Mobile, chưa có Mockup 4 màn hình trọng tâm và chưa có Prototype tương tác kiểm chứng trải nghiệm thực tế.

### 1.2. Bảng đối chiếu: Giữ lại từ V1.1 vs. Đã nâng cấp ở Phase 0.2

| Hạng mục | Giữ nguyên từ V1.1 | Đã sửa đổi & Nâng cấp ở Phase 0.2 |
|---|---|---|
| **Mỹ thuật chủ đạo** | **THỦY MẶC GỐM VIỆT HIỆN ĐẠI** (Men ngọc `#2FA493`, gốm Chu Đậu `#F4EFE6`, gỗ trầm sơn mài, ánh sáng xuyên mặt nước, họa tiết sóng nước – lá sen tối giản, 5 lớp chiều sâu 2.5D). Chống tuyệt đối game TQ đỏ-vàng VIP đại trà. | Tinh chỉnh hệ màu tương phản đạt chuẩn **WCAG AA/AAA** (`>= 4.5:1` cho chữ, `>= 3:1` cho biểu tượng/điều khiển), bổ sung màu nền kính nước sâu mờ nhẹ (`rgba(9, 28, 36, 0.72) + blur`) và viền men gốm mảnh `1px` thay cho các khối thẻ nặng nề. |
| **Bố cục Home / Hồ cá** | Hồ cá 2.5D làm trung tâm; chạm trực tiếp vào cá; Zen Mode ẩn HUD. | Thiết kế lại hoàn toàn theo **5 Lớp Chiều Sâu Giao Diện (5-Layer Spatial HUD)**: ẩn toàn bộ bảng chỉ số môi trường cố định vào **1 Viên Trạng Thái Môi Trường (Ambient Ecology Pill)** gọn ở góc trên; chỉ bung Popover khi chạm/hover hoặc khi có cảnh báo sinh thái! Không gian hồ cá đạt **>88% diện tích thị giác trên PC** và **>78% trên Mobile**. |
| **PC vs. Mobile** | Có đề cập Responsive 1024px. | **Tách 2 kiến trúc trải nghiệm độc lập:** PC (Left Slim Rail 64px tự mở rộng, Right Contextual Drawer 380px, hover highlight, phím tắt `Z/F/C/S/Esc`); Mobile (Framing hồ dọc, Top Compact Pill, Bottom Thumb-Zone Dock 60px, **Bottom Sheet** trượt 3 nấc cho Quick Detail & Care, vùng chạm `>= 44×44px`, hỗ trợ điện thoại nhỏ `360px` & Tablet `768–1023px`). |
| **12 Màn hình** | Giữ đủ toàn bộ 12 màn hình không xóa bất kỳ màn hình nào. | **Phân cấp 3 nhóm theo tiến độ thật:** Nhóm A (M1-A: *Home, Quick Fish Detail, Feeding/Care cơ bản, Settings cơ bản*), Nhóm B (M1-B & M2: *Fish Collection, Full Fish Detail, Breeding, Gacha*), Nhóm C (M3+: *Battle, Marketplace, Profile, Friends, Ranking*). Đặc tả đủ **10 tiêu chí bắt buộc** (bao gồm Loading/Empty/Error/Success + PC + Mobile) cho **mọi màn hình**. |
| **Design System** | Bảng màu cơ bản, font `Be Vietnam Pro` / `Playfair Display`, cấm `alert/confirm`. | Mở rộng thành **Design System chuẩn hóa 21 hạng mục** (Tokens + Components + Quy tắc phi màu sắc + Bảng tương phản + File showcase tương tác sống `03-design-system.html`). |
| **Tương tác & Chuyển động** | Mô tả ngắn về hover/tooltip. | Xây dựng **Motion & Interaction Grammar** (vật lý chuyển động chậm rãi kiểu nước `cubic-bezier(0.22, 1, 0.36, 1)`, 8 tương tác game cụ thể, hỗ trợ đầy đủ `prefers-reduced-motion` và 3 mức VFX bảo vệ 60 FPS của Phaser 3). |
| **Sản phẩm trực quan** | Chỉ có văn bản + Mermaid. | Bàn giao đủ **9 sản phẩm trực quan thực tế** trong `design/phase-0.2/`, bao gồm **Prototype tương tác 2.5D bấm thử trực tiếp** trên trình duyệt (chuyển đổi được PC / Mobile / Tablet + mô phỏng các trạng thái Loading/Empty/Error/Warning/Zen Mode). |

---

## 2. THIẾT KẾ LẠI MÀN HÌNH HOME – HỒ CÁ 2.5D (5-LAYER SPATIAL HUD)

Triết lý cốt lõi: **"Người chơi phải có cảm giác đang nhìn qua một tấm kính bể thủy sinh Việt Nam thật, không phải đang nhìn một phần mềm ERP quản lý thủy sản."**

### 2.1. Kiến trúc 5 Lớp Giao Diện trên Home
| Lớp | Tên lớp | Thành phần hiển thị | Quy tắc hành vi & Che khuất |
|---|---|---|---|
| **Lớp 0** | **Cảnh Hồ 2.5D (World Canvas – Phaser 3)** | 5 lớp parallax (hậu cảnh nước sâu, lũa tràm/đá/gốm Chu Đậu, cá bơi phân tầng Z + bóng đáy, tia nắng/caustics/bong bóng, gợn sóng tương tác). | Chiếm **100% viewport (`100vw × 100vh`)**. Cá luôn là tâm điểm thị giác. Khi chọn cá, camera/spotlight tập trung nhẹ mà không giật khung hình. |
| **Lớp 1** | **Lớp Điều Hướng (Navigation Chrome)** | **PC:** Slim Rail bên trái (`64px`, chỉ hiện đúng các mục đã hoạt động theo Milestone; mở rộng nhãn khi hover/toggle).<br>**Mobile:** Bottom Dock gọn dưới đáy (`60px`, tối đa 4–5 nút trong vùng ngón cái). | Kính nước sâu mờ nhẹ (`backdrop-filter: blur(12px)`), biên mỏng men ngọc `1px`. Tự ẩn hoàn toàn khi bật **Zen Mode**. |
| **Lớp 2** | **Lớp Thông Tin Trạng Thái (Ambient Status)** | **1 Viên Sinh Thái Gọn** ở góc trên trái (Tên hồ + 1 chỉ báo tổng hợp *Tốt / Cần chú ý / Cảnh báo* kèm icon hình học) + **1 Viên Tài Nguyên Gọn** ở góc trên phải (M1-A chỉ hiện *Vàng* & *Điểm Sinh Thái*, click mở popover xem đủ 5 loại khi các tính năng mở khóa). | **KHÔNG trưng 4–6 thanh tiến trình cố định quanh hồ.** Người chơi chỉ thấy số liệu chi tiết (Nhiệt độ, Độ sạch, Chất lượng nước, Mật độ, Lọc) khi nhấp vào Viên Sinh Thái hoặc khi một chỉ số rơi vào ngưỡng cảnh báo! |
| **Lớp 3** | **Lớp Thao Tác Nhanh (Quick Action Cluster)** | Cụm 4 nút hành động gốm tròn mềm: **Cho ăn (`F`)**, **Chăm sóc & Nước (`C`)**, **Bố trí hồ** *(ẩn/mở theo tiến độ)*, **Ngắm cá Zen (`Z`)**. | **PC:** Neo nổi tinh tế ở góc dưới giữa/phải, khoảng cách thoáng khỏi rìa.<br>**Mobile:** Neo ngay phía trên Bottom Dock ở góc phải thuận tay cái, không đè lên dải bơi giữa hồ. |
| **Lớp 4** | **Lớp Chi Tiết Ngữ Cảnh (Contextual Overlay)** | Khi nhấp trực tiếp vào 1 con cá: mở **Quick Fish Detail** (tên, loài, tính cách, 4 chỉ số ngắn gọn, nút *Vuốt ve*, nút *Cho ăn riêng*, nút *Xem hồ sơ đầy đủ*). | **PC:** Trượt nhẹ từ mép phải (`360px`), hồ cá dịch tâm nhẹ sang trái để **con cá được chọn vẫn bơi trọn vẹn trong tầm mắt**.<br>**Mobile:** Mở **Bottom Sheet** cao `46%` màn hình, chừa nguyên nửa trên để ngắm cá đang phản hồi tương tác! |

### 2.2. Chế độ Ngắm Cá Toàn Màn Hình (Zen Mode)
- Kích hoạt bằng nút biểu tượng *Lá Sen / Đôi Mắt* trên Lớp 3 hoặc phím tắt `Z`.
- Toàn bộ Lớp 1, 2, 3, 4 mờ dần mượt trong `280ms` (`opacity: 0; pointer-events: none`), chỉ để lại cảnh hồ 2.5D 100% không che khuất.
- Di chuột hoặc chạm màn hình sẽ hiện 1 viên thuốc nhỏ mờ *"Thoát Ngắm Cá (Z)"* ở góc dưới phải, tự ẩn lại sau `3 giây` không tương tác. Người chơi vẫn có thể chạm nhẹ mặt nước tạo gợn sóng và ngắm cá bơi lại gần con trỏ trong Zen Mode!

---

## 3. THIẾT KẾ TRẢI NGHIỆM RIÊNG CHO PC & MOBILE (KHÔNG THU NHỎ DESKTOP)

| Khía cạnh | Phiên bản Desktop (PC `>= 1024px`) | Phiên bản Mobile (`360px – 767px`) & Tablet (`768px – 1023px`) |
|---|---|---|
| **Khung hình Hồ 2.5D** | Tỷ lệ ngang rộng (`16:9` / `16:10`), dàn rộng bố cục lũa–cây–đá theo chiều ngang, đàn cá bơi dài uyển chuyển. | **Tái bố cục khung dọc (`9:19.5`):** Camera Phaser thu gọn biên ngang hợp lý, nhấn mạnh chiều sâu 3 tầng nước (mặt – giữa – đáy) để *Cá Lia Thia*, *Cá Vàng*, *Cá Trê* tách tầng rõ đẹp trên màn hình đứng. Tablet dùng bố cục lai gọn (Rail trái mảnh + Bottom Sheet hoặc Side Drawer rộng `340px`). |
| **Điều hướng chính** | Left Slim Rail `64px` (mở rộng `204px` khi cần). M1-A chỉ gồm: *Hồ Cá, Chăm Sóc, Cài Đặt* (thêm *Kho Cá* khi M1-B mở). | Bottom Navigation Dock `60px` (+ `env(safe-area-inset-bottom)`), tối đa 4 nút lớn vùng ngón cái (`min-width: 64px`, `min-height: 44px`). |
| **Thông tin & Chi tiết** | Right Collapsible Drawer (`360px–400px`) cho Quick Detail & Feeding/Care; Modal rộng căn giữa cho Full Fish Detail (`880px`). | **Bottom Sheet 3 nấc** (*Peek 38%* / *Standard 52%* / *Full 92%*) có thanh kéo tay, vuốt xuống để đóng mượt mà; màn hình sâu (Full Fish Detail, Settings) mở dạng Full Sheet có nút Quay lại rõ ràng. |
| **Tương tác đầu vào** | Chuột **hover trên cá** hiện vòng sáng mềm + nhãn tên/tính cách mảnh; Tooltip khi di chuột; **Phím tắt:** `Z` (Zen), `F` (Cho ăn), `C` (Chăm sóc), `S` (Cài đặt), `1–5` (chọn thức ăn), `Esc` (đóng panel). | **Chạm 1 tay:** Chạm cá mở Quick Detail Bottom Sheet; chạm nút *Cho ăn* → chạm trực tiếp vào mặt nước phía trên để rải mồi; chạm giữ hoặc bấm icon `?` mở giải thích (thay thế hover tooltip!). |
| **Chống tràn & Chồng lấn** | Safe padding `20px` quanh rìa; chỉ mở tối đa **1 Drawer phải + 1 Popover trạng thái** tại một thời điểm (mở panel mới tự đóng panel cũ). | Không bao giờ mở 2 overlay cùng lúc; Top Ambient Pill chỉ tối đa 1 hàng (`height: 40px`), chữ rút gọn thông minh trên màn `360px`, mọi thẻ danh sách cuộn dọc độc lập bên trong sheet. |

---

## 4. RÀ SOÁT & PHÂN CẤP TOÀN BỘ 12 MÀN HÌNH (NHÓM A / B / C)

> [!IMPORTANT]
> **Quy tắc kỷ luật giao diện theo Milestone:** Ở **M1-A**, thanh điều hướng chỉ hiển thị đúng các màn hình thuộc **Nhóm A**. Tuyệt đối **KHÔNG** đặt các nút *Đấu trường, Chợ, Lai tạo, Gacha, Bạn bè* ở dạng bấm không chạy hay "Sắp ra mắt" làm nhiễu màn hình hồ cá. Khi bước sang M1-B, M2 và M3, các mục Nhóm B và Nhóm C mới được kích hoạt tương ứng với backend thật.

### 4.1. NHÓM A – ƯU TIÊN HOÀN THIỆN ĐẦU TIÊN Ở MILESTONE 1-A

#### A1. Home / Aquarium (Hồ Cá 2.5D Trung Tâm)
- **Mục đích:** Không gian thư giãn ngắm cá, quan sát hành vi tính cách sống động, thực hiện chăm sóc nhanh và chuyển tới các khu vực khác.
- **Thành phần chính:** Canvas 2.5D Phaser 3 (Lớp 0), Thanh điều hướng gọn (Lớp 1), Viên Trạng Thái Môi Trường & Tài Nguyên (Lớp 2), Cụm Thao Tác Nhanh gồm Cho ăn / Chăm sóc / Zen Mode (Lớp 3), Bong bóng cảm xúc cá & Quick Fish Detail khi chọn cá (Lớp 4).
- **Thứ tự ưu tiên thông tin:** `P1:` Cá đang bơi & hành vi tính cách → `P2:` Cảnh báo môi trường (chỉ nổi khi có sự cố) & thao tác Cho ăn/Chăm sóc → `P3:` Thông số nước chi tiết & số dư ví (mở theo nhu cầu).
- **Thao tác chính:** Chạm cá (mở Quick Detail / vuốt ve), thả thức ăn vào vị trí bất kỳ trên mặt nước, vệ sinh nước nhanh, mở Popover sinh thái, bật/tắt Zen Mode.
- **Trạng thái Loading:** Khung nền nước sâu tĩnh + gợn sóng loading men ngọc nhẹ + skeleton cho 2 viên HUD trên cùng; tuyệt đối không khóa trắng màn hình.
- **Trạng thái Empty:** Hồ 2.5D vẫn chạy ánh sáng & cây thủy sinh êm dịu, hiện thẻ gốm nổi gọn ở giữa dưới: *"Hồ đang chờ những cư dân đầu tiên"* + nút chính *"Nhận đàn cá khởi đầu / Thả cá vào hồ"*.
- **Trạng thái Error:** Thanh cảnh báo mềm (Soft Coral Banner) trên đỉnh màn hình: *"Không thể đồng bộ trạng thái hồ với máy chủ"* + nút *"Thử kết nối lại"* (giữ cảnh hồ không sập trắng).
- **Trạng thái Thành công:** Phản hồi hữu cơ trong thế giới (gợn sóng nước + hạt thức ăn chìm/nổi + cá bơi lại ăn + bong bóng vui + số nổi mềm `+Bond`) kèm Toast nhỏ góc trên khi hoàn tất vệ sinh hoặc đồng bộ offline.
- **Hiển thị PC:** Full-bleed 2.5D, Left Slim Rail `64px`, Top-left Ecology Pill, Top-right Wallet Pill, Bottom-center Quick Actions, Right Drawer khi mở Quick Detail/Feed.
- **Hiển thị Mobile:** Hồ dọc full màn hình, Top compact bar 1 hàng (`40px`), Quick Actions nổi gọn góc dưới phải, Bottom Dock 4 nút (`60px`), Bottom Sheet cho Quick Detail & Feeding.

#### A2. Quick Fish Detail (Chi Tiết Nhanh Ngữ Cảnh – M1-A)
- **Mục đích:** Giúp người chơi đọc nhanh danh tính, tính cách và chăm sóc ngay 1 cá thể vừa chạm mà **không rời khỏi hồ cá**.
- **Thành phần chính:** Header (Tên cá + nút sửa biệt danh + Loài + Rarity badge + Tuổi/Giai đoạn), Huy hiệu **Tính cách chính** (kèm 1 dòng mô tả hành vi quan sát được trong hồ), 4 thanh chỉ số sinh học (*Sức khỏe, Độ no, Tâm trạng, Thể trạng*) + *Mức gắn kết Bond*, 2 nút hành động (*Vuốt ve tương tác*, *Cho ăn yêu thích*), nút *"Mở hồ sơ đầy đủ"* (nối sang B2 ở M1-B/M2, ở M1-A mở tab Nhật ký & Chỉ số cơ bản).
- **Thứ tự ưu tiên thông tin:** `P1:` Tên, Loài, Tính cách & trạng thái cảm xúc hiện tại → `P2:` Nút Vuốt ve & 4 chỉ số sống còn → `P3:` Bond & nút mở chi tiết sâu.
- **Thao tác chính:** Vuốt ve (có cooldown & phản ứng trực tiếp trên cá trong hồ!), đổi biệt danh, cho ăn riêng, đóng nhanh (`Esc` hoặc chạm vùng hồ trống).
- **Trạng thái Loading:** Skeleton drawer 4 dòng mượt trong khung kính.
- **Trạng thái Empty:** Không áp dụng trực tiếp (chỉ mở khi chọn cá); nếu cá vừa bị rút khỏi hồ trên thiết bị khác → thông báo nhẹ *"Cá thể này không còn trong hồ"* và tự đóng.
- **Trạng thái Error:** Thông báo lỗi gọn ngay trong drawer khi thao tác vuốt ve/đổi tên thất bại + nút *"Thử lại"*.
- **Trạng thái Thành công:** Cá trong hồ thực hiện animation tương tác (lắc vây/phồng mang/bơi gần), thanh Bond sáng nhịp men ngọc nhẹ + badge `+8 Bond`.
- **Hiển thị PC:** Right Contextual Drawer `360px` nền kính nước mờ, không che giữa hồ.
- **Hiển thị Mobile:** Bottom Sheet `48%` màn hình, chừa nửa trên để nhìn trực tiếp con cá phản ứng khi bấm *Vuốt ve*.

#### A3. Feeding & Care Cơ Bản (Chăm Sóc, Cho Ăn & Sinh Thái Hồ)
- **Mục đích:** Cho cá ăn đúng nhóm dinh dưỡng (thấy rõ đánh đổi của từng loại), vệ sinh/thay nước, chỉnh nhiệt độ và thiết lập **Lịch cho ăn tự động** để yên tâm khi offline.
- **Thành phần chính:** 3 tab tinh gọn: *(1) Thức ăn* (5 nhóm có nhãn lợi/hại & số lượng kho + nút chọn để thả trực tiếp xuống hồ), *(2) Môi trường hồ* (Chất lượng nước, Độ sạch, Nhiệt độ sưởi/mát, Hệ thống lọc + nút *Thay nước & Vệ sinh*), *(3) Lịch tự động* (cấu hình 2 khung giờ tự động ăn khi offline).
- **Thứ tự ưu tiên thông tin:** `P1:` Tình trạng cần xử lý ngay (nước bẩn / cá đói) & chọn thức ăn thả xuống hồ → `P2:` Đánh đổi dinh dưỡng & độ hợp loài → `P3:` Lịch cho ăn tự động & chi tiết lọc.
- **Thao tác chính:** Chọn thức ăn → chạm mặt nước thả mồi (hoặc nút *Rải đều hồ*), bấm *Thay nước*, kéo/bấm chỉnh nhiệt độ mục tiêu, bật/tắt & lưu lịch tự động.
- **Trạng thái Loading:** Skeleton thẻ thức ăn và các đồng hồ môi trường; nút thao tác hiện spinner gọn và khóa chống bấm đúp (Idempotency).
- **Trạng thái Empty:** Nếu hết loại thức ăn đang chọn → hiển thị trạng thái *"Đã hết thức ăn này"* kèm nút *"Mua nhanh bằng Vàng"* ngay tại chỗ, không bắt người chơi đi tìm.
- **Trạng thái Error:** Báo rõ lý do (ví dụ *"Không đủ Vàng"* hoặc *"Mất kết nối máy chủ"*) bằng Error inline banner + nút thử lại.
- **Trạng thái Thành công:** Hạt thức ăn rơi thật xuống nước, thanh Độ sạch/Chất lượng nước tăng kèm hiệu ứng sóng trong trẻo, Toast xác nhận *"Đã lưu lịch chăm sóc tự động"*.
- **Hiển thị PC:** Side Drawer rộng `380px` mở cạnh hồ để người chơi **vừa mở bảng chọn thức ăn vừa click thẳng xuống mặt nước thả mồi**.
- **Hiển thị Mobile:** Bottom Sheet `42%` (chế độ Chọn thức ăn thả lên hồ phía trên) hoặc `78%` (khi mở tab Môi trường & Lịch tự động).

#### A4. Settings Cơ Bản (Cài Đặt Hệ Thống & Tiếp Cận)
- **Mục đích:** Tùy chỉnh đồ họa 2.5D cho mượt trên mọi thiết bị, kiểm soát âm thanh, bật chế độ giảm chuyển động và quản lý tài khoản.
- **Thành phần chính:** Đồ họa 2.5D (*Thấp / Trung bình / Cao* – mô tả rõ bật/tắt caustic & mật độ hạt), **Giảm chuyển động (Reduced Motion)**, **Tắt hiệu ứng nặng (Low VFX)**, Thanh trượt Âm lượng (*Nhạc nền, Tiếng nước/suối, Hiệu ứng SFX*), Tài khoản (Email, đổi mật khẩu, nút *Đăng xuất* qua Custom Confirm Modal).
- **Thứ tự ưu tiên thông tin:** `P1:` Đồ họa & Giảm chuyển động (ảnh hưởng ngay FPS & sự dễ chịu) → `P2:` Âm thanh → `P3:` Tài khoản & phiên đăng nhập.
- **Thao tác chính:** Chuyển mức đồ họa (áp dụng tức thì lên Phaser 3 không cần reload), bật/tắt Reduced Motion, chỉnh âm lượng, đăng xuất an toàn.
- **Trạng thái Loading:** Spinner nhẹ khi lưu cấu hình tài khoản/đăng xuất.
- **Trạng thái Empty:** Không áp dụng (luôn có cấu hình mặc định an toàn).
- **Trạng thái Error:** Inline error nếu đổi mật khẩu sai hoặc lỗi mạng.
- **Trạng thái Thành công:** Áp dụng ngay lập tức + Toast gọn *"Đã cập nhật cấu hình đồ họa"*.
- **Hiển thị PC:** Modal trung tâm sạch sẽ `600px` chia nhóm rõ ràng trên nền giấy gốm/kính sâu.
- **Hiển thị Mobile:** Full-screen Sheet có nút đóng trên cùng, các công tắc & thanh trượt cỡ lớn (`44px`).

---

### 4.2. NHÓM B – MỞ RỘNG Ở MILESTONE 1-B VÀ MILESTONE 2

| Màn hình | Mục đích & Thành phần chính | Thứ tự ưu tiên (`P1 → P2 → P3`) & Thao tác chính | Trạng thái (`Loading / Empty / Error / Success`) | Hiển thị PC vs. Mobile |
|---|---|---|---|---|
| **B1. Fish Collection** *(M1-B / M2)* | Quản lý toàn bộ đàn cá sở hữu & Bách Khoa 10 loài Cá Việt + 30 biến thể. Gồm: Tab *Kho Cá* / *Bách Khoa*, thanh lọc đa chiều (Loài, Độ hiếm, Tính cách, Trạng thái khóa), lưới `FishCard`, nút *Thả vào hồ / Rút về kho / Phóng sinh*. | `P1:` Nhận diện trực quan từng cá (ngoại hình + loài + tính cách + trạng thái hồ) → `P2:` Lọc & tìm nhanh → `P3:` Tiến độ Bách khoa & mô tả sinh học. | *Load:* Lưới skeleton FishCard.<br>*Empty:* Minh họa lưới trống + nút *Khám phá Gacha / Lai tạo* (hoặc *Xóa bộ lọc*).<br>*Error:* Error card + nút *Tải lại kho*.<br>*Success:* Cập nhật badge *Trong hồ* + Toast *Đã thả cá vào hồ*. | **PC:** Màn hình rộng lưới 4–5 cột + thanh lọc ngang gọn.<br>**Mobile:** Lưới 2 cột thoáng, thanh tìm kiếm + nút *Bộ lọc* mở Bottom Sheet. |
| **B2. Fish Detail Đầy Đủ** *(M1-B / M2)* | Hồ sơ sinh học hoàn chỉnh của cá thể. Gồm: Khung xem cá 2.5D riêng; 4 tab: *Tổng quan & Bond*, *Tính cách 4 lớp & La bàn Khí chất*, *Bộ 8 Gen (Trội/Lặn)*, *Phả hệ 5 đời & Nhật ký trưởng thành*; nút *Đổi tên / Phóng sinh*. | `P1:` Ngoại hình 2.5D, Tên, Tính cách chính/phụ/khí chất → `P2:` Bộ 8 gen, tiến độ Tính cách ẩn & chỉ số chiến đấu → `P3:` Cây phả hệ & lịch sử khí chất. | *Load:* Skeleton 2 cột.<br>*Empty:* Cá đời F0 hiện thẻ *"Cá thuần chủng thế hệ F0 — chưa có tiền bối"* ở tab Phả hệ.<br>*Error:* Banner lỗi + quay về Kho.<br>*Success:* Hiệu ứng ánh ngọc mở khóa Tính cách ẩn / xác nhận đổi tên. | **PC:** Bố cục 2 cột `40% Preview 2.5D / 60% Hồ sơ 4 tab` trên nền giấy gốm Chu Đậu thanh lịch.<br>**Mobile:** Banner cá 2.5D gọn ở trên (`28%`) + thanh Tab cuộn ngang + nội dung chi tiết bên dưới. |
| **B3. Breeding** *(M2)* | Lai tạo 8 gen đa thế hệ có kiểm soát cận huyết. Gồm: 2 khe chọn Bố & Mẹ, **Đồng hồ hệ số cận huyết Wright's $F$** (An toàn / Lai dòng xa / Bị chặn), dự báo xác suất gen & tính cách, danh sách Ổ Ấp & Lịch sử. | `P1:` Khả năng tương thích & cảnh báo cận huyết $F$ → `P2:` Dự báo gen/tính cách & chi phí → `P3:` Ổ ấp đang chạy & lịch sử. | *Load:* Skeleton bảng phân tích di truyền.<br>*Empty:* *"Cần tối thiểu 1 cá Đực và 1 cá Cái trưởng thành cùng loài"* + gợi ý nuôi lớn.<br>*Error:* Cảnh báo đỏ giải thích rõ lý do chặn ($F \ge 0.25$ hoặc cá đang khóa).<br>*Success:* Animation ghép cặp + đồng hồ đếm ngược ấp + mở hộp nhận cá con `FRY`. | **PC:** Bố cục 3 cột *(Bố | Phân tích $F$ & Gen | Mẹ)* + dải Ổ Ấp phía dưới.<br>**Mobile:** Thẻ cặp đôi Bố–Mẹ ngang trên cùng + bảng Dự báo cuộn dọc + nút *Bắt đầu lai* cố định dưới đáy. |
| **B4. Gacha** *(M2)* | Sưu tầm cá giống, biến thể & trang trí minh bạch. Gồm: Chọn 4 nhóm Banner, **Thanh Pity công khai ngay mặt tiền** (`SR 10`, `SSR/UR 60/80/160`), nút Quay x1/x10, Modal *Bảng tỷ lệ*, *Lịch sử quay*, Tab *Cửa hàng Mảnh Cá*. | `P1:` Banner hiện tại, tiến độ Pity & nút quay → `P2:` Tỷ lệ công khai & đổi mảnh → `P3:` Lịch sử quay. | *Load:* Nút quay khóa chống trùng (`Idempotency-Key`) + chuyển cảnh sóng nước.<br>*Empty:* Lịch sử quay trống hiện *"Chưa có lượt quay nào"*.<br>*Error:* Thông báo rõ thiếu vé/ngọc hoặc lỗi mạng, hoàn nguyên an toàn.<br>*Success:* Hiệu ứng vòng sóng nước & hoa sen 2.5D (có nút *Bỏ qua*) + tổng kết cá/mảnh nhận được. | **PC:** Màn hình sân khấu ngang rộng, thanh chọn banner gọn bên trái, khu quay bên phải.<br>**Mobile:** Banner full ngang ở trên, thanh Pity & nút x1/x10 nằm gọn trong tầm ngón cái dưới đáy. |

---

### 4.3. NHÓM C – CÁC GIAI ĐOẠN SAU (MILESTONE 3+)

| Màn hình | Mục đích & Thành phần chính | Thứ tự ưu tiên (`P1 → P2 → P3`) & Thao tác chính | Trạng thái (`Loading / Empty / Error / Success`) | Hiển thị PC vs. Mobile |
|---|---|---|---|---|
| **C1. Battle (Auto Battle 3v3)** | Thi đấu tự động 60–120s & xem Replay 2.5D. Gồm: 5 chế độ (*PvE, PvP, Ranked, Boss, Tournament*), chọn đội hình 3 cá kèm gợi ý cộng hưởng tính cách, Đấu trường Phaser 3 + thanh tốc độ `1x/2x` + log trận đấu + bảng tổng kết. | `P1:` Chọn chế độ & đội hình 3 cá → `P2:` Diễn biến 2.5D & thanh HP/Nộ tối giản → `P3:` Log chi tiết & lịch sử Replay. | *Load:* Chuyển cảnh mặt nước + đồng bộ kết quả từ server.<br>*Empty:* *"Cần ít nhất 1 cá trưởng thành đủ thể lực để ra trận"*.<br>*Error:* Lỗi khóa cá hoặc thiếu stamina kèm nút hồi phục.<br>*Success:* Bảng tổng kết sát thương/hồi máu, thưởng Vàng/ELO, nút *Xem lại Replay*. | **PC:** Đấu trường ngang 16:9 + bảng log gọn có thể thu gọn bên phải.<br>**Mobile:** Đấu trường toàn màn hình (khuyến khích xoay ngang hoặc tối ưu dọc gọn), nút 1x/2x và Bỏ qua ở góc dưới. |
| **C2. Marketplace (Chợ Thủy Tộc)** | Giao dịch tự do nguyên tử chống gian lận. Gồm: 4 tab (*Giá cố định, Đấu giá realtime, Lệnh đặt mua, Trao đổi trực tiếp*), bộ lọc gen/tính cách, nút *Đăng bán*, Modal xác nhận 2 bước minh bạch thuế 8%. | `P1:` Giá/đấu giá hiện tại, ngoại hình & bộ gen cốt lõi của cá → `P2:` Bộ lọc sâu & thời gian kết thúc → `P3:` Lịch sử giao dịch cá nhân. | *Load:* Skeleton danh sách bài bán + trạng thái kết nối WS.<br>*Empty:* *"Chưa có cá khớp tiêu chí lọc"* + nút *Tạo Lệnh Đặt Mua*.<br>*Error:* Báo rõ *"Cá vừa được người khác mua"* hoặc *"Không đủ Vàng"*.<br>*Success:* Modal xác nhận nguyên tử + cập nhật ví & chuyển cá thẳng về Kho. | **PC:** Thanh lọc dọc bên trái `260px` + lưới bài bán 3–4 cột; phòng Trade 2 cột song song.<br>**Mobile:** Lọc qua Bottom Sheet, danh sách thẻ 1 cột rõ giá/gen; phòng Trade chia 2 khối trên/dưới có nút xác nhận rõ ràng. |
| **C3. Profile (Hồ Sơ Nghệ Nhân)** | Danh thiếp bản sắc người chơi. Gồm: Avatar, Danh hiệu, ID sao chép, Điểm Danh Vọng & Sinh Thái, Hồ trưng bày công khai, bộ sưu tập dòng cá tự lai tạo & thành tựu. | `P1:` Danh tính, danh hiệu & hồ trưng bày → `P2:` Thành tích lai tạo/sinh thái → `P3:` Lịch sử cột mốc. | *Load:* Skeleton thẻ hồ sơ.<br>*Empty:* *"Chưa chọn hồ trưng bày"* + nút chọn hồ.<br>*Error:* Lỗi tải hồ sơ + thử lại.<br>*Success:* Toast *"Đã sao chép ID"* / *"Đã cập nhật danh hiệu"*. | **PC:** Layout 2 cột (Danh thiếp trái / Hồ trưng bày & Thành tựu phải).<br>**Mobile:** Dọc đơn giản: thẻ nghệ nhân trên cùng, hồ trưng bày & chỉ số phía dưới. |
| **C4. Friends (Bạn Bè & Thăm Hồ)** | Kết nối cộng đồng nhẹ nhàng. Gồm: Tìm bạn theo tên/ID, danh sách bạn bè kèm tình trạng hồ, lời mời kết bạn, nút *Thăm hồ 2.5D*, *Tặng thức ăn* (đếm lượt ngày), *Thách đấu*. | `P1:` Danh sách bạn & nút Thăm hồ / Tặng thức ăn → `P2:` Lời mời chờ duyệt → `P3:` Tìm bạn mới. | *Load:* Skeleton danh sách bạn.<br>*Empty:* *"Chưa có người bạn nào — Chia sẻ mã nghệ nhân để thăm hồ nhau!"* + nút sao chép mã.<br>*Error:* Báo rõ *"Đã hết 5 lượt tặng thức ăn hôm nay"* hoặc không tìm thấy ID.<br>*Success:* Vào trực tiếp hồ 2.5D của bạn + hiệu ứng thả quà & cộng Điểm Sinh Thái. | **PC:** Danh sách bảng sạch sẽ 2 cột.<br>**Mobile:** Danh sách thẻ 1 chạm, nút *Thăm hồ* và *Tặng quà* đặt ở bên phải vừa ngón cái. |
| **C5. Ranking (Bảng Xếp Hạng)** | Vinh danh đa chiều không chỉ xoay quanh chiến lực. Gồm: 4 tab (*Ranked PvP, Hồ Sinh Thái, Triển Lãm Cá Quý, Nghệ Nhân Lai Tạo*), Top 3 nổi bật thanh lịch, danh sách hạng & thẻ vị trí bản thân cố định dưới đáy. | `P1:` Thứ hạng của tôi & Top đầu → `P2:` Điểm số & hồ mẫu → `P3:` Phần thưởng mùa. | *Load:* Skeleton hàng bảng.<br>*Empty:* *"Mùa giải mới vừa khởi tranh — hãy là người đầu tiên ghi danh!"*.<br>*Error:* Banner thử lại.<br>*Success:* Nhấp vào người chơi để xem hồ sơ công khai hoặc ghé thăm hồ mẫu. | **PC:** Khối Podium Top 3 gọn + bảng xếp hạng thoáng có thanh vị trí cá nhân dính đáy.<br>**Mobile:** Danh sách dọc gọn, thanh vị trí bản thân luôn neo phía trên Bottom Dock. |

---

## 5. DESIGN SYSTEM HOÀN CHỈNH (21 HẠNG MỤC CHUẨN HÓA)

Toàn bộ 21 hạng mục dưới đây đã được dựng sống và kiểm chứng trực quan tại **[03-design-system.html](file:///e:/game/ca/design/phase-0.2/03-design-system.html)**. Mọi lập trình viên Frontend ở M1–M3 **bắt buộc dùng trực tiếp các token và component này**, không tự phát sinh kiểu dáng riêng.

### 5.1. Foundation Tokens (5 hạng mục nền tảng)

1. **Color Tokens (Đạt chuẩn tương phản WCAG AA/AAA):**
   - *Mặt nước & Kính tối (HUD trên nền hồ 2.5D):*
     - `--surface-abyss: #07161D` (Nền sâu nhất)
     - `--surface-glass-dark: rgba(11, 31, 40, 0.78)` + `backdrop-filter: blur(14px)` (Nền HUD/Drawer/Dock)
     - `--surface-glass-elevated: rgba(17, 46, 58, 0.88)` (Popover, Tooltip, Card nổi trong HUD)
     - `--border-jade-subtle: rgba(115, 206, 192, 0.22)` (Viền kính nước mảnh 1px)
   - *Gốm Việt & Gỗ trầm (Màn hình đọc sâu: Full Detail, Bách khoa, Modal):*
     - `--surface-ceramic: #F5F0E6` (Men gốm Chu Đậu ấm, dịu mắt)
     - `--surface-ceramic-card: #FFFDF9` (Thẻ nội dung sáng)
     - `--surface-lacquer: #2B1F1A` (Gỗ trầm sơn mài cho điểm nhấn khung/tiêu đề đặc biệt)
     - `--border-ceramic: #DDD3C2`
   - *Màu Chữ (Tương phản kiểm chứng):*
     - Trên nền tối: `--text-on-dark-primary: #F2F7F6` (Contrast `14.1:1`), `--text-on-dark-secondary: #A9C4C8` (`7.8:1`), `--text-on-dark-muted: #7C9CA3` (`4.8:1`).
     - Trên nền gốm sáng: `--text-on-light-primary: #162830` (`13.6:1`), `--text-on-light-secondary: #48616B` (`6.1:1`).
   - *Màu Nhấn & Trạng thái:*
     - `--brand-jade: #2B9B8A` / Hover `#34B3A0` (Hành động chính, nước sạch, gắn kết)
     - `--brand-coral: #D4664E` (Điểm nhấn hoa sen / gốm đỏ son / hành động nổi bật)
     - `--accent-sun-gold: #D5A13E` (Vàng ánh nắng dịu cho tiền tệ Vàng & hạng UR — tuyệt đối không dùng neon `#FFD700`)
     - `--status-ok: #3EB47F` · `--status-warn: #E2A23B` · `--status-danger: #D94F57` · `--status-info: #4D98D8`
   - *5 Bậc Hiếm (Kèm ký hiệu chữ + số dấu chấm/sao, không phụ thuộc màu):*
     - `N: #8EA4AC (1 chấm)` · `R: #48A878 (2 chấm)` · `SR: #4B93DC (3 chấm)` · `SSR: #A770E0 (4 chấm)` · `UR: #DFA236 (5 chấm + ánh ngọc)`

2. **Typography (Tiếng Việt 100% đầy đủ dấu, chống nhảy số):**
   - *Display / Bản sắc:* `'Playfair Display', Georgia, serif` — chỉ dùng cho tên game, tiêu đề màn hình lớn và danh xưng loài cá (`line-height: 1.25`).
   - *UI / Body:* `'Be Vietnam Pro', system-ui, sans-serif` — toàn bộ HUD, nút, mô tả, chỉ số (`font-variant-numeric: tabular-nums` bắt buộc cho mọi số liệu).
   - *Scale chuẩn:* `Display 28px/700`, `H1 22px/700`, `H2 18px/600`, `H3 15px/600`, `Body 14px/400`, `Caption 12px/500`, `Micro 11px/600` (không bao giờ nhỏ hơn `11px` trên Mobile).

3. **Spacing Scale (Hệ lưới 4px):**
   - `--sp-1: 4px`, `--sp-2: 8px`, `--sp-3: 12px`, `--sp-4: 16px`, `--sp-5: 20px`, `--sp-6: 24px`, `--sp-8: 32px`, `--sp-10: 40px`.
   - Khoảng đệm an toàn rìa màn hình: `20px` (PC), `12px` (Mobile). Khoảng cách giữa các nút chạm Mobile tối thiểu `8px`.

4. **Border Radius (Đường cong gốm tự nhiên):**
   - `--r-sm: 8px` (Input, badge nhỏ, nút gọn)
   - `--r-md: 12px` (Button chuẩn, Fish Card, Toast)
   - `--r-lg: 18px` (Drawer, Modal, Panel kính)
   - `--r-sheet: 22px 22px 0 0` (Mobile Bottom Sheet)
   - `--r-pill: 9999px` (Ambient Pill, Quick Action Circle, Status Badge)

5. **Shadow & Depth Tokens:**
   - `--shadow-hud: 0 8px 28px rgba(4, 15, 21, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08)` (Kính nổi trên mặt nước)
   - `--shadow-modal: 0 24px 60px rgba(4, 15, 21, 0.62)` (Modal / Bottom Sheet)
   - `--shadow-ceramic: 0 4px 16px rgba(28, 38, 36, 0.08)` (Thẻ trên nền gốm sáng)
   - `--glow-jade: 0 0 0 3px rgba(43, 155, 138, 0.32)` (Focus ring bàn phím & trạng thái chọn cá)

### 5.2. Hệ thống 16 Component Chuẩn Hóa (Tổng đủ 21/21 hạng mục)

| # | Component | Quy chuẩn thiết kế & Quy tắc sử dụng |
|---|---|---|
| **6** | **Icon System** | Vector SVG nội bộ, nét đồng nhất `1.65px`, đầu bo tròn (`round linecap/linejoin`), kích cỡ `16 / 20 / 24px`. Chủ đề thủy sinh thuần Việt (lá sen, gợn sóng, giọt nước, hạt thức ăn, vảy cá, chum gốm, lá bàng). |
| **7** | **Button Variants** | 5 biến thể cố định: `Primary Jade` (hành động chính), `Secondary Ceramic/Glass` (phụ), `Ghost` (đóng/hủy nhẹ), `Warm Coral` (kích hoạt nổi bật/chiến đấu), `Danger` (phóng sinh/xóa). Hỗ trợ trạng thái `default / hover / active / focus-visible / disabled / loading`. Kích thước chạm tối thiểu `44×44px` trên Mobile. |
| **8** | **Input** | Khung cao `42px` (Mobile `44px`), nhãn rõ phía trên, viền focus `--glow-jade`, hỗ trợ icon trái, bộ đếm ký tự (đổi tên cá tối đa 20 ký tự), dòng lỗi rõ bên dưới kèm icon cảnh báo. |
| **9** | **Dropdown** | Popover bo `12px`, nền kính nâng cao, hỗ trợ bàn phím (`Arrow/Enter/Esc`), đánh dấu mục đang chọn bằng dấu tích + nền men ngọc mờ (không chỉ đổi màu chữ). |
| **10** | **Tooltip** | Nền sâu `#091C24`, viền ngọc mảnh, độ trễ mở `220ms` trên PC, độ rộng tối đa `260px`; trên Mobile tự chuyển thành nút `?` mở Popover chạm. |
| **11** | **Modal** | **Thay thế 100% `window.alert/confirm`**. Nền phủ tối dịu `rgba(4, 14, 20, 0.62) + blur(4px)`, tiêu đề rõ, nội dung ngắn gọn, nêu rõ hậu quả với thao tác nguy hiểm, nút Hủy & Xác nhận tách biệt rõ ràng. |
| **12** | **Toast** | Trượt gọn từ góc trên phải (PC) hoặc phía trên thanh trạng thái (Mobile), tối đa 2 toast xếp chồng, tự đóng sau `3.5s`, luôn có **Icon + Tiêu đề + Mức độ** (Thành công / Thông tin / Cảnh báo / Lỗi). |
| **13** | **Tabs** | Dạng viên thuốc trượt mềm (*Segmented Pill*) cho 2–3 tab (như Feeding/Care) hoặc gạch chân men ngọc thanh mảnh cho 4+ tab (Full Fish Detail). |
| **14** | **Bottom Sheet** | Component chuyên dụng cho Mobile: thanh nắm kéo ở giữa đỉnh, hỗ trợ 3 chiều cao (`Peek 42%`, `Half 56%`, `Full 90%`), nhấn backdrop mờ phía trên hoặc kéo xuống để đóng. |
| **15** | **Navigation** | 2 phiên bản thống nhất token: **PC Left Slim Rail** (icon + tooltip khi thu gọn, icon + nhãn khi mở rộng, vạch men ngọc trái cho mục active) và **Mobile Bottom Dock** (icon + nhãn `11px`, viên men ngọc mềm phía sau mục active). |
| **16** | **Status Badge (Phi màu sắc)** | **Bắt buộc kết hợp 3 tín hiệu: Màu + Icon hình học + Nhãn chữ** (ví dụ: `● Tốt [✓]`, `▲ Cần chăm [!]`, `◆ Cảnh báo [✕]`; Rarity kèm chữ `SR` + 3 chấm; Trạng thái khóa kèm icon ổ khóa + chữ *Đang bán / Đang ấp*). |
| **17** | **Fish Card** | Dùng ở Kho cá & Chợ (tuyệt đối không rải đầy Home): khung preview 2.5D riêng của cá, góc trên trái Rarity badge, góc trên phải trạng thái khóa/hồ, phía dưới: Tên cá + Loài + Huy hiệu Tính cách chính + Cấp độ. |
| **18** | **Resource Display** | Viên hiển thị tiền tệ `tabular-nums`, icon vector riêng cho 5 loại (Vàng, Ngọc, Vé Gacha, Danh Vọng, Sinh Thái). Ở M1-A chỉ hiện 2 loại đang hoạt động (*Vàng* & *Sinh Thái*) để HUD gọn tinh tế. |
| **19** | **Loading Skeleton** | Shimmer nhẹ màu men ngọc mờ trên nền tối (`opacity 0.08 → 0.16`, chu kỳ `1.6s`), khớp đúng hình học của component thật, tự chuyển sang tĩnh nếu bật *Reduced Motion*. |
| **20** | **Empty State** | Minh họa nét mảnh lá sen/gợn sóng tĩnh lặng + 1 câu ngắn giàu chất game + đúng 1 nút hành động chính rõ ràng. |
| **21** | **Error State** | Khung cảnh báo đỏ son dịu (không chói mắt) + icon cảnh báo + lý do dễ hiểu tiếng Việt + nút *"Thử lại"* có trạng thái loading rõ ràng. |

---

## 6. THIẾT KẾ TRẢI NGHIỆM TƯƠNG TÁC & HIỆU NĂNG PHASER 3

### 6.1. Ngữ pháp Chuyển động ("Nhịp Nước Êm – Organic Water Motion")
- **Đường cong chuẩn:** `cubic-bezier(0.22, 1, 0.36, 1)` (vào mượt, giảm tốc dịu như dòng nước — không dùng hiệu ứng nảy gắt kiểu game hoạt hình ồn ào).
- **Thời lượng chuẩn:** Micro-hover `140ms`, Mở Drawer/Bottom Sheet `240ms`, Chuyển Zen Mode `280ms`, Bong bóng cảm xúc cá tồn tại `2.4s` rồi tan nhẹ.

### 6.2. Đặc tả 8 Tương tác Cốt lõi
1. **Hover & Click trên cá:** Trên PC khi rê chuột vào cá, xuất hiện hào quang nước rất mảnh quanh thân + nhãn nổi nhỏ (`Tên cá · Tính cách`). Click/Chạm làm cá phản hồi theo tính cách (*Tò mò* quay đầu bơi sát kính; *Nhút nhát* lùi nhẹ vào bụi rong; *Hung hăng* phồng mang xoay mình) và mở **Quick Fish Detail**.
2. **Hiệu ứng khi Cho ăn:** Chọn loại thức ăn → chạm vào mặt nước tạo **vòng gợn sóng đồng tâm 2.5D** + rơi 3–5 hạt thức ăn đúng vật lý (Cơ bản nổi mặt nước, Giàu đạm/trùn lơ lửng chìm chậm, Phục hồi chìm dần xuống đáy cho Cá Trê). Đàn cá lập tức chuyển mục tiêu bơi tới theo ưu tiên tính cách + animation đớp mồi + bọt khí nhỏ.
3. **Mở thông tin cá:** Drawer/Bottom Sheet trượt mượt trong khi cảnh hồ vẫn giữ 60 FPS; con cá được chọn có vòng chọn men ngọc dịu ở nền đáy để người chơi không mất dấu cá giữa đàn.
4. **Chuyển cảnh giữa các khu vực:** Hiệu ứng mờ nhẹ kết hợp lướt dọc `8px` (`180ms`) — không làm giật hay hủy Phaser Canvas (Phaser giữ sống ở nền khi mở các overlay để quay lại Hồ tức thì `0ms`!).
5. **Phản hồi thao tác thành công:** Kết hợp phản hồi trong thế giới 2.5D (nước sáng trong hơn khi vệ sinh, tim/vòng sáng nhỏ khi vuốt ve) + cập nhật số `tabular-nums` mượt + Toast gọn khi cần xác nhận lưu dữ liệu server.
6. **Cảnh báo môi trường hồ:** Khi `water_quality < 55` hoặc `cleanliness < 50`, nước trong hồ **tự ngả sắc xanh đục nhẹ + xuất hiện hạt cặn nhỏ** (tín hiệu diegetic trực tiếp trong thế giới game!) đồng thời Viên Sinh Thái ở góc trên chuyển sang trạng thái `▲ Cần chăm` với nhịp thở chậm `2.5s` (không nhấp nháy đỏ gây khó chịu).
7. **Bong bóng cảm xúc của cá:** Xuất hiện thưa, tinh tế phía trên đầu cá khi có sự kiện thật (đói, vui sau khi ăn, ngại ngùng nấp cây, khó chịu khi gặp cá không hòa hợp, tò mò nhìn người chơi) — biểu tượng tối giản trên nền men ngọc bán trong suốt, tự tan sau `2.4s`, có cooldown tối thiểu `8s`/cá để hồ không biến thành "rừng icon".
8. **Mở khóa Tính cách ẩn / Thành tựu:** Dải ruy-băng men ngọc & ánh vàng nắng trượt thanh lịch từ đỉnh giữa màn hình kèm vòng gợn sóng nhẹ xung quanh cá thể vừa giác ngộ — đủ trang trọng để ghi nhớ mà không chặn cứng màn hình.

### 6.3. Tùy chọn Giảm Chuyển Động & Bảo vệ Hiệu Năng Phaser 3
- Hỗ trợ tự động đọc `@media (prefers-reduced-motion: reduce)` + công tắc thủ công trong **Settings**:
  - **Reduced Motion = Bật:** Giảm mọi transition UI xuống `0ms` (fade tức thì), tắt nhịp thở cảnh báo, tắt hiệu ứng rung/lắc UI, giữ cá bơi êm hơn.
  - **Hiệu ứng nặng (Low VFX):** Tắt shader caustic động, giảm 70% hạt bong bóng nền và bỏ `backdrop-filter: blur()` trên mobile yếu (thay bằng màu nền bán trong suốt đặc hơn `rgba(9, 28, 36, 0.92)` để GPU dồn toàn lực cho Phaser 3 giữ `>= 55–60 FPS`).
- **Ranh giới hiệu năng React ↔ Phaser:** React HUD không bao giờ đăng ký `requestAnimationFrame` đồng bộ vị trí từng frame của cá; mọi hiệu ứng bong bóng/nhãn trên cá render **bên trong Phaser WebGL** (1 draw call batch), React chỉ nhận sự kiện rời rạc qua `EventBus` (`FISH_SELECTED`, `ECOLOGY_CHANGED`, `FEED_DROPPED`).

---

## 7. SẢN PHẨM THIẾT KẾ TRỰC QUAN & PROTOTYPE TƯƠNG TÁC (ĐẦY ĐỦ 9/9)

Toàn bộ sản phẩm thiết kế trực quan của Phase 0.2 được tổ chức gọn tại thư mục riêng **`design/phase-0.2/`**, có thể mở trực tiếp trên trình duyệt Chrome/Edge mà **không cần cài đặt server**:

| # | Sản phẩm yêu cầu (Mục 7) | File tương tác / Thiết kế gốc | Bản chụp kiểm chứng (`renders/`) |
|---|---|---|---|
| **1** | **Sitemap & Sơ đồ điều hướng** | [01-sitemap-navigation.html](file:///e:/game/ca/design/phase-0.2/01-sitemap-navigation.html) | [01-sitemap-navigation.png](file:///e:/game/ca/design/phase-0.2/renders/01-sitemap-navigation.png) |
| **2** | **Wireframe Desktop (1440×900)** | [02-wireframes-desktop-mobile.html](file:///e:/game/ca/design/phase-0.2/02-wireframes-desktop-mobile.html) | [02-wireframe-desktop.png](file:///e:/game/ca/design/phase-0.2/renders/02-wireframe-desktop.png) |
| **3** | **Wireframe Mobile (390×844) & Tablet** | [02-wireframes-desktop-mobile.html](file:///e:/game/ca/design/phase-0.2/02-wireframes-desktop-mobile.html) | [03-wireframe-mobile-tablet.png](file:///e:/game/ca/design/phase-0.2/renders/03-wireframe-mobile-tablet.png) |
| **4** | **Mockup Home Desktop** | [prototype/index.html](file:///e:/game/ca/design/phase-0.2/prototype/index.html) *(Chế độ PC)* | [04-mockup-home-desktop.png](file:///e:/game/ca/design/phase-0.2/renders/04-mockup-home-desktop.png) |
| **5** | **Mockup Home Mobile** | [prototype/index.html](file:///e:/game/ca/design/phase-0.2/prototype/index.html) *(Chế độ Mobile)* | [05-mockup-home-mobile.png](file:///e:/game/ca/design/phase-0.2/renders/05-mockup-home-mobile.png) |
| **6** | **Mockup Fish Detail (Quick & Full)** | [prototype/index.html](file:///e:/game/ca/design/phase-0.2/prototype/index.html) *(Chọn cá → Chi tiết)* | [06-mockup-fish-detail.png](file:///e:/game/ca/design/phase-0.2/renders/06-mockup-fish-detail.png) |
| **7** | **Mockup Feeding & Care** | [prototype/index.html](file:///e:/game/ca/design/phase-0.2/prototype/index.html) *(Mở tab Chăm sóc)* | [07-mockup-feeding-care.png](file:///e:/game/ca/design/phase-0.2/renders/07-mockup-feeding-care.png) |
| **8** | **Design System sống (21 hạng mục)** | [03-design-system.html](file:///e:/game/ca/design/phase-0.2/03-design-system.html) | [08-design-system.png](file:///e:/game/ca/design/phase-0.2/renders/08-design-system.png) |
| **9** | **Prototype tương tác luồng chính** | [prototype/index.html](file:///e:/game/ca/design/phase-0.2/prototype/index.html) | Bấm thử trực tiếp PC / Mobile / Tablet + Zen Mode + Thả thức ăn + Vuốt ve + Vệ sinh nước + Trạng thái Loading/Empty/Error/Warning/Reduced Motion |

---

## 8. ASSET PIPELINE 2.5D ĐỒNG BỘ VỚI UI/UX MỚI

Kế thừa toàn bộ danh mục Asset của V1.1 (10 loài giải phẫu riêng 7–9 lớp, 6+ animation/loài, 30+ biến thể màu/vây, 4 chủ đề hồ 2.5D, cây/đồ Việt, 10 VFX kỹ năng, âm thanh) và bổ sung **3 chuẩn khớp nối trực tiếp với UI/UX Phase 0.2**:
1. **Độ tương phản giữa Cá và Hậu cảnh Hồ:** Nền hậu cảnh 2.5D luôn khống chế độ bão hòa ở mức dịu (`saturation <= 35%`, giá trị tối trung bình `#0A2933 → #174952`) để **10 loài cá Việt rực rỡ tự nhiên luôn nổi bật làm tâm điểm thị giác** mà không cần viền sáng giả tạo quanh cá.
2. **Portrait & Landscape Safe Framing:** Mọi bộ cảnh hồ 2.5D thiết kế trên khung master `2048×1280px` với **Vùng Sinh Thái Trọng Tâm (`1080×1080px` ở giữa)** chứa cụm lũa tràm, chum gốm Chu Đậu và bụi cây chính — đảm bảo khi crop sang Mobile dọc hay mở rộng trên PC màn rộng đều đẹp cân đối, không bị mất vật trang trí.
3. **Đồng bộ Bộ Icon & Bong bóng cảm xúc:** Toàn bộ icon trong `03-design-system.html` dùng chuẩn SVG thuần (nhẹ `< 15 KB`), sẵn sàng trích xuất thành `packages/ui-icons` dùng chung giữa React HUD và Phaser Texture Atlas ở M1.

---

## 9. CÁC VẤN ĐỀ CÒN TỒN TẠI & GIỚI HẠN TRUNG THỰC (PHASE 0.2)

Để đảm bảo minh bạch tuyệt đối theo nguyên tắc không tô hồng thiết kế:
1. **Phạm vi của Prototype tương tác Phase 0.2:** File `design/phase-0.2/prototype/index.html` là **Interactive UI/UX & 2.5D Visual Prototype chạy cục bộ bằng dữ liệu mô phỏng trình diễn (chưa kết nối NestJS/PostgreSQL/Redis)** nhằm kiểm chứng trực tiếp bố cục PC/Mobile, cảm giác 2.5D, luồng thả thức ăn, vuốt ve, Zen Mode, và các trạng thái Loading/Empty/Error trước khi duyệt. Khi bước vào **Milestone 1**, toàn bộ logic & dữ liệu sẽ chuyển sang **React + Phaser 3 + NestJS + PostgreSQL thật**, tuyệt đối không bê nguyên dữ liệu tĩnh của prototype làm sản phẩm thật.
2. **Đồ họa cá trong Prototype vs. Sản phẩm thương mại:** Prototype sử dụng **Procedural Layered 2.5D Canvas Rig** vẽ giải phẫu riêng biệt cho 3 loài (*Cá Lia Thia*, *Cá Vàng*, *Cá Trê*) để minh chứng bố cục và chuyển động; ở M1–M2 cần đầu tư thêm lớp vẽ chi tiết vảy/ánh kim/bóng mượt (hoặc atlas từ 2.5D Artist / Spine 2D) để đạt độ sắc nét thương mại cao nhất.
3. **Kiểm thử trên thiết bị cảm ứng thật:** Prototype đã tối ưu responsive cho Mobile (`390×844`, `360×640`) và Tablet (`820×1180`), tuy nhiên cảm giác vuốt *Bottom Sheet* bằng ngón tay và nhiệt độ GPU WebGL thực tế trên điện thoại Android tầm trung cần được đo trực tiếp khi chạy bản Phaser 3 thật ở cổng nghiệm thu Milestone 1.
4. **Điều kiện hạ tầng M1 chưa thay đổi:** Máy cục bộ vẫn cần chốt phương án chạy **PostgreSQL 16 + Redis 7 thật** (Docker Desktop hoặc cài cục bộ/cloud) trước khi khởi động code Milestone 1.
