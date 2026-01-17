# Security Policy

## 🔐 Universal Clipboard Sync — Security Overview

Universal Clipboard Sync is designed with a **privacy-first and minimal-trust architecture**.  
This document describes the security model, assumptions, threat mitigations, and responsible disclosure process.

---

## 🎯 Security Goals

- Prevent unauthorized access to clipboard data
- Ensure explicit user-controlled device trust
- Minimize server-side exposure to sensitive data
- Support end-to-end encryption (E2EE) upgrades
- Protect against replay, impersonation, and sync loops

---

## 🧠 Trust Model

| Component      | Trust Level                | Notes |
|---------------|----------------------------|-------|
| Client Devices | Trusted (per user approval) | Explicit pairing required |
| Relay Server   | Semi-trusted (blind relay) | Cannot interpret clipboard data |
| Network        | Untrusted                  | Protected via TLS |

---

## 🔄 Architecture Security Notes

- Clipboard data is processed **only on clients**
- The server acts purely as a message relay
- No clipboard data is stored permanently on the server
- Clients enforce:
  - Conflict resolution
  - History management
  - Filtering and rules
  - Device permissions

---

## 🔓 Threats & Mitigations

### 1. Unauthorized Device Pairing

**Threat:** A rogue device attempts to join a clipboard group  
**Mitigations:**
- Short-lived pairing tokens
- One-time use pairing codes
- Explicit user action required
- Server rejects reused or expired tokens

---

### 2. Lost or Compromised Device

**Threat:** A stolen device continues receiving clipboard updates  
**Mitigations:**
- Device revocation supported
- Server-side enforcement
- Immediate disconnect on revocation

---

### 3. Server Compromise

**Threat:** Attacker gains access to the relay server  
**Mitigations:**
- Clipboard payloads treated as opaque blobs
- No clipboard data stored at rest
- No server-side parsing of clipboard content
- E2EE-compatible design

---

### 4. Replay Attacks

**Threat:** Old clipboard updates are resent to devices  
**Mitigations:**
- Timestamps attached to all updates
- Client-side Last-Write-Wins resolution
- Duplicate suppression windows

---

### 5. Clipboard Echo / Infinite Sync Loops

**Threat:** Clipboard updates bounce endlessly between devices  
**Mitigations:**
- Source tracking (`local` vs `remote`)
- Timestamp-based suppression
- Duplicate detection window (mobile)

---

### 6. Man-in-the-Middle (MITM)

**Threat:** Network interception or tampering  
**Mitigations:**
- WebSocket Secure (WSS / TLS)
- No plaintext transport

---

## 📱 Mobile-Specific Protections (Android)

- Sensitive content filtering:
  - OTP-like values
  - Password-related text
  - Very large clipboard entries
- Duplicate suppression window
- Explicit user restore actions
- No background clipboard exfiltration

> ⚠️ Image clipboard on Android is limited by OS and Expo constraints.

---

## 🧩 Known Limitations

- No cryptographic device identity (yet)
- No signed messages between devices
- No audit log or tamper-evident history
- End-to-end encryption is optional, not enforced

These are **intentional trade-offs** to maintain simplicity and usability in the current version.

---

## 🔐 Future Security Enhancements

Planned or supported by design:

- End-to-End Encryption (E2EE)
- Per-device public/private key identities
- Signed clipboard updates
- Trust-on-first-use (TOFU) model
- Optional encrypted history storage

---

## 📢 Reporting Security Issues

If you discover a security vulnerability, please **do not open a public issue**.

### Responsible Disclosure

- Contact: **[your-email@example.com]**
- Include:
  - Description of the issue
  - Reproduction steps
  - Potential impact
  - Affected platforms

We aim to respond within **72 hours**.

---

## 🛡️ Security Posture Summary

- Explicit device trust
- Minimal server responsibility
- Strong isolation between devices
- Clear path to stronger cryptographic guarantees
- Designed to fail safely

Universal Clipboard Sync prioritizes **user control, transparency, and privacy over convenience shortcuts**.
