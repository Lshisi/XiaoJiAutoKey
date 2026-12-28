#pragma once

#include <QVariantMap>
#include <cstdint>

struct ProfileConfig;
struct MacroConfig;
struct RepeaterStatus;
struct MacroStatus;

QVariantMap pluginEngineDetails(const ProfileConfig* profile, const RepeaterStatus& repeat,
    const MacroConfig* macro, const MacroStatus& execution, std::uint64_t configRevision = 0);
