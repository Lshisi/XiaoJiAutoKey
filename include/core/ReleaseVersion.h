#pragma once

#include <QRegularExpression>
#include <QString>
#include <QVersionNumber>

namespace ReleaseVersion {
// 正式版和宿主兼容范围只接受三段数字，RC 序号不参与插件的宿主兼容性判断。
inline bool stable(const QString& version) {
    static const QRegularExpression pattern(QStringLiteral(R"(^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\z)"));
    return pattern.match(version).hasMatch();
}

// 仅接受 -rc.N，序号从 1 开始，完整版本沿用配置中 40 字符的容量。
inline bool validVersion(const QString& version) {
    static const QRegularExpression suffix(QStringLiteral(R"(-rc\.[1-9][0-9]{0,5}\z)"));
    const auto match = suffix.match(version);
    return stable(match.hasMatch() ? version.left(match.capturedStart()) : version);
}

// 调用方先校验版本格式。同一目标版本按 RC 序号递增，正式版排在所有 RC 之后。
inline int compareVersions(const QString& left, const QString& right) {
    const int result = QVersionNumber::compare(QVersionNumber::fromString(left), QVersionNumber::fromString(right));
    if (result != 0) return result;
    const bool a = left.contains(QStringLiteral("-rc."));
    const bool b = right.contains(QStringLiteral("-rc."));
    if (a != b) return a ? -1 : 1;
    return a ? left.section('.', -1).toInt() - right.section('.', -1).toInt() : 0;
}
}
