#pragma once

#include <QString>
#include <optional>

struct AutoStartState {
    std::optional<bool> enabled;
    bool removable = false;
    QString notice;
    QString error;
};
