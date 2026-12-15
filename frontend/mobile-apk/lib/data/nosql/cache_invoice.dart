import 'package:isar_community/isar.dart';

part 'cache_invoice.g.dart';

/// Manufacturer invoice of an installation (new UI "Invoice and Send"): one
/// file (photo or PDF) and the invoice number. Cleared with the other report
/// data after a successful submit.
@Collection()
class CacheInvoice {
  Id id = Isar.autoIncrement;

  @Index(unique: true, replace: true)
  late String activityFacilityId;

  late String userType;

  /// Local path, or a filestore id once uploaded.
  String? filePath;
  String? fileName;

  /// 'image' or 'pdf'.
  String fileType = 'unknown';

  String? number;

  String latitude = '';
  String longitude = '';
  DateTime updatedAt = DateTime.now();

  CacheInvoice({
    required this.activityFacilityId,
    required this.userType,
    this.filePath,
    this.fileName,
    this.fileType = 'unknown',
    this.number,
    this.latitude = '',
    this.longitude = '',
  });
}
