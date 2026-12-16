#pragma once

#include <QString>
#include <functional>

namespace Plugins {
struct Manifest;
bool validSha256(const QString& value);
QString packageContentsHash(const QString& directory, QString* error, const std::function<bool()>& canceled = {});
bool verifyManifestContents(const Manifest& manifest, QString* error, const std::function<bool()>& canceled = {});
void invalidateManifestContentsCache(const QString& directory = {});
}
