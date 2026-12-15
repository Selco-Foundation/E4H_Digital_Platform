/// Yes/No toggles the ICC ingestion converter writes into a facility's BOM
/// data. They decide which BOM sections and optional installation-image
/// groups apply to that facility. The backend owns them: the app only reads
/// them and never sends its own copy back (see
/// `BomRepository.submitMergedForProject`).
library;

const String bomSolarSystemApplicableKey = 'bom_solar_system_applicable';
const String bomLuminariesFansApplicableKey = 'bom_luminaries_fans_applicable';
const String bomRmsApplicableKey = 'bom_rms_applicable';
const String bomLoadWiringApplicableKey = 'bom_load_wiring_applicable';
const String imagesOutdoorLightApplicableKey =
    'images_outdoor_light_applicable';
const String imagesRmsApplicableKey = 'images_rms_applicable';
const String imagesLightningArrestorApplicableKey =
    'images_lightning_arrestor_applicable';

const List<String> applicabilityKeys = [
  bomSolarSystemApplicableKey,
  bomLuminariesFansApplicableKey,
  bomRmsApplicableKey,
  bomLoadWiringApplicableKey,
  imagesOutdoorLightApplicableKey,
  imagesRmsApplicableKey,
  imagesLightningArrestorApplicableKey,
];

/// Toggle key of a BOM form, from the token at the end of its MDMS name
/// (e.g. `RMS_COMMON_BOM_luminaries` -> `luminaries`); null for forms without
/// a toggle (e.g. System Parameters).
String? bomApplicabilityKeyForToken(String token) {
  switch (token) {
    case 'solar':
    case 'solarsystem':
      return bomSolarSystemApplicableKey;
    case 'luminaries':
    case 'luminary':
    case 'fan':
    case 'fans':
      return bomLuminariesFansApplicableKey;
    case 'rms':
      return bomRmsApplicableKey;
    case 'wiring':
    case 'load':
    case 'loadwiring':
      return bomLoadWiringApplicableKey;
    default:
      return null;
  }
}

/// Toggle key of an installation-image group, by its MDMS
/// `common-masters.InstallationImages` code; null when the image is always
/// asked for.
String? installationImageApplicabilityKey(String code) {
  switch (code) {
    case '15':
      return imagesLightningArrestorApplicableKey;
    case '38':
      return imagesOutdoorLightApplicableKey;
    case '39':
      return imagesRmsApplicableKey;
    default:
      return null;
  }
}

/// A section or image group applies unless its toggle is explicitly "No".
/// A missing or blank value (older BOMs, workbooks without the toggle) means
/// "Yes", matching the ingestion converter.
bool isApplicable(Map<String, dynamic>? bomValues, String? key) {
  if (key == null || bomValues == null) return true;
  final value = bomValues[key];
  return value == null || value.toString().trim().toLowerCase() != 'no';
}

/// [local] with every toggle replaced by the server's value, or dropped when
/// the server has none, so a submit never sends the device's stale copy.
Map<String, dynamic> withServerApplicability(
  Map<String, dynamic> local,
  Map<String, dynamic>? server,
) {
  final result = Map<String, dynamic>.from(local);
  for (final key in applicabilityKeys) {
    if (server != null && server.containsKey(key)) {
      result[key] = server[key];
    } else {
      result.remove(key);
    }
  }
  return result;
}

/// Toggles whose effect (shown or hidden) differs between [local] and
/// [server].
Set<String> changedApplicabilityKeys(
  Map<String, dynamic>? local,
  Map<String, dynamic>? server,
) =>
    applicabilityKeys
        .where((key) => isApplicable(local, key) != isApplicable(server, key))
        .toSet();
