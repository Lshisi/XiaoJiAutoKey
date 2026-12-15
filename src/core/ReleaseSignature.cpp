#include "core/ReleaseSignature.h"

#include <QCryptographicHash>
#include <Windows.h>
#include <bcrypt.h>
#include <cstring>

bool verifyReleaseSignature(const QByteArray& payload, const QByteArray& signature, const QByteArray& publicKey) {
    if (publicKey.size() != 65 || static_cast<unsigned char>(publicKey[0]) != 4 || signature.size() != 64) return false;
    BCRYPT_ALG_HANDLE algorithm = nullptr;
    BCRYPT_KEY_HANDLE key = nullptr;
    if (BCryptOpenAlgorithmProvider(&algorithm, BCRYPT_ECDSA_P256_ALGORITHM, nullptr, 0) < 0) return false;
    QByteArray blob(sizeof(BCRYPT_ECCKEY_BLOB) + 64, '\0');
    const BCRYPT_ECCKEY_BLOB header{BCRYPT_ECDSA_PUBLIC_P256_MAGIC, 32};
    std::memcpy(blob.data(), &header, sizeof(header));
    std::memcpy(blob.data() + sizeof(header), publicKey.constData() + 1, 64);
    const auto imported = BCryptImportKeyPair(algorithm, nullptr, BCRYPT_ECCPUBLIC_BLOB, &key,
        reinterpret_cast<PUCHAR>(blob.data()), static_cast<ULONG>(blob.size()), 0);
    bool valid = false;
    if (imported >= 0) {
        auto digest = QCryptographicHash::hash(payload, QCryptographicHash::Sha256);
        valid = BCryptVerifySignature(key, nullptr, reinterpret_cast<PUCHAR>(digest.data()), static_cast<ULONG>(digest.size()),
            reinterpret_cast<PUCHAR>(const_cast<char*>(signature.constData())), static_cast<ULONG>(signature.size()), 0) >= 0;
        BCryptDestroyKey(key);
    }
    BCryptCloseAlgorithmProvider(algorithm, 0);
    return valid;
}
