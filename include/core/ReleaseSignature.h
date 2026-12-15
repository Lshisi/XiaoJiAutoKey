#pragma once

#include <QByteArray>

// P-256 public key is an uncompressed point and the signature is fixed-width r || s.
bool verifyReleaseSignature(const QByteArray& payload, const QByteArray& signature, const QByteArray& publicKey);
