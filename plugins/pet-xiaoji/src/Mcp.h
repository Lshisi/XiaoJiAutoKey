#pragma once
#include <functional>
#include <string>

namespace pet {
// 单次 POST 返回 JSON-RPC 响应；通知返回空串。仅角色工具可以进入插件后台。
using Invoke = std::function<std::string(const std::string&)>;
std::string dispatch(const std::string& body, const Invoke& invoke);
inline constexpr unsigned short port = 27421;
}
