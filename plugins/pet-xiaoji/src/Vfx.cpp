#include "Vfx.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <random>
#include <string_view>
#include <vector>

namespace pet::vfx {
using namespace winrt;
using namespace Windows::Data::Json;

namespace {
using Palette = std::array<std::wstring_view, 7>;
// 仅使用 Anormal VFX Pix 成品色板，许可随插件 third_party/anormal-vfx-pix 分发。
struct Scheme { const wchar_t* id; Palette colors; };
constexpr Scheme schemes[] = {
    {L"mono", {L"#0d0f14", L"#2a2f3a", L"#4a5262", L"#737d90", L"#a3acbd", L"#d4d9e3", L"#ffffff"}}, // 白模
    {L"azure", {L"#070418", L"#18104a", L"#322596", L"#2c6fe0", L"#45dcff", L"#bcf7ff", L"#ffffff"}}, // 霁蓝
    {L"aurum", {L"#140c04", L"#3d2508", L"#7a4a12", L"#bf7d1f", L"#f0b43c", L"#ffe7a3", L"#fffaf0"}}, // 鎏金
    {L"crimson", {L"#14040a", L"#3d0a16", L"#7a1424", L"#c22a32", L"#ff5a4e", L"#ffb3a1", L"#fff3ee"}}, // 绯红
    {L"jade", {L"#04120f", L"#0b3029", L"#145a4a", L"#21907a", L"#4fd1ae", L"#b4f5e1", L"#f4fffb"}}, // 青玉
    {L"amethyst", {L"#0b0518", L"#22103f", L"#43207a", L"#7140c2", L"#a874ff", L"#dcc6ff", L"#fbf7ff"}}, // 紫晶
    {L"ink", {L"#050506", L"#0e0e11", L"#1b1b20", L"#2e2e35", L"#4c4c55", L"#8a8a93", L"#efece4"}}, // 墨色
    {L"elem_fire", {L"#1c0710", L"#59131e", L"#a8241d", L"#e3561e", L"#ff9524", L"#ffe15e", L"#fffbe0"}}, // 烈焰火
    {L"elem_ice", {L"#061126", L"#102b59", L"#1a5596", L"#2c93d4", L"#68e1ff", L"#ccf9ff", L"#ffffff"}}, // 寒霜冰
    {L"elem_thunder", {L"#11072e", L"#2b1670", L"#4d32cc", L"#4c7cf5", L"#7be8ff", L"#e2fcff", L"#fffff0"}}, // 高压雷
    {L"elem_venom", {L"#130a21", L"#1d3823", L"#2d6e28", L"#5bb828", L"#a8ee36", L"#e4ff82", L"#fbffe0"}}, // 剧毒绿
    {L"elem_void", {L"#05010d", L"#1d073b", L"#4f127a", L"#9924a8", L"#e64292", L"#ff99cc", L"#fff0fa"}}, // 虚空紫
    {L"elem_holy", {L"#1c1205", L"#4a300c", L"#8f5f16", L"#d49a24", L"#ffd24d", L"#fff0a6", L"#ffffff"}}, // 圣辉金
};
}

// 工具列表与本地读取参数共用同一份范围，避免 AI 猜测颜色名或调整图集行列。
JsonObject inputSchema() {
    auto schema = JsonObject::Parse(LR"({
        "type":"object","additionalProperties":false,"required":["shape"],
        "properties":{
            "shape":{"type":"string","enum":["ribbon","body","projectile","beam","emitter"],"description":"弧形斩击、中心爆发、弹道、光束、循环环绕。"},
            "palette":{"description":"七阶色板名，或自定义七个从暗到亮的 #RRGGBB。","default":"azure","oneOf":[{"type":"string"},{"type":"array","minItems":7,"maxItems":7,"items":{"type":"string","pattern":"^#[0-9A-Fa-f]{6}$"}}]},
            "element":{"type":"string","enum":["none","fire","ice","thunder","venom","void","holy"],"default":"none","description":"粒子运动特征，颜色由 palette 决定。"},
            "traits":{"type":"array","uniqueItems":true,"maxItems":6,"items":{"type":"string","enum":["afterimage","edge_crackle","glitch_tear","impact_frame","cross_flare","shock_rings"]}},
            "paths":{"type":"array","minItems":1,"maxItems":6,"description":"斩击、弹道或光束的三次贝塞尔路径。每条为 [起点x,y,控制点1x,y,控制点2x,y,终点x,y]，从左上到右下为 0 到 1。","items":{"type":"array","minItems":8,"maxItems":8,"items":{"type":"number","minimum":0,"maximum":1}}},
            "plane":{"type":"string","enum":["front","back","split"],"default":"front","description":"split 返回同一图集上同步的后景和前景层。"},
            "seed":{"type":"integer","minimum":0,"maximum":2147483647,"default":1},
            "frameCount":{"type":"integer","minimum":4,"maximum":120,"default":24},
            "frameSize":{"type":"integer","minimum":32,"maximum":240,"description":"单帧正方形边长，省略时依图集容量自动选择，默认最高 96。整张含空格不超过 737280 像素，单边不超过 2048。"}
        }
    })");
    JsonArray ids;
    for (const auto& scheme : schemes) ids.Append(JsonValue::CreateStringValue(scheme.id));
    schema.GetNamedObject(L"properties").GetNamedObject(L"palette").GetNamedArray(L"oneOf")
        .GetObjectAt(0).SetNamedValue(L"enum", ids);
    return schema;
}

// 直连 JSON-RPC 的客户端也能单独读到同样的创作步骤、参数和可用示例。
hstring guide() {
    return LR"(---
name: craft-pixel-vfx-composable
description: 江湖啾伴适配版，用本机 create_vfx 制作透明像素特效并绑定到角色动作。
---

先看角色配色和动作时间轴。已有角色用 export_character 读取，保留原有动作、身体和其他图层。
1. 选色。palette 可选 mono 白模、azure 蓝、aurum 金、crimson 红、jade 青绿、amethyst 紫、ink 墨色、elem_fire、elem_ice、elem_thunder、elem_venom、elem_void、elem_holy。也能传七个从暗边到高光的十六进制颜色。
2. 选元素粒子。element 可选 fire 火星、ice 冰晶、thunder 电弧、venom 毒泡、void 向心微粒、holy 星屑，省略即无粒子。粒子沿用色板。相同 seed 可重现运动。
3. 配动态修饰。traits 可叠加 afterimage 残影、edge_crackle 边缘闪电、glitch_tear 水平错位、impact_frame 瞬间增亮、cross_flare 星芒、shock_rings 冲击环。建议先选一两项，待机避免闪光。
4. 选形态。shape 为 ribbon 斩击、body 爆发、projectile 飞弹、beam 光束或 emitter 循环环绕。斩击、飞弹、光束可用 paths 画多条独立曲线。plane 为 front、back 或 split。让主体从角色身后绕到身前时选 split，避免挡脸。
5. 调用 create_vfx。只传配方，无需脚本、文件、Node.js 或额外上传。返回的 layers 已包含素材引用和播放帧段。工具只保存素材，不更改角色。

招牌动作示例
{"shape":"ribbon","palette":"aurum","element":"fire","traits":["afterimage","cross_flare"],"plane":"split","paths":[[0.12,0.72,0.16,0.03,0.85,0.07,0.91,0.62]]}
待机示例
{"shape":"emitter","palette":"jade","element":"holy","plane":"split","frameCount":32,"seed":7}

新建时把返回的图层放到 character.layers 末尾。已有角色用 patch_character，给每层补上从零开始的 index，修改旧效果时沿用原位置。每个角色最多 12 层。split 两层保持不同的 plane、sheet.first 和相同的 when、start、end，两个图层共用一个 asset。不要把像素正文塞进角色。
默认一次性图层绑定 signature，循环环绕绑定 always。自定义动作把 when 改成 actions 中的具体名字，如 custom_slash。先蓄力，再让特效在 start 0.25 到 end 0.85 间播完，最后收势。常驻循环用 period 秒控制。需要跟手时改 anchor 为 left 或 right，配合 x、y、size 调位置。保存后用 play_action 播放具体动作名，静态截图不能确认动画效果。
本工具只生成桌宠 2D 图集。另有现成透明图集时可用 upload_asset 上传。不要自动删除旧素材。

create_vfx 参数
)" + inputSchema().Stringify();
}

namespace {
constexpr double tau = 6.283185307179586;
struct Point { double x, y; };
using Path = std::array<double, 8>;
struct Recipe {
    hstring shape, element, plane;
    std::array<hstring, 7> colors;
    std::vector<hstring> traits;
    std::vector<Path> paths;
    int seed, count, side, columns, rows;

    // 修饰只影响当前配方，不在两次调用之间共享状态。
    bool has(const wchar_t* trait) const {
        return std::find(traits.begin(), traits.end(), trait) != traits.end();
    }
};

// 只接受枚举声明的值，直接 POST 也不能绕过工具参数范围。
hstring choice(const JsonObject& spec, const hstring& value) {
    for (const auto& item : spec.GetNamedArray(L"enum"))
        if (item.GetString() == value) return value;
    throw L"形态、元素、色板、修饰或前后景选项无效，请查看 get_vfx_skill";
}

// 先校验范围与整数性再转换，杜绝外部数值直接参与图集内存分配。
int integer(const JsonObject& args, const JsonObject& props, const wchar_t* key, int fallback = 0) {
    const auto spec = props.GetNamedObject(key);
    const auto value = args.HasKey(key) ? args.GetNamedNumber(key) : spec.GetNamedNumber(L"default", fallback);
    if (!std::isfinite(value) || value != std::floor(value)
        || value < spec.GetNamedNumber(L"minimum") || value > spec.GetNamedNumber(L"maximum"))
        throw L"帧数、单帧边长或随机种子超出范围，请查看 get_vfx_skill";
    return static_cast<int>(value);
}

// 自定义色板按给定顺序从暗到亮使用，输出时统一为小写 RGBA。
void readPalette(Recipe& r, const JsonObject& args) {
    if (!args.HasKey(L"palette") || args.GetNamedValue(L"palette").ValueType() == JsonValueType::String) {
        const auto name = args.GetNamedString(L"palette", L"azure");
        for (const auto& scheme : schemes) {
            if (name != scheme.id) continue;
            for (size_t i = 0; i < r.colors.size(); ++i) r.colors[i] = hstring(scheme.colors[i]);
            return;
        }
        throw L"未知色板，请查看 get_vfx_skill";
    }
    const auto colors = args.GetNamedArray(L"palette");
    if (colors.Size() != r.colors.size()) throw L"自定义色板需要七种颜色";
    for (uint32_t i = 0; i < colors.Size(); ++i) {
        auto color = colors.GetStringAt(i);
        if (color.size() != 7 || color[0] != L'#' || std::wstring_view(color).find_first_not_of(L"0123456789abcdefABCDEF", 1) != std::wstring_view::npos)
            throw L"色板颜色应为 #RRGGBB";
        r.colors[i] = color;
    }
}

// 分景把后景、前景依次写入同一张图。即使最后一行未排满也按完整尺寸核算容量。
Recipe readRecipe(const JsonObject& args) {
    const auto props = inputSchema().GetNamedObject(L"properties");
    for (const auto& field : args)
        if (!props.HasKey(field.Key())) throw L"未知特效参数，请查看 get_vfx_skill";
    Recipe r{};
    r.shape = choice(props.GetNamedObject(L"shape"), args.GetNamedString(L"shape"));
    r.element = choice(props.GetNamedObject(L"element"), args.HasKey(L"element") ? args.GetNamedString(L"element") : L"none");
    r.plane = choice(props.GetNamedObject(L"plane"), args.HasKey(L"plane") ? args.GetNamedString(L"plane") : L"front");
    r.seed = integer(args, props, L"seed");
    r.count = integer(args, props, L"frameCount");
    const int cells = r.count * (r.plane == L"split" ? 2 : 1);
    r.columns = static_cast<int>(std::ceil(std::sqrt(cells)));
    r.rows = (cells + r.columns - 1) / r.columns;
    const int limit = std::min(2048 / r.columns, static_cast<int>(std::sqrt(737280 / (r.columns * r.rows))));
    r.side = integer(args, props, L"frameSize", std::min(96, limit));
    if (r.side > limit) throw L"图集超出素材容量，请省略 frameSize 自动适配，或减少 frameCount";
    readPalette(r, args);
    if (args.HasKey(L"traits")) {
        const auto traits = args.GetNamedArray(L"traits");
        const auto spec = props.GetNamedObject(L"traits");
        if (traits.Size() > spec.GetNamedNumber(L"maxItems")) throw L"特效修饰数量超出范围";
        for (const auto& value : traits) {
            const auto id = choice(spec.GetNamedObject(L"items"), value.GetString());
            if (r.has(id.c_str())) throw L"特效修饰不能重复";
            r.traits.push_back(id);
        }
    }
    if (args.HasKey(L"paths")) {
        if (r.shape == L"body" || r.shape == L"emitter") throw L"中心爆发和循环环绕不使用 paths";
        const auto paths = args.GetNamedArray(L"paths");
        if (!paths.Size() || paths.Size() > props.GetNamedObject(L"paths").GetNamedNumber(L"maxItems"))
            throw L"请提供一到六条曲线";
        for (const auto& value : paths) {
            const auto points = value.GetArray();
            Path path{};
            if (points.Size() != path.size()) throw L"每条曲线需要四对坐标";
            for (uint32_t i = 0; i < points.Size(); ++i) {
                path[i] = points.GetNumberAt(i);
                if (!std::isfinite(path[i]) || path[i] < 0 || path[i] > 1) throw L"曲线坐标应在 0 到 1 之间";
            }
            r.paths.push_back(path);
        }
    } else if (r.shape == L"ribbon") r.paths.push_back({.08,.67, .08,.02, .87,.05, .94,.69});
    else if (r.shape == L"projectile") r.paths.push_back({.12,.72, .32,.14, .63,.13, .89,.42});
    else if (r.shape == L"beam") r.paths.push_back({.08,.60, .36,.54, .65,.48, .92,.42});
    return r;
}

// 位置和半径均按单帧边长归一化，同一配方可在不同分辨率下重画。
Point offset(Point p, double angle, double radius, double aspect = 1) {
    return {p.x + radius * std::cos(angle), p.y + radius * std::sin(angle) * aspect};
}

// 四点曲线共用于笔触、弹道和光束，取样始终落在控制点范围内。
Point curve(const Path& p, double t) {
    const double s = 1 - t, a = s*s*s, b = 3*s*s*t, c = 3*s*t*t, d = t*t*t;
    return {a*p[0] + b*p[2] + c*p[4] + d*p[6], a*p[1] + b*p[3] + c*p[5] + d*p[7]};
}

struct Frame {
    const Recipe& recipe;
    std::vector<int> levels;
    int dim = 0;

    // 单景只分配一格，分景的两格共用动作时间，透明像素用 -1 与最暗色分开。
    explicit Frame(const Recipe& r) : recipe(r), levels(r.side*r.side*(r.plane == L"split" ? 2 : 1), -1) {}

    // 笔触只写亮度。多次覆盖保留较亮的像素，前后景分别处理遮挡。
    void dot(Point p, double radius, int level, bool back) {
        const int n = recipe.side;
        const int start = !back && recipe.plane == L"split" ? n*n : 0;
        const double x = p.x*(n-1), y = p.y*(n-1), rad = std::max(.73, radius*n);
        for (int j = std::max(0, static_cast<int>(y-rad)); j < n && j <= y+rad; ++j) {
            for (int i = std::max(0, static_cast<int>(x-rad)); i < n && i <= x+rad; ++i) {
                const double distance = ((x-i)*(x-i) + (y-j)*(y-j)) / (rad*rad);
                if (distance > 1) continue;
                auto& px = levels[start + j*n + i];
                px = std::max(px, std::max(0, level - dim - static_cast<int>(distance * std::min(4., rad*.7))));
            }
        }
    }

    // 星芒逐段收细，长度随主体或粒子寿命变化。
    void star(Point p, double span, bool back) {
        for (int k = 0; k < 4; ++k)
            for (int i = 0; i <= 24; ++i) {
                const double t = i/24.;
                dot(offset(p, k*tau/4, t*span, 1.25), (1-t)*(1-t)*span*.22, 6-i/7, back);
            }
    }

    // 环绕以椭圆远近分景，斩击和飞弹则沿路径从后方进入前景。
    Point shape(double t) {
        constexpr Point center{.5,.5};
        const double strength = std::sin(t*tau/2);
        if (recipe.shape == L"emitter") {
            for (int i = 0; i < 3; ++i) {
                for (int j = 0; j <= 64; ++j) {
                    const double s = j/64., a = tau*(t + i/3. - .18*(1-s));
                    dot(offset(center, a, .41, .38), .026*s*s, 1+int(5*s), std::sin(a)<0);
                }
            }
            return offset(center, tau*t, .41, .38);
        }
        if (recipe.shape == L"body") {
            const double reach = .42*(1 - (1-t)*(1-t)*(1-t));
            for (int i = 0; i < 16; ++i) {
                const double angle = tau*i/16 + .24*t;
                for (int j = 0; j < 48; ++j) {
                    const double s = j/47., r = reach*(t*t + s*(1-t*t))*(i%2 ? .64 : 1);
                    dot(offset(center, angle, r), .05*(1-s)*(1-t), 6-j/14, std::sin(angle)<0);
                }
            }
            dot(center, .12*std::pow(1-t, 3), 6, false);
            return center;
        }
        const bool beam = recipe.shape == L"beam", ribbon = recipe.shape == L"ribbon";
        const double head = beam ? std::min(1., t*5) : 1-(1-t)*(1-t);
        const double tail = beam ? 0. : std::max(0., head - (ribbon ? .79 : .34)*(1-t*t));
        const int steps = recipe.side*3;
        for (const auto& path : recipe.paths) {
            for (int j = 0; j <= steps; ++j) {
                const double s = double(j)/steps, u = tail + (head-tail)*s;
                const auto p = curve(path, u);
                const double radius = beam ? .036*strength : ribbon ? .057*strength*std::sin(s*tau/2) : .045*s*s;
                dot(p, radius, beam || ribbon ? 6 : 2+int(4*s), u<.42);
                // 斩击在主刃背面留一道断开的细刃，尾部先消散。
                if (ribbon && s>.2 && s<.89) dot({p.x, p.y+radius*1.28+.018}, .006, 3, u<.42);
            }
            if (!ribbon) dot(curve(path, head), .059*strength, 6, head<.42);
        }
        return curve(recipe.paths.front(), head);
    }

    // 按粒子序号固定初始方向和寿命，逐帧推进位置，避免每一帧随机跳点。
    void particles(double t, Point origin) {
        const auto& element = recipe.element;
        if (element == L"none") return;
        std::minstd_rand rng(static_cast<unsigned>(recipe.seed) + 1);
        std::uniform_real_distribution<double> random(0, 1);
        for (int i = 0; i < 28; ++i) {
            const double phase = random(rng), angle = random(rng)*tau, reach = .06 + .16*random(rng);
            const double age = std::fmod(t*2 + phase, 1.);
            const double power = std::sin(age*tau/2);
            const auto pos = offset(origin, angle, reach*(element == L"void" ? 1-age : age));
            const bool back = std::sin(angle)<0;
            if (element == L"fire") {
                dot({pos.x+.014*std::sin(age*12+angle), pos.y-.17*age}, .018*(1-age), 6-int(age*5), back);
            } else if (element == L"ice") {
                for (int j = -3; j <= 3; ++j)
                    dot(offset(pos, angle, j*.009*power), .012*(1-std::abs(j)/3.), 6-std::abs(j), back);
            } else if (element == L"thunder") {
                if (i < 8) for (int j = 0; j < 30; ++j) {
                    const auto p = offset(origin, angle, reach*power*j/30.);
                    dot(offset(p, angle+tau/4, .013*std::sin(j*.6+angle+tau*age)), .005, 6-j/9, back);
                }
            } else if (element == L"venom") {
                const Point bubble{pos.x, pos.y-.12*age};
                for (int j = 0; j < 18; ++j) dot(offset(bubble, j*tau/18, .021*power), .004, j>9 ? 5 : 2, back);
            } else if (element == L"holy") {
                if (i < 12) star(pos, .036*power, back);
            } else dot(pos, .016*power, 2+int(4*age), back);
        }
    }

    // 动态修饰独立于形态，冲击帧只提亮已有像素，不在桌面上绘制整屏闪光。
    void decorate(double t, Point head) {
        if (recipe.has(L"cross_flare")) star(head, .135*std::pow(std::sin(t*tau/2), 4), false);
        if (recipe.has(L"shock_rings")) {
            for (int k = 0; k < 2; ++k) {
                const double age = (t-.15*k)/.85;
                if (age < 0 || age > 1) continue;
                for (int j = 0; j < 4*recipe.side; ++j) {
                    const double a = tau*j/(4*recipe.side);
                    dot(offset({.5,.6}, a, .45*std::sqrt(age), .45), .018*(1-age), 5-int(4*age), std::sin(a)<0);
                }
            }
        }
        const bool crackle = recipe.has(L"edge_crackle"), glitch = recipe.has(L"glitch_tear");
        const bool flash = recipe.has(L"impact_frame") && std::abs(t-.4) <= .51/recipe.count;
        if (!crackle && !glitch && !flash) return;
        const int n = recipe.side;
        const auto source = levels;
        std::fill(levels.begin(), levels.end(), -1);
        for (int row = 0; row < static_cast<int>(source.size())/n; ++row) {
            const int y = row%n;
            const double wave = std::sin(int(y*24/n)*5.2 + t*tau*3 + recipe.seed);
            const int dx = glitch && std::abs(wave)>.9 ? int(.065*n*wave) : 0;
            for (int x = 0; x < n; ++x) {
                int v = source[row*n+x];
                if (v<0 || x+dx<0 || x+dx>=n) continue;
                if (crackle && x>0 && x<n-1 && (source[row*n+x-1]<0 || source[row*n+x+1]<0)
                    && std::sin(.8*x+1.2*y+t*tau*6)>.13) v = 6;
                levels[row*n+x+dx] = std::min(6, v + (flash ? 2 : 0));
            }
        }
    }
};

// 色板只在输出时生效。循环采用半开时间区间，单次动作首尾淡入淡出。
std::string render(const Recipe& r) {
    const int width = r.columns*r.side, height = r.rows*r.side;
    std::string raw = std::to_string(width) + ":" + std::to_string(height) + ":";
    const auto prefix = raw.size();
    raw.resize(prefix + width*height*8, '0');
    constexpr char hex[] = "0123456789abcdef";
    std::array<std::string, 7> colors;
    for (size_t i = 0; i < colors.size(); ++i) {
        colors[i] = to_string(r.colors[i]).substr(1);
        for (auto& c : colors[i]) if (c >= 'A' && c <= 'F') c = char(c + ('a'-'A'));
    }
    const bool loop = r.shape == L"emitter", ghosts = r.has(L"afterimage");
    for (int f = 0; f < r.count; ++f) {
        Frame frame(r);
        const double t = double(f)/(loop ? r.count : r.count-1);
        if (ghosts) {
            for (int i = 2; i > 0; --i) {
                double past = t - i*.055;
                if (past < 0 && !loop) continue;
                if (past < 0) past += 1;
                frame.dim = 2*i;
                frame.shape(past);
            }
            frame.dim = 0;
        }
        const auto head = frame.shape(t);
        frame.particles(t, head);
        frame.decorate(t, head);
        const double fade = loop ? 1. : std::min({1., t*10, (1-t)*5});
        for (int i = 0; i < static_cast<int>(frame.levels.size()); ++i) {
            const int level = frame.levels[i];
            if (level < 0 || fade == 0) continue;
            const int cell = f + (i/(r.side*r.side))*r.count;
            const int x = (cell%r.columns)*r.side + i%r.side;
            const int y = (cell/r.columns)*r.side + (i/r.side)%r.side;
            char* pixel = raw.data() + prefix + (y*width + x)*8;
            std::copy_n(colors[level].data(), 6, pixel);
            const int alpha = int(fade*std::min(255, 80+level*38));
            pixel[6] = hex[alpha/16];
            pixel[7] = hex[alpha%16];
        }
    }
    return raw;
}

// 只返回可直接放入角色的图层，不重复回传像素。分景两层共用一次写入的素材引用。
JsonArray layers(const Recipe& r, const IJsonValue& asset) {
    const bool split = r.plane == L"split";
    JsonArray result;
    for (int i = 0; i < (split ? 2 : 1); ++i) {
        auto layer = JsonObject::Parse(LR"({"anchor":"body","when":"signature","x":0,"y":0,"size":120,"sheet":{}})");
        layer.SetNamedValue(L"asset", asset);
        layer.SetNamedValue(L"plane", JsonValue::CreateStringValue(split ? (i ? L"front" : L"back") : r.plane.c_str()));
        layer.SetNamedValue(L"color", JsonValue::CreateStringValue(r.colors[4]));
        if (r.shape == L"emitter") {
            layer.SetNamedValue(L"when", JsonValue::CreateStringValue(L"always"));
            layer.SetNamedValue(L"period", JsonValue::CreateNumberValue(2));
        }
        auto sheet = layer.GetNamedObject(L"sheet");
        sheet.SetNamedValue(L"columns", JsonValue::CreateNumberValue(r.columns));
        sheet.SetNamedValue(L"rows", JsonValue::CreateNumberValue(r.rows));
        sheet.SetNamedValue(L"first", JsonValue::CreateNumberValue(i*r.count));
        sheet.SetNamedValue(L"count", JsonValue::CreateNumberValue(r.count));
        result.Append(layer);
    }
    return result;
}
}

// 沿用 upload_asset 的分片、编号和写入规则。参数无效时在触碰角色库之前结束。
JsonObject create(const JsonObject& args, const Invoke& invoke) {
    Recipe recipe{};
    try {
        recipe = readRecipe(args);
    } catch (const wchar_t* detail) {
        JsonObject error;
        error.SetNamedValue(L"error", JsonValue::CreateStringValue(detail));
        return error;
    } catch (const hresult_error&) {
        return JsonObject::Parse(LR"({"error":"请提供 shape 并按 get_vfx_skill 的参数类型填写配方"})");
    }
    // 像素正文只含尺寸、冒号和十六进制字符，客户端无法借此向后台传递其他方法或字段。
    const auto request = R"({"method":"upload_asset","args":{"asset":")" + render(recipe) + R"("}})";
    auto reply = JsonObject::Parse(to_hstring(invoke(request)));
    if (!reply.HasKey(L"error")) {
        auto data = reply.GetNamedObject(L"result");
        data.SetNamedValue(L"layers", layers(recipe, data.GetNamedValue(L"asset")));
    }
    return reply;
}
}
