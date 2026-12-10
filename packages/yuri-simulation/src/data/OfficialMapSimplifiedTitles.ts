const officialMapSimplifiedTitlesByFileName = new Map<string, string>([
  ['mp02t2.map', '岛屿之战'],
  ['cavernsofsiberia.map', '西伯利亚洞穴'],
  ['countryswingfixed.map', '乡村乐（修正版）'],
  ['4_country_swing_le_v2.map', '乡村乐（LE）'],
  ['dorado_descent_yr_port.mpr', '多拉多侵袭（尤里移植）'],
  ['dryheat.map', '酷热干旱'],
  ['dunepatrolremake.map', '沙丘巡礼（重制版）'],
  ['heckbvb.map', '冰天雪地（下对下）'],
  ['heckcorners.map', '冰天雪地（四角）'],
  ['heckgolden.mpr', '冰天雪地（黄金版）'],
  ['heckcorners_b.map', '冰天雪地（四角 B）'],
  ['heckcorners_b_golden.map', '冰天雪地（四角 B 黄金版）'],
  ['hecklvl.map', '冰天雪地（左对左）'],
  ['heckrvr.map', '冰天雪地（右对右）'],
  ['hecktvt.map', '冰天雪地（上对上）'],
  ['isleland.map', '陆地上的小岛'],
  ['jungleofvietnam.map', '越南丛林'],
  ['2_malibu_cliffs_le.map', '马里布悬崖（LE）'],
  ['mojosprt.map', '魔法一号之魂'],
  ['4_montana_dmz_le.map', '蒙大拿非军事区（LE）'],
  ['6_near_ore_far.map', '咫尺天涯'],
  ['8_near_ore_far.map', '咫尺天涯'],
  ['offensedefense.map', '攻击与防御（尤里原版）'],
  ['ore2_startfixed.map', '矿石狂潮 V2（作者 Roooo）'],
  ['rekoool_fast_6players.mpr', '极速狂欢'],
  ['rekoool_fast_8players.mpr', '极速狂欢'],
  ['riverram.map', '大河奔流'],
  ['tourofegypt.map', '埃及之旅'],
  ['unrepent.map', '顽冥不灵'],
  ['sinkswim_yr_port.map', '成事在人（尤里移植）'],
  ['2_mayday_oils_fixed.map', '拯救行动（油井修正版）'],
  ['2_reconcile.map', '调和'],
  ['4_divide_freezes_over.map', '冰封分界'],
  ['2_little_big_lake_le.map', '湖泊之战（LE）'],
  ['2_montana_dmz_le.map', '蒙大拿非军事区（LE）'],
  ['2_pinch_point_le.map', '夹点（LE）'],
  ['2_river_rampage_le_2f624a08.map', '大河奔流（LE）'],
  ['2_stormy_weather_le.map', '暴风天（LE）'],
  ['4_bull_run_le.map', '奔牛（LE）'],
  ['4_caverns_v410.map', '西伯利亚洞穴（LE）'],
  ['4_golden_state_freeway_le.map', '加州高速公路（LE）'],
  ['4_hammer_and_sickle_le.map', '正面冲突（LE）'],
  ['4_heck_freezes_over_le.map', '冰天雪地（LE）'],
  ['4_jungle_of_vietnam_le.map', '越南丛林（LE）'],
  ['4_mount_olympus_le.map', '奥林巴斯山（LE）'],
  ['4_river_rampage_le_2v2.map', '大河奔流（LE，2v2）'],
  ['4_yin_yang_le.map', '阴阳（LE）'],
  ['2_bull_run_le_precap.map', '奔牛（LE，预占领）'],
  ['2_divide_freezes_over_le.map', '冰封分界（预占领）'],
  ['2_hail_mary_le.map', '万福玛利亚（预占领）'],
  ['2_montana_dmz_le_precaptured.map', '蒙大拿非军事区（LE，预占领）'],
  ['2_reconcile_precaptured.map', '调和（预占领）'],
  ['2_river_divide_ra2.map', '分水岭（LE，预占领）'],
  ['2_under_pressure.map', '压力之下（预占领）'],
  ['2_yin_yang_precap.map', '阴阳（预占领）'],
  ['tour_of_egypt_v25_sectorz.map', '埃及之旅 NF（作者 Sector-z）'],
  ['tour_of_egypt_v25_ext_sectorz.map', '埃及之旅 NF 扩展版（作者 Sector-z）'],
  ['tour_of_egypt_ext_b_sectorz.map', '埃及之旅 NF 扩展 B 版（作者 Sector-z）'],
  ['border_war_nf_sectorz.map', '边境战争 NF（作者 Sector-z）'],
  ['2_arabian_oasis_yrport.map', '阿拉伯绿洲（尤里移植）'],
  ['coldest.map', '冰冷山峰'],
  ['2_downhill_rush.map', '急速下坡'],
  ['2_poltergeist_precaptured.map', '吵闹鬼（LE，预占领）'],
  ['4_poltergeist.map', '吵闹鬼'],
  ['2_split_level.map', '分裂雪地'],
  ['4_desert_island_le_v108.map', '荒岛（LE）'],
  ['4_divide_and_conquer.map', '分而治之'],
  ['4_frozen_fate_yrport.map', '冰封命运（尤里移植）'],
  ['2_pioneer_peak_yrport_precaptured.map', '先锋（尤里移植，预占领）'],
  ['4_pioneer_peak_yrport.map', '先锋（尤里移植）'],
  ['4_red_valley_yrport.map', '虹谷（尤里移植）'],
  ['2_yellowstone.map', '黄石'],
  ['4_yellowstone.map', '黄石'],
  ['2_dry_heat_le_v208_yrport.map', '酷热干旱（LE v2.08，尤里移植）'],
  ['2_speed_demon_yrport.map', '速度之魔（尤里移植）'],
  ['2_tubac_yrport.map', '图巴克（尤里移植）'],
  ['4_aleutian_islands.map', '阿留申群岛'],
  ['4_unofficial_tournament_map_d.map', '正式锦标赛地图 D'],
  ['8_cliffs_of_mongolia_yrport.map', '蒙古悬崖（尤里移植）'],
  ['8_cliffside_slide_yrport.map', '悬崖滑道（尤里移植）'],
  ['8_tour_of_heck_v1_1.map', '冰天雪地之旅 v1.1'],
  ['deathvalleygirl_yrport.map', '死亡谷女孩（尤里移植）'],
  ['fight_yrport.map', '战争园地（尤里移植）'],
  ['tour_of_egypt_no_hill_naraa.map', '埃及之旅（无高地，Naraa）'],
  ['turfwar_yrport.map', '地盘争夺战（尤里移植）'],
  ['2_proving_grounds_le_yrport.map', '试验地（LE，尤里移植）'],
  ['4_cn_reservoir_yrport.map', '水库（尤里移植）'],
  ['4_interstellar.map', '星际空间'],
  ['4_dawn_of_peril_le.map', '危险黎明（LE）'],
  ['4_lake_island.map', '湖心岛'],
  ['4_snowdrop.map', '雪花'],
  ['4_stronghold.map', '要塞'],
  ['4_genies_wish.mpr', '神灯之愿'],
  ['4_tutankhamun_yrport.mpr', '图坦卡蒙（尤里移植）'],
  ['4_caribbean.mpr', '加勒比'],
  ['2_the_great_wall_precaptured.mpr', '长城（预占领）'],
  ['2_silent_spring.mpr', '寂静的春天'],
  ['2_emerald_lake.map', '翡翠湖'],
  ['ra2web_rhino_nuclear_2.map', '犀牛大战 2（核战）'],
  ['ra2web_one_land_ore.map', '一块地（富矿版）'],
  ['ra2web_land_chain.map', '一串地'],
  ['ra2web_one_land_classic.map', '一块地（经典版）'],
  ['ra2web_arctic_transport.map', '北极运输线'],
  ['ra2web_dual_roles.map', '双人各有所长'],
  ['ra2web_close_combat.map', '近身交锋 v1.1'],
  ['ra2web_crate_sprint.map', '极速捡箱子'],
  ['ra2web_bayonet_3v3.map', '刺刀对决（3v3）'],
  ['ra2web_taiwan_strait.map', '台湾海峡'],
  ['ra2web_highland_crates_classic.map', '小高原箱子战（增大）'],
  ['ra2web_highland_crates_compact.map', '小高原箱子战（紧凑）'],
  ['ra2web_highland_crates_expanded.map', '小高原箱子战（巨大）'],
  ['ra2web_one_land_highland.map', '一块地小高原无高科技（标准箱子）'],
  ['ra2web_one_land_highland_expanded.map', '一大块地大高原无高科技（标准箱子）'],
  ['ra2web_one_land_highland_classic.map', '一大块地小高原无高科技（标准箱子）'],
  ['ra2web_fortress_guard.map', '要塞守卫战'],
]);

// Stable CSF identifiers let every built-in map use Simplified Chinese even
// when the bundled ra2.csf is Traditional Chinese.
const officialMapSimplifiedTitlesByUiName = new Map<string, string>([
  ['DESC:MP01DU', '南太平洋'],
  ['DESC:MP01T4', '双子岛'],
  ['DESC:MP02T2', '岛屿之战'],
  ['DESC:MP03T4', '美国小镇'],
  ['DESC:MP04DU', '重返盖茨堡'],
  ['DESC:MP04MW', '圣大非追击'],
  ['DESC:MP04T8', '公然开战'],
  ['DESC:MP05T4', '心脏地带'],
  ['DESC:MP06T2', '城市突击战'],
  ['DESC:MP07T4', '正面冲突'],
  ['DESC:MP08T2', '湖泊之战'],
  ['DESC:MP09MW', '三里岛'],
  ['DESC:MP09T3', '峡谷战争'],
  ['DESC:MP10S4', '深水炸弹'],
  ['DESC:MP11T2', '紧要关头'],
  ['DESC:MP12S4', '不列兹然湖'],
  ['DESC:MP13S4', '蒙大拿非军事区'],
  ['DESC:MP13S4MW', '蒙大拿巨富'],
  ['DESC:MP14T2', '黄金国'],
  ['DESC:MP15S4', '雪谷'],
  ['DESC:MP16S4', '雪地生机'],
  ['DESC:MP17T6', '马里布悬崖'],
  ['DESC:MP18DU', '冷战'],
  ['DESC:MP18S3', '冷战'],
  ['DESC:MP19T4', '加州高速公路'],
  ['DESC:MP20T6', '狂野战区'],
  ['DESC:MP21S2', '阿拉斯加油矿'],
  ['DESC:MP22S8', '北极圈'],
  ['DESC:MP23T4', '急流小岛'],
  ['DESC:MP24DU', '大矿区'],
  ['DESC:MP24T2', '淘金潮'],
  ['DESC:MP25T6', '防卫区争夺'],
  ['DESC:MP26S6', '白令海峡'],
  ['DESC:MP27DU', '恶性循环'],
  ['DESC:MP27T8', '长征'],
  ['DESC:MP28DU', '洛杉矶蓄水库'],
  ['DESC:MP28MW', '风城'],
  ['DESC:MP28U4', '史都迪奥市'],
  ['DESC:MP29U2', '火线冲突'],
  ['DESC:MP29U4', '火线冲突'],
  ['DESC:MP30S6', '西伯利亚荒原'],
  ['DESC:MP31DU', '基辅城门'],
  ['DESC:MP31U2', '拯救行动'],
  ['DESC:MP32DU', '大雪球效应'],
  ['DESC:MP32S8', '冰天雪地'],
  ['DESC:MP33U4', '重返巴黎'],
  ['DESC:MP34U4', '特区暴动'],
  ['DESC:MP35U4', '分裂的城市'],

  ['NAME:WEEK2', '波多马克之师'],
  ['NAME:WEEK4', '俄国轮盘'],
  ['NAME:WEEK6', '失落之湖'],
  ['NAME:WEEK7', '孤立之海'],
  ['NAME:WEEK8', '海滩'],
  ['NAME:WEEK9', '太平洋顶点'],
  ['NAME:WEEK10', '百慕大三角洲'],
  ['NAME:WEEK14', '海啸'],
  ['NAME:WEEK15', '宝石山谷'],
  ['NAME:WEEK16', '黄金之街'],
  ['NAME:WEEK22', '奥林巴斯山'],
  ['NAME:WEEK26', '君王大陆'],
  ['NAME:WEEK27', '榴霰弹堆'],
  ['NAME:WEEK30', '污水坑'],
  ['NAME:WEEK35', '猪猡湾'],
  ['NAME:WEEK38', '缆桩脊'],
  ['NAME:WEEK39', '围攻之都'],
  ['NAME:WEEK41', '加州'],
  ['NAME:WEEK43', '尤里的阴谋'],
  ['NAME:WEEK44', '卡维利护航舰队'],
  ['NAME:WEEK47', '侵略消息获得证实'],
  ['NAME:WEEK49', '谭雅的训练场'],
  ['NAME:WEEK55', '脱逃'],
  ['NAME:WEEK56', '发射中的火箭'],
  ['NAME:WEEK58', '满载的油桶'],
  ['NAME:WEEK59', '杀手本能'],
  ['NAME:WEEK64', '灾难边缘'],
  ['NAME:WEEK69', '生死斗'],
  ['NAME:WEEK73', '万福玛利亚'],
  ['NAME:WEEK76', '暴风天'],
  ['NAME:WEEK78', '黄尘地带'],
  ['NAME:WEEK80', '危险场所'],
  ['NAME:WEEK83', '爆裂物'],
  ['NAME:WEEK85', '甲板室后座'],
  ['NAME:WEEK86', '乡村乐'],
  ['NAME:WEEK91', '电塔'],
  ['NAME:WEEK94', '快乐踪迹'],
  ['NAME:WEEK96', '山丘对决'],
  ['NAME:WEEK109', '竞技场'],
  ['NAME:WEEK118', '新顶点'],

  ['NAME:TOURNEY1', '正式锦标赛地图'],
  ['NAME:TOURNEY2', '正式锦标赛地图'],
  ['NAME:TOURNEY3', '正式锦标赛地图'],
  ['NAME:TOURNEY4', '正式锦标赛地图 A'],
  ['NAME:TOURNEY5', '正式锦标赛地图 B'],
]);

for (let campaign = 1; campaign <= 5; campaign++) {
  for (let mission = 1; mission <= 5; mission++) {
    officialMapSimplifiedTitlesByUiName.set(`DESC:C${campaign}M${mission}`, `战役 ${campaign} 地图 ${mission}`);
  }
}

const officialMapUiNamesByFileName = new Map<string, string>();

function registerFileAliases(uiName: string, ...mapCodes: string[]): void {
  for (const mapCode of mapCodes) {
    const fileName = mapCode.toLowerCase().endsWith('.map') ? mapCode.toLowerCase() : `${mapCode.toLowerCase()}.map`;
    officialMapUiNamesByFileName.set(fileName, uiName);
  }
}

// Base missions.pkt aliases. Several game-mode variants deliberately reuse
// another section's CSF label, so filename identity takes precedence.
registerFileAliases('DESC:MP01DU', 'mp01t4', 'mp01du');
registerFileAliases('DESC:MP02T2', 'mp02t2');
registerFileAliases('DESC:MP03T4', 'mp03t4');
registerFileAliases('DESC:MP05T4', 'mp05t4', 'mp05mw', 'mp05du');
registerFileAliases('DESC:MP06T2', 'mp06t2', 'mp06mw');
registerFileAliases('DESC:MP07T4', 'mp23t4', 'mp23mw');
registerFileAliases('DESC:MP08T2', 'mp08t2', 'mp08mw');
registerFileAliases('DESC:MP09T3', 'mp09t3', 'mp09du');
registerFileAliases('DESC:MP10S4', 'mp10s4');
registerFileAliases('DESC:MP11T2', 'mp11t2');
registerFileAliases('DESC:MP12S4', 'mp12s4');
registerFileAliases('DESC:MP13S4', 'mp13s4', 'mp13mw', 'mp13du');
registerFileAliases('DESC:MP14T2', 'mp14t2', 'mp14mw');
registerFileAliases('DESC:MP15S4', 'mp15s4', 'mp15mw', 'mp15du');
registerFileAliases('DESC:MP16S4', 'mp16s4', 'mp16mw');
registerFileAliases('DESC:MP17T6', 'mp17t6', 'mp17mw', 'mp17du');
registerFileAliases('DESC:MP18S3', 'mp18s3');
registerFileAliases('DESC:MP18DU', 'mp18du');
registerFileAliases('DESC:MP19T4', 'mp19t4');
registerFileAliases('DESC:MP20T6', 'mp20t6');
registerFileAliases('DESC:MP21S2', 'mp21s2');
registerFileAliases('DESC:MP22S8', 'mp22s8', 'mp22mw');
registerFileAliases('DESC:MP24DU', 'mp24du');
registerFileAliases('DESC:MP25T6', 'mp25t6', 'mp25mw', 'mp25du');
registerFileAliases('DESC:MP26S6', 'mp26s6');
registerFileAliases('DESC:MP27T8', 'mp27t8', 'mp27mw', 'mp27du');
registerFileAliases('DESC:MP29U2', 'mp29u2', 'mp29mw');
registerFileAliases('DESC:MP30S6', 'mp30s6', 'mp30mw');
registerFileAliases('DESC:MP31U2', 'mp31s2');
registerFileAliases('DESC:MP32S8', 'mp32s8', 'mp32mw', 'mp32du');
registerFileAliases('DESC:MP33U4', 'mp33u4');
registerFileAliases('DESC:MP34U4', 'mp34u4');
registerFileAliases('NAME:TOURNEY4', 'tn01t2', 'tn01mw');
registerFileAliases('NAME:TOURNEY5', 'tn04t2', 'tn04mw');
registerFileAliases('NAME:TOURNEY2', 'tn02s4', 'tn02mw');

// werhdexp.pkt maps whose titles come from NAME:WEEK* labels.
registerFileAliases('NAME:WEEK76', 'amazon01');
registerFileAliases('NAME:WEEK39', 'eb1');
registerFileAliases('NAME:WEEK30', 'eb2');
registerFileAliases('NAME:WEEK26', 'eb3');
registerFileAliases('NAME:WEEK86', 'eb4');
registerFileAliases('NAME:WEEK22', 'eb5');
registerFileAliases('NAME:WEEK47', 'invasion');
registerFileAliases('NAME:WEEK109', 'arena');
registerFileAliases('NAME:WEEK58', 'barrel');
registerFileAliases('NAME:WEEK35', 'bayopigs');
registerFileAliases('NAME:WEEK10', 'bermuda');
registerFileAliases('NAME:WEEK55', 'break');
registerFileAliases('NAME:WEEK44', 'carville');
registerFileAliases('NAME:WEEK38', 'deadman');
registerFileAliases('NAME:WEEK80', 'death');
registerFileAliases('NAME:WEEK64', 'disaster');
registerFileAliases('NAME:WEEK78', 'dustbowl');
registerFileAliases('NAME:WEEK16', 'goldst');
registerFileAliases('NAME:WEEK69', 'grinder');
registerFileAliases('NAME:WEEK73', 'hailmary');
registerFileAliases('NAME:WEEK96', 'hills');
registerFileAliases('NAME:WEEK41', 'kaliforn');
registerFileAliases('NAME:WEEK59', 'killer');
registerFileAliases('NAME:WEEK6', 'lostlake');
registerFileAliases('NAME:WEEK118', 'newhghts');
registerFileAliases('NAME:WEEK8', 'oceansid');
registerFileAliases('NAME:WEEK9', 'pacific');
registerFileAliases('NAME:WEEK2', 'potomac');
registerFileAliases('NAME:WEEK83', 'powdrkeg');
registerFileAliases('NAME:WEEK56', 'rockets');
registerFileAliases('NAME:WEEK4', 'roulette');
registerFileAliases('NAME:WEEK85', 'round');
registerFileAliases('NAME:WEEK7', 'seaofiso');
registerFileAliases('NAME:WEEK27', 'shrapnel');
registerFileAliases('NAME:WEEK49', 'tanyas');
registerFileAliases('NAME:WEEK91', 'tower');
registerFileAliases('NAME:WEEK14', 'tsunami');
registerFileAliases('NAME:WEEK15', 'valley');
registerFileAliases('NAME:WEEK94', 'xmas');
registerFileAliases('NAME:WEEK43', 'yuriplot');

// Cover CSF-defined expansion maps whose conventional filename equals the
// label suffix, without overwriting the authoritative missions.pkt aliases.
for (const uiName of officialMapSimplifiedTitlesByUiName.keys()) {
  if (!uiName.startsWith('DESC:MP')) continue;
  const fileName = `${uiName.slice('DESC:'.length).toLowerCase()}.map`;
  if (!officialMapUiNamesByFileName.has(fileName)) officialMapUiNamesByFileName.set(fileName, uiName);
}

export function getOfficialMapSimplifiedTitle(fileName: string, uiName?: string): string | undefined {
  const normalizedFileName = fileName.trim().toLowerCase();
  const directTitle = officialMapSimplifiedTitlesByFileName.get(normalizedFileName);
  if (directTitle) return directTitle;

  const aliasedUiName = officialMapUiNamesByFileName.get(normalizedFileName);
  if (aliasedUiName) return officialMapSimplifiedTitlesByUiName.get(aliasedUiName);

  if (uiName) {
    const uiTitle = officialMapSimplifiedTitlesByUiName.get(uiName.trim().toUpperCase());
    if (uiTitle) return uiTitle;
  }

  const cooperative = normalizedFileName.match(/^c([1-5])m([1-5])[abc]\.map$/);
  return cooperative ? `战役 ${cooperative[1]} 地图 ${cooperative[2]}` : undefined;
}

export function addMapTitleSlotsSuffix(title: string, maxSlots: number): string {
  if (title.match(/(\(|（)\s*\d(-\d)?\s*(\)|）)\s*$/)) return title;
  return `${title} (2${maxSlots > 2 ? `-${maxSlots}` : ''})`;
}

export function resolveMapDisplayTitle(fileName: string, wireTitle: string, maxSlots: number, uiName?: string, mapOfficial = true): string {
  const fallbackTitle = wireTitle.trim() || fileName.replace(/\.[^.]+$/, '');
  const localizedTitle = mapOfficial ? getOfficialMapSimplifiedTitle(fileName, uiName) : undefined;
  return addMapTitleSlotsSuffix(localizedTitle ?? fallbackTitle, maxSlots);
}

export function getOfficialMapSimplifiedTitleEntries(): ReadonlyMap<string, string> {
  return officialMapSimplifiedTitlesByFileName;
}

export function getOfficialMapSimplifiedUiNameEntries(): ReadonlyMap<string, string> {
  return officialMapSimplifiedTitlesByUiName;
}

export function getOfficialMapFileNameAliases(): ReadonlyMap<string, string> {
  return officialMapUiNamesByFileName;
}
