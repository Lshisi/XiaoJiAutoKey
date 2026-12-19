#include "services/TouchpadCompatibility.h"

#include <QObject>
#include <Windows.h>

namespace {
// 使用 WinUser.h 的 V1 接口。旧 SDK 缺少声明，保留两组 32 位标志和全部用户设置，
// 让同一份程序在支持的系统上可用；不支持的系统只展示手动入口。
#if defined(TOUCHPAD_PARAMETERS_VERSION_1) && defined(SPI_GETTOUCHPADPARAMETERS) && defined(SPI_SETTOUCHPADPARAMETERS)
using TouchpadParameters = TOUCHPAD_PARAMETERS_V1;
constexpr UINT kGetParameters = SPI_GETTOUCHPADPARAMETERS;
constexpr UINT kSetParameters = SPI_SETTOUCHPADPARAMETERS;
#else
constexpr UINT kGetParameters = 0x00AE;
constexpr UINT kSetParameters = 0x00AF;
struct TouchpadParameters {
    UINT versionNumber;
    UINT maxSupportedContacts;
    UINT legacyTouchpadFeatures;
    UINT touchpadPresent : 1;
    UINT legacyTouchpadPresent : 1;
    UINT otherStatus : 30;
    UINT userFlags;
    UINT sensitivityLevel;
    UINT cursorSpeed;
    UINT feedbackIntensity;
    UINT clickForceSensitivity;
    UINT rightClickZoneWidth;
    UINT rightClickZoneHeight;
};
#endif
constexpr unsigned kMostSensitive = 0;

// 按系统实际返回区分缺少接口和没有触摸板，未知灵敏度不参与写入。
TouchpadCompatibility::State readParameters(TouchpadParameters& data) {
    using State = TouchpadCompatibility::State;
    data.versionNumber = 1;
    if (!SystemParametersInfoW(kGetParameters, sizeof(data), &data, 0)) return State::Unavailable;
    if (!data.touchpadPresent && !data.legacyTouchpadPresent) return State::Absent;
    const auto level = static_cast<unsigned>(data.sensitivityLevel);
    if (level > 4) return State::Unavailable;
    return level == kMostSensitive ? State::Maximum : State::Adjustable;
}

// 只替换本次刚读出的灵敏度，不请求写入用户配置或广播系统消息。
bool writeSensitivity(TouchpadParameters data, unsigned level) {
    data.sensitivityLevel = static_cast<decltype(data.sensitivityLevel)>(level);
    return SystemParametersInfoW(kSetParameters, sizeof(data), &data, 0) != FALSE;
}
}

// 正常退出已随引擎停止恢复，窗口直接销毁时也尝试归还仍由小叽调整的值。
TouchpadCompatibility::~TouchpadCompatibility() {
    setActive(false);
}

// 只对已确认受影响的两个虚拟驱动提供此选项，不根据旧的驱动模式推断插件身份。
bool TouchpadCompatibility::supportsDriver(std::string_view providerId) {
    return providerId == "xiaoji.driver.xiaoji/default" || providerId == "xiaoji.driver.dd/default";
}

// 驱动页和自检只看当前状态，不能据此判定系统已经拦截了点击。
TouchpadCompatibility::State TouchpadCompatibility::inspect() {
    TouchpadParameters data{};
    return readParameters(data);
}

// 已是最高时不接管。恢复前重读，保留用户中途改过的灵敏度和其他触摸板选项。
void TouchpadCompatibility::setActive(bool active) {
    // 同一段连发只调整一次，重复的前台通知不能覆盖中途手动选择的灵敏度。
    if (active && active_) return;
    active_ = active;
    if (!active && !original_) {
        notice_.clear();
        return;
    }
    TouchpadParameters data{};
    const auto state = readParameters(data);
    if (state == State::Absent || state == State::Unavailable) {
        notice_ = original_
            ? QObject::tr("无法确认触摸板是否恢复，请在 Windows 设置中检查灵敏度。")
            : QObject::tr("无法读取触摸板设置，请手动将灵敏度调到最高。");
        return;
    }
    notice_.clear();
    if (active) {
        if (state == State::Maximum) return;
        original_.reset();
        const auto previous = static_cast<unsigned>(data.sensitivityLevel);
        if (!writeSensitivity(data, kMostSensitive)) {
            notice_ = QObject::tr("未能调整触摸板，请手动将灵敏度调到最高。");
            return;
        }
        original_ = previous;
        if (inspect() != State::Maximum)
            notice_ = QObject::tr("未能确认触摸板已调到最高灵敏度，请在 Windows 设置中检查。");
        return;
    }
    if (state == State::Maximum) {
        // 调用成功仍要读回；若系统仍保持最高或暂时不可读，退出时可再次尝试恢复。
        TouchpadParameters restored{};
        if (!writeSensitivity(data, *original_) || readParameters(restored) != State::Adjustable) {
            notice_ = QObject::tr("未能确认触摸板灵敏度已恢复，请在 Windows 设置中检查。");
            return;
        }
        // 读回其他非最高档位时不再重试，避免覆盖刚生效的外部调整。
        if (static_cast<unsigned>(restored.sensitivityLevel) != *original_)
            notice_ = QObject::tr("当前灵敏度与启动前不同，已保留 Windows 中的最新设置。");
    }
    original_.reset();
}
