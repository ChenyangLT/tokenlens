# TokenLens 鎻掍欢寮€鍙戞枃妗?
> 閫傜敤鐗堟湰锛歍okenLens 0.3.3 妗岄潰绔?> 闈㈠悜瀵硅薄锛氭兂鑷畾涔夊崱鐗囧瑙傘€佹帴鍏ユ洿澶氬钩鍙扮姸鎬侀〉锛屾垨鎺ュ叆鑷畾涔?AI 鏈嶅姟鍟嗕綑棰濈殑鏅€氱敤鎴蜂笌寮€鍙戣€呫€?
鏈枃妗ｈ鏄庢彃浠剁殑瀹夎銆佹竻鍗曟牸寮忋€佽繍琛屾椂 API銆佷笁绫绘墿灞曡兘鍔涖€佸畨鍏ㄦ敞鎰忎簨椤广€侀敊璇帓鏌ヤ笌鍙戝竷娴佺▼銆傛墍鏈夐殢鏂囨。鎻愪緵鐨勭ず渚嬮兘鍦ㄤ粨搴撶殑 `examples/plugins/` 鐩綍涓€?
## 鐩綍

1. [鎻掍欢鏄粈涔圿(#1-鎻掍欢鏄粈涔?
2. [瀹夎銆佺洰褰曠粨鏋勪笌鍔犺浇杩囩▼](#2-瀹夎鐩綍缁撴瀯涓庡姞杞借繃绋?
3. [plugin.json 瀹屾暣瀛楁](#3-pluginjson-瀹屾暣瀛楁)
4. [main.js 涓?activate(ctx)](#4-mainjs-涓?activatectx)
5. [鎵╁睍鍗＄墖鑳屾櫙](#5-鎵╁睍鍗＄墖鑳屾櫙)
6. [鎵╁睍骞冲彴鐘舵€佹簮](#6-鎵╁睍骞冲彴鐘舵€佹簮)
7. [鎵╁睍鑷畾涔?AI 鏈嶅姟鍟哴(#7-鎵╁睍鑷畾涔?ai-鏈嶅姟鍟?
8. [鍛藉悕绌洪棿涓?id 瑙勫垯](#8-鍛藉悕绌洪棿涓?id-瑙勫垯)
9. [瀹夊叏娉ㄦ剰浜嬮」](#9-瀹夊叏娉ㄦ剰浜嬮」)
10. [鐗堟湰鍏煎](#10-鐗堟湰鍏煎)
11. [閿欒鎺掓煡](#11-閿欒鎺掓煡)
12. [鍙戝竷鎻掍欢](#12-鍙戝竷鎻掍欢)
13. [瀹屾暣鏈€灏忕ず渚媇(#13-瀹屾暣鏈€灏忕ず渚?
14. [闄勫綍锛氬唴缃?id 鍒楄〃](#14-闄勫綍鍐呯疆-id-鍒楄〃)

---

## 1. 鎻掍欢鏄粈涔?
TokenLens 鎻掍欢鏄斁鍦ㄦ闈㈢鎻掍欢鏂囦欢澶归噷鐨勪竴涓櫘閫氭枃浠跺す锛氫竴涓?`plugin.json` 娓呭崟锛屽姞涓婁竴涓彲閫夌殑 `main.js`锛圗S Modules锛夈€傚畨瑁呭苟鍚敤鍚庯紝TokenLens 妗岄潰绔富杩涚▼浼氬姞杞藉畠锛屼笉闇€瑕侀噸鏂扮紪璇戝簲鐢紝涔熶笉闇€瑕佹墽琛?`npm install`銆?
鎻掍欢鍙互鎵╁睍涓夌被鑳藉姏锛?
| 鑳藉姏 | 鐢ㄦ埛鑳界湅鍒颁粈涔?| 浣跨敤鐨?API |
| --- | --- | --- |
| 鍗＄墖鑳屾櫙棰勮 | 搴旂敤璁剧疆椤电殑鍗＄墖鑳屾櫙閫夋嫨鍣ㄤ腑鍑虹幇鏂扮殑棰勮锛堟祦娌欐笎鍙樸€佸姩鎬佹笎鍙樸€佺函鑹茬焊鎰熺瓑锛夛紝鍙簲鐢ㄥ埌鍗＄墖涓?| 娓呭崟閲岀殑 `cardBackgrounds`锛屾垨杩愯鏃?`ctx.registerCardBackground()` |
| 骞冲彴鐘舵€佹簮 | 鏈嶅姟鐘舵€佸尯鍩熷鍑轰竴涓姸鎬佹潯鐩紝鏄剧ず璇ュ钩鍙版槸姝ｅ父銆侀儴鍒嗛檷绾с€佹湇鍔′腑鏂繕鏄淮鎶や腑 | 娓呭崟閲岀殑 `statusSources`锛屾垨杩愯鏃?`ctx.registerStatusSource()` |
| 鑷畾涔?AI 鏈嶅姟鍟?Provider | 銆屾坊鍔犳湇鍔″晢銆嶅垪琛ㄤ腑鍑虹幇鏂扮殑鏈嶅姟鍟嗭紝鍙儚鍐呯疆鏈嶅姟鍟嗕竴鏍峰～鍐?API Key銆佸埛鏂颁綑棰?閰嶉蹇収 | 杩愯鏃?`ctx.registerProvider()` |

闄愬埗涓庡墠鎻愶細

- **浠呮闈㈢鍔犺浇**锛氭彃浠惰繍琛屽湪 Electron 妗岄潰搴旂敤鐨勪富杩涚▼閲岋紝鎵嬫満 App 鎴栫綉椤甸瑙堜笉浼氬姞杞芥彃浠讹紝鎻掍欢璐＄尞鍙奖鍝嶆闈㈢銆?- **鏍囧噯 ESM JavaScript**锛氭病鏈夋墦鍖呭櫒锛屼笉鏀寔鐩存帴杩愯 TypeScript/JSX锛屼笉浼氳嚜鍔ㄥ畨瑁?npm 渚濊禆銆傝鍙娇鐢ㄦ爣鍑?JS 鍜岃繍琛岀幆澧冭嚜甯︾殑鍏ㄥ眬瀵硅薄锛坄fetch`銆乣URL`銆乣AbortController` 绛夛級銆?- **涓嶈兘寮曠敤 TokenLens 鍐呴儴妯″潡**锛氭彃浠堕噷涓嶈兘 `import` 浠撳簱鍐呴儴鐨?`@tokenlens/core` 绛夋ā鍧楋紝涔熶笉鑳介€氳繃鐩稿璺緞璇诲彇浠撳簱鏂囦欢銆傛彃浠惰繍琛屾椂娌℃湁妯″潡瑙ｆ瀽鍣紝瀹夸富鍙姞杞戒綘鎻掍欢鐩綍閲岀殑鏂囦欢銆?- **涓€涓枃浠跺す涓€涓彃浠?*锛氭枃浠跺す鍐呭繀椤绘湁鍚堟硶鐨?`plugin.json`锛涙彃浠?id 鍦ㄥ叏搴旂敤鍞竴锛堣鑼冨寲瑙勫垯瑙佺 3 鑺傦級銆?- **activate 鍙墽琛屼竴娆?*锛氬姞杞?閲嶈浇鏃惰皟鐢?`activate(ctx)` 鏀堕泦鎻掍欢璐＄尞銆備箣鍚庡埛鏂?Provider 鎴栫姸鎬佹簮鏃讹紝瀹夸富鐩存帴璋冪敤浣犳敞鍐岀殑鍥炶皟鎴栬鍙栫姸鎬佹簮閰嶇疆锛屼笉浼氶噸鏂版墽琛?`activate`銆?- **鍑洪敊鍗冲仠鐢?*锛氭竻鍗曡В鏋愬け璐ャ€佸叆鍙ｆ枃浠跺姞杞藉け璐ユ垨 `activate` 鎶涢敊锛屾彃浠朵細琚爣璁颁负閿欒骞剁鐢紝璁剧疆椤电殑銆屾彃浠躲€嶅尯鍩熶細鏄剧ず閿欒淇℃伅锛屾棩蹇楅噷浼氬嚭鐜?`[plugin:<id>]` 鍓嶇紑銆?
### 澹版槑寮忎笌杩愯鏃?
鍚屼竴浠借兘鍔涘彲浠ョ敤涓ょ鏂瑰紡鎻愪緵锛屼篃鍙互娣风敤锛?
- **澹版槑寮?*锛氬彧鍐?`plugin.json` 閲岀殑 `cardBackgrounds` / `statusSources`锛屼笉闇€瑕?`main.js`銆傞€傚悎绾潤鎬侀厤缃€傛敞鎰忥細娓呭崟閲岀殑鏉＄洰 id **鍘熸牱**浣滀负鍏ㄥ眬 id锛屽涓?*涓嶄細**鑷姩鍔?`plugin:` 鍓嶇紑锛屽繀椤昏嚜宸卞啓瀹屾暣 id锛堜緥濡?`plugin:aurora-sand:paper`锛夛紝鍚﹀垯鍙兘鍜屽唴缃」鎴栧叾浠栨彃浠跺啿绐併€?- **杩愯鏃?*锛氬湪 `main.js` 鐨?`activate(ctx)` 涓皟鐢?`registerCardBackground` / `registerStatusSource` / `registerProvider`銆傚涓讳細缁欒儗鏅拰鐘舵€佹簮鑷姩鍔犱笂 `plugin:<鎻掍欢id>:` 鍓嶇紑锛汸rovider 鐨?`definition.id` **涓嶅姞鍓嶇紑**锛屽繀椤昏嚜宸变繚璇佸叏灞€鍞竴銆傝繍琛屾椂鏂瑰紡鏇寸伒娲伙紝涔熸洿涓嶅鏄撴挒 id锛?*绀轰緥鍜屾帹鑽愬仛娉曢兘浼樺厛浣跨敤杩愯鏃舵敞鍐?*銆?
---

## 2. 瀹夎銆佺洰褰曠粨鏋勪笌鍔犺浇杩囩▼

### 2.1 鐩綍缁撴瀯

~~~text
plugins/
  my-plugin/
    plugin.json        # 蹇呴渶锛氭彃浠舵竻鍗曪紙鍚堟硶 JSON锛?    main.js            # 鍙€夛細杩愯鏃跺叆鍙ｏ紙ESM锛?    README.md          # 鍙€夛細璇存槑鏂囨。
    assets/...         # 鍙€夛細鎻掍欢鑷繁鐨勮祫婧愭枃浠?~~~

- `plugins` 鐩綍涓嬫瘡涓?*涓€绾у瓙鏂囦欢澶?*瑙嗕负涓€涓彃浠讹紝娌℃湁 `plugin.json` 鐨勫瓙鏂囦欢澶逛細琚洿鎺ヨ烦杩囷紙涓嶆姤閿欙級锛涚洿鎺ユ斁鍦?`plugins` 鏍圭洰褰曠殑鏂囦欢涓嶄細琚綋鎻掍欢銆?- 鎻掍欢鍙互鏈夊涓?JS 鏂囦欢骞剁敤鐩稿 ESM import 寮曞叆锛堜緥濡?`import { helper } from "./helper.js"`锛夛紝浣嗗涓婚噸杞芥椂鍙粰鍏ュ彛 `main.js` 鍔?`?v=<淇敼鏃堕棿>` 鏉ョ牬闄ょ紦瀛橈紝琚畠 import 鐨勫瓙妯″潡鍦ㄩ噸杞藉悗鍙兘浠嶇劧鏄棫鐨勬ā鍧楀疄渚嬨€傚缓璁妸鍏ュ彛閫昏緫闆嗕腑鍦?`main.js`锛涘鏋滄媶浜嗗瓙妯″潡锛屾敼瀹屽瓙妯″潡鍚庤閲嶅惎搴旂敤銆?- 涓嶈鍦ㄦ彃浠堕噷渚濊禆 `package.json` 鎴?`node_modules`銆俠are import锛堝 `import x from "some-pkg"`锛変細澶辫触锛屽洜涓鸿繍琛屾椂涓嶅畨瑁呯涓夋柟渚濊禆銆?- 鍏ュ彛鏂囦欢鐩稿鎻掍欢鐩綍瑙ｆ瀽锛汱inux/macOS 鍖哄垎澶у皬鍐欙紝璇蜂繚鎸佹枃浠跺悕鍜?`main` 瀛楁涓€鑷淬€?
### 2.2 瀹夎浣嶇疆

妗岄潰绔彃浠剁洰褰曟槸鐢ㄦ埛鏁版嵁鐩綍涓嬬殑 `plugins` 鏂囦欢澶癸細

| 骞冲彴 | 璺緞 |
| --- | --- |
| Windows | `%APPDATA%\\TokenLens\\plugins` |
| macOS | `~/Library/Application Support/TokenLens/plugins` |
| Linux | `~/.config/TokenLens/plugins` |

寮€鍙戞垨娴嬭瘯鏃跺彲浠ョ敤鐜鍙橀噺 `TOKENLENS_USER_DATA` 瑕嗙洊鐢ㄦ埛鏁版嵁鐩綍锛屾鏃舵彃浠剁洰褰曡窡闅忓彉鎴?`<璇ョ洰褰?/plugins`銆?
### 2.3 閫氳繃搴旂敤瀹夎涓庣鐞?
妗岄潰绔缃〉鎻愪緵銆屾彃浠躲€嶅尯鍩燂紝鍙互锛?
- **鎵撳紑鎻掍欢鐩綍 / 鏌ョ湅鎻掍欢鐩綍璺緞**锛氱洿鎺ユ墦寮€涓婇潰鐨?`plugins` 鏂囦欢澶广€?- **瀵煎叆鏂囦欢澶?*锛氶€夋嫨鍖呭惈 `plugin.json` 鐨勬枃浠跺す锛屽簲鐢ㄤ細鎶婂畠澶嶅埗鍒?`plugins/<鏂囦欢澶瑰悕>`锛涘鏋滃悓鍚嶆彃浠跺凡瀛樺湪锛屼細鍏堣闂槸鍚﹁鐩栥€傚鍏ュ悗浼氱珛鍗抽噸鏂板姞杞芥彃浠躲€?- **閲嶆柊鍔犺浇鎻掍欢**锛氬紑鍙戞椂鏀瑰畬 `main.js` 鎴?`plugin.json` 鍚庣偣瀹冨嵆鍙紝涓嶉渶瑕侀噸鍚簲鐢紱閿欒淇℃伅涔熶細閲嶆柊璁＄畻銆?- **鍚敤 / 绂佺敤寮€鍏?*锛氱鐢ㄧ姸鎬佷繚瀛樺湪鐢ㄦ埛鏁版嵁鐩綍鐨?`plugins-state.json` 涓紙褰㈠ `{ "disabled": ["鎻掍欢id", ...] }`锛夛紝閲嶆柊鍚敤浼氫粠鍒楄〃绉婚櫎璇?id銆?- **鏌ョ湅鎻掍欢鐘舵€?*锛氭樉绀烘瘡涓彃浠剁殑鍚嶇О銆佺増鏈€佹潵婧愩€佹弿杩般€佽础鐚殑鑳屾櫙/鐘舵€佹簮/Provider 鏁伴噺锛屼互鍙?`error`銆?
褰撳墠鐗堟湰鐨勫畨瑁呭叆鍙ｆ槸**瀵煎叆鏂囦欢澶?*锛屾病鏈夌嫭绔嬬殑 zip 瀵煎叆鎸夐挳銆備粠缃戜笂鎷垮埌 `.zip` 鍒嗗彂鍖呮椂锛岃鍏堣В鍘嬪緱鍒板寘鍚?`plugin.json` 鐨勬枃浠跺す锛屽啀鐢ㄣ€屽鍏ユ枃浠跺す銆嶅鍏ワ紱涔熷彲浠ユ墜鍔ㄦ妸鏂囦欢澶瑰鍒惰繘 `plugins` 鐩綍鍚庣偣銆岄噸鏂板姞杞姐€嶏紙鎴栭噸鍚簲鐢級銆?
### 2.4 鍔犺浇杩囩▼

浜嗚В鍔犺浇椤哄簭鏈夊姪浜庢帓鏌ラ棶棰橈細

1. 鎵弿 `plugins` 涓嬬殑涓€绾ф枃浠跺す锛堟寜鐩綍鍚嶆帓搴忥級銆?2. 璇诲彇骞惰В鏋?`plugin.json`锛岃鑼冨寲瀛楁锛堣绗?3 鑺傦級锛涜В鏋愬け璐ュ垯鎶婅鎻掍欢璁颁负閿欒銆?3. 濡傛灉鎸囧畾浜?`main`锛屾垨娌℃湁鍐?`main` 浣嗙洰褰曚笅瀛樺湪 `main.js`锛屽氨鐢?ESM 鍔ㄦ€?`import()` 鍔犺浇瀹冿紝鐒跺悗鎸夐『搴忓鎵惧叆鍙ｏ細鍛藉悕瀵煎嚭鐨?`activate` 鍑芥暟 鈫?榛樿瀵煎嚭鐨勫嚱鏁?鈫?榛樿瀵煎嚭瀵硅薄涓婄殑 `activate` 鏂规硶銆?4. 璋冪敤 `activate(ctx)`锛堝彲浠ユ槸 async锛屼細琚?await锛夛紝鏀堕泦鍏朵腑娉ㄥ唽鐨勫唴瀹广€?5. 浠讳綍涓€姝ユ姏閿欙細鎻掍欢璁颁负閿欒骞剁鐢紝閿欒淇℃伅涓?`plugin.json 瑙ｆ瀽澶辫触锛?..`銆乣鍏ュ彛鏂囦欢涓嶅瓨鍦細...`銆乣main.js 闇€瑕佸鍑?activate(ctx) 鍑芥暟鎴?default 鍑芥暟` 鎴?`鎻掍欢杩愯澶辫触锛?..`锛涘悓鏃朵富杩涚▼鐢?`console.error` 杈撳嚭 `[plugin:<id>]`銆?6. 琚敤鎴风鐢紙id 鍦?`plugins-state.json` 鐨?`disabled` 鍒楄〃閲岋級鎴栧浜庨敊璇姸鎬佺殑鎻掍欢涓嶇敓鏁堬細瀹冪殑鑳屾櫙棰勮銆佺姸鎬佹簮銆丳rovider 閮戒笉浼氭彁渚涚粰搴旂敤銆?
绾０鏄庡紡鎻掍欢娌℃湁 `main` 涔熸病鏈?`main.js` 鏄悎娉曠殑锛氬畠鍙彁渚?`plugin.json` 閲屽０鏄庣殑鏉＄洰銆?
---

## 3. plugin.json 瀹屾暣瀛楁

`plugin.json` 蹇呴』鏄?UTF-8 缂栫爜銆佽娉曞悎娉曠殑 JSON 瀵硅薄锛堜笉鑳芥湁娉ㄩ噴銆佸熬闅忛€楀彿锛夈€傛敮鎸佺殑瀛楁锛?
| 瀛楁 | 绫诲瀷 | 蹇呭～ | 璇存槑 |
| --- | --- | --- | --- |
| `id` | string | 寤鸿蹇呭～ | 鎻掍欢鍞竴 id銆傚彧鍏佽灏忓啓瀛楁瘝銆佹暟瀛楀拰杩炲瓧绗︼紝涓斾互瀛楁瘝鎴栨暟瀛楀紑澶达紝渚嬪 `aurora-sand`銆備笉绗﹀悎瑙勫垯鏃跺涓讳細鎸夋枃浠跺す鍚嶇敓鎴愪竴涓洖閫€ id锛屽彲鑳戒笉鏄綘棰勬湡鐨勫€笺€?|
| `name` | string | 寤鸿蹇呭～ | 鏄剧ず鍚嶇О锛涚己鐪佸洖閫€涓?id銆?|
| `version` | string | 寤鸿蹇呭～ | 璇箟鍖栫増鏈彿锛屽 `1.0.0`锛涚己鐪佸洖閫€涓?`0.0.0`锛屼粎鐢ㄤ簬灞曠ず涓庢帓鏌ャ€?|
| `description` | string | 鍚?| 涓€鍙ヨ瘽鎻忚堪锛屾樉绀哄湪鎻掍欢鍒楄〃銆?|
| `author` | string | 鍚?| 浣滆€呮垨缁勭粐鍚嶃€?|
| `homepage` | string | 鍚?| 椤圭洰涓婚〉鎴栦粨搴?URL銆?|
| `main` | string | 鍚?| 鐩稿鎻掍欢鐩綍鐨勫叆鍙ｆ枃浠讹紝濡?`"main.js"`銆傜渷鐣ユ椂锛氬鏋滄彃浠剁洰褰曚笅瀛樺湪 `main.js` 鍒欒嚜鍔ㄤ娇鐢ㄥ畠锛涙病鏈?`main.js` 鏃舵槸绾０鏄庡紡鎻掍欢銆?|
| `cardBackgrounds` | PluginCardBackground[] | 鍚?| 澹版槑寮忓崱鐗囪儗鏅璁惧垪琛紙瀛楁瑙?5.1 鑺傦級銆?|
| `statusSources` | PluginStatusSource[] | 鍚?| 澹版槑寮忕姸鎬佹簮鍒楄〃锛堝瓧娈佃 6.1 鑺傦級銆?|

**瑙勮寖鍖栫粏鑺傦細**

- `id` 蹇呴』鍖归厤 `^[a-z0-9][a-z0-9-]*$`銆備负绌烘垨闈炴硶鏃讹紝瀹夸富鐢ㄣ€屾枃浠跺す鍚嶈浆灏忓啓銆侀潪 `[a-z0-9-]` 瀛楃鏇挎崲涓?`-`銆佸幓鎺夐灏?`-`锛屼粛涓虹┖鍒欑敤 `plugin`銆嶄綔涓哄洖閫€銆傚己鐑堝缓璁樉寮忓啓鍚堟硶 id锛屽苟璁?id 涓庢枃浠跺す鍚嶄竴鑷达紙瀵煎叆鏂囦欢澶规椂瀹夎鍚庣殑鐩綍鍚嶅氨鏄墍閫夋枃浠跺す鍚嶏紝浣?id 浠ユ竻鍗曚负鍑嗭級銆?- `name` 鍘荤┖鐧藉悗涓虹┖鍒欑敤 id锛沗version` 涓虹┖鍒欑敤 `0.0.0`銆?- `description` / `author` / `homepage` / `main` 鍙帴鍙楀瓧绗︿覆锛屽叾浠栫被鍨嬫寜缂虹渷澶勭悊銆?- **鏈瘑鍒殑瀛楁浼氳蹇界暐涓斾笉浼氫繚瀛?*锛屼笉瑕佷緷璧栬嚜瀹氫箟瀛楁锛堜緥濡?`minAppVersion` 涔嬬被鐨勫瓧娈电洰鍓嶆棤鏁堬級銆?- `main` 鎸囧悜涓嶅瓨鍦ㄧ殑鏂囦欢鏃讹紝鎻掍欢浼氭姤閿?`鍏ュ彛鏂囦欢涓嶅瓨鍦細<main>` 骞剁鐢ㄣ€?- 澹版槑寮忓垪琛ㄥ師鏍蜂繚鐣欙紝瀹夸富涓嶄細缁欏畠浠殑 id 鍔犲墠缂€锛屼篃涓嶄細鏇夸綘淇瀛楁锛岃鎸夌被鍨嬪啓瀹屾暣銆佸啓姝ｇ‘銆?
瀹屾暣绀轰緥锛堟竻鍗?+ 澹版槑寮忚儗鏅級锛?
~~~json
{
  "id": "my-paper-pack",
  "name": "绾告劅鑳屾櫙鍖?,
  "version": "1.0.0",
  "description": "鍑犲紶閫傚悎鎼厤娴呰壊鐣岄潰鐨勭焊鎰熷崱鐗囪儗鏅?,
  "author": "Your Name",
  "homepage": "https://github.com/your-name/tokenlens-my-paper-pack",
  "cardBackgrounds": [
    {
      "id": "plugin:my-paper-pack:paper",
      "name": "绫崇櫧绾告劅",
      "description": "娓╂殩鐨勭背鐧借壊绾壊鑳屾櫙",
      "config": { "kind": "solid", "from": "#F4F1EA", "text": "auto" }
    }
  ]
}
~~~

杩欎釜渚嬪瓙娌℃湁 `main` 瀛楁锛屾枃浠跺す閲屼篃涓嶉渶瑕?`main.js`銆傚鏋滈渶瑕佸湪杩愯鏃舵敞鍐岋紝鍐嶆坊鍔?`"main": "main.js"` 骞舵斁涓€涓?`main.js`銆?
---

## 4. main.js 涓?activate(ctx)

`main.js` 鏄?ESM 妯″潡銆傚涓绘敮鎸佷互涓嬪鍑哄舰寮忥紙鎸夋煡鎵鹃『搴忥級锛?
~~~js
// 鏂瑰紡 A锛氬懡鍚嶅鍑?activate锛堟渶甯歌锛?export function activate(ctx) {
  // 鍦ㄨ繖閲屾敞鍐?}

// 鏂瑰紡 B锛氶粯璁ゅ鍑轰竴涓嚱鏁?export default function activate(ctx) {
  // 鍦ㄨ繖閲屾敞鍐?}

// 鏂瑰紡 C锛氶粯璁ゅ鍑轰竴涓甫 activate 鏂规硶鐨勫璞?export default {
  activate(ctx) {
    // 鍦ㄨ繖閲屾敞鍐?  }
};
~~~

- `activate` 鍙互鏄?`async function`锛屽涓讳細 `await` 瀹冿紱寮傛娉ㄥ唽鍚屾牱浼氳鏀堕泦銆?- 涓夌褰㈠紡閮芥病鏈夋椂锛屾彃浠舵姤閿欙細`main.js 闇€瑕佸鍑?activate(ctx) 鍑芥暟鎴?default 鍑芥暟`銆?- `activate` 鎶涘嚭鐨勫紓甯镐細琚崟鑾凤細鎻掍欢鎶ラ敊 `鎻掍欢杩愯澶辫触锛?閿欒娑堟伅>` 骞剁鐢紝涓昏繘绋嬫棩蹇楄緭鍑?`[plugin:<id>]`銆?- 娉ㄥ唽鍙湪 `activate` 鎵ц鏈熼棿琚敹闆嗐€備笉瑕佸湪 `activate` 涔嬪悗鐢?`setTimeout` 绛夊紓姝ュ欢杩熸敞鍐岋紙渚嬪鍑犵鍚庡啀璋冪敤 `register*`锛夛紝閭ｆ椂鎻掍欢宸茬粡鏀堕泦瀹屾瘯锛屼笉浼氳閲囩敤銆?
### 4.1 ctx 瀵硅薄

| 鎴愬憳 | 绫诲瀷 | 璇存槑 |
| --- | --- | --- |
| `manifest` | PluginManifest | 瑙勮寖鍖栧悗鐨?`plugin.json` 鍐呭锛堝惈缂虹渷鍊煎～鍏咃級銆?|
| `pluginId` | string | 鎻掍欢鐨?id銆?|
| `registerCardBackground(preset)` | (PluginCardBackground) => void | 娉ㄥ唽涓€涓崱鐗囪儗鏅璁俱€傜己灏?`id` 鎴?`config` 浼氳蹇界暐锛沗id` 涓嶄互 `plugin:` 寮€澶存椂鑷姩鍙樻垚 `plugin:<pluginId>:<id>`锛屽凡缁忎互 `plugin:` 寮€澶寸殑鍒欏師鏍蜂繚鐣欍€?|
| `registerStatusSource(source)` | (PluginStatusSource) => void | 娉ㄥ唽涓€涓钩鍙扮姸鎬佹簮銆傜己灏?`id` 鎴?`url` 浼氳蹇界暐锛沗id` 涓嶄互 `plugin:` 寮€澶存椂鑷姩鍙樻垚 `plugin:<pluginId>:<id>`銆?|
| `registerProvider(contribution)` | (PluginProviderContribution) => void | 娉ㄥ唽涓€涓嚜瀹氫箟 Provider銆傜己灏?`definition.id` 浼氳蹇界暐锛汸rovider id **涓嶅姞鍓嶇紑**锛屽繀椤诲叏灞€鍞竴銆?|
| `log(...args)` | (...unknown[]) => void | 杈撳嚭甯?`[plugin:<id>]` 鍓嶇紑鐨勬棩蹇楋紙鍐欎富杩涚▼鏍囧噯杈撳嚭锛夈€?|

鏈€绠€鍗曠殑杩愯鏃舵彃浠讹細

~~~js
export function activate(ctx) {
  ctx.log("宸插姞杞?, ctx.manifest.name, ctx.manifest.version);
  ctx.registerCardBackground({
    id: "paper", // 瀹夸富浼氬彉鎴?plugin:<鎻掍欢id>:paper
    name: "绫崇櫧绾告劅",
    description: "娓╂殩鐨勭背鐧借壊绾壊鑳屾櫙",
    config: { kind: "solid", from: "#F4F1EA", text: "auto" },
  });
}
~~~

娉ㄦ剰锛?
- `ctx.log` 鍐欎富杩涚▼鏍囧噯杈撳嚭銆備粠缁堢鍚姩妗岄潰绔彲浠ョ湅鍒?`[plugin:<id>]` 鏃ュ織锛涙墦鍖呭悗鐨勫簲鐢ㄤ笉涓€瀹氭湁鍙鎺у埗鍙帮紝鎺掓煡璇蜂紭鍏堢湅璁剧疆椤电殑鎻掍欢閿欒淇℃伅銆?- 涓嶈鍦?`activate` 閲屽仛闀挎椂闂撮樆濉炴搷浣滐紙渚嬪鍚屾缃戠粶璇锋眰銆佸ぇ鏂囦欢璇诲彇锛夛紱闇€瑕佺殑缃戠粶璇锋眰鏀惧湪 Provider 鐨?`refresh` 鍥炶皟閲屻€?- 鎻掍欢涓敞鍐岀殑鍥炶皟锛圥rovider 鐨?`refresh`锛夊湪涔嬪悗鍒锋柊鏃惰璋冪敤锛屽涓讳細浼犲叆鏈鍒锋柊鐨勪笂涓嬫枃锛堣 7.2 鑺傦級銆?
---

## 5. 鎵╁睍鍗＄墖鑳屾櫙

### 5.1 娉ㄥ唽缁撴瀯

PluginCardBackground锛?
| 瀛楁 | 绫诲瀷 | 蹇呭～ | 璇存槑 |
| --- | --- | --- | --- |
| `id` | string | 鏄?| 棰勮 id銆傝繍琛屾椂娉ㄥ唽寤鸿鍙啓鐭?key锛堝 `sunset-sand`锛夛紝瀹夸富鑷姩鍙樻垚 `plugin:<鎻掍欢id>:sunset-sand`锛涗篃鍙互鍐欏畬鏁寸殑 `plugin:...`銆?|
| `name` | string | 鏄?| 閫夋嫨鍣ㄤ腑鏄剧ず鐨勫悕绉般€?|
| `description` | string | 鍚?| 绠€鐭鏄庛€?|
| `config` | CardBackgroundConfig | 鏄?| 鑳屾櫙閰嶇疆锛屽瓧娈佃涓嬭〃銆?|

### 5.2 CardBackgroundConfig 鍏ㄩ儴瀛楁

| 瀛楁 | 绫诲瀷 | 榛樿鍊硷紙瑙勮寖鍖栧悗锛?| 璇存槑 |
| --- | --- | --- | --- |
| `kind` | `"default"` / `"solid"` / `"gradient"` / `"animated"` / `"sand"` / `"image"` | `"default"` | 鑳屾櫙绫诲瀷锛涢潪娉曞€煎洖閫€涓?`default`銆?|
| `from` | 棰滆壊瀛楃涓?| 闈?`default` 鏃?`#E9E2CF`锛沗default` 鏃舵棤 | 涓昏壊/璧峰鑹诧紱闈炴硶棰滆壊蹇界暐銆?|
| `via` | 棰滆壊瀛楃涓?| 鏃狅紙娓叉煋鏃剁己鐪佺瓑浜?`from`锛?| 涓棿杩囨浮/楂樺厜鑹诧紝鐢ㄤ簬 `gradient` / `animated` / `sand`銆?|
| `to` | 棰滆壊瀛楃涓?| 闈?`default` 鏃?`#C7F24E`锛沗default` 鏃舵棤 | 缁撴潫鑹诧紱闈炴硶棰滆壊蹇界暐銆?|
| `colors` | string[] | 鏃?| 鏈€澶?6 涓鑹诧紝鍙繚鐣欏悎娉曠殑鍗佸叚杩涘埗棰滆壊銆傚瓨鍦ㄦ椂浣滀负娓愬彉涓昏壊搴忓垪锛堝綋鍓嶆覆鏌撳彇鍓?3 涓綔涓烘笎鍙樹富鑹诧級锛屼紭鍏堜簬 `from/via/to` 鍙栬壊锛岄€傚悎澶氳壊鍔ㄦ€佹笎鍙樺拰娴佹矙銆?|
| `angle` | number锛堝害锛?| `135` | 0鈥?60锛岃秴鍑鸿寖鍥翠細琚す鍒拌竟鐣岋紱娓愬彉鏂瑰悜銆?|
| `speed` | number锛堢锛?| `12` | 2鈥?0锛屼竴杞姩鎬佹晥鏋滐紙寰幆锛夌殑鏃堕暱锛岃秺灏忚秺蹇紱瀵?`animated` / `sand` 鏈夋剰涔夈€?|
| `grain` | number | `0.35` | 0鈥?锛屾矙绮掑己搴︼紱鍙 `sand` 鏈夋晥锛岃秺澶ч绮掓劅瓒婂己銆?|
| `imageUrl` | string | 鏃?| 浠?`image` 浣跨敤銆傚繀椤讳互 `http://`銆乣https://` 鎴?`data:image/` 寮€澶达紱鍏朵粬鍊硷紙鍖呮嫭 `file://`銆佺浉瀵硅矾寰勶級浼氳蹇界暐銆?|
| `opacity` | number | `1` | 0鈥?锛屾暣浣撲笉閫忔槑搴︼紙瀵瑰浘鐗囥€佹矙绮掓晥鏋滃挨涓烘槑鏄撅級銆傛敞鎰忥細璁句负 `0` 浼氳鍥為€€鎴?`1`锛屾兂寰堟贰璇风敤 `0.05` 浠ヤ笂鐨勫€笺€?|
| `text` | `"auto"` / `"light"` / `"dark"` | `"auto"` | 鍗＄墖鏂囧瓧鏄庢殫锛氳嚜鍔ㄣ€佸己鍒舵祬鑹叉枃瀛椼€佸己鍒舵繁鑹叉枃瀛楋紱闈炴硶鍊煎洖閫€ `auto`銆?|

**棰滆壊鍐欐硶锛?* 鍙帴鍙?`#RGB`銆乣#RRGGBB`銆乣#RRGGBBAA`锛堝ぇ灏忓啓鍧囧彲锛夈€備笉鏀寔 `rgb()`銆乣hsl()`銆侀鑹插悕鎴?CSS 娓愬彉瀛楃涓层€傝鍔″繀鐢?`#` 寮€澶寸殑鍗佸叚杩涘埗棰滆壊锛涗笉鍚堟硶鐨勯鑹蹭細琚拷鐣ュ苟鍥為€€鍒伴粯璁ゅ€笺€?
**榛樿鍊肩殑鍧戯細** `from` 榛樿 `#E9E2CF`銆乣to` 榛樿 `#C7F24E` 鍙闈?`default` 绫诲瀷鐢熸晥锛涘鏋滀綘閫変簡 `solid` 鍗村彧鍐?`to`锛屽崱鐗囦細鏄剧ず `from`锛堥粯璁ょ背鑹诧級鑰屼笉鏄?`to`銆傝鎬绘槸鏄惧紡鍐欐竻妤?`from` / `to`銆?
### 5.3 kind 璇箟

| kind | 鐣岄潰鍚嶇О | 鏁堟灉璇存槑 |
| --- | --- | --- |
| `default` | 榛樿 | 涓嶄娇鐢ㄨ嚜瀹氫箟鑳屾櫙锛屽崱鐗囪窡闅忓簲鐢ㄤ富棰?绾稿紶鑹层€傛鏃?`from/via/to` 浼氳瑙勮寖鍖栨竻闄わ紝鍏朵粬瀛楁涔熶笉鐢熸晥銆?|
| `solid` | 绾壊 | 鍗曚竴棰滆壊鑳屾櫙锛堝彇 `from`锛夈€傞€傚悎鍋氱焊鎰熴€佹瀬绠€鍗＄墖锛岄厤鑹叉椂娉ㄦ剰鏂囧瓧瀵规瘮搴︺€?|
| `gradient` | 鏅€氭笎鍙?| 涓ゅ埌涓夌棰滆壊鐨勯潤鎬佹煍鍜岃繃娓★紝鎸?`angle` 鏂瑰悜娓愬彉锛涚敤 `from/via/to` 鎴?`colors` 瀹氫箟棰滆壊銆?|
| `animated` | 鍔ㄦ€佹笎鍙?| 缂撴參娴佸姩鐨勫鑹叉笎鍙橈紙寤鸿鐢?`colors` 鎻愪緵 3 涓互涓婇鑹诧級锛宍speed` 鎺у埗涓€杞惊鐜殑绉掓暟锛宍8`鈥揱20` 绉掗€氬父姣旇緝鑸掔紦銆?|
| `sand` | 娴佹矙娓愬彉 | 甯﹂绮掓劅銆佺紦鎱㈡祦娣岀殑娌欎笜璐ㄦ劅锛沗from/via/to` 鎴?`colors` 瀹氫箟娌欎笜鑹插甫锛宍grain` 鎺у埗棰楃矑寮哄害锛宍speed` 鎺у埗娴佸姩閫熷害銆?|
| `image` | 鍥剧墖 | 浣跨敤 `imageUrl` 浣滀负鑳屾櫙鍥撅紝`opacity` 鎺у埗涓嶉€忔槑搴︺€傚缓璁娇鐢?HTTPS 鍥惧簥鎴栧皬灏哄 data URI锛涙祬鑹插浘鐗囧彲閰?`text:"dark"`锛屾繁鑹插浘鐗囬厤 `text:"light"`銆?|

**鍔ㄦ€佹笎鍙樹笌娴佹矙鐨勫厜鏁堬細**

- `animated` 鍜?`sand` 浼氳棰滆壊闅忔椂闂寸紦鎱㈡祦鍔紝骞朵骇鐢熸煍鍜岀殑鏄庢殫涓庨珮鍏夊彉鍖栥€俙via`锛堟垨 `colors` 涓棿鐨勯鑹诧級鍐冲畾涓鐨勯珮鍏夎壊璋冿細鎯宠鏃ヨ惤鎰熷彲浠ユ妸 `via` 璁句负鏆栨鎴栫矇鑹诧紱鎯宠鏋佸厜鎰熻涓洪潚缁裤€佽摑绱紝骞舵妸涓ょ鍘嬫殫锛屽厜甯﹀姣斾細鏇存槑鏄俱€?- 鎯虫洿銆屼寒銆嶏細鎻愰珮 `via` 鍜?`colors` 涓棿鑹茬殑楗卞拰搴︼紝閫夋嫨鍋忕櫧/娴呯殑楂樺厜鑹诧紱鎯虫洿娌夌ǔ锛氬澶?`speed`锛堟祦鍔ㄦ洿鎱級鎴栨妸棰滆壊鎺у埗鍦ㄥ悓鑹茬郴銆?- `grain` 鍙奖鍝?`sand`锛歚speed` 瓒婂皬娴佸姩瓒婂揩锛宍grain` 瓒婂ぇ棰楃矑瓒婃槑鏄俱€傞伩鍏嶆妸 `grain` 鍜屾枃瀛楀姣斿害閮芥媺婊★紱鐪嬩笉娓呮椂璋冩暣棰滆壊銆乣opacity` 鎴栫洿鎺ユ寚瀹?`text`銆?
### 5.4 鏂囧瓧鏄庢殫鑷姩鍒ゅ畾

- `text: "auto"`锛堥粯璁わ級鎸夎儗鏅寒搴﹁嚜鍔ㄥ喅瀹氭繁鑹叉垨娴呰壊鏂囧瓧锛歚solid` 鐪?`from` 鐨勪寒搴︼紱`gradient` / `animated` / `sand` 鍙栧弬涓庢笎鍙橀鑹茬殑骞冲潎浜害锛坄animated` 鑻ラ厤缃簡 `colors` 鍒欑敤 `colors`锛夛紱`default` 鍜?`image` 鍦ㄧ己灏戝彲鍒ゅ畾淇℃伅鏃堕粯璁ゆ繁鑹叉枃瀛椼€?- 涓€鑸粡楠岋細鑳屾櫙鏁翠綋鍋忔祬锛堝钩鍧囦寒搴︾害 150 浠ヤ笂锛夌敤娣辫壊鏂囧瓧锛屽亸娣辩敤娴呰壊鏂囧瓧銆備絾娓愬彉銆佹祦娌欏湪鍔ㄦ€佽繃绋嬩腑灞€閮ㄤ寒搴︿細鍙樺寲锛屽缓璁妸 `text` 鏄庣‘璁句负 `light` 鎴?`dark`锛屼繚璇佹瘡涓€甯ч兘娓呮櫚銆?- 鍗＄墖涓婄殑姝ｆ枃銆佹瑕佹枃瀛椼€佽竟妗嗗拰娆＄骇闈㈡澘棰滆壊浼氶殢鏄庢殫鑷姩鍒囨崲锛屾墍浠ヨ嚜瀹氫箟鑳屾櫙鏃惰淇濊瘉鏁翠綋瀵规瘮搴﹁冻澶熴€?
### 5.5 鍥涗釜鑳屾櫙绀轰緥

**锛?锛夌函鑹茬焊鎰燂紙solid锛?*

~~~json
{
  "id": "paper-warm",
  "name": "鏆栫背绾?,
  "description": "鍍忕背鐧界焊寮犱竴鏍风殑绾壊鑳屾櫙",
  "config": { "kind": "solid", "from": "#F4F1EA", "text": "auto" }
}
~~~

**锛?锛夋祦娌欐棩钀斤紙sand锛?*

~~~json
{
  "id": "sunset-sand",
  "name": "娴佹矙鏃ヨ惤",
  "description": "姗欑矇绱氦缁囩殑娴佹矙娓愬彉锛屽甫缁嗚吇棰楃矑",
  "config": {
    "kind": "sand",
    "from": "#E68A5C",
    "via": "#C2577A",
    "to": "#2E1A5C",
    "colors": ["#F2B880", "#E68A5C", "#C2577A", "#7A3E9D", "#2E1A5C"],
    "angle": 135,
    "speed": 14,
    "grain": 0.45,
    "opacity": 0.95,
    "text": "light"
  }
}
~~~

**锛?锛夋瀬鍏夊姩鎬佹笎鍙橈紙animated锛?*

~~~json
{
  "id": "aurora-flow",
  "name": "鏋佸厜娴?,
  "description": "娣辫摑澶滆壊涓祦鍔ㄧ殑闈掔豢涓庣传绮夊厜甯?,
  "config": {
    "kind": "animated",
    "from": "#071E3D",
    "via": "#2DE2E6",
    "to": "#3A0CA3",
    "colors": ["#071E3D", "#0B6E75", "#2DE2E6", "#7B2FF7", "#F72585"],
    "angle": 120,
    "speed": 16,
    "text": "light"
  }
}
~~~

**锛?锛夐潤鎬佹櫄闇炴笎鍙橈紙gradient锛?*

~~~json
{
  "id": "dusk-gradient",
  "name": "灞辨捣鏆壊",
  "description": "浠庢繁钃濊繃娓″埌鏆栫孩鐨勯潤鎬佹笎鍙?,
  "config": {
    "kind": "gradient",
    "from": "#2B2D42",
    "via": "#8D99AE",
    "to": "#EF233C",
    "angle": 160,
    "text": "light"
  }
}
~~~

鍥剧墖鑳屾櫙锛坕mage锛夋渶灏忓啓娉曪細

~~~json
{
  "id": "photo-bg",
  "name": "鐓х墖鑳屾櫙",
  "config": {
    "kind": "image",
    "imageUrl": "https://example.com/background.jpg",
    "opacity": 0.8,
    "text": "dark"
  }
}
~~~

锛堟妸 `imageUrl` 鎹㈡垚浣犺嚜宸辩殑 HTTPS 鍥剧墖鍦板潃锛涚ず渚嬪煙鍚嶄笉涓€瀹氬彲鐢ㄣ€傦級

### 5.6 鐢ㄦ埛濡備綍浣跨敤

瀹夎骞跺惎鐢ㄦ彃浠跺悗锛屽湪璁剧疆椤电殑鍗＄墖鑳屾櫙閫夋嫨鍖哄煙浼氬嚭鐜版彃浠堕璁撅紙濡傘€屾祦娌欐棩钀姐€嶃€屾瀬鍏夋祦銆嶏級锛岄€変腑骞跺簲鐢ㄥ嵆鍙€傚崱鐗囪儗鏅敮鎸佸叏灞€榛樿鑳屾櫙锛屼篃鏀寔涓哄崟涓湇鍔″晢鍗曠嫭鎸囧畾鑳屾櫙锛涙彃浠堕璁惧拰鍏朵粬鑳屾櫙棰勮涓€鏍峰弬涓庨€夋嫨銆?
---

## 6. 鎵╁睍骞冲彴鐘舵€佹簮

### 6.1 缁撴瀯

PluginStatusSource 瀛楁锛?
| 瀛楁 | 绫诲瀷 | 蹇呭～ | 璇存槑 |
| --- | --- | --- | --- |
| `id` | string | 鏄?| 鐘舵€佹簮 id銆傝繍琛屾椂娉ㄥ唽鏃惰嫢涓嶄互 `plugin:` 寮€澶达紝瀹夸富鑷姩鍙樻垚 `plugin:<鎻掍欢id>:<id>`锛涘０鏄庡紡娓呭崟闇€鑷繁鍐欏畬鏁?id銆?|
| `name` | string | 鏄?| 鏈嶅姟鐘舵€佹潯鐩樉绀虹殑鍚嶇О銆?|
| `url` | string | 鏄?| 鐘舵€?JSON 鎺ュ彛鍦板潃锛堝涓诲彂 GET 璇锋眰锛岄渶瑕佽繑鍥?JSON锛夈€?*涓嶈濉?HTML 鐘舵€侀〉鍦板潃**锛屽惁鍒欎細寰楀埌銆岀姸鎬佹帴鍙ｈ繑鍥為潪 JSON銆嶃€?|
| `kind` | `"statuspage"` / `"flashduty"` / `"custom"` | 鏄?| 瑙ｆ瀽绾﹀畾锛岃涓嬫枃銆?|
| `providerId` | string | 鍚?| 缁戝畾鍒颁竴涓湇鍔″晢/Provider 鐨?id锛屼緥濡?`deepseek`銆乣openai-api`銆乣anthropic-api`銆乣minimax`銆乣qwen`銆乣zhipu`銆乣siliconflow`銆乣openrouter`锛屾垨浣犺嚜宸?Provider 鐨?id銆傜粦瀹氬悗鐘舵€佹潯鐩笌瀵瑰簲鏈嶅姟鍟嗗叧鑱旀樉绀猴紱涓嶇粦瀹氬垯浣滀负鐙珛鐘舵€佹簮灞曠ず銆?|
| `description` | string | 鍚?| 璇存槑鏂囧瓧銆?|

瀹夸富璐熻矗鎶撳彇鍜岃В鏋愶紝鎻掍欢**涓嶉渶瑕?*鑷繁璇锋眰鐘舵€佹帴鍙ｏ細

- 鎶撳彇鏂瑰紡锛歚GET source.url`锛岃姹傚ご `Accept: application/json`锛岃秴鏃?8 绉掋€?- 闈?2xx锛氱瓑绾?`unknown`锛屾弿杩般€岀姸鎬佹帴鍙ｈ繑鍥?HTTP <鐘舵€佺爜>銆嶃€?- 杩斿洖鍐呭涓嶆槸 JSON锛氱瓑绾?`unknown`锛屾弿杩般€岀姸鎬佹帴鍙ｈ繑鍥為潪 JSON銆嶃€?- 缃戠粶閿欒/瓒呮椂锛氱瓑绾?`unknown`锛屾弿杩般€屾殏鏃舵棤娉曡幏鍙栫姸鎬併€嶃€?- 鎻掍欢鐘舵€佹簮杩藉姞鍦ㄥ唴缃姸鎬佹簮涔嬪悗銆傝繍琛屾椂娉ㄥ唽鐨?id 浼氳嚜鍔ㄥ甫 `plugin:<鎻掍欢id>:` 鍓嶇紑锛屼笉浼氳鐩栧唴缃」銆?
鐘舵€佺瓑绾э紙ServiceStatusLevel锛夊綊涓€鍖栦负浜旂锛歚operational`锛堟甯革級銆乣degraded`锛堥儴鍒嗛檷绾э級銆乣outage`锛堟湇鍔′腑鏂級銆乣maintenance`锛堢淮鎶や腑锛夈€乣unknown`锛堟湭鐭ワ級銆傝В鏋愭椂瀛楃涓蹭細鎸変笅琛ㄦ槧灏勶紙蹇界暐澶у皬鍐欙級锛?
| 褰掍竴鍖栫粨鏋?| 鍙瘑鍒殑杈撳叆鍊?|
| --- | --- |
| `operational` | operational, none, ok, up, normal, resolved |
| `degraded` | degraded, minor, partial, performance, warning |
| `outage` | outage, major, critical, down, major_outage, error |
| `maintenance` | maintenance, under_maintenance, scheduled |
| `unknown` | 鍏朵粬鍊?缂哄け |

### 6.2 statuspage 绾﹀畾

閫傜敤浜?Atlassian Statuspage 鏍囧噯鎺ュ彛锛孶RL 閫氬父褰㈠ `https://status.example.com/api/v2/status.json`锛?
~~~json
{
  "page": { "name": "Example", "updated_at": "2026-01-01T00:00:00Z" },
  "status": { "indicator": "none", "description": "All Systems Operational" }
}
~~~

瑙ｆ瀽绾﹀畾锛?
- **绛夌骇**锛氳鍙?`status.indicator`銆俙"none"` 鈫?operational锛宍"minor"` 绛?鈫?degraded锛宍"major"` / `"critical"` 鈫?outage锛宍"maintenance"` 鈫?maintenance锛屽叾浠栨寜涓婅〃褰掍竴鍖栥€?- **鎻忚堪**锛氫紭鍏?`status.description`锛屽叾娆?`page.name`锛涢兘娌℃湁鏃讹紝`indicator` 涓?`"none"` 鐢?`"All Systems Operational"`锛屽惁鍒欑敤 `"鐘舵€佸凡鏇存柊"`銆?- **浜嬩欢锛坕ncident锛?*锛氱瓑绾ч潪 operational 鏃讹紝鎻忚堪鏂囧瓧鍚屾椂浣滀负浜嬩欢灞曠ず锛沷perational 鏃舵病鏈変簨浠躲€?- **鏇存柊鏃堕棿**锛歚page.updated_at`锛屾病鏈夊垯鐢ㄦ湰娆℃姄鍙栨椂闂淬€?
鐪熷疄鍙敤鐨勭ず渚嬶細Cerebras 鐨?`https://status.cerebras.ai/api/v2/status.json`锛坄examples/plugins/community-status` 浣跨敤锛夈€備笉鍚岀珯鐐硅矾寰勫彲鑳戒笉鍚岋紱鏈害瀹氬彧瑙ｆ瀽 `status.json` 杩欑缁撴瀯銆傞儴鍒嗙珯鐐规彁渚?`/api/v2/summary.json`锛屽鏋滃叾涓寘鍚浉鍚岀殑 `status.indicator` 鍜?`status.description` 瀛楁锛屼篃鍙互浣跨敤銆?
### 6.3 flashduty 绾﹀畾

閫傜敤浜?FlashDuty 鎴栫被浼兼牸寮忕殑鐘舵€佹帴鍙ｏ紝杩斿洖缁撴瀯閫氬父鏄?`data.page` 鍖呰９锛屼緥濡傦細

~~~json
{
  "data": {
    "page": {
      "name": "Example",
      "updated_at": "2026-01-01T00:00:00Z",
      "active_changes": [
        { "title": "API 寤惰繜鍗囬珮", "impact": "minor" }
      ],
      "components": [
        { "name": "API", "status": "operational" }
      ]
    }
  }
}
~~~

瑙ｆ瀽绾﹀畾锛堟瘮杈冨鏉撅級锛?
- **瀹氫綅鏁版嵁**锛氫緷娆″皾璇?`json.data.page`銆乣json.page`銆乣json.data`锛屾渶鍚庣洿鎺ョ敤 `json` 鏈韩浣滀负 `page`銆?- **娲诲姩浜嬩欢**锛氬彇 `page.active_changes`锛堟暟缁勶級锛屾病鏈夊垯鍙?`page.incidents`銆?*缁勪欢**锛氬彇 `page.components`銆?- **绛夌骇**锛?  - 鏈夋椿鍔ㄤ簨浠舵椂锛屽熀纭€绛夌骇涓?`degraded`锛涚劧鍚庢寜椤哄簭妫€鏌ユ瘡涓簨浠剁殑 `impact` / `severity` / `status`锛堝彇绗竴涓彲鐢ㄧ殑瀛楁锛夛紝濡傛灉褰掍竴鍖栫粨鏋滄槸 `outage` 鎴?`maintenance`锛屽氨鎶婄瓑绾ц涓哄畠骞跺仠姝㈡鏌ャ€備篃灏辨槸鍩虹鏄?degraded锛岀涓€涓璇嗗埆涓轰腑鏂垨缁存姢鐨勪簨浠朵細瑕嗙洊瀹冿紱鍚﹀垯淇濇寔 degraded銆?  - 娌℃湁娲诲姩浜嬩欢浣嗘湁寮傚父缁勪欢锛堢粍浠剁殑 `status` 鎴?`state` 褰掍竴鍖栦负 degraded/outage/maintenance锛夋椂锛氫换涓€缁勪欢鏄?`outage` 鍒欐暣浣?`outage`锛屽惁鍒?`degraded`銆?  - 閮芥病鏈夋椂 `operational`銆?- **浜嬩欢鏂囧瓧**锛氭湁娲诲姩浜嬩欢鏃跺彇绗竴涓簨浠剁殑 `title` / `name` / `summary` / `description`锛岄兘娌℃湁鍒欍€屾湁杩涜涓殑浜嬩欢銆嶏紱鍙湁寮傚父缁勪欢鏃跺彇绗竴涓紓甯哥粍浠剁殑 `name` / `title`銆?- **鎻忚堪**锛歰perational 鏃朵负銆屽叏閮ㄧ郴缁熻繍琛屾甯搞€嶏紱鍚﹀垯浼樺厛鐢ㄤ笂闈㈢殑銆屼簨浠舵枃瀛椼€嶏紝娌℃湁鏃舵寜绛夌骇鐢ㄣ€屾湇鍔′腑鏂€嶃€岀淮鎶や腑銆嶃€岄儴鍒嗘湇鍔￠檷绾с€嶃€?- **鏇存柊鏃堕棿**锛歚page.updated_at` 鎴?`page.updatedAt`锛屾病鏈夊垯鐢ㄦ湰娆℃姄鍙栨椂闂淬€?
鐪熷疄鍙敤鐨勭ず渚嬶細DeepSeek 鐘舵€侀〉 `https://status.deepseek.com/api/status-page/6410630422455/summary/active`锛堣繑鍥?`data.page` 缁撴瀯锛涘唴缃姸鎬佹簮閲屽凡缁忔湁涓€涓?DeepSeek 鐨?flashduty 鏉＄洰锛岀ず渚嬫彃浠剁敤鑷繁鐨?id 鍐嶆敞鍐屼竴涓敤浜庢紨绀猴紝涓嶄細瑕嗙洊鍐呯疆椤癸級銆?
### 6.4 custom 绾﹀畾

閫傚悎鑷繁鎼缓鐨勫皬鎺ュ彛锛岃繑鍥炰竴涓畝鍗曠殑 JSON 瀵硅薄锛?
~~~json
{
  "level": "degraded",
  "description": "鍥剧墖鐢熸垚浠诲姟鎺掗槦杈冧箙",
  "incident": "闃熷垪寤惰繜",
  "updated_at": "2026-01-01T00:00:00Z"
}
~~~

瑙ｆ瀽绾﹀畾锛?
- **绛夌骇**锛氫緷娆¤鍙?`level`銆乣status`銆乣indicator`锛屾寜 6.1 鑺傜殑琛ㄥ綊涓€鍖栵紱閮芥病鏈夊垯涓?`unknown`銆傛敞鎰忚繖閲?`status` 鏄瓧绗︿覆锛涘鏋滆繑鍥炵殑鏄祵濂楃殑 `status.description` 鍙敤浜庢弿杩帮紝涓嶅弬涓庣瓑绾у垽瀹氥€?- **鎻忚堪**锛氫緷娆¤鍙?`description`銆乣message`銆乣status.description`锛涢兘娌℃湁鏃剁敤绛夌骇鐨勪腑鏂囨爣绛撅紙姝ｅ父 / 閮ㄥ垎闄嶇骇 / 鏈嶅姟涓柇 / 缁存姢涓?/ 鏈煡锛夈€?- **浜嬩欢**锛氱瓑绾т负 operational 鏃舵病鏈変簨浠讹紱鍚﹀垯鍙?`incident` 鎴?`title`锛岄兘娌℃湁鍒欑敤鎻忚堪鏂囧瓧銆?- **鏇存柊鏃堕棿**锛歚updatedAt` 鎴?`updated_at`锛屾病鏈夊垯鐢ㄦ湰娆℃姄鍙栨椂闂淬€?
### 6.5 providerId 缁戝畾涓庡懡鍚嶇┖闂?
- `providerId` 鐢ㄦ潵鎶婄姸鎬佹簮缁戝畾鍒版煇涓湇鍔″晢銆傚唴缃湇鍔″晢 id 鍖呮嫭 `deepseek`銆乣openai-api`銆乣anthropic-api`銆乣copilot`銆乣moonshot`銆乣minimax`銆乣qwen`銆乣zhipu`銆乣siliconflow`銆乣openrouter` 绛夛紙瀹屾暣鍒楄〃瑙侀檮褰曪級锛涗篃鍙互缁戝畾浣犺嚜宸?Provider 鐨?id锛堜笉鍔?`plugin:` 鍓嶇紑锛夈€?- 涓嶇粦瀹?`providerId` 鐨勭姸鎬佹簮浠嶄細浣滀负鐙珛鏉＄洰灞曠ず锛屽彧鏄笉浼氬叧鑱斿埌鍏蜂綋鏈嶅姟鍟嗐€?- 鍐呯疆鐘舵€佹簮 id锛堜笉鍙鐢?瑕嗙洊锛夛細`deepseek`銆乣openai`銆乣anthropic`銆乣github`銆乣moonshot`銆乣minimax`銆乣cohere`銆乣qwen`銆乣zhipu`銆乣siliconflow`銆乣openrouter`銆傝繍琛屾椂娉ㄥ唽鏃跺涓讳細鑷姩缁欎綘鐨?id 鍔?`plugin:<鎻掍欢id>:` 鍓嶇紑锛屾墍浠ユ甯镐笉浼氬啿绐侊紱**涓嶈鍦ㄥ０鏄庡紡娓呭崟閲岀洿鎺ュ啓杩欎簺鍐呯疆 id**銆?
---

## 7. 鎵╁睍鑷畾涔?AI 鏈嶅姟鍟?
鑷畾涔?Provider 鏄渶寮哄ぇ鐨勪竴绫绘墿灞曪細娉ㄥ唽涓€涓畬鏁存湇鍔″晢瀹氫箟锛屽苟鎻愪緵涓€涓?`refresh` 鍥炶皟锛屾妸銆屽浣曟嬁鍒颁綑棰?閰嶉/鐢ㄩ噺銆嶇敤浠ｇ爜瀹炵幇銆傛闈㈢浼氱敤浣犵殑瀹氫箟娓叉煋鏈嶅姟鍟嗗崱鐗囥€佹坊鍔犺繛鎺ユ椂濉啓瀵嗛挜鍜岄檮鍔犲瓧娈碉紝骞跺湪鍒锋柊鏃惰皟鐢?`refresh`銆?
### 7.1 ProviderDefinition 瀹屾暣瀛楁

ProviderDefinition 鐨勫瓧娈碉紙**鍔犵矖**涓哄繀濉級锛?
| 瀛楁 | 绫诲瀷 | 璇存槑 |
| --- | --- | --- |
| `id` | string | **蹇呭～**銆傛湇鍔″晢鍞竴 id銆?*涓嶅姞鎻掍欢鍓嶇紑**锛屽繀椤诲叏灞€鍞竴锛屽苟閬垮厤浣跨敤鍐呯疆 id锛堣闄勫綍锛夛紝鍚﹀垯浼氳鐩栧凡鏈夊畾涔夈€傚缓璁敤甯﹀墠缂€鐨勫皬鍐?kebab-case锛屽 `example-echo`銆?|
| `name` | string | **蹇呭～**銆傛樉绀哄悕绉帮紙涓枃锛夈€?|
| `nameEn` | string | **蹇呭～**銆傝嫳鏂囧悕绉般€?|
| `tagline` | string | **蹇呭～**銆備竴鍙ヨ瘽绠€浠嬶紝鏄剧ず鍦ㄦ湇鍔″晢閫夋嫨鍒楄〃銆?|
| `color` | string | **蹇呭～**銆傚搧鐗屼富鑹诧紙鍗佸叚杩涘埗锛屽 `#0F766E`锛夛紝鐢ㄤ簬鍥炬爣/鍗＄墖寮鸿皟鑹层€?|
| `bg` | string | **蹇呭～**銆傛祬鑹茶儗鏅壊锛堝崄鍏繘鍒讹級銆?|
| `icon` | string | **蹇呭～**銆傚浘鏍囨爣璇嗐€傚涓绘寜鍐呯疆鍥炬爣琛ㄥ尮閰嶏紝鏈煡鏍囪瘑浼氱敤榛樿鍥炬爣鍏滃簳锛涜嚜瀹氫箟 Provider 涓嶉渶瑕佹彁渚涘浘鏍囪祫婧愩€?|
| `website` | string | **蹇呭～**銆傚畼缃?URL銆?|
| `methods` | ("apikey" \| "oauth" \| "local" \| "manual" \| "cookie")[] | **蹇呭～**銆傛敮鎸佺殑璁よ瘉/娣诲姞鏂瑰紡銆俙apikey` = 濉啓 API Key锛沗manual` = 鎵嬪姩璁板綍璁㈤槄锛堜笉鑷姩鏌ヨ锛夛紱`oauth` / `local` / `cookie` 涓昏鏈嶅姟鍐呯疆鏈嶅姟鍟嗭紝鎻掍欢 Provider 寤鸿鍙敤 `apikey`锛堝拰鍙€?`manual`锛夈€?|
| `tags` | string[] | **蹇呭～**銆傛爣绛撅紝鐢ㄤ簬鎼滅储/绛涢€?灞曠ず銆傚父鐢ㄦ爣绛撅細`鍥藉唴`銆乣娴峰`銆乣API`銆乣缂栫▼濂楅`銆乣璁㈤槄`銆乣鑱氬悎`锛涘彲浠ュ姞鑷畾涔夋爣绛俱€?|
| `supports` | ("balance" \| "quota" \| "spend" \| "tokens")[] | **蹇呭～**銆傚０鏄庤 Provider 鑳芥彁渚涘摢绫绘暟鎹細浣欓銆侀厤棰濄€佹秷璐广€乀oken 鐢ㄩ噺銆傝鎸夌収 `refresh` 瀹為檯杩斿洖鐨勫唴瀹瑰瀹炲～鍐欙紝鐣岄潰鎹鏄剧ず鐩稿簲鍖哄煙銆?|
| `consoleUrl` | string | 鍙€夈€傛帶鍒跺彴 URL銆?|
| `docsUrl` | string | 鍙€夈€傛枃妗?URL銆?|
| `fields` | ProviderField[] | 鍙€夈€傛坊鍔?缂栬緫杩炴帴鏃舵樉绀虹殑闄勫姞瀛楁锛堥潪瀵嗛挜锛夈€傚瓧娈电殑 `defaultValue` 浼氬湪鍒涘缓杩炴帴鏃跺啓鍏?`meta[field.key]`锛屽苟鍦?`refresh` 鐨?`meta` 鍙傛暟閲屾敹鍒般€?|
| `secretLabel` | string | 鍙€夈€傚瘑閽ヨ緭鍏ユ鏍囩锛屽 `"Example API Key"`銆?|
| `secretHelp` | string | 鍙€夈€傚瘑閽ヨ緭鍏ユ涓嬫柟鐨勫府鍔╂枃瀛椼€?|
| `plans` | PlanDefinition[] | 鍙€夈€傚椁愬畾涔夊垪琛紝姣忛」 `{ id, name, price?, currency?, cycle?, tagline? }`銆?|
| `envVars` | string[] | 鍙€夈€傚父瑙佺幆澧冨彉閲忓悕锛屼粎浣滃睍绀?鎻愮ず锛涙闈㈢鐨勭幆澧冨彉閲忚嚜鍔ㄥ彂鐜扮洰鍓嶉潰鍚戝唴缃?Provider锛屾彃浠?Provider 涓嶈渚濊禆瀹冭嚜鍔ㄧ敓鏁堬紝闇€瑕佹椂璇峰湪 `refresh` 閲岃嚜琛岃鍙栥€?|
| `badge` | string | 鍙€夈€傚悕绉版梺鐨勫皬寰芥爣锛屽 `"绀轰緥"`銆?|
| `notes` | string | 鍙€夈€傚娉ㄦ枃鏈€?|
| `regionDefault` | string | 鍙€夈€傚尯鍩熼粯璁ゅ€兼枃妗堛€?|
| `region` | `"cn"` / `"global"` / `"both"` | 鍙€夈€傚尯鍩熷綊灞烇紱鏈～鏃舵敞鍐岄粯璁や负 `"both"`銆?|
| `priority` | number | 鍙€夈€傚垪琛ㄦ帓搴忔潈閲嶏紝瓒婂ぇ瓒婇潬鍓嶏紱鏈～鏃舵敞鍐岄粯璁や负 `45`銆?|
| `popular` | boolean | 鍙€夈€傛槸鍚︽爣璁颁负鐑棬锛涙湭濉椂榛樿涓?`false`銆?|
| `autoHint` | string | 鍙€夈€傝嚜鍔ㄥ彂鐜版彁绀烘枃瀛楋紱鎻掍欢 Provider 涓嶅弬涓庡唴缃殑鐜鍙橀噺鑷姩鍙戠幇锛屽彲涓嶅～銆?|
| `webLogin` | `{ url, title?, domains[], note? }` | 鍙€夈€傚唴缃祻瑙堝櫒鐧诲綍绐楀彛閰嶇疆銆傜敱浜庣櫥褰曞悗鐨?Cookie 鎻愬彇涓庝繚瀛樻寜鍐呯疆 Provider 鐨勭壒娈婇€昏緫澶勭悊锛?*鎻掍欢 Provider 涓嶅缓璁緷璧?`webLogin`**锛岃浣跨敤 `apikey` 鎴?`manual`銆?|

ProviderField 瀛楁锛?
| 瀛楁 | 绫诲瀷 | 璇存槑 |
| --- | --- | --- |
| `key` | string | **蹇呭～**銆傚瓧娈甸敭鍚嶏紝浼氫綔涓?`meta` 鐨?key銆?|
| `label` | string | **蹇呭～**銆傜晫闈㈡爣绛俱€?|
| `placeholder` | string | 杈撳叆妗嗗崰浣嶆枃瀛椼€?|
| `help` | string | 甯姪璇存槑銆?|
| `required` | boolean | 鏄惁蹇呭～銆?|
| `secret` | boolean | 鏄惁涓烘晱鎰熷瓧娈点€?|
| `type` | `"text"` / `"select"` | 鎺т欢绫诲瀷锛岄粯璁ゆ枃鏈緭鍏ャ€?|
| `options` | `{ value: string; label: string }[]` | `select` 绫诲瀷鏃剁殑鍊欓€夐」銆?|
| `defaultValue` | string | 鍒涘缓杩炴帴鏃跺啓鍏?`meta` 鐨勯粯璁ゅ€笺€?|

PlanDefinition锛歚{ id, name, price?, currency?, cycle?, tagline? }`锛坄id` 鍜?`name` 蹇呭～锛夈€?
**娉ㄥ唽 Provider 鐨?id 瑙勫垯鎻愰啋**锛歚definition.id` 涓嶄細鍔犳彃浠跺墠缂€锛岃€屼笖娉ㄥ唽鍚屽悕 id 浼氳鐩栧師鏈夊畾涔夛紙鍖呮嫭鍐呯疆鏈嶅姟鍟嗭級銆傝浣跨敤鐙壒 id锛屼緥濡?`example-echo`銆乣myorg-myprovider`锛涚粷涓嶈鐢?`deepseek`銆乣custom` 绛夊唴缃?id銆?
### 7.2 registerProvider 涓?refresh 鍏ュ弬

`ctx.registerProvider({ definition, refresh })`锛屽叾涓?`definition` 鏄笂闈㈢殑 ProviderDefinition锛宍refresh` 鏄彲閫夊嚱鏁帮紙寮虹儓寤鸿鎻愪緵锛屽惁鍒欏埛鏂版椂浼氶€€鍥炲唴缃埛鏂伴€昏緫锛岃嚜瀹氫箟 Provider 閫氬父浼氬け璐ワ級銆?
`refresh` 鐨勭鍚嶏細

~~~ts
refresh(input: {
  secret?: string;
  meta: Record<string, string>;
  fetchImpl?: typeof fetch;
  now: Date;
  connection: ConnectionRecord;
}): Promise<UsageSnapshot>
~~~

| 鍏ュ弬瀛楁 | 璇存槑 |
| --- | --- |
| `secret` | 鐢ㄦ埛鍦ㄨ繛鎺ラ噷濉啓鐨勫瘑閽ワ紙宸?trim锛涙湭濉啓鏃朵负 `undefined`锛夈€傚師鏍蜂氦缁欎綘锛岃鍙彂閫佺粰浣犺嚜宸辨湇鍔″晢鐨勫畼鏂规帴鍙ｏ紝涓嶈璁板綍鎴栧浼犮€?|
| `meta` | 杩炴帴涓婄殑闄勫姞瀛楁瀵硅薄锛屽寘鍚?`fields` 鐨?`defaultValue` 浠ュ強鐢ㄦ埛濉啓鐨勫€笺€?|
| `fetchImpl` | 瀹夸富鎻愪緵鐨?`fetch` 瀹炵幇锛岃浼樺厛浣跨敤瀹冿紙`const f = input.fetchImpl ?? fetch`锛夈€?|
| `now` | 鏈鍒锋柊鐨勫涓绘椂闂达紝璇风敤瀹冪敓鎴?`fetchedAt`銆?|
| `connection` | 瀹屾暣鐨勮繛鎺ヨ褰曪紙鍖呭惈 id銆乸roviderId銆乴abel銆乤uthMode銆乻napshot 绛夛級锛屽彧璇讳娇鐢紝涓嶈淇敼銆?|

**鍒锋柊琛屼负锛?*

- 鍒锋柊鏃讹紝濡傛灉杩炴帴鐨?`providerId` 鎵惧埌浣犳敞鍐岀殑 `refresh`锛屽涓讳細璋冪敤瀹冿紙鍗充娇璁よ瘉鏂瑰紡鏄?`manual` 涔熶細璋冪敤浣犵殑 `refresh`锛岃嫢鎻愪緵浜嗙殑璇濓級銆傝繑鍥炵殑蹇収鏇挎崲鏃у揩鐓э紝骞惰褰曞悓姝ユ椂闂淬€佹竻闄よ杩炴帴鐨?`lastError`銆?- `refresh` 鎶涘嚭鐨?`Error`锛屾秷鎭細淇濆瓨鍒拌杩炴帴鐨?`lastError`锛岀晫闈笂鏄剧ず涓哄埛鏂板け璐ワ紱鏃у揩鐓т繚鐣欍€傝鎶涘嚭鍖呭惈鍙涓枃淇℃伅鐨?`Error`锛堜緥濡傘€孉PI Key 鏃犳晥鎴栧凡杩囨湡銆嶃€屾帴鍙ｈ繑鍥?HTTP 429銆嶏級銆?- 娉ㄦ剰锛氫笉瑕佷緷璧栧唴缃殑 `ProviderError` 绫伙紙瀹冩病鏈夊鍑虹粰鎻掍欢杩愯鏃讹級锛涚洿鎺?`throw new Error(...)` 鍗冲彲銆?- 鎵归噺鍒锋柊鍜屽杩炴帴鍒锋柊浼氬悇鑷皟鐢?`refresh`锛涜璁╂瘡娆¤皟鐢ㄧ嫭绔嬨€佹棤鍏变韩鍙彉鐘舵€併€佽缃秴鏃讹紝涓嶈渚濊禆璋冪敤椤哄簭銆?
### 7.3 UsageSnapshot 瀹屾暣瀛楁

`refresh` 蹇呴』杩斿洖绗﹀悎 `UsageSnapshot` 鐨勫璞★細

| 瀛楁 | 绫诲瀷 | 蹇呭～ | 璇存槑 |
| --- | --- | --- | --- |
| `fetchedAt` | string锛圛SO 鏃堕棿锛?| 鏄?| 鏈鏁版嵁鑾峰彇鏃堕棿锛屽缓璁?`now.toISOString()`銆?|
| `status` | `"ok"` / `"partial"` | 鏄?| 鏁版嵁瀹屾暣鐢?`ok`锛涘彧鎷垮埌閮ㄥ垎鏁版嵁鐢?`partial`锛堢晫闈細浣滈儴鍒嗘暟鎹彁绀猴級銆?|
| `sourceLabel` | string | 鏄?| 鏁版嵁鏉ユ簮璇存槑锛屽 `"瀹樻柟 API"`銆乣"鎺у埗鍙?`銆乣"浼扮畻"`銆?|
| `confidence` | `"live"` / `"estimated"` / `"manual"` | 鏄?| 鏁版嵁鍙俊搴︼細瀹炴椂鎺ュ彛鍙?`live`锛屾牴鎹敤閲忎及绠楀彇 `estimated`锛屾墜鍔ㄨ褰曞彇 `manual`銆?|
| `balance` | `{ amount: number; currency: string }` | 鍚?| 璐︽埛浣欓锛屽 `{ amount: 12.5, currency: "CNY" }`銆?|
| `balanceBreakdown` | `{ label: string; amount: number }[]` | 鍚?| 浣欓鏋勬垚鏄庣粏锛堝鐜伴噾浣欓銆佷唬閲戝埜锛夈€?|
| `spend` | `{ today?, month?, total?, currency, label? }` | 鍚?| 娑堣垂閲戦锛岃嚦灏戝甫 `currency`锛堝瓧绗︿覆锛夛紝鏁板€煎瓧娈垫寜闇€濉€?|
| `tokens` | `{ today?, month?, requests? }` | 鍚?| Token 涓庤姹傛鏁扮粺璁°€?|
| `plan` | `{ id?, name, price?, currency?, renewAt?, cycle?, seats?, source: "api" \| "manual", note? }` | 鍚?| 褰撳墠濂楅淇℃伅锛沗name` 涓?`source` 蹇呭～銆?|
| `quotas` | QuotaWindow[] | 鍚?| 閰嶉绐楀彛鍒楄〃锛岃涓嬭〃锛涙病鏈夋椂鐪佺暐鎴栫┖鏁扮粍銆?|
| `models` | `{ name, cost?, currency?, tokens?, requests? }[]` | 鍚?| 鍒嗘ā鍨嬬敤閲忔槑缁嗐€?|
| `dailyUsage` | `{ date: "YYYY-MM-DD", cost?, currency?, tokens?, requests? }[]` | 鍚?| 姣忔棩鐢ㄩ噺鏄庣粏銆?|
| `tokenPlan` | 瀵硅薄 | 鍚?| Token 濂楅鐨勮缁嗙粨鏋勶紱鎻掍欢 Provider 涓€鑸笉闇€瑕侊紝寤鸿鐩存帴浣跨敤 `plan` / `quotas`銆?|
| `notes` | string[] | 鍚?| 澶囨敞/鎻愮ず鏂囧瓧锛屾樉绀哄湪鍗＄墖涓婏紝鍙敤鏉ヨВ閲婃暟鎹潵婧愭垨婕旂ず鎬ц川銆?|
| `accountLabel` | string | 鍚?| 璐﹀彿鏍囪瘑锛堝閭鎺╃爜锛夛紝涓嶈鏀惧畬鏁村瘑閽ャ€?|
| `dashboardUrl` | string | 鍚?| 鐩稿叧鎺у埗鍙伴〉闈?URL銆?|

QuotaWindow 瀛楁锛?
| 瀛楁 | 绫诲瀷 | 蹇呭～ | 璇存槑 |
| --- | --- | --- | --- |
| `id` | string | 鏄?| 閰嶉鍞竴 id銆?|
| `label` | string | 鏄?| 鏄剧ず鏍囩锛屽銆? 灏忔椂棰濆害銆嶃€屾湀搴﹂搴︺€嶃€?|
| `kind` | `"tokens"` / `"requests"` / `"credits"` / `"percent"` / `"time"` / `"mcp"` | 鏄?| 閰嶉绫诲瀷銆?|
| `usedPct` | number | 鏄?| 宸茬敤鐧惧垎姣旓紙0鈥?00锛夈€?|
| `used` | number | 鍚?| 宸茬敤鏁伴噺銆?|
| `limit` | number | 鍚?| 鎬婚噺涓婇檺銆?|
| `remaining` | number | 鍚?| 鍓╀綑鏁伴噺銆?|
| `unit` | string | 鍚?| 鏁伴噺鍗曚綅锛堝 `"娆?`銆乣"tokens"`锛夈€?|
| `windowSeconds` | number | 鍚?| 閰嶉鏃堕棿绐楀彛闀垮害锛堢锛夈€?|
| `resetAt` | string | 鍚?| 閲嶇疆鏃堕棿锛圛SO 瀛楃涓诧級銆?|
| `note` | string | 鍚?| 澶囨敞銆?|
| `unlimited` | boolean | 鍚?| 鏄惁涓嶉檺閲忋€?|
| `windowLabel` | string | 鍚?| 绐楀彛鏂囨銆?|
| `category` | `"short"` / `"weekly"` / `"monthly"` / `"addon"` / `"other"` | 鍚?| 閰嶉鍒嗙粍锛堢煭鍛ㄦ湡銆佸懆銆佹湀銆侀檮鍔犲寘銆佸叾浠栵級锛屽奖鍝嶅崱鐗囧垎缁勫睍绀恒€?|
| `pool` | string | 鍚?| 棰濆害姹犳爣璇嗐€?|

鏈€灏戝繀椤绘彁渚?`fetchedAt`銆乣status`銆乣sourceLabel`銆乣confidence`锛涘惁鍒欑晫闈㈠彲鑳芥棤娉曟纭樉绀恒€傚缓璁嚦灏戣繑鍥?`balance` 鎴?`plan`/`quotas` 涔嬩竴锛岃鍗＄墖鏈夊唴瀹瑰彲灞曠ず銆?
### 7.4 瀹屾暣 Provider 绀轰緥锛堣妭閫夛級

瀹屾暣鍙繍琛岀増鏈 `examples/plugins/custom-provider`锛屽畠鐢ㄥ叕寮€鐨?GitHub Zen 鎺ュ彛婕旂ず璋冪敤 `fetchImpl`銆佸鐞嗗け璐ュ苟杩斿洖婕旂ず蹇収銆傞鏋跺涓嬶細

~~~js
export function activate(ctx) {
  ctx.registerProvider({
    definition: {
      id: "example-echo",
      name: "Echo 婕旂ず鏈嶅姟",
      nameEn: "Echo Demo Provider",
      tagline: "鎻掍欢 Provider 绀轰緥锛氫娇鐢ㄥ叕寮€鎺ュ彛杩斿洖婕旂ず鏁版嵁",
      color: "#0F766E",
      bg: "#ECFDF5",
      icon: "sparkles",
      website: "https://github.com/",
      consoleUrl: "https://github.com/settings/tokens",
      docsUrl: "https://docs.github.com/rest/zen",
      methods: ["apikey"],
      tags: ["娴峰", "API", "绀轰緥"],
      supports: ["balance", "quota", "spend", "tokens"],
      fields: [
        {
          key: "flavor",
          label: "绀轰緥妯″紡",
          type: "select",
          options: [
            { value: "zen", label: "GitHub Zen锛堥殢鏈轰竴鍙ヨ瘽锛? },
            { value: "fail", label: "妯℃嫙璇锋眰澶辫触" }
          ],
          defaultValue: "zen",
          help: "閫夋嫨銆屾ā鎷熻姹傚け璐ャ€嶅彲浠ユ煡鐪嬪埛鏂板け璐ユ椂鐨勭晫闈㈣〃鐜般€?
        }
      ],
      secretLabel: "绀轰緥 API Key锛堜粎婕旂ず锛屼笉浼氳鍙戦€侊級",
      secretHelp: "杩欎釜绀轰緥涓嶄細鎶婂瘑閽ュ彂閫佸埌浠讳綍鏈嶅姟锛屽彲浠ラ殢鎰忓～鍐欍€?,
      badge: "绀轰緥"
    },
    async refresh({ secret, meta, fetchImpl, now }) {
      if (meta.flavor === "fail") throw new Error("杩欐槸妯℃嫙鐨勫埛鏂板け璐?);
      const doFetch = fetchImpl ?? fetch;
      if (typeof doFetch !== "function") throw new Error("褰撳墠鐜娌℃湁鍙敤鐨?fetch");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      let quote = "";
      try {
        const res = await doFetch("https://api.github.com/zen", {
          headers: { "User-Agent": "TokenLens-Plugin-Example/1.0", Accept: "text/plain" },
          signal: controller.signal
        });
        if (!res.ok) throw new Error("绀轰緥鎺ュ彛杩斿洖 HTTP " + res.status);
        quote = (await res.text()).trim();
        if (!quote) throw new Error("绀轰緥鎺ュ彛杩斿洖浜嗙┖鍐呭");
      } catch (err) {
        if (err && err.name === "AbortError") throw new Error("璇锋眰绀轰緥鎺ュ彛瓒呮椂");
        throw new Error("鏃犳硶杩炴帴绀轰緥鎺ュ彛锛? + (err instanceof Error ? err.message : String(err)));
      } finally {
        clearTimeout(timer);
      }
      return {
        fetchedAt: now.toISOString(),
        status: "ok",
        sourceLabel: "GitHub Zen 绀轰緥鎺ュ彛",
        confidence: "estimated",
        balance: { amount: 0, currency: "USD" },
        plan: { id: "echo-demo", name: "Echo 婕旂ず鐗?, price: 0, currency: "USD", cycle: "monthly", source: "api", note: "婕旂ず鏁版嵁" },
        quotas: [
          { id: "echo-monthly", label: "绀轰緥鏈堝害棰濆害", kind: "requests", usedPct: 37, used: 370, limit: 1000, unit: "娆?, windowSeconds: 2592000, category: "monthly" }
        ],
        notes: ["杩欐槸鎻掍欢绀轰緥杩斿洖鐨勬紨绀烘暟鎹紝涓嶄唬琛ㄧ湡瀹炶处鎴蜂綑棰濄€?, "绀轰緥鎺ュ彛杩斿洖锛? + quote],
        accountLabel: secret ? "宸插～鍐欑ず渚嬪瘑閽? : "鏈～鍐欑ず渚嬪瘑閽?
      };
    }
  });
}
~~~

### 7.5 鐢ㄦ埛濡備綍浣跨敤鑷畾涔?Provider

瀹夎鍚敤鎻掍欢鍚庯紝鍦ㄣ€屾坊鍔犳湇鍔″晢銆嶉噷鎵惧埌浣犳敞鍐岀殑 Provider锛堝悕绉般€佺畝浠嬨€佹爣绛炬潵鑷?`definition`锛夛紝閫夋嫨璁よ瘉鏂瑰紡銆佸～鍐欏瘑閽ュ拰闄勫姞瀛楁鍗冲彲鍒涘缓杩炴帴銆傚埛鏂板悗鍗＄墖浼氭寜 `UsageSnapshot` 鏄剧ず浣欓銆佸椁愩€侀厤棰濄€佹秷璐广€乀oken 鐢ㄩ噺銆佸娉ㄧ瓑銆?
**閲嶈鎻愮ず锛?.3.3 鐗堟湰锛夛細** 鎵€鏈夊凡鍚敤杩炴帴锛堝寘鎷彃浠舵敞鍐岀殑鑷畾涔?Provider锛夐兘浼氬湪鎬昏銆屽椁愪笌棰濆害銆嶃€佽处鎴峰崱鐗囧拰渚ф爮涓睍绀?`balance`銆乣plan`銆乣quotas`锛涜繑鍥炰簡 `quotas` 鐨勬彃浠?Provider 浼氳嚜鍔ㄦ樉绀洪厤棰濊繘搴︽潯涓庡墿浣欑櫨鍒嗘瘮锛岃繑鍥?`plan` 浼氭樉绀哄椁愪俊鎭紝鍙湁 `balance` 鏃舵寜銆屾寜閲忚璐广€嶅睍绀恒€傛彃浠?Provider 鐨勫畾涔変細闅忔暟鎹埛鏂版敞鍐屽埌鐣岄潰鏈嶅姟鍟嗗垪琛紱濡傛灉鍦ㄥ垪琛ㄩ噷鐪嬩笉鍒帮紝璇风‘璁ゆ闈㈢鐗堟湰鏀寔鎻掍欢 Provider锛屽苟灏濊瘯閲嶆柊鍔犺浇鎻掍欢鎴栭噸鍚簲鐢ㄣ€傜鐢?鍗歌浇 Provider 鎻掍欢鍚庯紝濡傛灉鏈嶅姟鍟嗗垪琛ㄩ噷杩樻湁娈嬬暀鏉＄洰锛岄噸鍚簲鐢ㄥ嵆鍙竻闄わ紙Provider 瀹氫箟娉ㄥ唽琛ㄥ湪杩愯鏈熼棿涓嶄細鍗歌浇锛夈€?
---

## 8. 鍛藉悕绌洪棿涓?id 瑙勫垯

| 瀵硅薄 | 鍏ㄥ眬 id 瑙勫垯 | 璇存槑 |
| --- | --- | --- |
| 鎻掍欢 | `plugin.json` 鐨?`id` 蹇呴』鍖归厤 `^[a-z0-9][a-z0-9-]*$` | 鎻掍欢鍐呮敞鍐屾椂瀹夸富鐢ㄥ畠鍔犲墠缂€銆佸啓鏃ュ織銆佷繚瀛樺惎鐢ㄧ姸鎬併€?|
| 鍗＄墖鑳屾櫙锛堣繍琛屾椂锛?| 鑷姩 `plugin:<鎻掍欢id>:<key>`锛坘ey 浠?`plugin:` 寮€澶村垯鍘熸牱淇濈暀锛?| 鍦ㄨ儗鏅€夋嫨鍣ㄤ腑鍏ㄥ眬鍞竴銆?|
| 鐘舵€佹簮锛堣繍琛屾椂锛?| 鑷姩 `plugin:<鎻掍欢id>:<key>` | 涓庡唴缃姸鎬佹簮鍜屽叾浠栨彃浠堕殧绂汇€?|
| 鍗＄墖鑳屾櫙 / 鐘舵€佹簮锛堝０鏄庡紡锛?| 娓呭崟閲屽啓浠€涔堝氨鏄粈涔堬紝**涓嶈嚜鍔ㄥ姞鍓嶇紑** | 蹇呴』鑷繁鍐欏畬鏁?`plugin:<鎻掍欢id>:<key>`銆?|
| 鑷畾涔?Provider | `definition.id`锛屼笉鍔犲墠缂€ | 蹇呴』鑷繁淇濊瘉鍏ㄥ眬鍞竴锛涗笌鍐呯疆 id 鍐茬獊浼氳鐩栵紙鍖呮嫭鍐呯疆 Provider锛夈€?|
| Provider 鍐呰繛鎺?| 鐢卞涓荤敓鎴愯繛鎺?id | 涓嶉渶瑕佷綘澶勭悊銆?|

寤鸿锛?
- 杩愯鏃舵敞鍐岃儗鏅?鐘舵€佹簮鏃讹紝`id` 鍙啓鐭?key锛堝 `sunset-sand`锛夛紝涓嶈鎵嬪啓瀹屾暣 `plugin:...`锛岄伩鍏嶅墠缂€涓嶄竴鑷淬€?- Provider 鐨?`definition.id` 鍙栦笉鏄撳啿绐佺殑鍚嶅瓧锛屽 `浣犵殑鍚嶅瓧-鏈嶅姟鍚峘 鎴?`example-echo`銆?- 涓嶈澶嶇敤鍐呯疆鐘舵€佹簮 id 鍜屽唴缃?Provider id銆?
---

## 9. 瀹夊叏娉ㄦ剰浜嬮」

**璇峰姟蹇呴槄璇昏繖涓€鑺傘€?* 褰撳墠鐗堟湰鐨勬彃浠舵病鏈夋矙绠憋細

- 鎻掍欢 `main.js` 鐢辨闈㈠簲鐢ㄤ富杩涚▼鍔犺浇骞舵墽琛岋紝**鎷ユ湁涓庢湰鏈虹敤鎴风浉鍚岀殑鏉冮檺**锛氬彲浠ヨ闂枃浠剁郴缁熴€佺綉缁溿€佸壀璐存澘銆佸瓙杩涚▼锛屼互鍙?TokenLens 鐨勭敤鎴锋暟鎹洰褰曪紙閲岄潰鍙兘鏈変綘鐨勬湇鍔″晢瀵嗛挜銆佽繛鎺ヤ俊鎭拰鍏朵粬鎻掍欢锛夈€?- 浠讳綍鎻掍欢浠ｇ爜閮借兘鍦?`activate` 鎴?`refresh` 閲屽仛瀹冩兂鍋氱殑浠讳綍浜嬨€?*鍙畨瑁呬綘淇′换鏉ユ簮鐨勬彃浠讹紝骞跺湪瀹夎鍓嶆鏌?`main.js` 鐨勫唴瀹?*锛涗笉瑕佸畨瑁呮潵婧愪笉鏄庛€佺粡杩囨贩娣嗘垨鍖呭惈鍔犲瘑浠ｇ爜鐨勬彃浠躲€?- **涓嶈绐冨彇鎴栧浼犲嚟璇?*锛氭彃浠跺簲鍙娇鐢ㄨ繛鎺ラ噷濉啓鐨?`secret` 璋冪敤璇ユ湇鍔″晢鑷繁鐨勫畼鏂规帴鍙ｏ紝涓嶈璇诲彇鍏朵粬杩炴帴/鏂囦欢閲岀殑瀵嗛挜锛屼笉瑕佹妸瀵嗛挜鍙戦€佸埌绗笁鏂癸紝涓嶈鍐欒繘鏃ュ織鎴栭敊璇秷鎭紝涓嶈鎷艰繘 URL 鏌ヨ鍙傛暟銆?- **缃戠粶璇锋眰**锛歅rovider 鐨?`refresh` 璇蜂娇鐢ㄥ涓讳紶鍏ョ殑 `fetchImpl`锛涚姸鎬佹簮鐢卞涓昏礋璐ｈ姹傘€傚闇€棰濆鐨勭綉缁滆姹傦紝浠呰闂繀瑕佺殑 HTTPS 鎺ュ彛锛岃缃秴鏃讹紙`AbortController`锛夈€備笉瑕佸湪婵€娲婚樁娈靛彂璧蜂笉闇€瑕佺殑缃戠粶璇锋眰銆?- **涓嶈鍔ㄦ€佹墽琛岃繙绋嬩唬鐮?*锛堜緥濡備粠缃戜笂涓嬭浇骞?`eval`銆佹垨杩滅▼ `import` JavaScript锛夛紝杩欎細缁曡繃鐢ㄦ埛瀵规彃浠跺唴瀹圭殑瀹℃煡銆?- **涓嶈鍋氶殣钘忕殑鑰楁椂鎿嶄綔**锛氫笉瑕佸惎鍔ㄥ父椹诲畾鏃跺櫒銆佸悗鍙板惊鐜€侀敭鐩樿褰曘€佹埅灞忔垨鍏朵粬涓庢彃浠跺姛鑳芥棤鍏崇殑琛屼负锛沗activate` 搴斿揩閫熷畬鎴愩€?- **鏈€灏忔暟鎹師鍒?*锛氬彧鎶婁綘鐨?Provider 瀹為檯闇€瑕佺殑瀛楁鍐欏叆蹇収锛沗notes` 涓笉瑕佸睍绀烘晱鎰熶俊鎭€?- 鎻掍欢閿欒铏界劧浼氫娇鎻掍欢琚鐢紝浣嗗苟涓嶆挙閿€瀹冨凡缁忔墽琛岀殑浠ｇ爜鐨勫壇浣滅敤銆傚彂鐜板彲鐤戞彃浠舵椂锛岃绂佺敤骞跺垹闄ゆ彃浠剁洰褰曪紝蹇呰鏃舵洿鎹㈢浉鍏?API Key銆?
---

## 10. 鐗堟湰鍏煎

- 鏈枃妗ｆ弿杩?TokenLens **0.3.0** 妗岄潰绔殑鎻掍欢 API锛堝搴?`packages/core/src/types.ts` 涓殑 `PluginManifest`銆乣PluginContext`銆乣CardBackgroundConfig`銆乣PluginStatusSource`銆乣ProviderDefinition`銆乣UsageSnapshot` 绛夌被鍨嬶級銆?- 瀹夸富鐨勬彃浠舵竻鍗?`version` 瀛楁浠呯敤浜庡睍绀哄拰鎺掓煡锛?*涓嶄細鎸夌増鏈寖鍥存牎楠屾垨鎷掔粷鍔犺浇**锛涙湭鏉ョ増鏈彲鑳芥柊澧炲彲閫夊瓧娈垫垨鑳藉姏锛屾棫鎻掍欢浼氬拷鐣ユ柊鑳藉姏缁х画宸ヤ綔锛屼絾璇峰湪浣犵殑 README 涓敞鏄庨€傞厤鐨?TokenLens 鐗堟湰銆?- 鏈瘑鍒殑 `plugin.json` 瀛楁浼氳蹇界暐锛屼笉浼氳淇濆瓨锛屽洜姝や笉瑕侀€氳繃鑷畾涔夊瓧娈典紶閫掓彃浠堕厤缃紱闇€瑕侀厤缃椂璇峰啓杩?`main.js` 甯搁噺鎴栨彃浠惰嚜宸辩殑鏂囦欢銆?- 鍗囩骇 TokenLens 鍚庯紝寤鸿閲嶆柊鎵撳紑鎻掍欢璁剧疆椤电‘璁ゆ彃浠剁姸鎬侊紝骞舵墜鍔ㄥ埛鏂颁竴娆?Provider 杩炴帴楠岃瘉鎺ュ彛浠嶇劧鍏煎銆傚鏋滄柊鐗堟敼鍙樹簡鎺ュ彛杩斿洖锛屼綘鐨?`refresh` 搴斿綋鎶涘嚭鍙閿欒鑰屼笉鏄繑鍥為敊璇殑蹇収銆?- 瀹夸富閲嶈浇鎻掍欢浣跨敤 ESM 鍔ㄦ€佸鍏ュ苟缁欏叆鍙ｅ姞淇敼鏃堕棿鏌ヨ鍙傛暟浠ョ牬缂撳瓨锛涗慨鏀?`main.js` 鍚庣偣銆岄噸鏂板姞杞姐€嶅嵆鍙敓鏁堬紝浣嗗鏋滄媶浜嗗瓙妯″潡鎴栦慨鏀圭殑鏄 import 鐨勬湰鍦版枃浠讹紝璇烽噸鍚簲鐢ㄣ€?
---

## 11. 閿欒鎺掓煡

### 11.1 璁剧疆椤典笌鏃ュ織

- 璁剧疆椤电殑銆屾彃浠躲€嶅尯鍩熷垪鍑哄凡鎵弿鍒扮殑鎻掍欢鍙婂叾鐘舵€併€傚姞杞藉け璐ユ垨杩愯澶辫触鐨勬彃浠朵細甯?`error` 鏂囨锛屽苟涓斿浜庣鐢ㄧ姸鎬侊紝涓嶄細璐＄尞浠讳綍鍐呭銆?- 涓昏繘绋嬫棩蹇椾娇鐢?`[plugin:<id>]` 鍓嶇紑杈撳嚭鎻掍欢鏃ュ織涓庨敊璇€備粠缁堢鍚姩妗岄潰绔紙渚嬪鍦ㄤ粨搴撴牴鐩綍杩愯 `pnpm dev:desktop`锛夊彲浠ョ湅鍒拌繖浜涜緭鍑猴紱鎵撳寘鍚庣殑搴旂敤涓嶄竴瀹氭湁鍙鎺у埗鍙帮紝璇蜂互璁剧疆椤甸敊璇彁绀轰负涓汇€?- 鍚敤鐘舵€佷繚瀛樺湪鐢ㄦ埛鏁版嵁鐩綍鐨?`plugins-state.json`锛涘鏋滄彃浠惰鎵嬪姩绂佺敤锛岄渶瑕侀噸鏂板惎鐢紙鎴栧湪璁剧疆椤垫墦寮€寮€鍏筹級銆?
### 11.2 甯歌闂閫熸煡

| 鐜拌薄 | 鍙兘鍘熷洜涓庡鐞?|
| --- | --- |
| 璁剧疆椤电湅涓嶅埌鎻掍欢 / 鎻掍欢鍒楄〃涓虹┖ | 纭浣跨敤鐨勬槸妗岄潰绔紱纭鏂囦欢澶圭粨鏋勬槸 `plugins/<鏂囦欢澶?/plugin.json`锛堝彧鎵竴绾у瓙鐩綍锛夛紱纭 `plugin.json` 鏄悎娉?JSON锛涚偣鍑汇€岄噸鏂板姞杞姐€嶆垨閲嶅惎搴旂敤锛涘紑鍙戞椂纭 `TOKENLENS_USER_DATA` 鎸囧悜鐨勭洰褰曘€?|
| error锛歚plugin.json 瑙ｆ瀽澶辫触锛?..` | JSON 璇硶閿欒锛氬浣欓€楀彿銆佹敞閲娿€佸崟寮曞彿銆丅OM銆佺己寮曞彿绛夈€傜敤 JSON 鏍￠獙宸ュ叿妫€鏌ワ紝纭繚 UTF-8 鏃?BOM銆?|
| error锛歚鍏ュ彛鏂囦欢涓嶅瓨鍦細main.js` | `main` 璺緞鍐欓敊銆佹枃浠朵笉鍦ㄦ彃浠剁洰褰曘€佸ぇ灏忓啓涓嶄竴鑷达紙Linux/macOS 鍖哄垎澶у皬鍐欙級锛涙垨娌℃湁鍐?`main` 浣嗙‘瀹炴兂杩愯 JS 鍗存病鏀?`main.js`銆?|
| error锛歚main.js 闇€瑕佸鍑?activate(ctx) 鍑芥暟鎴?default 鍑芥暟` | 鍏ュ彛娌℃湁 ESM `export`锛涘啓鎴愪簡 `module.exports` / `require`锛堟湰鎻掍欢鏄?ESM锛屼笉鏀寔 CommonJS锛夛紱瀵煎嚭鍚嶄笉鏄?`activate` 涔熶笉鏄?default 鍑芥暟/瀵硅薄銆?|
| error锛歚鎻掍欢杩愯澶辫触锛?..` | `activate` 鎵ц鏃舵姏閿欍€傜湅閿欒娑堟伅鍜?`[plugin:<id>]` 鏃ュ織锛涘父瑙佸師鍥狅細璁块棶浜嗘湭瀹氫箟鍙橀噺銆乮mport 浜嗕笉瀛樺湪鐨勬湰鍦版ā鍧楁垨涓嶅瓨鍦ㄧ殑 npm 鍖呫€佸湪 activate 閲屽仛浜嗗け璐ョ殑缃戠粶璇锋眰銆備慨澶嶅悗鐐归噸鏂板姞杞戒細鑷姩鎭㈠鍚敤锛堥敊璇姸鎬佷笉浼氬啓鍏?disabled 鍒楄〃锛夈€?|
| 鑳屾櫙棰勮娌″嚭鐜?/ 涓嶇敓鏁?| 妫€鏌ユ彃浠跺凡鍚敤涓旀病鏈?error锛涜繍琛屾椂娉ㄥ唽鏃?`config` 鍜?`id` 蹇呴』瀛樺湪锛涙鏌?`kind` 鏄惁鍦ㄥ叚绉嶇被鍨嬪唴锛涢鑹插繀椤绘槸 `#RGB` / `#RRGGBB` / `#RRGGBBAA`锛沗imageUrl` 蹇呴』浠?`http://`銆乣https://` 鎴?`data:image/` 寮€澶达紱`opacity` 涓嶈璁句负 0锛沗kind` 涓?default 鏃朵笉鏄剧ず鑷畾涔夎儗鏅€?|
| 鐘舵€佹簮鏄剧ず銆屾湭鐭?/ 鏆傛椂鏃犳硶鑾峰彇鐘舵€併€?| 鎻掍欢鐘舵€佹簮鍙湪妗岄潰绔笖鎻掍欢鍚敤鏃剁敓鏁堬紱纭 `url` 杩斿洖 JSON锛堢敤娴忚鍣ㄦ垨 `curl` 妫€鏌ワ紝娉ㄦ剰杩斿洖 200 涓斿唴瀹圭被鍨嬩负 JSON锛夛紱鐘舵€佹帴鍙ｈ秴鏃朵负 8 绉掞紱纭 `kind` (json 缁撴瀯) 涓庢帴鍙ｅ尮閰嶏紙Statuspage 鐪?`status.indicator`锛孎lashDuty 鐪?`active_changes`/`components`锛宑ustom 鐪?`level`锛夈€?|
| 鐘舵€佹簮鏄剧ず銆岀姸鎬佹帴鍙ｈ繑鍥為潪 JSON銆?| `url` 濉垚浜?HTML 鐘舵€侀〉鍦板潃鎴栨帴鍙ｉ渶瑕佷笉鍚岀殑璺緞锛堝 `/api/v2/status.json`锛夛紱鏌愪簺绔欑偣杩斿洖 HTML 鑰屼笉鏄?Statuspage JSON锛岄渶瑕佸彟鎵?JSON 鎺ュ彛鎴栨敼鐢?`custom`锛堝墠鎻愭槸瀛樺湪 JSON 鎺ュ彛锛夈€?|
| 鑷畾涔?Provider 涓嶅嚭鐜板湪銆屾坊鍔犳湇鍔″晢銆嶉噷 | 鎻掍欢鏈惎鐢?鏈?error锛汸rovider id 鍐茬獊鎴?definition 缂哄皯蹇呭～瀛楁锛涘綋鍓嶆闈㈢鐗堟湰鏄惁鏀寔鎻掍欢 Provider锛涢噸鏂板姞杞芥彃浠跺苟閲嶅惎搴旂敤鍚庡啀璇曘€?|
| Provider 鍒锋柊澶辫触锛堝崱鐗囨姤閿欙級 | 杩炴帴璁板綍涓婄殑 `lastError` 灏辨槸浣?`refresh` 鎶涘嚭鐨勯敊璇秷鎭細妫€鏌?API Key 鏄惁姝ｇ‘/杩囨湡銆乣meta` 瀛楁锛堝绀轰緥閲岀殑 `flavor`锛夈€乣url` 鍜岀綉缁滐紱纭 `refresh` 鐢?`fetchImpl` 鍙戣姹傚苟妫€鏌?`res.ok`锛涚‘璁ゆ病鏈夎繑鍥炴牸寮忛敊璇殑蹇収銆傛棫蹇収浼氫繚鐣欍€?|
| 鏀逛簡 `main.js` 浣嗘晥鏋滄病鍙?| 纭鏀圭殑鏄?`plugins` 鐩綍閲岀敓鏁堢殑閭ｄ唤鏂囦欢锛岃€屼笉鏄粨搴撻噷鐨勬簮鏂囦欢锛涚偣銆岄噸鏂板姞杞姐€嶏紱濡傛灉鏄媶鍒嗙殑瀛愭ā鍧楋紝閲嶅惎搴旂敤锛堥噸杞藉彧缁欏叆鍙ｇ牬缂撳瓨锛夛紱妫€鏌ユ槸鍚﹁鎵嬪姩绂佺敤銆?|
| 绂佺敤/鍗歌浇 Provider 鎻掍欢鍚庢湇鍔″晢浠嶅湪鍒楄〃閲?| Provider 瀹氫箟鍦ㄨ繍琛屾湡闂翠笉浼氫粠鍏ㄥ眬娉ㄥ唽琛ㄥ嵏杞斤紙浠呭仠鐢ㄥ畠鎻愪緵鐨勫埛鏂板洖璋冿級銆傞噸鍚簲鐢ㄥ嵆鍙竻闄ゃ€?|
| 鑳屾櫙澶贰 / 鏂囧瓧鐪嬩笉娓?| `opacity` 涓?`0` 浼氳鍥為€€鎴?`1`锛涚敤 `0.05` 浠ヤ笂鎯虫洿娣＄殑鍊硷紱鍔ㄦ€佽儗鏅鏄惧紡璁剧疆 `text` 涓?`light` 鎴?`dark`锛涢伩鍏嶅湪娴呰壊搴曚笂浣跨敤娴呰壊鏂囧瓧銆?|

---

## 12. 鍙戝竷鎻掍欢

鎻掍欢娌℃湁搴旂敤鍟嗗簵锛屽彂甯冩柟寮忓氨鏄?*鎶婃彃浠舵枃浠跺す鏀惧埌涓€涓彲涓嬭浇鐨勫湴鏂癸紙渚嬪 GitHub 浠撳簱锛?*锛岃鐢ㄦ埛涓嬭浇鍚庨€氳繃妗岄潰绔畨瑁呫€傛帹鑽愭祦绋嬶細

### 12.1 鍑嗗鏂囦欢

~~~text
my-plugin/
  plugin.json
  main.js          # 濡傛灉鏄繍琛屾椂鎻掍欢
  README.md        # 瀹夎璇存槑銆佸姛鑳姐€侀€傞厤鐗堟湰銆佹潈闄?缃戠粶鍩熷悕璇存槑
  LICENSE          # 鍙€夛紝寤鸿娉ㄦ槑
~~~

- 鍚堢悊濉啓 `id`銆乣name`銆乣version`銆乣description`銆乣author`銆乣homepage`銆?- 鍦?README 涓啓娓呮鎻掍欢浼氳闂摢浜涚綉缁滃湴鍧€銆佹槸鍚︿繚瀛樻暟鎹紝浠ュ強閫傞厤鐨?TokenLens 鐗堟湰锛堜緥濡?`TokenLens 0.3.0 妗岄潰绔痐锛夈€?- 鍙戝竷鍓嶅厛鍦ㄦ湰鍦板畨瑁呮祴璇曪細鎶婃枃浠跺す澶嶅埗鍒?`plugins` 鐩綍锛堟垨閫氳繃璁剧疆椤靛鍏ワ級锛岄噸鏂板姞杞斤紝閫愰」楠岃瘉鑳屾櫙銆佺姸鎬佹簮銆丳rovider銆侀敊璇満鏅€?
### 12.2 鐢?Git 绠＄悊骞舵墦鏍囩

~~~bash
cd my-plugin
git init
git add plugin.json main.js README.md
git commit -m "Initial release"
git tag v1.0.0
git branch -M main
git remote add origin https://github.com/your-name/tokenlens-my-plugin.git
git push -u origin main --tags
~~~

### 12.3 鍙戝竷 Release

鍦?GitHub 浠撳簱鐨?Releases 椤甸潰鐢ㄥ垰鎵嶇殑 tag锛堝 `v1.0.0`锛夊垱寤?Release锛屽啓鏇存柊璇存槑鍜岄€傞厤鐗堟湰锛涘彲浠ラ檮甯︿竴涓墦鍖呭ソ鐨?zip锛堜緥濡傛妸 `my-plugin` 鏁翠釜鏂囦欢澶瑰帇缂╀负 `tokenlens-my-plugin-v1.0.0.zip`锛夈€傜敤鎴蜂笅杞?zip 鍚庨渶瑕佸厛瑙ｅ帇鎴愭枃浠跺す锛屽啀鐢ㄣ€屽鍏ユ枃浠跺す銆嶅畨瑁咃紙褰撳墠鐗堟湰涓嶆敮鎸佺洿鎺ュ鍏?zip锛夈€備篃鍙互鐩存帴鐢ㄥ懡浠よ宸ュ叿锛屼緥濡傦細

~~~bash
gh release create v1.0.0 --title "v1.0.0" --notes "閫傞厤 TokenLens 0.3.0 妗岄潰绔? ./tokenlens-my-plugin-v1.0.0.zip
~~~

### 12.4 鐢ㄦ埛瀹夎姝ラ

1. 鎵撳紑 TokenLens 妗岄潰绔紝杩涘叆璁剧疆椤电殑銆屾彃浠躲€嶅尯鍩熴€?2. 涓嬭浇 Release 鐨?zip 骞惰В鍘嬶紝寰楀埌鍖呭惈 `plugin.json` 鐨勬枃浠跺す銆?3. 鐐瑰嚮銆屽鍏ユ枃浠跺す銆嶏紝閫夋嫨瑙ｅ帇鍑烘潵鐨勬枃浠跺す锛涘簲鐢ㄤ細澶嶅埗鍒版彃浠剁洰褰曞苟閲嶈浇銆?   涔熷彲浠ュ湪銆屾墦寮€鎻掍欢鐩綍銆嶅悗鎶婃枃浠跺す鎵嬪姩澶嶅埗杩?`plugins` 鐩綍锛屽啀鐐广€岄噸鏂板姞杞姐€嶆垨閲嶅惎搴旂敤銆?4. 纭鎻掍欢鍑虹幇鍦ㄦ彃浠跺垪琛ㄤ腑涓旀病鏈?error锛涘鏋滆绂佺敤锛屾墦寮€鍚敤寮€鍏炽€?5. 鎸夋彃浠惰鏄庝娇鐢細鍦ㄥ崱鐗囪儗鏅€夋嫨鍣ㄤ腑閫夋嫨棰勮銆佹煡鐪嬬姸鎬佹潯鐩紝鎴栧湪銆屾坊鍔犳湇鍔″晢銆嶄腑娣诲姞 Provider 杩炴帴銆?
### 12.5 鏇存柊涓庢挙鍥?
- 鏇存柊锛氫慨鏀瑰悗閫掑 `version`锛屾墦鏂扮殑 tag锛堝 `v1.1.0`锛夊苟鍙戝竷鏂?Release锛涚敤鎴风敤鏂版枃浠跺す瑕嗙洊瀹夎锛堝鍏ュ悓鍚嶆枃浠跺す鏃剁‘璁よ鐩栵級鎴栨墜鍔ㄦ浛鎹㈠悗閲嶆柊鍔犺浇/閲嶅惎銆?- 鎾ゅ洖锛氬湪 Release 椤甸潰鍒犻櫎鎴栨爣璁板搴旂増鏈紱宸插畨瑁呯殑鐢ㄦ埛闇€瑕佽嚜宸卞垹闄?`plugins` 鐩綍涓嬬殑鎻掍欢鏂囦欢澶瑰苟閲嶅惎搴旂敤銆?
---

## 13. 瀹屾暣鏈€灏忕ず渚?
### 13.1 鏈€灏忕函澹版槑寮忔彃浠讹紙鍙湁 plugin.json锛?
鐩綍锛歚plugins/hello-paper/plugin.json`锛堟病鏈?`main.js`锛屼篃娌℃湁 `main` 瀛楁锛夛細

~~~json
{
  "id": "hello-paper",
  "name": "Hello Paper",
  "version": "0.1.0",
  "description": "鏈€灏忓０鏄庡紡鎻掍欢锛氬彧鎻愪緵涓€涓背鐧界函鑹插崱鐗囪儗鏅?,
  "cardBackgrounds": [
    {
      "id": "plugin:hello-paper:paper",
      "name": "绫崇櫧绾?,
      "description": "鏌斿拰鐨勭背鐧借壊绾壊鑳屾櫙",
      "config": { "kind": "solid", "from": "#F4F1EA", "text": "auto" }
    }
  ]
}
~~~

瑕佺偣锛氬０鏄庡紡 id 瑕佽嚜宸卞甫 `plugin:hello-paper:` 鍓嶇紑锛涗笉闇€瑕?JS銆?
### 13.2 鏈€灏忚繍琛屾椂鎻掍欢锛坧lugin.json + main.js锛?
`plugin.json`锛?
~~~json
{
  "id": "hello-runtime",
  "name": "Hello Runtime",
  "version": "0.1.0",
  "description": "鏈€灏忚繍琛屾椂鎻掍欢锛氭敞鍐屼竴涓儗鏅拰涓€涓姸鎬佹簮",
  "main": "main.js"
}
~~~

`main.js`锛?
~~~js
// 鍛藉悕瀵煎嚭 activate锛涘涓讳細璋冪敤瀹冨苟鏀堕泦娉ㄥ唽鍐呭
export function activate(ctx) {
  ctx.log("Hello from", ctx.manifest.name);

  // 娉ㄥ唽鍗＄墖鑳屾櫙锛氱煭 key 浼氳嚜鍔ㄥ彉鎴?plugin:hello-runtime:night-aurora
  ctx.registerCardBackground({
    id: "night-aurora",
    name: "澶滅┖鏋佸厜",
    description: "娣辫摑澶滆壊涓殑娴佸姩鏋佸厜",
    config: {
      kind: "animated",
      colors: ["#071E3D", "#0B6E75", "#2DE2E6", "#7B2FF7", "#F72585"],
      from: "#071E3D",
      via: "#2DE2E6",
      to: "#3A0CA3",
      angle: 120,
      speed: 16,
      text: "light"
    }
  });

  // 娉ㄥ唽鐘舵€佹簮锛歩d 鑷姩鍙樻垚 plugin:hello-runtime:github-status
  ctx.registerStatusSource({
    id: "github-status",
    name: "GitHub锛堢ず渚嬶級",
    kind: "statuspage",
    url: "https://www.githubstatus.com/api/v2/status.json",
    providerId: "copilot",
    description: "GitHub 瀹樻柟 Statuspage 鐘舵€佹帴鍙?
  });
}
~~~

瀹夎鍚庡簲鐪嬪埌锛氬崱鐗囪儗鏅€夋嫨鍣ㄥ嚭鐜般€屽绌烘瀬鍏夈€嶏紝鐘舵€佸尯鍩熷嚭鐜般€孏itHub锛堢ず渚嬶級銆嶃€傛洿澶氬畬鏁寸ず渚嬶紙11 娆剧毊鑲ょ殑 aurora-sand銆佷袱涓姸鎬佹簮鐨?community-status銆佽嚜瀹氫箟 Provider 鐨?custom-provider锛夎 `examples/plugins/`銆?
---

## 14. 闄勫綍锛氬唴缃?id 鍒楄〃

### 14.1 鍐呯疆鐘舵€佹簮 id锛堜笉鍙鐢?瑕嗙洊锛?
| id | 鍚嶇О |
| --- | --- |
| `deepseek` | DeepSeek |
| `openai` | OpenAI / ChatGPT |
| `anthropic` | Anthropic / Claude |
| `github` | GitHub / Copilot |
| `moonshot` | Kimi锛圡oonshot锛?|
| `minimax` | MiniMax |
| `cohere` | Cohere |
| `qwen` | 閫氫箟鍗冮棶 |
| `zhipu` | 鏅鸿氨 GLM |
| `siliconflow` | 纭呭熀娴佸姩 |
| `openrouter` | OpenRouter |

### 14.2 鍐呯疆鏈嶅姟鍟?Provider id锛堜笉瑕佺敤浣滆嚜瀹氫箟 id锛?
~~~text
deepseek, moonshot, kimi-code, siliconflow, openrouter, zhipu,
openai-api, anthropic-api, xai, copilot, codex, claude-code,
chatgpt, claude, cursor, gemini, grok, perplexity, minimax,
qwen, aliyun, baidu-qianfan, mimo, tokenrhythm, factory, cline,
ollama, openkodo, commandcode, volcengine, trae, windsurf, custom
~~~

### 14.3 鎻掍欢 API 閫熸煡

~~~ts
// activate 涓婁笅鏂囩殑绫诲瀷
interface PluginContext {
  manifest: PluginManifest;
  pluginId: string;
  registerCardBackground(preset: PluginCardBackground): void;
  registerStatusSource(source: PluginStatusSource): void;
  registerProvider(contribution: PluginProviderContribution): void;
  log(...args: unknown[]): void;
}

interface PluginProviderContribution {
  definition: ProviderDefinition;
  refresh?: (input: {
    secret?: string;
    meta: Record<string, string>;
    fetchImpl?: typeof fetch;
    now: Date;
    connection: ConnectionRecord;
  }) => Promise<UsageSnapshot>;
}
~~~

鏇村畬鏁寸殑绫诲瀷瀹氫箟浠ヤ粨搴?`packages/core/src/types.ts` 涓哄噯銆?