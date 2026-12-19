#include "Mcp.h"
#include <xiaoji/plugin/api.h>
#include <winsock2.h>
#include <windows.h>
#include <roapi.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Data.Json.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <algorithm>
#include <atomic>
#include <charconv>
#include <chrono>
#include <condition_variable>
#include <mutex>
#include <thread>
#include <map>
#include <cctype>
#include <cstring>
#include <memory>

namespace {
using namespace std::chrono_literals;
using namespace winrt::Windows::Data::Json;
using Clock = std::chrono::steady_clock;
constexpr size_t maxBody = 6'000'000;
struct Socket {
    SOCKET value = INVALID_SOCKET;
    // 每个套接字只由其所属线程关闭。
    ~Socket() { if (value != INVALID_SOCKET) closesocket(value); }
};

// 在宿主工作线程临时使用系统 JSON 解析器，不改变宿主已有的 COM 模式。
struct Apartment {
    HRESULT result = RoInitialize(RO_INIT_MULTITHREADED);
    ~Apartment() { if (SUCCEEDED(result)) RoUninitialize(); }
};

struct Service {
    XjHostApi host;
    std::atomic_bool closing{true};
    std::thread worker;
    std::mutex mutex;
    std::condition_variable wake;
    unsigned serial = 0;
    std::wstring answer;
    bool complete = false;
    bool started = false;

    // 单个请求占用一个序号，图层较大时按宿主消息上限拆分，避免向磁盘写入 AI 请求。
    std::string invoke(const std::string& input) {
        std::unique_lock lock(mutex);
        const auto id = ++serial;
        answer.clear();
        complete = false;
        const auto encoded = winrt::to_hstring(input);
        const std::wstring_view data(encoded);
        size_t offset = 0;
        while (offset < data.size() && !closing) {
            size_t end = std::min<size_t>(offset + 48000, data.size());
            if (end < data.size() && data[end-1] >= 0xd800 && data[end-1] <= 0xdbff) --end;
            JsonObject event;
            event.SetNamedValue(L"id", JsonValue::CreateNumberValue(id));
            // 中间分段没有空字符结尾，直接传视图会让 WinRT 创建字符串引用失败并终止宿主。
            // 按明确长度复制为独立字符串，保留上面对 UTF-16 代理对的边界处理。
            const winrt::hstring part(data.substr(offset, end - offset));
            event.SetNamedValue(L"part", JsonValue::CreateStringValue(part));
            event.SetNamedValue(L"done", JsonValue::CreateBooleanValue(end == data.size()));
            const auto bytes = winrt::to_string(event.Stringify());
            if (bytes.size() > 65536) return R"({"error":"角色参数过大"})";
            host.publish_event(host.context, "pet.mcp", bytes.data(), static_cast<uint32_t>(bytes.size()));
            offset = end;
            if (offset < data.size()) wake.wait_for(lock, 15ms, [&]{ return closing.load(); });
        }
        if (!wake.wait_for(lock, 8s, [&]{ return closing || complete; }) || closing)
            return R"({"error":"桌宠未响应，请先查询角色列表再重试"})";
        return winrt::to_string(answer);
    }

    // 只接收当前请求的回执；关闭时唤醒等待线程，避免停用卡住。
    void receive(const JsonObject& payload) {
        std::lock_guard lock(mutex);
        if (closing || complete || payload.GetNamedNumber(L"id") != serial) return;
        answer += payload.GetNamedString(L"part");
        if (answer.size() > maxBody) {
            answer = LR"({"error":"角色数据过大"})";
            complete = true;
        } else complete = payload.GetNamedBoolean(L"done");
        if (complete) wake.notify_one();
    }

    // 每次只处理一条请求并关闭连接，不保留跨客户端的 MCP 会话。
    void respond(SOCKET client, std::string status, const std::string& body = {}) {
        auto bytes = "HTTP/1.1 " + status + "\r\nConnection: close\r\nContent-Type: application/json\r\n"
            "Cache-Control: no-store\r\nContent-Length: " + std::to_string(body.size()) + "\r\n";
        if (status.starts_with("405")) bytes += "Allow: POST\r\n";
        bytes += "\r\n" + body;
        const auto until = Clock::now() + 5s;
        size_t pos = 0;
        while (pos < bytes.size() && !closing && Clock::now() < until) {
            const int sent = send(client, bytes.data()+pos, static_cast<int>(bytes.size()-pos), 0);
            if (sent <= 0) break;
            pos += sent;
        }
    }

    // 限定回环地址和主机头，拒绝浏览器跨站访问、重复头和不明确的消息边界。
    void serve(SOCKET client) {
        DWORD timeout = 250;
        setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<char*>(&timeout), sizeof(timeout));
        setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, reinterpret_cast<char*>(&timeout), sizeof(timeout));
        const auto deadline = Clock::now() + 5s;
        std::string data;
        char buffer[16384];
        // 短超时保证停用可以及时收口，整条请求另有总时限。
        const auto read = [&]() {
            if (closing || Clock::now() >= deadline) return false;
            const int n = recv(client, buffer, sizeof(buffer), 0);
            if (n <= 0) return false;
            data.append(buffer, n);
            return true;
        };
        size_t split;
        while ((split = data.find("\r\n\r\n")) == std::string::npos) {
            if (data.size() > 16384 || !read()) return;
        }
        if (split > 16384) return respond(client,"431 Headers Too Large");
        const auto first = data.find("\r\n");
        const auto line = data.substr(0, first);
        std::map<std::string,std::string> headers;
        for (size_t pos = first+2; pos < split;) {
            const auto end = data.find("\r\n", pos);
            const auto colon = data.find(':', pos);
            if (colon >= end || colon == pos) return respond(client,"400 Bad Request");
            auto key = data.substr(pos, colon-pos);
            auto value = data.substr(colon+1, end-colon-1);
            value.erase(0,value.find_first_not_of(" \t"));
            value.erase(value.find_last_not_of(" \t")+1);
            for (auto& c : key) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
            if (!headers.emplace(key,value).second) return respond(client,"400 Bad Request");
            pos = end+2;
        }
        if (headers.contains("origin") || headers.contains("sec-fetch-site")
            || headers["host"] != "127.0.0.1:" + std::to_string(pet::port))
            return respond(client,"403 Forbidden");
        if (line == "GET /mcp HTTP/1.1" || line == "DELETE /mcp HTTP/1.1")
            return respond(client,"405 Method Not Allowed");
        if (line != "POST /mcp HTTP/1.1") return respond(client,"404 Not Found");
        const auto version = headers["mcp-protocol-version"];
        if (!version.empty() && version != "2025-03-26" && version != "2025-06-18" && version != "2025-11-25")
            return respond(client,"400 Bad Request");
        if (headers.contains("transfer-encoding") || !headers["content-type"].starts_with("application/json"))
            return respond(client,"415 Unsupported Media Type");
        const auto& length = headers["content-length"];
        size_t size = 0;
        const auto parsed = std::from_chars(length.data(),length.data()+length.size(),size);
        if (parsed.ec != std::errc{} || parsed.ptr != length.data()+length.size() || !size)
            return respond(client,"400 Bad Request");
        if (size > maxBody) return respond(client,"413 Payload Too Large");
        data.erase(0,split+4);
        while (data.size() < size) if (!read()) return;
        if (data.size() != size) return respond(client,"400 Bad Request");
        const auto output = pet::dispatch(data, [this](const auto& input){ return invoke(input); });
        respond(client, output.empty() ? "202 Accepted" : "200 OK", output);
    }

    // 后台启动仅准备服务；用户开启 AI 开关后才独占本机端口。
    bool listenLocal() {
        if (!started) return false;
        if (worker.joinable()) return true;
        WSADATA wsa{};
        if (WSAStartup(MAKEWORD(2,2), &wsa)) return false;
        SOCKET server = socket(AF_INET,SOCK_STREAM,IPPROTO_TCP);
        sockaddr_in addr{};
        addr.sin_family = AF_INET;
        addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
        addr.sin_port = htons(pet::port);
        BOOL exclusive = TRUE;
        if (server != INVALID_SOCKET &&
            !setsockopt(server,SOL_SOCKET,SO_EXCLUSIVEADDRUSE,reinterpret_cast<char*>(&exclusive),sizeof(exclusive))
            && !bind(server,reinterpret_cast<sockaddr*>(&addr),sizeof(addr)) && !listen(server,8)) {
            closing = false;
            try {
                worker = std::thread([this,server] {
                    Apartment apartment;
                    Socket listener{server};
                    while (!closing) {
                        fd_set set;
                        FD_ZERO(&set);
                        FD_SET(server,&set);
                        timeval delay{0,100000};
                        if (select(0,&set,nullptr,nullptr,&delay) <= 0) continue;
                        Socket client{accept(server,nullptr,nullptr)};
                        if (client.value == INVALID_SOCKET) continue;
                        try { serve(client.value); } catch (...) { /* 单个连接异常不退出监听。 */ }
                    }
                });
                return true;
            } catch (...) { closing = true; }
        }
        if (server != INVALID_SOCKET) closesocket(server);
        WSACleanup();
        return false;
    }

    // 关开关、停用插件和宿主退出共用同一条收尾路径。
    void close() {
        closing = true;
        wake.notify_all();
        if (worker.joinable()) { worker.join(); WSACleanup(); }
    }
};

// ABI 入口只保存宿主回调，不在载入 DLL 时联网。
XjResult XJ_CALL initialize(const XjHostApi* host, const XjPluginPaths*, void** instance) {
    if (!instance || !XJ_HAS_FIELD(host,XjHostApi,publish_event) || host->abi_version != XJ_PLUGIN_ABI_VERSION
        || !host->reply || !host->publish_event) return XJ_INCOMPATIBLE;
    try {
        auto service = std::make_unique<Service>();
        service->host = *host;
        *instance = service.release();
        return XJ_OK;
    } catch (...) { return XJ_ERROR; }
}

// 等待 QML 读取用户设置，不自动启用 MCP。
XjResult XJ_CALL start(void* value) {
    static_cast<Service*>(value)->started = true;
    return XJ_OK;
}

// 宿主串行调用停用，必须等待线程完全退出。
void XJ_CALL stop(void* value) {
    auto& service = *static_cast<Service*>(value);
    service.started = false;
    service.close();
}

// DLL 卸载前兜住未正常走完的停止路径。
void XJ_CALL shutdownPlugin(void* value) {
    stop(value);
    delete static_cast<Service*>(value);
}

// 空命令只查询状态，不能通过插件中心误开启监听。
XjResult XJ_CALL request(void* value,const char* id,const char* command,const char* json,uint32_t length) {
    auto& service = *static_cast<Service*>(value);
    if (!service.started || !command || std::strcmp(command,"mcp") || !id) return XJ_UNSUPPORTED;
    try {
        Apartment apartment;
        const auto args = JsonObject::Parse(winrt::to_hstring(std::string_view(json,length)));
        if (args.HasKey(L"enabled")) {
            if (args.GetNamedBoolean(L"enabled")) service.listenLocal();
            else service.close();
        } else if (args.HasKey(L"id")) service.receive(args);
        const char* data = service.closing ? R"({"listening":false})" : R"({"listening":true})";
        service.host.reply(service.host.context,id,XJ_OK,data,static_cast<uint32_t>(std::strlen(data)));
        return XJ_OK;
    } catch (...) { return XJ_ERROR; }
}
const XjPluginApi api{sizeof(XjPluginApi), XJ_PLUGIN_ABI_VERSION, XIAOJI_PLUGIN_ID, XIAOJI_PLUGIN_VERSION,
    initialize,nullptr,shutdownPlugin,start,stop,request};
}

// 仅导出宿主 SDK 约定入口。
extern "C" XJ_EXPORT const XjPluginApi* XJ_CALL XiaojiPluginGetApi() { return &api; }
