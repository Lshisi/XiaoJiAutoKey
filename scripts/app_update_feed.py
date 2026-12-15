"""Sign application manifests published alongside verified ZIPs."""

import base64
import json
from pathlib import Path
import re


VERSION_PART = r"(?:0|[1-9][0-9]{0,8})"
STABLE_TAG = re.compile(rf"v{VERSION_PART}(?:\.{VERSION_PART}){{2}}")
RC_TAG = re.compile(rf"({STABLE_TAG.pattern})-rc\.?([1-9][0-9]{{0,5}})")
SIGNATURE_CONTEXT = b"XiaoJiAutoKey app update v1\n"


def signed_manifest(tag, urls, digest, size, notes, secret):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature

    if not secret:
        raise ValueError("XIAOJI_REGISTRY_SIGNING_KEY_PEM is required for the app manifest.")
    key = serialization.load_pem_private_key(secret.encode("utf-8"), password=None)
    if not isinstance(key, ec.EllipticCurvePrivateKey) or not isinstance(key.curve, ec.SECP256R1):
        raise ValueError("The release signing key must be ECDSA P-256.")
    public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    public_path = Path(__file__).resolve().parents[1] / "registry" / "public-key.txt"
    if base64.b64encode(public).decode("ascii") != public_path.read_text(encoding="ascii").strip():
        raise ValueError("The release signer does not match the public key built into the app.")

    candidate = RC_TAG.fullmatch(tag)
    if not candidate and not STABLE_TAG.fullmatch(tag):
        raise ValueError("Invalid application release tag")
    version = f"{candidate[1][1:]}-rc.{candidate[2]}" if candidate else tag[1:]
    payload = json.dumps({
        "type": "xiaoji-app-rc" if candidate else "xiaoji-app-stable",
        "version": version,
        "notes": notes.strip()[:6000],
        "urls": urls,
        "sha256": digest,
        "size": size,
    }, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    r, s = decode_dss_signature(key.sign(SIGNATURE_CONTEXT + payload, ec.ECDSA(hashes.SHA256())))
    signature = r.to_bytes(32, "big") + s.to_bytes(32, "big")
    envelope = {
        "format": 1,
        "algorithm": "ecdsa-p256-sha256",
        "payload": base64.b64encode(payload).decode("ascii"),
        "signature": base64.b64encode(signature).decode("ascii"),
    }
    document = (json.dumps(envelope, indent=2) + "\n").encode("ascii")
    if len(document) > 64 * 1024:
        raise ValueError("The app update manifest exceeds the client's size limit.")
    return document
