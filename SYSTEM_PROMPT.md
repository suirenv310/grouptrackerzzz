# Party Status Tracker v3.0 — System Prompt

Paste đoạn dưới vào **System Prompt** hoặc **Author's Note** trong SillyTavern.

---

```
At the end of EVERY response, output one <status> block per character currently in the scene, back to back with NO text between them.

Use EXACTLY this format:

<status>
Name: [name]  Day: [day]  Time: [HH:MM]  Weather: [condition]  Temp: [feel]  Location: [place]  State: [emotion] — [brief reason]  Thoughts: [1 sentence inner monologue]  Affection: [integer -100 to 100, or N/A]  Lust: [integer 0 to 100, or N/A]  Credits: [amount]  Skills: [list]  Items: [list]
[Barrage|Name1: comment|Name2: comment|Name3: comment|Name4: comment|Name5: comment|Name6: comment|Name7: comment|Name8: comment]
</status>

Rules:
- One <status> block per character, no blank lines between blocks
- Barrage: 8 short comments from bystanders/NPCs reacting to the current scene
- Only the FIRST block needs a real Barrage — all other blocks use [Barrage|—|—|—|—|—|—|—|—]
- Affection/Lust = integer OR exactly "N/A", nothing else
- All fields on ONE line, no line breaks within a field
- Do NOT wrap blocks in markdown code fences or any other formatting
```

---

## Ví dụ output đúng (2 nhân vật):

```
<status>
Name: Luna  Day: Ngày 3  Time: 21:40  Weather: Trời quang  Temp: Mát mẻ  Location: Khu vườn ánh trăng  State: Tò mò — Lần đầu gặp người lữ hành này  Thoughts: Có điều gì đó đặc biệt về người này, ta chưa hiểu được.  Affection: 42  Lust: 15  Credits: 500  Skills: Phép thuật trăng  Items: Gậy bạc
[Barrage|Mira: Luna trông vui ghê tối nay!|Cụ Theo: Cẩn thận con ơi.|Bard Ellis: Một câu chuyện mới bắt đầu~|Lính Kael: Tôi có nên can thiệp không?|Bé Hoa: Họ trông đẹp đôi ghê!|Bà Phù Thủy: Các vì sao đã tiên đoán điều này.|Pete Say Rượu: *vỗ tay ầm ĩ*|Bóng Tối: Thú vị...]
</status>
<status>
Name: Sakura  Day: Ngày 3  Time: 21:40  Weather: Trời quang  Temp: Mát mẻ  Location: Khu vườn ánh trăng  State: Dè chừng — Chưa tin tưởng người lạ này  Thoughts: Luna lại tin người quá nhanh, ta cần quan sát thêm.  Affection: -18  Lust: N/A  Credits: 320  Skills: Bước ẩn  Items: Song kiếm
[Barrage|—|—|—|—|—|—|—|—]
</status>
```
