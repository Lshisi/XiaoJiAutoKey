#pragma once

#include <QVariantMap>

struct ProfileConfig;
struct MacroConfig;
struct RepeaterStatus;
struct MacroStatus;

QVariantMap pluginEngineDetails(const ProfileConfig* profile, const RepeaterStatus& repeat,
    const MacroConfig* macro, const MacroStatus& execution);
