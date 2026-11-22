// Sealed backups: the envelope must hide client data, and any tampering or
// wrong passphrase must fail loudly rather than restore half a client list.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/backup_crypto.dart';
import 'package:nasven_astrology_offline/data/backup_vault.dart';

void main() {
  const passphrase = 'nasven-strong-passphrase';
  final payload = <String, dynamic>{
    'app': 'nasven_jyotish',
    'version': '1.0.0',
    'clients': [
      {'name': 'Test Jataka', 'dob': '1990-01-15', 'tob': '04:30:00', 'place_name': 'Prayagraj'},
    ],
  };

  group('BackupCrypto envelope', () {
    test('seal/open round trip returns the same payload', () async {
      final envelope = await BackupCrypto.seal(payload, passphrase, iterations: 1000);

      expect(BackupCrypto.looksEncrypted(envelope), isTrue);
      expect(envelope['kdf'], BackupCrypto.kdfName);

      final opened = await BackupCrypto.open(envelope, passphrase);
      expect(jsonEncode(opened['clients']), jsonEncode(payload['clients']));
    });

    test('the envelope carries no plaintext client data', () async {
      final envelope = await BackupCrypto.seal(payload, passphrase, iterations: 1000);
      final text = jsonEncode(envelope);

      expect(text.contains('1990-01-15'), isFalse, reason: 'birth date leaked');
      expect(text.contains('Test Jataka'), isFalse, reason: 'client name leaked');
      expect(text.contains('Prayagraj'), isFalse, reason: 'birth place leaked');
    });

    test('two seals of the same payload differ (random salt and nonce)', () async {
      final a = await BackupCrypto.seal(payload, passphrase, iterations: 1000);
      final b = await BackupCrypto.seal(payload, passphrase, iterations: 1000);

      expect(a['salt'], isNot(b['salt']));
      expect(a['cipher_text'], isNot(b['cipher_text']));
    });

    test('a wrong passphrase fails with a FormatException', () async {
      final envelope = await BackupCrypto.seal(payload, passphrase, iterations: 1000);

      expect(
        () => BackupCrypto.open(envelope, 'not-the-passphrase'),
        throwsA(isA<FormatException>()),
      );
    });

    test('a tampered ciphertext fails authentication', () async {
      final envelope = await BackupCrypto.seal(payload, passphrase, iterations: 1000);
      final cipher = base64Decode(envelope['cipher_text'] as String);
      cipher[0] ^= 0xFF;
      final tampered = <String, dynamic>{...envelope, 'cipher_text': base64Encode(cipher)};

      expect(() => BackupCrypto.open(tampered, passphrase), throwsA(isA<FormatException>()));
    });

    test('a passphrase shorter than the minimum is refused at seal time', () async {
      expect(
        () => BackupCrypto.seal(payload, 'short'),
        throwsA(isA<FormatException>()),
      );
    });

    test('a plaintext JSON object is not mistaken for an envelope', () async {
      expect(BackupCrypto.looksEncrypted(payload), isFalse);
      expect(
        () => BackupCrypto.open(payload, passphrase),
        throwsA(isA<FormatException>()),
      );
    });
  });

  group('BackupVault files', () {
    late Directory tempDir;

    setUp(() => tempDir = Directory.systemTemp.createTempSync('nasven_backup_test'));
    tearDown(() => tempDir.deleteSync(recursive: true));

    test('save writes a sealed file that reads back with the passphrase', () async {
      final vault = BackupVault(baseDir: tempDir);
      final path = await vault.save(payload, passphrase);

      expect(path.endsWith('.${BackupVault.sealedExtension}'), isTrue);
      expect(await vault.needsPassphrase(path), isTrue);

      final restored = await vault.read(path, passphrase: passphrase);
      expect(jsonEncode(restored['clients']), jsonEncode(payload['clients']));

      final listed = await vault.list();
      expect(listed.map((f) => f.path), contains(path));
    });

    test('reading a sealed file without a passphrase is refused', () async {
      final vault = BackupVault(baseDir: tempDir);
      final path = await vault.save(payload, passphrase);

      expect(() => vault.read(path), throwsA(isA<FormatException>()));
    });

    test('a legacy plaintext backup still restores', () async {
      final vault = BackupVault(baseDir: tempDir);
      final dir = Directory('${tempDir.path}/backups')..createSync(recursive: true);
      final legacy = File('${dir.path}/nasven_jyotish_backup_old.json')
        ..writeAsStringSync(jsonEncode(payload));

      expect(await vault.needsPassphrase(legacy.path), isFalse);
      final restored = await vault.read(legacy.path);
      expect(restored['app'], 'nasven_jyotish');
    });
  });
}
