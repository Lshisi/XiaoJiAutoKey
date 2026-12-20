#include "Mcp.h"
#include "Vfx.h"
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Data.Json.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <array>
#include <stdexcept>
#include <string_view>

namespace pet {
namespace {
using namespace winrt;
using namespace Windows::Data::Json;
// 按字段组拆分字面量，避开 MSVC 的单段长度限制，编译时仍拼成完整的角色参数。
constexpr auto schema = LR"({
  "type":"object","required":["version","base","name","line","touch","layers"],
  "properties":{
    "version":{"type":"integer","const":1},
    "base":{"type":"string","enum":["chunyang","qixiu","wanhua","shaolin","cangjian","tiance","changge","wudu","tangmen","mingjiao","gaibang","cangyun","badao","penglai","lingxuege","yantianzong","yaozong","daozong","wanling","duanshi","wuxianglou"]},
    "name":{"type":"string","minLength":1,"maxLength":24},
    "line":{"type":"string","maxLength":64},
    "touch":{"type":"string","anyOf":[{"enum":["pet","hop","dance","waving","blink","stretch","yawn","look","ruffle"]},{"type":"string","pattern":"^custom_[a-zA-Z0-9_]{1,24}$"}]},
    "actions":{"type":"array","maxItems":8,"description":"正常模式优先按 trigger 绑定角色专属动作，每个触发只绑定一次。idle、sleep、practice、rest、waiting 循环，其余单次。touch、play_action 和图层 when 使用动作名。duration 为秒，leftX/Y 和 rightX/Y 相对自然垂手位置，eyes 控制独立眼睛层。","items":{"type":"object","required":["name","motion"],"properties":{"name":{"type":"string","pattern":"^custom_[a-zA-Z0-9_]{1,24}$"},"motion":{"type":"string","enum":["pet","hop","dance","waving","blink","stretch","yawn","look","ruffle"]},"trigger":{"type":"string","enum":["signature","practice","idle","sleep","pamper","wake","rest","finish","waiting"]},"duration":{"type":"number","minimum":0.2,"maximum":12},"line":{"type":"string","maxLength":64},"frames":{"type":"array","minItems":2,"maxItems":32,"description":"at 严格递增，从 0 到 1，位移为角色局部像素，右下为正。省略位移默认 0，透明度、缩放、睁眼程度默认 1。 在本帧设置到下一帧的 ease 缓动方式，curveX/Y 为路径中点相对直线的偏移，只改变中心轨迹。","items":{"type":"object","required":["at"],"additionalProperties":false,"properties":{"at":{"type":"number","minimum":0,"maximum":1},"x":{"type":"number","minimum":-60,"maximum":60},"y":{"type":"number","minimum":-60,"maximum":60},"leftX":{"type":"number","minimum":-60,"maximum":60},"leftY":{"type":"number","minimum":-60,"maximum":60},"rightX":{"type":"number","minimum":-60,"maximum":60},"rightY":{"type":"number","minimum":-60,"maximum":60},"eyes":{"type":"number","minimum":0,"maximum":1},"ease":{"type":"string","enum":["smooth","linear","in","out"],"default":"smooth"},"curveX":{"type":"number","minimum":-120,"maximum":120},"curveY":{"type":"number","minimum":-120,"maximum":120}}}},"phases":{"type":"array","description":"motion 为起手，按 at 依次切换基础动作。起点在 0 与 1 之间严格递增。身体、图层和特效按整段 duration 同步。","maxItems":7,"items":{"type":"object","required":["at","motion"],"additionalProperties":false,"properties":{"at":{"type":"number","exclusiveMinimum":0,"exclusiveMaximum":1},"motion":{"type":"string","enum":["pet","hop","dance","waving","blink","stretch","yawn","look","ruffle"]}}}}}}},
)" LR"(    "hands":{"type":"object","required":["mode"],"description":"整图已画手时选 typing 或 hidden；无手底图选 full 并对齐左右袖口。内置角色省略时沿用门派手臂。",
      "properties":{
        "mode":{"type":"string","enum":["typing","full","hidden"],"description":"typing 仅操作键鼠时补掌心，full 动态手臂和掌心，hidden 不绘制额外手臂和掌心"},
        "leftShoulder":{"type":"array","minItems":2,"maxItems":2,"items":{"type":"number","minimum":0,"maximum":1},"description":"full 原创身体图左侧肩点 [x,y]，原图左上为 [0,0]，右下为 [1,1]"},
        "rightShoulder":{"type":"array","minItems":2,"maxItems":2,"items":{"type":"number","minimum":0,"maximum":1},"description":"full 原创身体图右侧肩点 [x,y]，按原图宽高归一化"},
        "armColor":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$","description":"袖子主色"},
        "pawColor":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$","description":"掌心主色"},
        "outlineColor":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$","description":"手臂与掌心描边"},
        "armShadeColor":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$","description":"袖子阴影，默认由主色生成"},
        "armWidth":{"type":"number","minimum":0.5,"maximum":1.5,"description":"袖子粗细倍率"},
        "pawScale":{"type":"number","minimum":0.5,"maximum":1.5,"description":"掌心大小倍率"},
        "reach":{"type":"number","minimum":0.5,"maximum":1.5,"description":"键鼠伸手距离倍率，不改变门派招式骨长"}
      }
    },
    "desk":{"type":"object","description":"仅用于键盘模式的 skin 整图。省略时自动适配。以自动适配为基准等比缩放身体和手部，可超过键盘宽度。画布自动扩展，腰部以下仍由键盘遮挡。",
      "properties":{
        "scale":{"type":"number","exclusiveMinimum":0,"default":1,"description":"相对自动适配的正倍率，例如 2 为两倍。偏移不会改变倍率"},
        "offsetX":{"type":"number","default":0,"description":"相对键盘中线的水平偏移，正值向右，键盘宽 320 至 366 个场景单位"},
        "offsetY":{"type":"number","default":0,"description":"相对键盘后沿的垂直偏移，负值抬高身体，正值降低身体，单位同 offsetX"},
        "seat":{"type":"number","minimum":0,"maximum":1,"default":0.76,"description":"键盘后沿对齐原图可见高度的比例，顶部为 0，脚底为 1，建议选胸口或腰部"}
      }
    },
    "devices":{"type":"object","description":"键盘模式。keyboardX/Y 是相对配列中心偏移，mouseX/Y 相对键盘左侧默认位置，单位为场景坐标。shell 外壳，top 普通键，ink 文字，pressedTop 和 pressedInk 按下配色，accentTop 强调键，mouseColor 鼠标染色。","properties":{"keyboardX":{"type":"number","minimum":-40,"maximum":40},"keyboardY":{"type":"number","minimum":-45,"maximum":24},"keyboardScale":{"type":"number","minimum":0.75,"maximum":1.15},"mouseX":{"type":"number","minimum":-40,"maximum":60},"mouseY":{"type":"number","minimum":-60,"maximum":40},"mouseScale":{"type":"number","minimum":0.6,"maximum":1.4},"shell":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"},"top":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"},"ink":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"},"pressedTop":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"},"pressedInk":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"},"accentTop":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"},"mouseColor":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"}}},
)" LR"(    "layers":{"type":"array","maxItems":12,"items":{
      "type":"object","required":["anchor","when","x","y","size","color","asset"],
      "properties":{
        "anchor":{"type":"string","enum":["head","body","left","right","skin"],"description":"skin 仅用于第一层常驻像素图"},
        "when":{"type":"string","anyOf":[{"enum":["always","touch","practice","idle","sleep","typing","signature","pamper","wake","rest","finish","waiting","pet","hop","dance","waving","blink","stretch","yawn","look","ruffle"]},{"type":"string","pattern":"^custom_[a-zA-Z0-9_]{1,24}$"}]},
        "frames":{"type":"array","minItems":2,"maxItems":32,"description":"at 严格递增，从 0 到 1，位移为角色局部像素，右下为正。省略位移默认 0，透明度、缩放、睁眼程度默认 1。 在本帧设置到下一帧的 ease 缓动方式，curveX/Y 为路径中点相对直线的偏移，只改变中心轨迹。","items":{"type":"object","required":["at"],"additionalProperties":false,"properties":{"at":{"type":"number","minimum":0,"maximum":1},"x":{"type":"number","minimum":-120,"maximum":120},"y":{"type":"number","minimum":-120,"maximum":120},"angle":{"type":"number","minimum":-720,"maximum":720},"scale":{"type":"number","minimum":0,"maximum":4},"opacity":{"type":"number","minimum":0,"maximum":1},"ease":{"type":"string","enum":["smooth","linear","in","out"],"default":"smooth"},"curveX":{"type":"number","minimum":-120,"maximum":120},"curveY":{"type":"number","minimum":-120,"maximum":120}}}},
        "plane":{"type":["string","null"],"enum":["back","front",null],"description":"特效在角色后方或前方，默认衣服在身体层，其他在前方。plane、emitter、trail 不用于 skin、arm、palm，传 null 取消。"},
        "emitter":{"type":["object","null"],"description":"从图层中心发射像素粒子。rate 每秒数量，burst 起始数量，life 秒，speed 像素/秒，angle 右为 0 度、上为 -90 度，spread 散射角，gravity 向下加速度，size 像素。颜色默认沿用图层。","additionalProperties":false,"properties":{"rate":{"type":"number","minimum":0,"maximum":64,"default":12},"burst":{"type":"integer","minimum":0,"maximum":48,"default":0},"life":{"type":"number","minimum":0.08,"maximum":3,"default":0.6},"speed":{"type":"number","minimum":0,"maximum":200,"default":32},"angle":{"type":"number","minimum":-360,"maximum":360,"default":-90},"spread":{"type":"number","minimum":0,"maximum":360,"default":60},"gravity":{"type":"number","minimum":-300,"maximum":300,"default":60},"size":{"type":"number","minimum":0.5,"maximum":12,"default":1.5},"color":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"}}},
        "trail":{"type":["object","null"],"description":"按图层中心运动轨迹绘制渐隐尾迹。life 为秒，width 为角色像素，颜色默认沿用图层。","additionalProperties":false,"properties":{"life":{"type":"number","minimum":0.05,"maximum":1,"default":0.25},"width":{"type":"number","minimum":0.5,"maximum":20,"default":2},"color":{"type":"string","pattern":"^#[0-9a-fA-F]{6}$"}}},
        "role":{"type":"string","enum":["decoration","head","eyes","mouth","hair","cloth","arm","palm"],"description":"默认 decoration。以 head 挂点叠放头、眼、嘴和头发，eyes 跟随视线眨眼，mouth 随哈欠张开。cloth 在键盘后。arm 和 palm 只能用 left/right 常驻像素图，每侧各一张，按 hands.mode 显示，arm 从图左肩端拉伸到图右掌心，size 为厚度，palm 的 size 为最大边。skin、arm、palm 不用动效字段。其他层可设 rotation 固定角度、swing 摆幅角度、pivotX/Y 归一化转轴、moveX/Y 位移幅度、period 周期（常驻为秒，动作按时长比例），start/end 为动作显示区间 [0,1)，可叠加多段表情。"},
        "rotation":{"type":"number","minimum":-180,"maximum":180},"swing":{"type":"number","minimum":-45,"maximum":45},"period":{"type":"number","minimum":0.2,"maximum":10},"moveX":{"type":"number","minimum":-40,"maximum":40},"moveY":{"type":"number","minimum":-40,"maximum":40},"pivotX":{"type":"number","minimum":0,"maximum":1},"pivotY":{"type":"number","minimum":0,"maximum":1},"start":{"type":"number","minimum":0,"maximum":1},"end":{"type":"number","minimum":0,"maximum":1},
        "x":{"type":"integer","minimum":-100,"maximum":100},
        "y":{"type":"integer","minimum":-100,"maximum":100},
        "size":{"type":"integer","minimum":4,"maximum":160},
        "sheet":{"type":["object","null"],"description":"像素图集逐行从左到右播放，单边不超过 2048，整图不超过 737280 像素，宽高须能整除列数和行数。first 是从 0 开始的起始格，count 默认播放到图集末尾。create_vfx 前后景共用素材，保留各自的 first 和 count。自定义动作随 start 到 end 播放，常驻层按 period 秒循环。不能用于 skin、arm、palm，传 null 取消。","required":["columns","rows"],"additionalProperties":false,"properties":{"columns":{"type":"integer","minimum":1,"maximum":240},"rows":{"type":"integer","minimum":1,"maximum":240},"first":{"type":"integer","minimum":0,"maximum":57599,"default":0},"count":{"type":"integer","minimum":1,"maximum":57600}}},
        "color":{"type":"string","pattern":"^#[0-9A-Fa-f]{6}$"},
        "asset":{"type":"string","description":"内置符号或 upload_asset、create_vfx 返回的 asset:<id> 引用。角色配置不直接携带像素正文。"}
      }
    }}
  }
})";
struct Tool { const wchar_t* name; const wchar_t* description; const wchar_t* field; bool activate = false; };
constexpr Tool tools[] = {
    {L"get_character_schema", L"查看角色参数和示例", nullptr},
    {L"list_assets", L"列出内置门派和饰品", nullptr},
    {L"get_vfx_skill", L"读取 craft-pixel-vfx-composable 桌宠版创作指引、特效配方和图层绑定方法。无需另装技能或 Node.js。", nullptr},
    {L"create_vfx", L"本机生成并保存一份透明像素动画图集。将返回的 layers 加进 create_character 或 patch_character，不用重复上传，不会自动改动角色。", nullptr},
    {L"list_user_assets", L"列出用户像素素材和引用它们的角色 usedBy。indexed 为 false 表示文件未记入索引。未引用的素材也可能是用户保留的作品。", nullptr},
    {L"delete_asset", L"仅按用户明确指定的 id 删除一份未引用素材。先用 list_user_assets 核对，传 id 原值，不加 asset:。", L"id"},
    {L"upload_asset", L"上传一份独立像素素材。返回对象中的 asset 字段已经是完整引用，创建角色时必须原样复制，不要再次添加 asset: 前缀", nullptr},
    {L"list_characters", L"列出自定义角色和当前选择", nullptr},
    {L"preview_character", L"桌面试穿十五秒，不加入角色库", L"character"},
    {L"create_character", L"创建角色，不覆盖同名角色", L"character", true},
    {L"update_character", L"按名称更新完整角色", L"character", true},
    {L"activate_character", L"切换已保存的角色", L"name"},
    {L"rename_character", L"按原名 name 改为 newName，保留当前激活状态，不能覆盖同名角色", L"name"},
    {L"delete_character", L"只删除用户指定的单个自定义角色，保留全部素材。删除当前角色时切回基础门派。", L"name"},
    {L"get_character", L"读取当前角色完整参数，内置角色返回基础模板", nullptr},
    {L"get_scene_layout", L"读取桌宠静止布局，不含实时输入。场景坐标乘 png.scale 再加 png.x/y 对应 PNG 像素。skinLocalBounds 乘 scale 再加 origin 为静止底图范围。", nullptr},
    {L"capture_character", L"获取桌宠独立静止画布的透明 PNG，不采集桌面或实时按键", nullptr},
    {L"play_action", L"在当前桌宠播放一次动作和对应表情图层", L"action"},
    {L"patch_character", L"按名称局部更新，hands、desk、devices 按字段合并，传 null 恢复默认。layers 按 index 从 0 合并，末尾可追加完整图层。", L"name", true},
    {L"reset_character", L"切回当前角色的内置门派，保留所有自定义角色", nullptr},
    {L"export_character", L"导出完整角色配置", L"name"}
};

// 列表和调用共用同一组工具，禁止透传任意宿主命令。
JsonObject listTools() {
    JsonArray array;
    for (const auto& tool : tools) {
        JsonObject item;
        item.SetNamedValue(L"name", JsonValue::CreateStringValue(tool.name));
        item.SetNamedValue(L"description", JsonValue::CreateStringValue(tool.description));
        auto input = JsonObject::Parse(LR"({"type":"object","properties":{},"additionalProperties":false})");
        if (tool.field) {
            auto props = input.GetNamedObject(L"properties");
            const std::wstring_view field(tool.field);
            if (field == L"action")
                props.SetNamedValue(tool.field, JsonObject::Parse(schema).GetNamedObject(L"properties").GetNamedObject(L"touch"));
            else if (field == L"id")
                props.SetNamedValue(tool.field, JsonObject::Parse(LR"({"type":"string","pattern":"^[a-z0-9][a-z0-9_-]{0,41}$"})"));
            else if (field == L"name")
                props.SetNamedValue(tool.field, JsonObject::Parse(LR"({"type":"string","maxLength":24})"));
            else props.SetNamedValue(tool.field, JsonObject::Parse(schema));
            if (tool.activate) props.SetNamedValue(L"activate", JsonObject::Parse(LR"({"type":"boolean"})"));
            JsonArray required;
            required.Append(JsonValue::CreateStringValue(tool.field));
            if (std::wstring_view(tool.name) == L"rename_character") {
                props.SetNamedValue(L"newName", JsonObject::Parse(LR"({"type":"string","minLength":1,"maxLength":24})"));
                required.Append(JsonValue::CreateStringValue(L"newName"));
            }
            // 局部更新沿用角色字段范围，只要求指定图层序号。
            if (std::wstring_view(tool.name) == L"patch_character") {
                auto patch = JsonObject::Parse(schema);
                patch.Remove(L"required");
                auto fields = patch.GetNamedObject(L"properties");
                fields.Remove(L"version");
                fields.Remove(L"name");
                fields.GetNamedObject(L"hands").Remove(L"required");
                for (const auto key : {L"hands", L"desk", L"devices"})
                    fields.GetNamedObject(key).SetNamedValue(L"type", JsonArray::Parse(LR"(["object","null"])"));
                auto layer = fields.GetNamedObject(L"layers").GetNamedObject(L"items");
                layer.SetNamedValue(L"required", JsonArray::Parse(LR"(["index"])"));
                layer.GetNamedObject(L"properties").SetNamedValue(L"index", JsonObject::Parse(LR"({"type":"integer","minimum":0,"maximum":11})"));
                props.SetNamedValue(L"patch", patch);
                required.Append(JsonValue::CreateStringValue(L"patch"));
            }
            input.SetNamedValue(L"required", required);
        } else if (std::wstring_view(tool.name) == L"create_vfx") {
            input = vfx::inputSchema();
        } else if (std::wstring_view(tool.name) == L"upload_asset") {
            auto props = input.GetNamedObject(L"properties");
            props.SetNamedValue(L"asset", JsonObject::Parse(LR"({"type":"string","description":"宽:高:小写十六进制RGBA像素，单边不超过 2048，总像素不超过 737280。动画图集按行等分，原样使用返回的 asset 字段。"})"));
            props.SetNamedValue(L"id", JsonObject::Parse(LR"({"type":"string","maxLength":42})"));
            input.SetNamedValue(L"required", JsonArray::Parse(LR"(["asset"] )"));
        }
        if (std::wstring_view(tool.name) == L"delete_character" || std::wstring_view(tool.name) == L"delete_asset")
            item.SetNamedValue(L"annotations", JsonObject::Parse(LR"({"destructiveHint":true,"readOnlyHint":false})"));
        item.SetNamedValue(L"inputSchema", input);
        array.Append(item);
    }
    JsonObject result;
    result.SetNamedValue(L"tools", array);
    return result;
}

// 参数说明与特效渲染留在 MCP 线程，用户数据只由 QML 角色库读写。
JsonObject call(const JsonObject& params, const Invoke& invoke) {
    const auto name = params.GetNamedString(L"name");
    const Tool* selected = nullptr;
    for (const auto& tool : tools) if (name == tool.name) selected = &tool;
    if (!selected) throw std::invalid_argument("tool");
    auto result = JsonObject::Parse(LR"({"content":[{"type":"text"}]})");
    hstring text;
    if (name == L"get_character_schema") {
        auto data = JsonObject::Parse(LR"({"example":{"version":1,"base":"cangjian","name":"小剑客","line":"一起练剑吧","touch":"hop","layers":[{"anchor":"head","when":"always","x":0,"y":-8,"size":24,"color":"#bc852f","asset":"♛"}]}})");
        data.SetNamedValue(L"character", JsonObject::Parse(schema));
        data.SetNamedValue(L"assetLimits", JsonObject::Parse(LR"({"maxSide":2048,"maxPixels":737280})"));
        data.SetNamedValue(L"vfx", JsonObject::Parse(LR"({"skill":"craft-pixel-vfx-composable","guide":"get_vfx_skill","generate":"create_vfx"})"));
        text = data.Stringify();
    } else if (name == L"get_vfx_skill") {
        text = vfx::guide();
    } else if (name == L"list_assets") {
        auto data = JsonObject::Parse(LR"({"symbols":["★","♥","✦","♛","⚔","❀"]})");
        data.SetNamedValue(L"bases", JsonObject::Parse(schema).GetNamedObject(L"properties").GetNamedObject(L"base").GetNamedArray(L"enum"));
        text = data.Stringify();
    } else {
        JsonObject request;
        request.SetNamedValue(L"method", JsonValue::CreateStringValue(name));
        request.SetNamedValue(L"args", params.GetNamedObject(L"arguments", JsonObject{}));
        const auto reply = name == L"create_vfx" ? vfx::create(request.GetNamedObject(L"args"), invoke)
            : JsonObject::Parse(to_hstring(invoke(to_string(request.Stringify()))));
        if (reply.HasKey(L"error")) {
            result.SetNamedValue(L"isError", JsonValue::CreateBooleanValue(true));
            text = reply.GetNamedString(L"error");
        } else if (name == L"capture_character") {
            auto image = JsonObject::Parse(LR"({"content":[{"type":"image","mimeType":"image/png"}]})");
            image.GetNamedArray(L"content").GetObjectAt(0).SetNamedValue(L"data", reply.GetNamedValue(L"result"));
            return image;
        } else text = reply.GetNamedValue(L"result").Stringify();
    }
    result.GetNamedArray(L"content").GetObjectAt(0).SetNamedValue(L"text", JsonValue::CreateStringValue(text));
    return result;
}

// 只协商支持无状态 HTTP 的版本，不建立长连接会话。
JsonObject initialize(const JsonObject& params) {
    auto result = JsonObject::Parse(LR"({"capabilities":{"tools":{},"resources":{}},"serverInfo":{"name":"xiaoji-pet"}})");
    auto version = params.GetNamedString(L"protocolVersion", L"");
    if (version != L"2025-03-26" && version != L"2025-06-18") version = L"2025-11-25";
    result.SetNamedValue(L"protocolVersion", JsonValue::CreateStringValue(version));
    result.GetNamedObject(L"serverInfo").SetNamedValue(L"version", JsonValue::CreateStringValue(to_hstring(XIAOJI_PLUGIN_VERSION)));
    return result;
}
}

// 每个 HTTP 请求只接受一条 JSON-RPC 消息，通知不产生响应体。
std::string dispatch(const std::string& body, const Invoke& invoke) {
    auto reply = JsonObject::Parse(LR"({"jsonrpc":"2.0","id":null})");
    int code = -32700;
    try {
        const auto request = JsonObject::Parse(to_hstring(body));
        code = -32600;
        if (request.GetNamedString(L"jsonrpc") != L"2.0") throw std::invalid_argument("rpc");
        const auto method = request.GetNamedString(L"method");
        if (!request.HasKey(L"id")) return {};
        const auto id = request.GetNamedValue(L"id");
        if (id.ValueType() != JsonValueType::String && id.ValueType() != JsonValueType::Number)
            throw std::invalid_argument("id");
        reply.SetNamedValue(L"id", id);
        code = -32602;
        JsonObject result;
        if (method == L"initialize") result = initialize(request.GetNamedObject(L"params"));
        else if (method == L"resources/list") {
            result = JsonObject::Parse(LR"({"resources":[{"name":"craft-pixel-vfx-composable","description":"江湖啾伴像素特效创作技能","mimeType":"text/markdown"}]})");
            result.GetNamedArray(L"resources").GetObjectAt(0).SetNamedValue(L"uri", JsonValue::CreateStringValue(vfx::uri));
        } else if (method == L"resources/templates/list") {
            result = JsonObject::Parse(LR"({"resourceTemplates":[]})");
        } else if (method == L"resources/read") {
            // 只允许读取内置说明，客户端给出的 URI 不会作为文件路径或网络地址使用。
            if (request.GetNamedObject(L"params").GetNamedString(L"uri") != vfx::uri) {
                code = -32002;
                throw std::invalid_argument("resource");
            }
            result = JsonObject::Parse(LR"({"contents":[{"mimeType":"text/markdown"}]})");
            auto content = result.GetNamedArray(L"contents").GetObjectAt(0);
            content.SetNamedValue(L"uri", JsonValue::CreateStringValue(vfx::uri));
            content.SetNamedValue(L"text", JsonValue::CreateStringValue(vfx::guide()));
        }
        else if (method == L"tools/list") result = listTools();
        else if (method == L"tools/call") result = call(request.GetNamedObject(L"params"), invoke);
        else if (method != L"ping") { code = -32601; throw std::invalid_argument("method"); }
        reply.SetNamedValue(L"result", result);
    } catch (...) {
        JsonObject error;
        error.SetNamedValue(L"code", JsonValue::CreateNumberValue(code));
        error.SetNamedValue(L"message", JsonValue::CreateStringValue(code == -32601 ? L"未知方法" :
            code == -32002 ? L"未找到内置资源" : code == -32602 ? L"工具参数或返回数据无效" : L"JSON-RPC 消息无效"));
        reply.SetNamedValue(L"error", error);
    }
    return to_string(reply.Stringify());
}
}
