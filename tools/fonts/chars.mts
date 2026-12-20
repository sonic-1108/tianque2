// The characters the calligraphy fonts must hold (photo frames, the summit card, titles): every place name the
// photo spots can show, the calendar's words, numbers and fixed phrases. Prints them; tools/fonts/build.sh subsets.
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
const { placed } = await import('../../src/game/explore');
const { ERA, FESTIVALS, SEASONS, WEATHER_NAMES } = await import('../../src/game/clock');
const boards = '山顶的钟冰湖风口钟声归营拍照留念相册打卡滤镜原色水墨暖阳冷雪胶片怀旧黑白题字卷轴无框隐藏自己视野存图退出摄于雪岭雪岭之巅雪岭营断剑冢天阙试炼塔巨灵碑天阙古道铁酒福驿雪岭界寒钟寒钟记鸣钟人寒鸮影阁苦寒钟舌寒经残卷癸未冬月守阙人题';
const fixed = `子丑寅卯辰巳午未申酉戌亥时立春雨水惊蛰春分清明谷雨立夏小满芒种夏至小暑大暑立秋处暑白露秋分寒露霜降立冬小雪大雪冬至小寒大寒
零〇一二三四五六七八九十百千年月日初正腊闰元第之于摄留影印记题天阙江湖散人行侠客游历登临绝顶一览众山小雪岭巅峰寒钟苦寒冰窟
巡山守人营地风口石龛栈道云海极目远眺万里河山壮阔顶上可摘星辰手持寒钟鸣响彻群峰承乾雪域白头昆仑西北玉龙凌霄
到此一游打卡纪念存照落款敬题书刻立石重修某某侠士少年英雄豪杰女儿归来故人同游与共携手夜昼晨暮午后黄昏清晨深夜
：；，。、！？·「」《》（）`;
const names = placed().sites.map((s: any) => s.name).join('');
const { QUESTS } = await import('../../src/game/quests');
const chapters = QUESTS.map((q: any) => q.chapter?.name ?? '').join('');
const fests = Object.values(FESTIVALS).map((f: any) => f.name).join('');
const all = new Set([...boards, ...chapters, ...fixed, ...names, ...fests, ...ERA, ...SEASONS.join(''), ...Object.values(WEATHER_NAMES).join('')]);
const cjk = [...all].filter((c) => /[\u3000-\u9fff\uff00-\uffef]/.test(c));
process.stdout.write(cjk.join('') + '0123456789');
