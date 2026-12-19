#pragma once
#include "Mcp.h"
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Data.Json.h>

namespace pet::vfx {
using winrt::Windows::Data::Json::JsonObject;

inline constexpr auto uri = L"xiaoji://skills/craft-pixel-vfx-composable/SKILL.md";
// 工具和 MCP 资源共用同一份桌宠版创作指引。
winrt::hstring guide();
// 只描述本地渲染器支持的纯数据参数。
JsonObject inputSchema();
// 在现有 MCP 线程生成一张图集，通过角色库保存，只向客户端返回引用和图层。
JsonObject create(const JsonObject& args, const Invoke& invoke);
}
