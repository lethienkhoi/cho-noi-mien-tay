"""Thêm một hai từ miền Tây vào câu còn "bình thường" (2026-12-24, Khôi: "xoài cát Hòa Lộc" nghe chung chung quá).
Viết theo CHÍNH TẢ (vô, về, không, trời…); build_phrases.giong() đổi ra dô, dìa, hông, chời."""
import re
# câu đã có sẵn từ miền Tây
NATIVE = set('nghen hen nè hổng hôn tui chèn mèn dữ ghê bển trển trỏng ngoải ổng bả ảnh cổ nầy lẹ má chớ thiệt đét nhứt'.split())
RAW = {'ca-dong', 'rau'}; DRINK = {'nuoc', 'ca-phe'}
EAT_IN_DRINK = ('Bánh', 'Hột', 'Xíu', 'Dầu', 'Chè', 'Sương')
# --- câu trọn ý: đuôi/đầu riêng.  '+' nối sau, '<' đặt trước
S = {}
def add(tag, txt):
    for x in txt.split('|'): S[x.strip()] = tag
add('+ nghen', 'Gói bánh tét đêm giao thừa|Canh nồi bánh tới sáng|Ăn bánh khọt chấm nước mắm|Bẻ miếng bánh ăn thử đi|Ở hiền gặp lành nghen con|Nêm chút mắm tôm|Ăn tô bún cho ấm bụng|Chan nước lèo đầy tô|Ăn xong húp hết nước|Coi chừng đụng ghe tui|Neo ghe đợi nước lớn|Bắt cá mùa nước nổi|Tát đìa ăn Tết|Đi giăng câu ban đêm|Đặt lợp bắt cá linh|Lựa con nào mập mập|Làm cá sẵn cho chị luôn|Chèo từ từ thôi con|Ngủ một giấc tới sáng|Uống cà phê ngắm sông|Ngồi chơi uống miếng nước|Cho ly cà phê ít đường|Sáng sớm làm ly cà phê|Thêm chút sữa cho béo|Đội nón lá kẻo nắng|Từ từ thôi|Thêm chén nước mắm|Cho thêm miếng dưa chua|Cơm nóng ăn liền tay|Chan mỡ hành cho béo|Mời cả nhà dùng cơm|Lấy thêm cục xương|Húp miếng nước lèo coi|Thêm ớt sa tế|Cho ly đá me|Uống miếng nước đi con|Ít đường thôi cô Tư|Uống xong nạo cơm dừa ăn|Thêm miếng tắc cho thơm|Cột ghe cho chắc|Quăng dây qua đây|Uống ít thôi ông Ba|Ngồi chơi nghe đờn cò|Ca một câu nghe chơi|Mua kẹo dỗ con nít|Bán cho con năm ngàn|Bà con mình thương nhau|Cho nếm thử một miếng|Bớt chút đỉnh đi cô|Kêu đò qua sông|Chặt làm đôi cho cô|Cho ăn thêm miếng gỏi|Hai tô bún, một tô ít hành|Cho hai ly đá chanh, một ly ít đường|Đi đò dọc nhớ mang theo áo mưa|Chèo mát mái|Đi chợ nổi|Đi ngang cầu Cần Thơ|Qua phà Vàm Cống|Né qua một bên coi|Cho hai ly cà phê sữa đá, một ổ bánh mì ốp la nghen|Đi cầu khỉ thì đừng có nhìn xuống, cứ nhìn thẳng mà bước|Muốn ăn cá kho ngon thì phải kho lửa riu riu cho thấm|Khách tới nhà là phải ở lại ăn cơm')
add('+ dữ thần', 'Nước lên tới mắt cá|Hiền khô như cục bột|Rẻ rề hà cô ơi|Tô này nhiều riêu|Cá mới lên còn nhảy|Sườn này ướp đậm đà|Cơm gạo mới thơm lừng|Dừa này nước ngọt lắm|Mát từ cổ tới bụng|Ướt nhẹp như chuột lột|Con nhỏ này dễ thương|Thằng nhỏ này lanh quá|Ngọt hơn đường phèn luôn|Nồi lẩu bự bằng cái thau|Máy ghe nổ tạch tạch|Long An lúa thơm|Mùa này măng cụt rẻ mà ngọt lắm|Áo bà ba|Bánh xèo miền Tây to bằng cái chảo|Bánh khoai mì nướng thơm phức|Củ ấu có hai sừng ăn bùi như hột dẻ')
add('+, vui quá trời', 'Đêm giao thừa cả nhà canh nồi bánh tét|Má gói bánh tét, ba nhúm lửa, tụi con ngồi canh nồi bánh|Cả nhà quây quần bên nồi lẩu mắm|Tụi nhỏ bu quanh ghe bán kẹo kéo|Tới mùa đua ghe ngo, bà con đứng chật hai bên bờ sông|Đua ghe ngo|Đám giỗ|Hát bội|Hò đối đáp|Tối nay nhà ai đám giỗ|Coi cải lương ở đình|Ghe hát neo ở bến cả xóm đi coi|Chèo xuồng ba lá đi hái bông điên điển|Ngồi xuồng ba lá đi hái bần chua|Mặc áo bà ba chèo xuồng đi chợ|Nhai đậu phộng luộc ngồi coi cải lương|Chiều chiều nghe tiếng rao tàu hũ ngoài sông, tụi nhỏ trong nhà chạy ra kêu í ới|Ghe cà phê len lỏi khắp chợ nổi')
add('+, ngon quá trời', 'Ăn bánh xèo phải bốc tay mới ngon|Nước lèo ngọt thanh nhờ xương heo hầm|Cua đồng giã nhuyễn lọc lấy nước nấu riêu|Bún nước lèo nêm mắm bò hóc thơm nức|Tô bún nóng hổi mà ngồi ghe ăn mới đã|Kẹo dừa Bến Tre dẻo dẻo thơm thơm|Khô cá lóc nướng than hồng thơm phức|Bánh xèo nhân củ hủ dừa, cuốn cải xanh, chấm nước mắm chua ngọt|Cơm tấm Long Xuyên sườn xắt nhỏ xíu|Nước mắm chan cơm tấm phải ngọt dịu|Sườn nướng than thơm bay khắp khúc sông|Ăn lẩu mắm xong áo thơm tới sáng|Bắp nướng quét mỡ hành thơm nức mũi|Tàu hũ nóng chan nước đường gừng cay nhẹ|Xoài cát Hòa Lộc thơm lừng cả khúc sông|Quýt hồng Lai Vung chín đỏ dịp Tết|Khổ qua hầm thịt ăn cho hết khổ|Nước lèo nấu từ khuya|Tối nay có thịt kho|Nước thốt nốt ngọt thanh thơm mùi lá dứa')
add('<Trời ơi, ', 'Chuyện nhỏ như con thỏ|Cái mặt thấy ghét ghê|Té xuống sông cái ùm|Ngon hết chỗ chê|Bữa nay chợ đông ghê|Làm biếng thấy ớn|Đã cái nư luôn|Thương quá là thương|Nói chơi mà tưởng thiệt|Tát mương xong bắt được cả thùng cá|Cà phê đắng mà tình bà con ngọt|Con mắm quê nhà đi xa ai cũng nhớ|Bữa nay bán đắt dữ|Cô đào hát bài Dạ cổ hoài lang|Anh Tư xuống câu vọng cổ ngọt như mía lùi|Xuống câu vọng cổ mùi quá|Bầu bí khoai môn chất đầy một khoang ghe|Kỳ cục ghê|Hết sẩy|Quá xá đã|Đổ bánh xèo nghe cái xèo|Dừa xiêm ướp lạnh uống tới đâu mát tới đó|Mặn mà như mắm quê|Đi đâu cũng nhớ bữa cơm má nấu')
add('<Tui ', 'Một ly cà phê nói hết chuyện xóm')
add('<Đi về ', 'Vĩnh Long bên sông Tiền|Chợ mắm Châu Đốc|Bến Tre xứ dừa|Đất Mũi Cà Mau|Đồng Tháp đất sen hồng|Đồng Tháp Mười|An Giang bảy núi|Chợ nổi Cái Bè|Chợ nổi Cái Răng|Chợ nổi Ngã Bảy|Chợ nổi Ngã Năm|Chợ nổi Phong Điền|Cồn Phụng|Cồn Sơn|Cù lao Dung|Sông Hậu|Sông Tiền|Thất Sơn|Núi Sam|Miệt thứ|Hòn Phụ Tử|Đảo Nam Du|Bến Ninh Kiều|Hậu Giang khóm Cầu Đúc|Kiên Giang có Phú Quốc')
add('+ nè', 'Cây bẹo|Xuồng ba lá|Ghe bầu|Ghe tam bản|Nón lá|Cầu khỉ|Nhà sàn|Bến đò|Bờ kinh|Thằng Tèo|Con Lượm|Mại dô, mại dô|Bún riêu nóng hổi đây|Bánh mì nóng giòn đây|Ly này tui bao nghen|Dì Ba|Chú Tư|Cô Năm|Má Hai|Cậu Út|Nước lớn|Khóm gọt sẵn ăn liền|Dừa xiêm chặt uống liền|Ca sáu câu|Ca bài vọng cổ|Quán cóc bên bến phà')
add('+ dữ', 'Nắng gắt|Mưa dầm|Gió chướng|Nước nổi')
# ca dao, tục ngữ, câu vốn đã đủ chất: để nguyên
KEEP = ('gió đưa', 'bầu ơi', 'cần thơ gạo', 'ai đi đến', 'trời đánh', 'nhà bè', 'chiều chiều quạ', 'hò ơi', 'đèn sài gòn', 'bìm bịp', 'đêm qua', 'còn duyên', 'ai ơi', 'bánh ít đi', 'cơm ai nấy',
        'đèn nhà ai', 'khó đi', 'tháng bảy', 'tiền nào', 'nghèo thì', 'chèo ghe sợ', 'đi một ngày', 'bá cháy', 'mua may', 'cái răng, ba láng', 'dạ cổ', 'bà con lối xóm', 'bà ba bán', 'bạc liêu công tử',
        'dễ thương ghê', 'có chi', 'hết ý')
MUSIC = ('Vọng cổ', 'Cải lương', 'Đờn')
SPICE = re.compile(r'^(huyết|nước mắm|nước tương|mắm|me chua|cà chua|riêu cua|tỏi|mỡ hành|cải|dừa nước|sữa đặc|xương|giò heo|tôm khô|nước lèo|ớt|khô )')
N1 = {'spice': ['Ai {x} không', 'Mua {x} về', '{x} nè', 'Cho tui {x}', '{x} nghen'],
      'food': ['Ai {x} không', '{x} nè', 'Cho tui {x}', 'Vô ăn {x}', '{x} ngon ghê', 'Mua {x} về', '{x} nghen'],
      'raw': ['Ai {x} không', 'Mua {x} về', '{x} nè', 'Cho tui {x}', '{x} tươi dữ', '{x} nghen'],
      'drink': ['Ai {x} không', 'Vô uống {x}', '{x} nè', 'Cho tui {x}', '{x} đã ghê', '{x} nghen']}
N2 = {'spice': ['Ai {x} không', 'Cho tui {x} nghen', 'Mua {x} về ăn'],
      'food': ['{x} ngon quá trời', 'Vô ăn {x} nè', '{x} về rồi nè', 'Ai {x} không', 'Cho tui {x} nghen', 'Mua {x} về ăn'],
      'raw': ['{x} tươi quá trời', 'Mua {x} về nấu', 'Ai {x} không', '{x} về rồi nè', 'Cho tui {x} nghen'],
      'drink': ['{x} đã quá trời', 'Vô uống {x} nè', 'Ai {x} không', 'Cho tui {x} nghen']}
cnt = {}
PROPER = re.compile(r'^(Xuân Thạnh|Long|Bến|Đế)')
def them(p, stall, sect):
    low = p.lower(); ws = re.findall(r'[^\W\d_]+', low)
    if low.startswith(KEEP): return p
    t = S.get(p)
    if t:
        if t[0] == '<':
            h = t[1:]; keep = re.match(r'(Đất Mũi|Vĩnh|Bến|Đồng Tháp|An Giang|Hậu|Kiên|Thất|Hòn)', p) or (h.startswith('Đi') and p.split()[0] in ('Cồn', 'Cù') and False)
            return h + (p if keep else p[0].lower() + p[1:])
        if any(w in NATIVE for w in ws) and t != '+, vui quá trời': return p
        return p + t[1:]
    if set(ws) & NATIVE or sect == 'any': return p
    if p.startswith(MUSIC): return 'Vô nghe ' + p[0].lower() + p[1:]
    if len(ws) > 6 or ws[0] in ('một', 'hai', 'mười', 'ai', 'cô', 'bà', 'ông', 'chú', 'dì', 'anh', 'cho', 'nhai', 'cà' if False else '~'):
        return p if len(ws) > 6 else p + ' nghen'
    kind = 'raw' if stall in RAW and not re.search(r'nướng|quấn|nhúng|chiên|nấu|kho|xào|canh|gỏi|chấm|luộc|um|dồn|nhồi|dưa', low) else 'drink' if stall in DRINK and not p.startswith(EAT_IN_DRINK) else 'food'
    if SPICE.match(low): kind = 'spice'
    L = (N1 if len(ws) <= 3 else N2)[kind]; k = (kind, len(ws) <= 3); cnt[k] = cnt.get(k, -1) + 1; f = L[cnt[k] % len(L)]
    x = p if f.startswith('{x}') or PROPER.match(p) else p[0].lower() + p[1:]
    return f.format(x=x)
