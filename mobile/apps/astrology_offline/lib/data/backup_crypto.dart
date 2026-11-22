// Encrypted backup envelope for NASVEN Jyotish Offline.
//
// The plaintext backup holds a client's name, date and time of birth, and place:
// that is the most sensitive data the astrologer owns (Rule 02). A backup file
// leaves the phone — onto a pen drive, a laptop, a WhatsApp forward — so it is
// sealed before it is written.
//
// Envelope: PBKDF2-HMAC-SHA256 (per-file random salt) -> AES-256-GCM.
// GCM authenticates as well as encrypts, so a tampered file fails loudly
// instead of restoring half a client list.

import 'dart:convert';
import 'dart:math';

import 'package:cryptography/cryptography.dart';

class BackupCrypto {
  const BackupCrypto._();

  static const String format = 'nasven_encrypted_backup';
  static const int envelopeVersion = 1;
  static const String kdfName = 'pbkdf2-hmac-sha256';
  static const int defaultIterations = 100000;
  static const int minPassphraseLength = 8;
  static const int _saltLength = 16;

  /// True when this JSON object is one of our sealed envelopes.
  static bool looksEncrypted(Map<String, dynamic> json) => json['format'] == format;

  /// Seals [payload] and returns the envelope. The passphrase is never stored.
  static Future<Map<String, dynamic>> seal(
    Map<String, dynamic> payload,
    String passphrase, {
    int iterations = defaultIterations,
    List<int>? salt,
  }) async {
    if (passphrase.length < minPassphraseLength) {
      throw const FormatException(
        'पासफ़्रेज़ कम से कम 8 अक्षरों का होना चाहिए (Passphrase must be at least 8 characters)',
      );
    }

    final saltBytes = salt ?? _randomBytes(_saltLength);
    final key = await _deriveKey(passphrase, saltBytes, iterations);
    final box = await AesGcm.with256bits().encrypt(
      utf8.encode(jsonEncode(payload)),
      secretKey: key,
    );

    return <String, dynamic>{
      'format': format,
      'envelope_version': envelopeVersion,
      'kdf': kdfName,
      'iterations': iterations,
      'salt': base64Encode(saltBytes),
      'nonce': base64Encode(box.nonce),
      'mac': base64Encode(box.mac.bytes),
      'cipher_text': base64Encode(box.cipherText),
    };
  }

  /// Opens an envelope. Throws [FormatException] on a wrong passphrase or a
  /// tampered file — both are the same failure to the user, by design.
  static Future<Map<String, dynamic>> open(
    Map<String, dynamic> envelope,
    String passphrase,
  ) async {
    if (!looksEncrypted(envelope)) {
      throw const FormatException(
        'यह एन्क्रिप्टेड बैकअप नहीं है (Not an encrypted NASVEN backup)',
      );
    }
    if ((envelope['envelope_version'] as num?)?.toInt() != envelopeVersion ||
        envelope['kdf'] != kdfName) {
      throw const FormatException(
        'बैकअप का संस्करण समर्थित नहीं है (Unsupported backup envelope)',
      );
    }

    final iterations = (envelope['iterations'] as num?)?.toInt() ?? defaultIterations;
    final salt = base64Decode(envelope['salt'] as String);
    final key = await _deriveKey(passphrase, salt, iterations);
    final box = SecretBox(
      base64Decode(envelope['cipher_text'] as String),
      nonce: base64Decode(envelope['nonce'] as String),
      mac: Mac(base64Decode(envelope['mac'] as String)),
    );

    try {
      final clear = await AesGcm.with256bits().decrypt(box, secretKey: key);
      final decoded = jsonDecode(utf8.decode(clear));
      if (decoded is! Map) {
        throw const FormatException('बैकअप सामग्री अपेक्षित रूप में नहीं है');
      }
      return decoded.cast<String, dynamic>();
    } on SecretBoxAuthenticationError {
      throw const FormatException(
        'गलत पासफ़्रेज़, या बैकअप फ़ाइल से छेड़छाड़ हुई है (Wrong passphrase or tampered backup)',
      );
    }
  }

  static Future<SecretKey> _deriveKey(
    String passphrase,
    List<int> salt,
    int iterations,
  ) {
    final kdf = Pbkdf2(
      macAlgorithm: Hmac.sha256(),
      iterations: iterations,
      bits: 256,
    );
    return kdf.deriveKey(
      secretKey: SecretKey(utf8.encode(passphrase)),
      nonce: salt,
    );
  }

  static List<int> _randomBytes(int length) {
    final random = Random.secure();
    return List<int>.generate(length, (_) => random.nextInt(256));
  }
}
