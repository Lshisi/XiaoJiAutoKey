#pragma once

#include "app/config/AutoStartState.h"

class AutoStartService {
public:
    // 缺省只查询。只有设置页的显式操作才登记或删除当前桌面账号的登录任务。
    [[nodiscard]] static AutoStartState update(std::optional<bool> requested = std::nullopt);
};
