# Android Release signing (First Aid Multitool)

This document describes the one-time creation and protected use of the project's permanent Android release signing key.

## Current release candidate

- Android version name: `4.9`
- Android version code: `31`
- Application ID: `ru.firstaid.police`
- Signing alias: `firstaid-release`
- Candidate branch: `feature/web-quality-20261219`

Do not publish a release until the signing key has been generated, backed up, configured as GitHub Actions secrets, and a signed APK has passed verification and device installation tests.

## 1. Generate the keystore once

Use a trusted computer with a JDK installed. Run:

```bash
keytool -genkeypair -v \
  -keystore firstaid-release.jks \
  -alias firstaid-release \
  -keyalg RSA -keysize 4096 \
  -sigalg SHA256withRSA \
  -validity 10000
```

Enter a strong, unique keystore password and key password when prompted. Keep both in a password manager. Do not put passwords directly in the command line, source code, chat, or repository.

Record the certificate SHA-256 fingerprint:

```bash
keytool -list -v -keystore firstaid-release.jks -alias firstaid-release
```

## 2. Make two protected backups

Create two encrypted backups of `firstaid-release.jks` on separate protected storage locations. Keep the password in a password manager with recovery enabled. Verify that each backup can be read. Never upload the keystore to GitHub, a public cloud folder, an issue, a pull request, or an Actions artifact.

The keystore is the long-term identity of distributed APKs. Losing it means future APKs cannot update installations signed by this key.

## 3. Add GitHub Actions secrets

In the repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret | Value |
|---|---|
| `FIRSTAID_KEYSTORE_BASE64` | Base64 encoding of the complete JKS file |
| `FIRSTAID_KEYSTORE_PASSWORD` | Keystore password |
| `FIRSTAID_KEY_ALIAS` | `firstaid-release` |
| `FIRSTAID_KEY_PASSWORD` | Private-key password |

To produce the Base64 value without changing the keystore:

Linux/macOS:
```bash
base64 -w 0 firstaid-release.jks
```
On macOS, use `base64 < firstaid-release.jks | tr -d '\\n'`.

Windows PowerShell:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path .\\firstaid-release.jks)))
```

Paste the output directly into the GitHub secret field. Do not commit it or send it in chat.

## 4. Build and verify

The Android workflow intentionally behaves differently by event:
- Pull requests build a debug APK and never receive signing secrets.
- Pushes and manual non-PR runs require all four signing secrets.
- A missing or invalid key causes the release job to fail. It must never silently fall back to a debug APK.
- Release artifacts contain only the signed release APK.

The workflow runs `apksigner verify --verbose --print-certs` and prints the APK SHA-256. Compare the certificate SHA-256 with the fingerprint recorded in step 1.

## 5. Device acceptance

Before publication:
1. Install on a clean supported Android device.
2. Launch and exercise core screens, offline behavior, navigation, and language selection.
3. Confirm package ID `ru.firstaid.police`, version `4.9`, and version code `31`.
4. Record the APK SHA-256 and signing-certificate fingerprint in the release notes.
5. Test update behavior only on a device with a prior installation signed by the new key.

If an older public APK was signed by the lost key, Android will reject an in-place update signed by this new key. Users may need to uninstall the old app before installing this new signing lineage; uninstalling normally removes app-private local data. Warn users and recommend exporting/backing up any important local data first.

## Security rules

- Never commit `.jks`, `.keystore`, passwords, or Base64 keystore content.
- Never print passwords in workflow logs.
- Do not expose signing secrets to pull-request workflows.
- Do not rotate this key for routine releases.
- If the key is compromised, stop releases and plan a deliberate migration; do not casually replace it.
