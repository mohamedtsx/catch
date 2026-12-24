# Release and publication

Use `0.x` versions during development. Reserve `1.0.0` for the first
owner-approved production release. Earlier `1.0.0` and `1.1.0` references
in verification reports identify unpublished local builds. Their ZIPs and
checksums were moved to `release/archive/` before reserving `1.0.0`.

1. Build from the reviewed revision with the frozen lockfile. Run the checks
   in [Contributing](../../CONTRIBUTING.md#verify-what-changed) and `pnpm audit`. Verify the ZIP from `release/`
   using `sha256sum -c catch-0.1.2.zip.sha256`. Load the extracted folder in a
   disposable Chrome profile. Confirm `LICENSE` and `THIRD-PARTY.md` are in
   the archive. Keep the previous known-good ZIP for rollback.
2. Run the [microphone checklist](../engineering/voice.md), keyboard and screen
   reader review, file-access toggle and restricted-page checks in stable Chrome.
   Test the oldest supported version before asserting full Chrome 116 coverage.
    Test capture shortcuts in all three modes with OS keyboard layouts, hover and focus menus,
   high DPI and zoom. Check crop consent and removal, focus return and that no
   screenshot is sent to a different tab or included in exported reports.
3. Before public distribution, confirm publisher identity, branding and support
   contact. Host the reviewed [privacy notice](../../PRIVACY.md) at a public URL.
   Disclose website content, screenshots, URLs, interaction and speech processing in the store
   questionnaire as applicable. Justify each of the three permissions. Prepare
   original screenshots using a non-sensitive sample page. Review the listing
   against Chrome Web Store policies, including originality and single purpose.
4. Only the owner authorizes store submission. Upload the versioned ZIP with
   `manifest.json` at the root. For a published regression, halt rollout and
   package the prior compatible source at a higher version; verify stored notes
   before rollout. The early build at `4eb0544` rejects the optional `moment`
   field. Keep support for it in rollback builds. Export JSON before uninstall; there is no
   import path and downloaded reports omit images.
