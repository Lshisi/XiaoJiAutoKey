#pragma once

#include <QString>
#include <QStringList>

class QWindow;

namespace NativeFileDialog {
QString getOpenFileName(QWindow* owner, const QString& title, const QString& filterLabel, const QString& filterPattern);
QStringList getOpenFileNames(QWindow* owner, const QString& title, const QString& filterLabel, const QString& filterPattern);
}
