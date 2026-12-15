# GAME DESIGN DOCUMENT (GDD) – HOÀN CHỈNH
**Tên game:** THỦY TỘC – Huyền Thoại Cá Việt  
**Phiên bản thiết kế:** V1.1 (Baseline kiến trúc đã chốt)  
**Thể loại:** Aquarium Simulator + Collection RPG (Hybrid Thư giãn & Cạnh tranh)  
**Đồ họa:** 2.5D | **Nền tảng:** Web PC + Mobile Responsive  

---

## 1. TẦM NHÌN, CORE LOOP & 7 TRIẾT LÝ THIẾT KẾ

### 1.1. Tầm nhìn sản phẩm
**THỦY TỘC** là thế giới nuôi cá cảnh thuần Việt sống động, nơi mỗi con cá không phải là một thẻ bài vô hồn mà là một **sinh thể có ngoại hình độc bản, tính cách bẩm sinh, khí chất biến đổi, phả hệ nhiều đời và mối quan hệ xã hội trong hồ**. Người chơi có thể thư giãn ngắm đàn cá bơi lội, chăm sóc hệ sinh thái nước, lai tạo ra dòng cá mang dấu ấn trại giống của riêng mình, hoặc rèn luyện đội hình 3 cá bước vào đấu trường Auto Battle và giao thương tự do trên Chợ Thủy Tộc.

### 1.2. Vòng lặp gameplay (Core / Meta / Long-term Loops)
```mermaid
flowchart LR
    subgraph CoreLoop["Vòng lặp Ngắn hạn (5-15 phút/ngày)"]
        A["Ngắm hồ 2.5D & Kiểm tra sinh thái"] --> B["Cho ăn & Chăm sóc theo tính cách"]
        B --> C["Tăng Bond, Thể trạng & Mở khóa Tính cách ẩn"]
        C --> D["Đấu PvE / Boss / Nhiệm vụ ngày"]
        D --> E["Nhận Vàng, Thức ăn, Vé Gacha, Điểm Sinh Thái"]
        E --> A
    end
    subgraph MetaLoop["Vòng lặp Trung hạn (Hàng tuần)"]
        F["Gacha cá giống & Sưu tầm biến thể"] --> G["Lai tạo 8 gen & Kiểm soát cận huyết"]
        G --> H["Nuôi cá con trưởng thành & Khám phá phả hệ"]
        H --> I["Xây đội hình 3 cá khắc chế tính cách"]
        I --> J["Leo hạng PvP Ranked & Triển lãm"]
    end
    subgraph SocialLoop["Vòng lặp Dài hạn (Thương mại & Cộng đồng)"]
        K["Xây dựng Dòng cá độc quyền (Signature Bloodline)"] --> L["Giao dịch / Đấu giá trên Chợ Thủy Tộc"]
        L --> M["Thăm hồ bạn bè, Tặng thức ăn, Thách đấu"]
        M --> N["Nâng cấp Hồ cảnh quan Việt & Sưu tầm 100% Bách Khoa"]
    end
    E --> F
    J --> K
```

### 1.3. Thực thi 7 triết lý thiết kế
1. **Thích ngắm cá ngay cả khi không chiến đấu:** AI bơi 2.5D phân tầng độ sâu (đáy – giữa – mặt nước), tương tác khi chạm tay/con trỏ, bong bóng cảm xúc, ánh sáng caustic mặt nước và âm thanh suối/bong bóng êm dịu.
2. **Mỗi con cá có danh tính & câu chuyện riêng:** UUID duy nhất, biệt danh, ngày sinh, nguồn gốc (Gacha / Lai tạo tại trại ai / Quà khởi đầu), nhật ký trưởng thành, nhật ký biến đổi khí chất và cây phả hệ.
3. **Tạo dòng cá độc quyền:** Kết hợp 8 nhóm gen (trội/lặn/đột biến) + nhãn dòng giống (*Bloodline Tag*) ghi nhận người lai tạo đầu tiên (`breeder_id`) cho phép người chơi nổi danh như nghệ nhân lai tạo cá Lia thia rồng hay Cá chép ngũ sắc.
4. **Độ hiếm không quyết định tất cả:** Chênh lệch chỉ số gốc giữa `N` và `UR` bị giới hạn trần hợp lý (`N = 1.00x`, `R = 1.07x`, `SR = 1.14x`, `SSR = 1.22x`, `UR = 1.30x`). Gen `VitalGene`/`CombatGene` hạng S, Tính cách ẩn, Độ gắn kết `Bond`, Thể trạng `Condition` tối ưu và khắc chế đội hình có thể giúp một con cá R/SR thuần dưỡng đánh bại cá UR nuôi cẩu thả.
5. **Không Pay-to-Win:** Ngọc không mua trực tiếp chỉ số sức mạnh; toàn bộ tài nguyên nuôi dưỡng, mảnh cá, vé gacha và gen hiếm đều đạt được qua gameplay, lai tạo và giao dịch chợ tự do.
6. **Dễ vào – Sâu khi gắn bó:** 5 phút đầu chỉ cần thả cá, cho ăn, ngắm tương tác. Sau tuần 1 mở sâu vào cân bằng sinh thái hồ, khí chất, phả hệ 8 gen và chiến thuật Auto Battle theo hành vi tính cách.
7. **Bản sắc sinh vật & văn hóa Việt Nam:** 10 loài cá gắn liền ký ức sông ngòi, đồng ruộng và thú chơi cá cảnh Việt Nam; hồ trang trí bằng lũa tràm, đá tai mèo, sen súng, lục bình, gốm Bát Tràng / Chu Đậu và cơ chế "Phóng sinh sinh thái".

---

## 2. THẾ GIỚI 10 LOÀI CÁ THUẦN VIỆT (DATA-DRIVEN CONFIG)

Mọi loài cá được nạp hoàn toàn từ dữ liệu cấu hình (`fish_species` & `packages/game-data/species/*.json`). Thêm loài mới không phải sửa bất kỳ dòng code logic chiến đấu hay chăm sóc nào.

### 2.1. Bảng tổng hợp 10 loài cá khởi đầu

| # | Mã loài (`species_id`) | Tên Việt & Nguồn cảm hứng sinh học | Tầng bơi & Hình thái 2.5D đặc trưng | Thông số môi trường tối ưu | Vai trò chiến đấu | Kỹ năng Chủ động (Active) & Bị động (Passive) | Biến thể màu sắc & hình thái (M2: 30+ biến thể) |
|---|---|---|---|---|---|---|---|
| 1 | `vn_lia_thia` | **Cá Lia Thia** (*Betta splendens / smaragdina* – cá chọi đồng bằng sông Cửu Long) | Tầng mặt–giữa; thân thon mảnh, vây lưng/hậu môn/đuôi xòe rộng lụa mềm, phồng mang khi kích động | 25–29°C · WQ≥70 · ≥15L · Lãnh thổ cao | **Striker (Đấu sĩ đơn mục tiêu)** | **Chủ động – Phồng Mang Xung Kích:** Lao tới cắn chí mạng mục tiêu thấp máu nhất, gây *Xuất huyết* 2 lượt.<br>**Bị động – Chiến Ý Đồng Bằng:** Tăng +15% CRIT khi chiến đấu một mình hoặc khi máu <50%. | *Màu:* Xanh ánh kim đồng, Đỏ huyết long, Koi Nemo Việt.<br>*Hình thái:* Đuôi Phướn (Veiltail), Đuôi Trăng (Halfmoon), Đuôi Vương Miện (Crowntail). |
| 2 | `vn_ca_loc` | **Cá Lóc** (*Channa striata* – cá quả đồng ruộng, kẻ săn mồi đỉnh sinh thái nước ngọt) | Tầng đáy–giữa; thân hình trụ dài mạnh mẽ, đầu dẹt giống đầu rắn, hàm rộng, vây lưng kéo dài suốt thân | 24–30°C · WQ≥55 · ≥45L · Ăn thịt (cẩn thận với cá nhỏ!) | **Bruiser / Assassin (Săn mồi bộc phát)** | **Chủ động – Đớp Chớp Nhoáng:** Phục kích tăng tốc tức thì, gây sát thương lớn + *Choáng* 1.5s.<br>**Bị động – Bản Năng Săn Đêm:** Gây thêm +18% sát thương lên mục tiêu có SPD thấp hơn hoặc đang dính debuff. | *Màu:* Lóc đồng vằn nâu, Lóc bông ánh lam, Lóc hoàng kim (đột biến).<br>*Hình thái:* Vây lưng cao, Thân dài lực lưỡng, Đầu vảy rồng. |
| 3 | `vn_ro_dong` | **Cá Rô Đồng** (*Anabas testudineus* – nổi tiếng sức sống mãnh liệt, có cơ quan mê lộ leo bờ khi mưa) | Tầng giữa–đáy; thân bầu dục dày, vảy cứng ánh lục đồng, vây lưng có gai sắc, chấm đen sau nắp mang | 22–31°C · WQ≥40 (rất khỏe) · ≥20L · Dễ thích nghi | **Vanguard / Tank (Tiên phong kiên cường)** | **Chủ động – Gai Lưng Phản Đòn:** Dựng toàn bộ gai vây tạo giáp theo %HP và phản lại 30% sát thương nhận vào trong 5s.<br>**Bị động – Vượt Vũ Môn:** 1 lần/trận khi HP tụt dưới 20%, hồi 18% HP và giải 1 hiệu ứng xấu. | *Màu:* Rô mề xanh rêu, Rô đồng vàng nghệ, Rô bạch tạng mắt hồng.<br>*Hình thái:* Gai lưng rậm, Thân tròn mập (Rô mề), Vảy giáp dày. |
| 4 | `vn_ca_sac` | **Cá Sặc** (*Trichopodus trichopterus / pectoralis* – cá sặc rằn, sặc bướm miệt vườn Nam Bộ) | Tầng giữa; thân dẹt bên hình lá liễu, đặc trưng **đôi vây bụng biến thành sợi râu mảnh dài** để thăm dò | 24–29°C · WQ≥65 · ≥25L · Ôn hòa, thích cây thủy sinh | **Controller (Khống chế & Nhịp điệu)** | **Chủ động – Vũ Điệu Sợi Tơ:** Quất dòng nước xoáy bằng đôi tia vây dài, làm *Giảm SPD* 25% và *Mất tập trung* 2 kẻ địch.<br>**Bị động – Cảm Ứng Dòng Chảy:** Tăng RES +15% và +10% né tránh khi đứng sau đồng minh. | *Màu:* Sặc bướm lam ngọc, Sặc rằn cổ điển, Sặc hoàng yến.<br>*Hình thái:* Tia râu dài đôi, Vây lưng lụa cong, Thân ánh xà cừ. |
| 5 | `vn_ca_bong` | **Cá Bống** (*Oxyeleotris marmorata / Glossogobius* – cá bống tượng, bống cát gắn với ca dao Việt) | Tầng đáy; đầu to tròn, mắt nhô cao quan sát lên trên, hai vây lưng tách biệt, đậu trên đá/lũa cực đáng yêu | 23–28°C · WQ≥65 · ≥25L · Đáy hồ có đá/hang trú | **Disruptor / Ambush Tank (Phục kích đáy hồ)** | **Chủ động – Bùn Cát Che Mắt:** Quẫy cát đáy tạo màn sương giảm độ chính xác đối thủ và *Khiêu khích* 3s.<br>**Bị động – Ẩn Mình Đáy Sông:** Giảm 20% sát thương nhận vào trong 12 giây đầu trận hoặc khi đứng yên nạp kỹ năng. | *Màu:* Bống cát vân đá, Bống tượng cẩm thạch, Bống dừa vây đỏ.<br>*Hình thái:* Mắt lồi ngọc, Vây ngực quạt rộng, Đốm cẩm thạch sâu. |
| 6 | `vn_bay_mau` | **Cá Bảy Màu** (*Poecilia reticulata* – dòng thuần dưỡng phổ biến khắp mọi nhà Việt Nam, bơi đàn rực rỡ) | Tầng mặt; thân nhỏ nhắn linh hoạt, đuôi tam giác/quạt rực sắc cầu vồng, bơi theo đàn tạo sinh khí | 22–28°C · WQ≥70 · ≥15L · Sống đàn rất tốt | **Support / Speed Buffer (Hỗ trợ tốc độ)** | **Chủ động – Sóng Sắc Cầu Vồng:** Bơi lượn lan tỏa ánh sáng tăng +20% SPD và hồi nhẹ HP cho cả đội hình trong 5s.<br>**Bị động – Sức Mạnh Bầy Đàn:** Mỗi đồng minh còn sống tăng thêm +6% tốc độ hồi năng lượng kỹ năng. | *Màu:* Full Red Việt, Rồng Xanh (Blue Dragon), Cờ Đỏ Sao Vàng (dòng lai quý).<br>*Hình thái:* Đuôi Quạt (Delta), Đuôi Tai Voi (Dumbo Ear), Đuôi Kiếm (Swordtail). |
| 7 | `vn_ca_chep` | **Cá Chép** (*Cyprinus carpio* – biểu tượng Cá Chép Hóa Rồng, ông Công ông Táo và ao làng Bắc Bộ) | Tầng giữa–đáy; thân dày uy nghi, vảy lớn đều tăm tắp, có 2 cặp râu ngắn quanh miệng, dáng bơi khoan thai | 18–27°C · WQ≥75 · ≥50L · Cần hồ rộng & lọc mạnh | **Core Bruiser / Leader (Chủ lực toàn diện)** | **Chủ động – Long Môn Sóng Lớn:** Tạo cột nước cuộn gây sát thương diện rộng và tăng +12% ATK cho đồng minh.<br>**Bị động – Khí Chất Hóa Rồng:** Mỗi lần đồng minh hoặc bản thân tung kỹ năng, tích 1 tầng *Long Khí* (tối đa 5 tầng, tăng ATK & DEF). | *Màu:* Chép đỏ son sông Hồng, Chép Tam Sắc (Sanke Việt), Chép Bạch Kim ánh vàng.<br>*Hình thái:* Vây Bướm dài (Butterfly), Vảy Gương (Doitsu), Đầu Đỏ Tròn (Tancho). |
| 8 | `vn_ca_vang` | **Cá Vàng** (*Carassius auratus* – thú chơi cá cảnh truyền thống trong chậu sành/bể kính Việt) | Tầng giữa; thân bầu tròn phúc hậu, đuôi kép chia thùy thướt tha, chuyển động lắc lư uyển chuyển | 18–25°C · WQ≥75 · ≥35L · Ưa nước mát, sạch | **Healer / Aura Support (Hồi phục & Tịnh hóa)** | **Chủ động – Ngọc Lộ Dưỡng Sinh:** Phun chuỗi bong bóng ánh kim hồi HP cho đồng minh thấp máu nhất và giải 1 debuff.<br>**Bị động – Phúc Khí An Hòa:** Giảm 10% sát thương chí mạng mà toàn đội phải chịu; tăng điểm Triển lãm. | *Màu:* Cam hoàng kim, Đỏ trắng Lưu Kim, Ngũ hoa (Calico).<br>*Hình thái:* Đuôi Bướm 3 thùy, Bướu Đầu Lân (Oranda), Mắt Bóng Nước nhẹ. |
| 9 | `vn_thien_duong` | **Cá Thiên Đường** (*Macropodus opercularis* – cá cờ bản địa Việt Nam, một trong những loài cá cảnh đầu tiên của thế giới có nguồn gốc Đông Á/Việt Nam) | Tầng mặt–giữa; thân dẹt có sọc đứng đỏ-lam xen kẽ rực rỡ, vây lưng & vây hậu môn kéo nhọn dài, đuôi chẻ đôi như ngọn cờ | 20–29°C · WQ≥60 · ≥20L · Khỏe, có cá tính mạnh | **Tactical Striker / Debuffer (Đấu sĩ chiến thuật)** | **Chủ động – Kỳ Vây Liệt Phong:** Xoay thân phóng luồng khí nước xuyên mục tiêu, gây *Phá Giáp* (-25% DEF) 4s.<br>**Bị động – Hồn Cờ Bản Địa:** Khi tung kỹ năng, nhận 1 lớp khiên hấp thụ sát thương và tăng tốc độ đánh tiếp theo. | *Màu:* Cờ Đỏ Lam cổ điển, Cờ Đen Huyền (Concolor), Cờ Bạch Kim.<br>*Hình thái:* Đuôi Chẻ Nhọn dài, Sọc Cờ sắc nét, Tia vây phượng. |
| 10 | `vn_ca_tre` | **Cá Trê** (*Clarias macrocephalus* – cá trê vàng đồng bằng, sống tầng đáy, có 4 đôi râu dài đặc trưng) | Tầng đáy; da trơn bóng không vảy, thân thuôn dài uốn lượn kiểu lươn nhẹ, đầu dẹt với **4 cặp râu dài** quét đáy tìm thức ăn | 22–31°C · WQ≥45 · ≥35L · Khỏe, ưa bóng râm/lũa | **Sustain Tank / Drain Bruiser (Hút máu & Lì đòn)** | **Chủ động – Bão Râu Quét Đáy:** Quật mạnh 8 sợi râu gây sát thương 2 mục tiêu tuyến đầu và hồi lại 35% sát thương gây ra thành HP.<br>**Bị động – Da Trơn Khó Bắt:** Giảm 30% thời lượng hiệu ứng *Choáng/Trói* và tự hồi 2% HP mỗi 5 giây. | *Màu:* Trê vàng đồng bằng, Trê đen tuyền, Trê bạch ngọc (hiếm).<br>*Hình thái:* Râu dài uyển chuyển, Da ánh kim mượt, Vây lưng liền dải. |

### 2.2. Chuẩn phân bổ loài cho các Milestone
- **Milestone 1 (3 loài đại diện 3 tầng nước & 3 hình thái giải phẫu khác hẳn nhau):**
  1. `vn_lia_thia` (**Cá Lia Thia** – tầng mặt/giữa, vây lụa, tính cách rõ rệt).
  2. `vn_ca_vang` (**Cá Vàng** – tầng giữa, thân tròn đuôi kép, ôn hòa dễ quan sát ăn/ngắm).
  3. `vn_ca_tre` (**Cá Trê** – tầng đáy, da trơn 4 cặp râu dài, chứng minh rõ rệt 100% không dùng chung khuôn cá đổi màu!).
- **Milestone 2:** Mở đủ cả **10 loài** và tối thiểu **30 biến thể ngoại hình** (3 biến thể chuẩn/hiếm mỗi loài).

---

## 3. HỆ THỐNG CÁ THỂ ĐỘC LẬP (FISH INSTANCE)

Mỗi con cá có `fish_id` (UUID v7), chỉ thuộc 1 `owner_id` tại mọi thời điểm.
- **Thuộc tính lõi:** `fish_id`, `species_id`, `owner_id`, `breeder_id`, `nickname`, `rarity` (`N/R/SR/SSR/UR`), `level` (1–50), `xp`, `age_hours`, `life_stage` (`FRY` 0–24h, `JUVENILE` 24–72h, `ADULT` 72h+, `ELDER` >2160h – không chết già mà thành cá lão luyện tăng điểm Triển lãm!), `gender` (`MALE`, `FEMALE`), `fertility_charges` (3–6 lần tùy loài/rarity), `breeding_cooldown_until`.
- **Chỉ số sinh học động (0–100):**
  - `health`: Sức khỏe tổng thể (sàn an toàn khi offline: không tụt dưới `15`, không bao giờ chết vĩnh viễn).
  - `hunger`: Độ no (`100` = no đủ, `0` = đói lả; tụt theo tốc độ trao đổi chất loài + tính cách).
  - `mood`: Tâm trạng (chịu tác động bởi môi trường, tương tác người chơi, quan hệ với bạn cùng hồ).
  - `condition`: Thể trạng tổng hợp (trung bình có trọng số của `health`, `hunger`, `mood`, `water_quality` — ảnh hưởng trực tiếp tới 85%–110% hiệu suất chiến đấu và tốc độ lên màu).
  - `bond` (0–1000, chia 5 mốc *Xa lạ → Quen hơi → Tin cậy → Gắn bó → Tri kỷ*): tăng khi cho ăn đúng sở thích, vuốt ve/tương tác, giữ hồ sạch, mang đi thi đấu. Mốc *Tri kỷ* mở khóa danh hiệu và +8% chỉ số tổng.
- **Chống nhân bản:** Mọi thao tác chuyển chủ sở hữu, lai tạo, đăng chợ, vào trận đều kiểm tra trạng thái khóa (`lock_state`: `FREE`, `MARKET`, `AUCTION`, `TRADE`, `BATTLE`, `BREEDING`) trong transaction mức nguyên tử.

---

## 4. HỆ THỐNG TÍNH CÁCH CÁ (SIGNATURE FEATURE)

Mỗi cá thể mang cấu trúc 4 lớp tính cách hoàn chỉnh:
1. **Tính cách bẩm sinh chính (`primary_personality`):** 1 trong 12 tính cách cơ bản, cố định suốt đời (có thể sinh biến thể hiếm *Exalted* từ di truyền).
2. **Đặc điểm tính cách phụ (`secondary_trait`):** 1 trong 12 tính cách (khác chính) với cường độ `40%`, tạo ra $12 \times 11 = 132$ tổ hợp tính cách nền.
3. **Khí chất hiện tại (`current_temperament`):** Hệ tọa độ 2 trục liên tục `[-100, +100]` gồm:
   - **Trục Năng lượng (`vitality_axis`):** *Ủ rũ (-100)* ↔ *Điềm đạm (0)* ↔ *Hưng phấn (+100)*
   - **Trục Xã hội (`social_axis`):** *Cảnh giác/Căng thẳng (-100)* ↔ *Cân bằng (0)* ↔ *Hòa hợp/Tin cậy (+100)*
   - Khí chất bị **giới hạn độ lệch (Bounded Drift)** quanh "điểm neo bẩm sinh" của tính cách chính ($\pm 45$ điểm) để một con cá *Nhút nhát* có thể trở nên *Dạn dĩ ấm áp* khi được chăm tốt, nhưng không bao giờ biến thành kẻ *Hung hăng điên cuồng*. Mọi lần chuyển ngưỡng khí chất đều ghi vào `personality_history`.
4. **Tính cách ẩn (`hidden_trait`):** Xác suất xuất hiện ở **mọi cấp hiếm** (`N: 18%`, `R: 20%`, `SR: 22%`, `SSR: 25%`, `UR: 28%` — cố tình giữ tỷ lệ cao ở N/R để người chơi có cơ hội tìm thấy "cá bình dân thiên tài"!). Ban đầu ở trạng thái `LOCKED`, được khai mở khi hoàn thành điều kiện tự nhiên (đạt Bond mốc 2, thắng 5 trận, trải qua 3 lần thay đổi khí chất tích cực, hoặc ăn đúng thức ăn yêu thích 10 lần). Ví dụ 8 tính cách ẩn tiêu biểu: *Bất Khuất* (tăng DEF khi máu thấp), *Thần Tốc Bẩm Sinh* (+10% SPD), *Nhạy Cảm Môi Trường* (+25% điểm Sinh Thái khi nước >90), *Linh Hồn Triển Lãm* (+20% điểm sắc đẹp), *Thủ Lĩnh Đàn* (+6% Mood cho cả hồ), *Bậc Thầy Học Lỏm* (+25% tốc độ học kỹ năng), *Tâm Thái Tĩnh Lặng* (miễn nhiễm giảm Mood do chật chội), *Sát Thủ Ngầm* (+12% CRIT lên mục tiêu full máu).

### 4.1. Ma trận tác động gameplay định lượng của 12 Tính cách cơ bản

| # | Tính cách | Tiếp nhận thức ăn | Phản ứng chăm sóc | Hòa hợp bạn hồ | Thích nghi môi trường | Tốc độ lên kỹ năng | Hành vi Auto Battle (AI Policy) | Điểm Triển lãm | Tốc độ tăng Bond |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Aggressive (Hung hăng)** | Ăn nhanh, tranh mồi (+15% đạm hiệu quả) | Quẫy mạnh nếu chạm đột ngột; thích tương tác năng động | Kém (-20 với cá Nhút nhát/Hung hăng khác) | Trung bình | +10% kỹ năng công | Ưu tiên đánh mục tiêu yếu máu/gần nhất; **+10% ATK, -5% DEF** | -5% thanh lịch, +15% uy dũng | Chậm ban đầu (-10%), tăng mạnh khi thắng trận |
| 2 | **Shy (Nhút nhát)** | Đợi cá khác ăn xong mới ăn; cần rải mồi gần cây | Rút vào bụi cây khi mới nuôi; cực tin tưởng khi Bond cao | Tốt với cá Điềm tĩnh/Thân thiện; stress với Hung hăng | Nhạy cảm với mật độ cao (-15% nếu thiếu cây) | +10% kỹ năng né/thủ | Giữ khoảng cách an toàn; ưu tiên né & tự bảo vệ; **+12% RES** | +10% duyên dáng khi Mood >80 | Chậm (-15%) nhưng không tụt Bond nhanh |
| 3 | **Energetic (Hiếu động)** | Đói nhanh hơn +20%; rất thích mồi sống | Bơi vòng tròn đón người chơi mỗi khi mở hồ | Tốt với Hiếu động/Tò mò; làm phiền cá Điềm tĩnh nhẹ | Ưa hồ rộng & có dòng chảy lọc mạnh | +12% tốc độ hồi chiêu kinh nghiệm | Hành động sớm; tích nộ nhanh hơn **+10% SPD, +8% Energy Gain** | +10% sinh khí | Nhanh (+15%) |
| 4 | **Calm (Điềm tĩnh)** | Ăn từ tốn, hấp thụ dưỡng chất đều (+10% hồi phục) | Luôn phản ứng ổn định, ít stress khi vệ sinh hồ | Rất tốt (+15 hòa hợp toàn hồ, giảm xung đột) | Cao (+15% chịu biến động nhiệt độ/nước) | +15% kỹ năng kiểm soát & hỗ trợ | Giữ kỹ năng đến thời điểm tối ưu (không xả chiêu lãng phí); **+8% DEF, +8% RES** | +15% phong thái | Ổn định (+5%) |
| 5 | **Curious (Tò mò)** | Thích thử nhiều loại thức ăn (+15% hiệu quả khi đổi món) | Bơi sát kính/con trỏ chuột, dễ kích hoạt sự kiện nhỏ | Tốt với hầu hết loài trừ cá quá Lãnh thổ | Thích hồ nhiều trang trí đa dạng (+10% Mood) | +10% khám phá tính cách ẩn nhanh hơn | Nhắm mục tiêu đang có buff hoặc đang vận chiêu để ngắt nhịp; **+8% CRIT** | +10% tương tác | Nhanh (+20% khi tương tác trực tiếp) |
| 6 | **Friendly (Thân thiện)** | Nhường mồi, thích ăn theo đàn | Cực vui khi được bạn bè tới thăm hồ & tặng thức ăn | Xuất sắc (+25 điểm quan hệ, tăng Mood cho cá bên cạnh) | Giảm Mood nhẹ nếu nuôi cô độc 1 mình | +15% kỹ năng hỗ trợ đồng đội | Ưu tiên che chắn hoặc buff/hồi máu đồng minh máu thấp nhất; **+12% hiệu lực Heal/Buff** | +10% hài hòa | Rất nhanh (+25%) |
| 7 | **Territorial (Lãnh thổ)** | Bảo vệ góc ăn riêng; hiệu quả cao nếu đủ không gian | Rất trung thành bảo vệ hồ khi có khách lạ thăm | Xung đột mạnh với cá cùng tầng nước nếu hồ < ngưỡng L/con | Cần ít nhất 1 vật trang trí/hang để đánh dấu lãnh thổ | +10% kỹ năng phản kích | Nếu bị đánh sẽ đánh trả mục tiêu vừa tấn công mình (**+15% sát thương phản kích**) | +12% thần thái bá chủ | Trung bình (+0%, +15% nếu có hang riêng) |
| 8 | **Gluttonous (Tham ăn)** | Ăn gấp 1.3x khẩu phần; tăng trưởng kích thước nhanh +20% | Đòi ăn liên tục; tăng Mood cực mạnh ngay khi thả mồi | Dễ tranh mồi làm cá Nhút nhát đói (cần cho ăn nhiều điểm) | Thải bioload cao hơn +15% (cần lọc tốt) | Chậm hơn -5% nếu đang đói, bình thường khi no | Đang no >80% nhận **+12% Max HP**; đói <30% giảm -10% SPD | +8% thân hình mũm mĩm (hợp Cá Vàng/Chép) | Rất nhanh khi cho ăn (+30% từ feeding) |
| 9 | **Resilient (Bền bỉ)** | Chấp nhận cả thức ăn cơ bản mà ít giảm Condition | Hồi phục sức khỏe sau trận đấu hoặc bệnh nhanh +25% | Trung tính, ít bị ảnh hưởng bởi thái độ cá khác | Xuất sắc (+30% chống chịu nước bẩn/nhiệt lệch) | +10% kỹ năng sinh tồn | Khi HP <35% tự tăng **+15% DEF & giảm 20% thời gian khống chế** | Trung bình | Bền vững (+10%) |
| 10 | **Proud (Kiêu sa)** | Kén ăn: giảm -10% hiệu quả thức ăn cơ bản, +25% thức ăn Sắc tố/Đặc biệt | Chỉ tăng mạnh Mood khi nước sạch >85 và hồ đẹp | Không thích chung hồ với cá quá ồn ào/bẩn | Đòi hỏi cao (nước sạch & cảnh quan đẹp) | +12% độ chuẩn xác kỹ năng | Ưu tiên đánh mục tiêu có Rarity/ATK cao nhất đối phương; **+12% sát thương lên mục tiêu đầy máu** | **+25% điểm Triển lãm** | Khó tính ban đầu, thưởng cực lớn ở mốc cao |
| 11 | **Alert (Cảnh giác)** | Ăn ngắt quãng, quan sát trước khi đớp | Phản ứng nhạy với thay đổi chất lượng nước (báo sớm trên UI) | Dè chừng cá mới thả vào hồ trong 24h đầu | Giảm tác hại khi sự cố môi trường xảy ra | +10% kỹ năng né tránh & phản xạ | Mở màn trận đấu với **+15% SPD trong 10s đầu** và tăng 10% né đòn đánh đầu tiên | +5% sắc sảo | Tăng từ từ (+5%) |
| 12 | **Intelligent (Thông minh)** | Biết nhường/chờ thời điểm, hiệu quả thức ăn tối ưu (+10%) | Học nhanh các động tác tương tác đặc biệt của chủ | Biết tránh xung đột với cá Hung hăng (-40% rủi ro cắn nhau) | Tự tìm vùng nước/cây phù hợp trong hồ | **+25% tốc độ phát triển kỹ năng & mở tính cách ẩn** | Chọn mục tiêu theo thuật toán tối ưu sát thương/khắc chế; **giảm 10% thời gian hồi chiêu** | +15% linh khí | Nhanh (+15%) |

### 4.2. Hệ thống Quan hệ giữa các cá thể trong hồ (`fish_relationships`)
Mỗi cặp cá sống chung trong cùng một hồ có điểm quan hệ `affinity_score` từ `-100` đến `+100`:
- **Thân thiện (`+35` đến `+100`):** Bơi gần nhau, cộng thêm `+5` đến `+12` Mood, tăng tỷ lệ thành công khi lai tạo nếu cùng loài, kích hoạt *Đồng điệu đội hình* (+4% chỉ số khi ra trận cùng nhau).
- **Trung lập (`-34` đến `+34`):** Sống bình thường.
- **Cạnh tranh (`-35` đến `-69`):** Tranh mồi, thi thoảng rượt đuổi nhẹ, kích thích tăng nhẹ tốc độ phát triển chiến đấu ở cá *Hung hăng/Lãnh thổ* nhưng làm giảm Mood ở cá *Nhút nhát*.
- **Không hòa hợp (`-70` đến `-100`):** Xung đột rõ rệt (đuổi cắn gây mất Condition/Mood, cá yếu trốn sát góc hồ, hiển thị cảnh báo trực quan trên UI để người chơi bố trí thêm cây che chắn, mở rộng dung tích hồ hoặc tách hồ).
- **Quy tắc sinh học tự nhiên:** Cá săn mồi kích thước lớn (ví dụ Cá Lóc trưởng thành) khi nuôi chung với cá quá nhỏ (Cá Bảy Màu) trong hồ thiếu cây thủy sinh sẽ mặc định chịu điểm phạt không hòa hợp nặng — đúng bản chất sinh thái tự nhiên!

---

## 5. HỆ THỐNG HỒ CÁ, SINH THÁI & DINH DƯỠNG

### 5.1. Mô hình Sinh thái Hồ cá
Mỗi hồ có 9 thông số liên kết hữu cơ:
1. **Dung tích (`capacity_liters`):** 40L (hồ khởi đầu) → 80L → 150L → 300L (Hồ Non Bộ / Hồ Sen 2.5D).
2. **Nhiệt độ (`temperature_c`):** Mặc định 26°C, điều chỉnh qua Sưởi/Quạt làm mát để khớp loài nuôi.
3. **Chất lượng nước (`water_quality`, 0–100):** Suy giảm theo `total_bioload - filtration_power - plant_biofilter`.
4. **Độ sạch (`cleanliness`, 0–100):** Giảm do thức ăn thừa & thời gian; hồi phục khi người chơi "Thay nước / Vệ sinh hồ".
5. **Hệ thống lọc (`filter_tier` & `filter_durability`):** Lọc thác mini → Lọc tràn gốm → Lọc sinh học cao cấp.
6. **Cây thủy sinh (`plants`):** Rong đuôi chó, Thủy cúc, Bèo nhật, Sen mini, Rêu Java — vừa tăng lọc sinh học, vừa tạo **vùng ẩn nấp (`hiding_spots`)** giảm xung đột tính cách.
7. **Mật độ cá (`density_ratio`):** `sum(species.bioload * size_factor) / capacity_liters`. Quá `100%` gây quá tải sinh học.
8. **Trang trí (`decorations`):** Lũa tràm, đá tai mèo, chum sành gốm, cầu tre mini — tăng *Thẩm mỹ* và *Lãnh thổ*.
9. **Điểm Sinh Thái (`ecology_score`, 0–100):** Tổng hợp cân bằng nước + mật độ + thực vật + hòa hợp cá. Hồ duy trì `ecology_score >= 80` tự sinh **Điểm Sinh Thái** mỗi ngày.

### 5.2. 5 Nhóm thức ăn (Không có loại tốt nhất tuyệt đối)

| Nhóm thức ăn | Ví dụ thuần Việt | Tác động chính | Đánh đổi (Trade-off) | Phù hợp nhất với |
|---|---|---|---|---|
| **1. Cơ bản** | Cám viên nổi, Bột cám gạo | No đều, chi phí thấp, ít làm đục nước | Tăng trưởng & lên màu chậm; cá *Kiêu sa* không thích | Nuôi duy trì hằng ngày, cá *Bền bỉ* |
| **2. Giàu đạm** | Trùn chỉ tươi, Tép đồng băm, Bo bo | +30% tốc độ tăng trưởng, +ATK tạm thời, kích thích sinh sản | Làm giảm độ sạch nước nhanh hơn 1.6x; đẩy khí chất sang hướng hưng phấn/hung hăng | Cá Lóc, Cá Lia Thia, Cá Trê, cá con đang lớn |
| **3. Tăng sắc tố** | Tảo xoắn Việt, Bột gấc & tôm đỏ | +35% độ rực màu (*Color Vibrancy*) & điểm Triển lãm | Tăng trưởng thể lực chậm hơn, giá cao | Cá Vàng, Cá Bảy Màu, Cá Chép, Cá Thiên Đường, cá *Kiêu sa* |
| **4. Phục hồi** | Viên thảo mộc lá bàng khô, Vitamin sinh học | +30 Health, phục hồi nhanh sau trận, làm dịu khí chất căng thẳng | Không tăng tốc độ lớn hay ATK | Cá vừa đấu Boss/PvP, cá *Nhút nhát* bị stress |
| **5. Đặc biệt** | Sâu gạo vàng, Ấu trùng chuồn chuồn, Mồi sen mùa lễ | Mở khóa nhanh Tính cách ẩn, +Bond mạnh, buff đặc biệt | Nguồn cung giới hạn (nhiệm vụ/sự kiện/chợ), dùng quá nhiều gây kén ăn 24h | Khai phá cá thiên tài, chuẩn bị lai tạo/giải đấu |

### 5.3. Lịch chăm sóc tự động & Mô phỏng Offline an toàn
- Người chơi thiết lập **Auto-Feed Schedule** (chọn loại thức ăn trong kho, tối đa 2 khung giờ/ngày — miễn phí cho mọi người chơi, mở rộng thêm slot nâng cao bằng Vàng).
- Khi offline:
  - Server chạy catch-up theo bước 15 phút: tiêu thụ thức ăn theo lịch (nếu còn trong kho), cập nhật `hunger`, `water_quality`, `age_hours`, `mood`, `temperament`.
  - **Cam kết không mất tài sản:** Nếu người chơi bận nhiều ngày và hết thức ăn, cá chỉ tụt về trạng thái *Ngủ đông/Lờ đờ* (`health >= 15`, `condition >= 20`, ngừng tăng trưởng) chứ **tuyệt đối không bao giờ chết vĩnh viễn hay bị xóa**.

---

## 6. HỆ THỐNG DI TRUYỀN 8 GEN & LAI TẠO ĐA THẾ HỆ

### 6.1. Cấu trúc 8 nhóm gen (`fish_genetics`)
Mỗi cá thể có 8 locus gen. Mỗi locus mang **cặp alen (Trội `D` / Lặn `r`)** và chỉ số chất lượng tiềm năng (Grade `C / B / A / S / SS`), kèm cờ đột biến (`mutation_code`):
1. `ColorGene`: Quy định bảng màu nền & ánh kim (ví dụ: Đỏ son trội hơn Cam, Bạch kim/Ngũ sắc là tổ hợp lặn hiếm).
2. `PatternGene`: Hoa văn vảy, sọc cờ, đốm cẩm thạch, ánh rồng.
3. `FinGene`: Hình thái vây (Đuôi Phướn, Halfmoon, Crowntail, Vây Bướm, Tai Voi...).
4. `SizeGene`: Kích thước trưởng thành & tốc độ phát triển thể chất (`0.85x` – `1.25x`).
5. `VitalGene`: Tiềm năng HP, DEF, khả năng thích nghi môi trường & sức đề kháng.
6. `CombatGene`: Tiềm năng ATK, SPD, CRIT, RES.
7. `SkillGene`: Khả năng thừa hưởng cấp độ kỹ năng hoặc kích hoạt *Biến thể kỹ năng tinh anh*.
8. `PersonalityGene`: Quy định cặp alen tính cách bẩm sinh và xác suất mở khóa tính cách ẩn.

### 6.2. Công thức Di truyền Tính cách & Kiểm soát Cận huyết
- **Di truyền tính cách:**
  - `40%` kế thừa tính cách chính của Bố hoặc Mẹ (ưu tiên alen trội trong `PersonalityGene`).
  - `25%` kế thừa từ tính cách phụ hoặc alen lặn của ông bà (tạo hiện tượng "giống đời ông").
  - `25%` tổ hợp cộng hưởng (ví dụ: *Hung hăng + Điềm tĩnh* có cơ hội sinh ra *Cảnh giác* hoặc *Thông minh*).
  - `10%` biến dị tự nhiên ngẫu nhiên (trong đó `1.5%` ra biến thể hiếm *Exalted*).
- **Kiểm soát Cận huyết (Wright's Inbreeding Coefficient $F$):**
  - Trước khi lai, server duyệt cây tổ tiên 5 đời của Bố và Mẹ:
    $$F = \sum \left(\frac{1}{2}\right)^{n_1 + n_2 + 1} (1 + F_A)$$
    với $n_1, n_2$ là số đời từ Bố/Mẹ tới tổ tiên chung $A$.
  - **Luật chơi cân bằng:**
    - `Bố-Mẹ là anh chị em ruột` hoặc `Bố/Mẹ lai trực tiếp với Con` ($F \ge 0.25$): **Cảnh báo đỏ & Chặn lai trực tiếp** (hoặc cảnh báo nguy cơ dị tật nặng nếu chỉ cho phép lai cận huyết xa). Chính sách mặc định: **Chặn lai có $F \ge 0.25$**.
    - Lai họ hàng xa (`0.0625 <= F < 0.25`): Cho phép (*Line-breeding* giống nghệ nhân chơi cá thực tế!) — tăng nhẹ xác suất biểu hiện **gen lặn đẹp** (+10%), nhưng giảm nhẹ `VitalGene` (-8% đến -15% tùy mức $F$). Buộc nghệ nhân phải biết "pha máu mới" (mua cá ngoại lai trên Chợ Thủy Tộc!) → **tạo động lực kinh tế thật cho Marketplace!**

### 6.3. Quy trình Lai tạo 9 bước chuẩn
1. Chọn Cá Bố (`MALE`, `ADULT`, `FREE`, `fertility_charges > 0`, `condition >= 65`).
2. Chọn Cá Mẹ (`FEMALE`, cùng `species_id`, đủ điều kiện tương tự).
3. Kiểm tra tương thích tính cách & quan hệ (cá có quan hệ Thân thiện tăng tốc độ ấp & giảm tỷ lệ lỗi).
4. Kiểm tra huyết thống 5 đời & hiển thị hệ số $F$ + dự báo xác suất gen trội/lặn/tính cách cho người chơi xem trước.
5. Tiêu hao tài nguyên (Vàng + Thảo mộc sinh sản / Tổ bọt / Giá thể đẻ tùy loài).
6. Khóa 2 cá bố mẹ (`BREEDING`) trong thời gian ép đẻ (2–6 giờ tùy loài/rarity), trừ 1 `fertility_charges`, đặt cooldown.
7. Nhận 1–2 cá con (`FRY`, `generation = max(gen_father, gen_mother) + 1`, lưu `parent_ids` và `breeding_records`).
8. Nuôi cá con lớn qua giai đoạn `FRY` (24h) → `JUVENILE` (72h) → `ADULT` (chăm sóc tốt trong giai đoạn `FRY/JUVENILE` giúp tối ưu hóa điểm gen thực tế).
9. Khám phá dần đặc điểm: `Color/Fin` lộ rõ ở `JUVENILE`, toàn bộ tiềm năng `CombatGene/PersonalityGene` & phả hệ hoàn chỉnh lộ ở `ADULT`.

---

## 7. HỆ THỐNG GACHA & SƯU TẦM (CÓ BẢO HIỂM, MINH BẠCH)

### 7.1. Bảng tỷ lệ công khai (Banner Cá Giống Chuẩn)
| Cấp hiếm | Tỷ lệ gốc | Khác biệt chỉ số nền | Mảnh đổi khi quay trùng / tách |
|---|---|---|---|
| **N** | `52.0%` | `1.00x` | 5 Mảnh Thường |
| **R** | `30.0%` | `1.07x` | 15 Mảnh Hiếm |
| **SR** | `13.5%` | `1.14x` | 40 Mảnh Tinh Anh |
| **SSR** | `3.8%` | `1.22x` | 120 Mảnh Huyền Thoại |
| **UR** | `0.7%` | `1.30x` | 300 Mảnh Thần Thủy |

### 7.2. Cơ chế Bảo hiểm (Pity & Soft Pity) & Chống P2W
- **SR Pity:** Đảm bảo ít nhất 1 `SR+` trong mỗi **10 lượt quay**.
- **Soft Pity SSR/UR:** Từ lượt thứ **60** trở đi không ra `SSR+`, tỷ lệ `SSR/UR` tăng thêm `+4%` mỗi lượt.
- **Hard Pity SSR+:** Chắc chắn nhận `SSR` hoặc `UR` ở lượt **80**; đảm bảo cá **UR Rate-up** tối đa ở lượt **160** (bộ đếm pity bảo lưu giữa các banner cùng loại!).
- **4 Nhóm Banner:** (1) Cá giống thuần chủng; (2) Biến thể ngoại hình / Hoa văn quý; (3) Vật phẩm chăm sóc & thức ăn hiếm; (4) Trang trí hồ cảnh quan Việt.
- **Cửa hàng Mảnh Cá (Shard Exchange):** Mọi lượt quay tặng thêm *Điểm Tri Ân / Mảnh Cá* để đổi trực tiếp cá giống `SR/SSR/UR` mong muốn, loại bỏ hoàn toàn tình huống "xui mãi không ra".
- **Thuật toán Server CSPRNG:** Dùng `crypto.randomInt(0, 1_000_000)` trên NestJS, lưu toàn bộ lịch sử vào `gacha_history`.

---

## 8. HỆ THỐNG AUTO BATTLE (CHIẾN ĐẤU TỰ ĐỘNG 3v3)

### 8.1. Mục tiêu trải nghiệm & Cân bằng nhịp độ (60–120 giây)
- **Đội hình:** 3 cá (1 Tiền tuyến – 2 Hậu tuyến/Cánh, hoặc linh hoạt tùy vai trò).
- **6 Chỉ số chiến đấu:**
  - `HP` (Sinh lực), `ATK` (Công kích), `DEF` (Phòng thủ), `SPD` (Tốc độ hành động & hồi thanh lượt), `CRIT` (Tỷ lệ chí mạng %; sát thương chí mạng mặc định `1.5x`), `RES` (Kháng hiệu ứng & sát thương kỹ năng).
- **Công thức sát thương chuẩn (Deterministic):**
  $$\text{Mitigation} = \frac{100}{100 + \text{DEF} \cdot (1 - \text{ArmorPen})}$$
  $$\text{RawDmg} = \text{ATK} \cdot \text{SkillMult} \cdot \text{ConditionMod} \cdot \text{PersonalityMod} \cdot \text{Mitigation}$$
  - `ConditionMod`: từ `0.88` (thể trạng kém) đến `1.08` (thể trạng đỉnh cao >90).
  - Hiệu ứng *Sudden Escalation (Thủy Triều Dâng)* bắt đầu từ giây **75**: tăng dần `+5%` sát thương mỗi 5 giây để đảm bảo **không trận nào kéo dài vô tận**, kết thúc gọn đẹp trong khung **60–120 giây**.
- **Hệ thống Năng lượng (Nộ / Linh Lực 0–100):** Đánh thường hồi +18, nhận đòn hồi +10, đủ 100 tự tung **Kỹ năng Chủ động** (trừ cá *Điềm tĩnh* có AI chờ thời điểm mục tiêu không có khiên hoặc đồng minh cần cứu).
- **Hành vi Tính cách trong trận:** Đã định lượng ở Mục 4.1 (ví dụ: *Hung hăng* nhắm kẻ máu thấp nhất, *Kiêu sa* nhắm kẻ ATK cao nhất, *Tò mò* ưu tiên cắt mục tiêu đang có buff, *Thân thiện* ưu tiên bảo vệ đồng minh).

### 8.2. Các chế độ chơi & Luật bảo vệ tài sản
1. **PvE (Hành Trình Sông Nước):** Vượt ải từ Ao Làng → Kênh Rạch Miền Tây → Sông Hồng → Hồ Ba Bể → Vịnh Hạ Long Thủy Cung.
2. **PvP (Thách Đấu):** Đấu bất đồng bộ với đội hình phòng thủ của người chơi khác hoặc thách đấu trực tiếp bạn bè.
3. **Ranked (Xếp Hạng Mùa):** Tính điểm ELO/MMR (Đồng → Bạc → Vàng → Ngọc Bích → Long Vương), thưởng danh hiệu & trang trí hồ (không thưởng chỉ số phá cân bằng).
4. **Boss (Thủy Quái Tuần):** Đánh Boss thế giới/cá nhân theo tổng sát thương gây ra.
5. **Tournament (Giải Đấu):** Triển khai cơ bản ở cuối M3 (giải đấu cuối tuần theo khung cấp độ/độ hiếm — ví dụ *Giải Cá Bình Dân chỉ dùng N/R*!).
- **Không chết vĩnh viễn:** Thua trận chỉ tiêu hao Thể lực trận đấu (*Battle Stamina*) và giảm nhẹ Mood/Condition — cá nghỉ ngơi hoặc ăn thức ăn Phục hồi là trở lại bình thường.

---

## 9. MULTIPLAYER, CHỢ THỦY TỘC & KINH TẾ GAME

### 9.1. Tính năng Cộng đồng & Giao dịch tự do có kiểm soát
- **Bạn bè & Thăm hồ:** Tìm bạn theo tên/ID, ghé xem hồ 2.5D trực tiếp của bạn (thấy đàn cá thật đang bơi!), tặng tối đa 5 phần thức ăn/ngày cho bạn bè (nhận lại Điểm Sinh Thái), gửi lời mời thách đấu giao hữu.
- **Chợ Thủy Tộc (Marketplace):**
  - **Đăng bán giá cố định (Fixed Listing):** Cá `FREE`, chưa khóa giao dịch (cá tân thủ mặc định gắn nhãn *Soulbound* không bán để chống farm clone account). Phí đăng 2% Vàng + thuế hoàn tất 6%.
  - **Đặt mua (Buy Orders):** Người chơi đặt yêu cầu mua theo tiêu chí (ví dụ: *Cá Lia Thia, giới tính Cái, Gen Fin = Halfmoon, không cận huyết*) kèm ký quỹ Vàng trong hệ thống.
  - **Đấu giá (Auction):** Thời hạn 6–24 giờ, có cơ chế **Anti-sniping** (nếu có lượt trả giá trong 2 phút cuối thì tự động gia hạn thêm 2 phút).
  - **Trao đổi trực tiếp (Direct Trade):** Cả 2 bên đặt cá/vật phẩm → khóa nội dung → **2 bước xác nhận** (bất kỳ thay đổi nào đều hủy xác nhận của cả 2 bên để chống lừa đổi giá/đổi cá).

### 9.2. Kiến trúc 5 Loại Tiền tệ & Cân bằng Faucet/Sink

| Tiền tệ | Vai trò | Nguồn sinh (Faucets) | Nguồn tiêu (Sinks) | Chống P2W |
|---|---|---|---|---|
| **Vàng (Gold)** | Tiền tệ lưu thông chính | Nhiệm vụ ngày, PvE, bán thức ăn/vật phẩm, thưởng xếp hạng, giao dịch chợ | Mua thức ăn, vệ sinh/bảo trì lọc, phí lai tạo, phí/thuế chợ (8%), nâng cấp dung tích hồ | Nguồn sink vận hành hồ & lai tạo tự cân bằng theo quy mô trại cá |
| **Ngọc (Jade)** | Tiền tệ cao cấp | Thành tựu, sự kiện mùa, xếp hạng, nạp (giai đoạn thương mại) | Đổi Vé Gacha, mở rộng số lượng hồ, trang trí ngoại hình 2.5D đặc biệt, đổi tên | **Cấm** bán trực tiếp chỉ số chiến đấu hay gen S cố định |
| **Vé Gacha** | Quay sưu tầm | Điểm danh, Nhiệm vụ tuần, PvE lần đầu, Sự kiện, đổi Ngọc | Quay các Banner Gacha | Người chơi Free nhận đủ tối thiểu 40–60 vé/tháng |
| **Điểm Danh Vọng** | Thước đo trình độ & nghệ nhân | PvP Ranked, Triển lãm cá đẹp, có cá con mình lai tạo thắng giải | Đổi khung avatar, danh hiệu nghệ nhân, trang trí hồ quý, mảnh cá đặc biệt | Không mua được bằng tiền |
| **Điểm Sinh Thái** | Thước đo chăm sóc bền vững | Duy trì `ecology_score >= 80`, thăm hồ & tặng thức ăn bạn bè, **Phóng sinh cá dư** | Đổi cây thủy sinh hiếm, thực phẩm hữu cơ, vật phẩm mở tính cách ẩn, mảnh gen | Không mua được bằng tiền; tạo sink hấp thụ cá thừa trên thị trường |

### 9.3. 9 Chỉ số bắt buộc trên Economy Admin Dashboard
1. Tổng cung Vàng đang lưu hành (*Total Gold Supply*).
2. Tổng cung Ngọc đang lưu hành (*Total Jade Supply*).
3. Tổng tài nguyên phát sinh theo ngày/tuần (*Faucet Volume*).
4. Tổng tài nguyên tiêu hao theo ngày/tuần (*Sink Volume* & tỷ lệ Faucet/Sink Ratio).
5. Giá giao dịch trung bình cá theo từng loài & độ hiếm (*Avg Fish Price Index*).
6. Nguồn cung cá hiếm theo Rarity & thế hệ (*Rare Fish Supply*).
7. Tỷ lệ giao dịch thành công & khối lượng Chợ (*Trade Liquidity & Fill Rate*).
8. Tỷ lệ thắng & tỷ lệ chọn từng loài trong PvP/Ranked (*Species Winrate & Pickrate* — dùng cân bằng meta).
9. Tỷ lệ sử dụng & tỷ lệ thắng của 12 Tính cách (*Personality Usage & Winrate* — kiểm chứng không có tính cách phế phẩm).
