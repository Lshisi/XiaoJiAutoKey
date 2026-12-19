#pragma once

#include <QString>
#include <optional>
#include <string_view>

// 主线程按连发启停管理一次临时调整。查询不写系统，原值只在进程内保留。
class TouchpadCompatibility final {
public:
    enum class State { Unavailable, Absent, Adjustable, Maximum };

    ~TouchpadCompatibility();
    static bool supportsDriver(std::string_view providerId);
    static State inspect();
    void setActive(bool active);
    // 供驱动页显示最近的调整或恢复失败，不影响连发启停。
    const QString& notice() const { return notice_; }

private:
    bool active_ = false;
    std::optional<unsigned> original_;
    QString notice_;
};
